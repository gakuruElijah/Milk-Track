-- =====================================================================
-- MilkTrack database schema  (PostgreSQL 15+, built for Supabase)
-- Run this file first, then (optionally) 02_sample_data.sql
-- Currency: RWF.  Timezone used for "today": Africa/Kigali
-- =====================================================================

-- ---------- Enum types ------------------------------------------------
create type client_status    as enum ('active', 'paused', 'stopped');
create type delivery_status  as enum ('pending', 'delivered', 'missed');
create type payment_method   as enum ('cash', 'mobile_money');
create type reminder_channel as enum ('whatsapp', 'sms');

-- ---------- Settings (exactly one row) --------------------------------
create table settings (
  id               smallint primary key default 1 check (id = 1),
  shop_name        text          not null default 'My Milk Shop',
  owner_phone      text,
  price_per_litre  numeric(10,2) not null default 500 check (price_per_litre > 0),
  reminder_template text         not null default
    'Hello {name}, your milk bill for {month} is {amount} RWF ({litres} litres). Please pay when you can. Thank you.',
  updated_at       timestamptz   not null default now()
);
insert into settings (id) values (1);

-- ---------- Areas (editable location list) ----------------------------
create table areas (
  id    bigint generated always as identity primary key,
  name  text not null unique            -- e.g. 'Kicukiro · Niboye'
);

-- ---------- Clients ----------------------------------------------------
create table clients (
  id             bigint generated always as identity primary key,
  full_name      text          not null,
  phone          text          not null,            -- WhatsApp number
  area_id        bigint        references areas(id) on delete set null,
  address_note   text,                              -- house / landmark description
  litres_per_day numeric(5,1)  not null check (litres_per_day > 0),
  start_date     date          not null default current_date,
  status         client_status not null default 'active',
  created_at     timestamptz   not null default now()
);
create index clients_status_idx on clients (status);
create index clients_area_idx   on clients (area_id);

-- ---------- Deliveries (one row per client per day) --------------------
-- price_per_litre is copied from settings when the row is created, so a
-- later price change never alters old bills.
create table deliveries (
  id              bigint generated always as identity primary key,
  client_id       bigint          not null references clients(id) on delete cascade,
  delivery_date   date            not null,
  litres          numeric(5,1)    not null check (litres >= 0),
  status          delivery_status not null default 'pending',
  price_per_litre numeric(10,2)   not null check (price_per_litre > 0),
  unique (client_id, delivery_date)
);
create index deliveries_date_idx on deliveries (delivery_date);

create function set_delivery_price() returns trigger
language plpgsql as $$
begin
  if new.price_per_litre is null then
    select price_per_litre into new.price_per_litre from settings where id = 1;
  end if;
  return new;
end $$;

create trigger deliveries_set_price
  before insert on deliveries
  for each row execute function set_delivery_price();

-- ---------- Suppliers & purchases --------------------------------------
create table suppliers (
  id         bigint generated always as identity primary key,
  full_name  text not null,
  phone      text,
  farm_name  text,
  active     boolean not null default true,
  created_at timestamptz not null default now()
);

create table milk_purchases (
  id              bigint generated always as identity primary key,
  supplier_id     bigint        not null references suppliers(id) on delete restrict,
  purchase_date   date          not null default current_date,
  litres          numeric(8,1)  not null check (litres > 0),
  price_per_litre numeric(10,2) not null check (price_per_litre > 0),
  total_cost      numeric(14,2) generated always as (litres * price_per_litre) stored
);
create index milk_purchases_date_idx     on milk_purchases (purchase_date);
create index milk_purchases_supplier_idx on milk_purchases (supplier_id, purchase_date);

-- ---------- Payments ---------------------------------------------------
-- Client bills are NOT stored: they are calculated from delivered litres
-- (see v_client_monthly_bills). A payment just says which month it settles.
create table client_payments (
  id         bigint generated always as identity primary key,
  client_id  bigint         not null references clients(id) on delete cascade,
  bill_month date           not null
             check (bill_month = date_trunc('month', bill_month)::date),  -- first day of month
  amount     numeric(14,2)  not null check (amount > 0),
  paid_on    date           not null default current_date,
  method     payment_method not null default 'cash',
  note       text
);
create index client_payments_idx on client_payments (client_id, bill_month);

create table supplier_payments (
  id          bigint generated always as identity primary key,
  supplier_id bigint        not null references suppliers(id) on delete restrict,
  amount      numeric(14,2) not null check (amount > 0),
  paid_on     date          not null default current_date,
  method      payment_method not null default 'cash',
  note        text
);
create index supplier_payments_idx on supplier_payments (supplier_id);

-- ---------- Reminder history -------------------------------------------
create table reminders_log (
  id         bigint generated always as identity primary key,
  client_id  bigint           not null references clients(id) on delete cascade,
  bill_month date             not null,
  channel    reminder_channel not null,
  message    text             not null,
  sent_at    timestamptz      not null default now()
);
create index reminders_log_idx on reminders_log (client_id, bill_month);

-- =====================================================================
-- VIEWS  (amounts owed, leftovers and profit are always calculated,
--         never stored, so they cannot get out of sync)
-- =====================================================================

-- One row per client per month: billed, paid, balance, status.
create view v_client_monthly_bills with (security_invoker = true) as
with billed as (
  select client_id,
         date_trunc('month', delivery_date)::date as bill_month,
         sum(litres)                              as litres,
         sum(litres * price_per_litre)            as amount_billed
  from deliveries
  where status = 'delivered'                       -- missed days are not billed
  group by 1, 2
), paid as (
  select client_id, bill_month, sum(amount) as amount_paid
  from client_payments
  group by 1, 2
)
select client_id,
       bill_month,
       coalesce(b.litres, 0)                                     as litres,
       coalesce(b.amount_billed, 0)                              as amount_billed,
       coalesce(p.amount_paid, 0)                                as amount_paid,
       coalesce(b.amount_billed, 0) - coalesce(p.amount_paid, 0) as balance,
       case
         when coalesce(b.amount_billed, 0) - coalesce(p.amount_paid, 0) <= 0 then 'paid'
         when coalesce(p.amount_paid, 0) = 0                                 then 'pending'
         else 'partial'
       end                                                       as payment_status
from billed b
full join paid p using (client_id, bill_month);

-- What we owe each supplier (all time).
create view v_supplier_balances with (security_invoker = true) as
select s.id as supplier_id,
       s.full_name,
       coalesce(pu.litres, 0)                        as total_litres,
       coalesce(pu.cost, 0)                          as total_purchased,
       coalesce(pa.paid, 0)                          as total_paid,
       coalesce(pu.cost, 0) - coalesce(pa.paid, 0)   as amount_owed
from suppliers s
left join (select supplier_id, sum(litres) litres, sum(total_cost) cost
           from milk_purchases group by 1) pu on pu.supplier_id = s.id
left join (select supplier_id, sum(amount) paid
           from supplier_payments group by 1) pa on pa.supplier_id = s.id;

-- Litres supplied per supplier per month (supplier details screen).
create view v_supplier_monthly with (security_invoker = true) as
select supplier_id,
       date_trunc('month', purchase_date)::date as month,
       sum(litres)     as litres,
       sum(total_cost) as cost
from milk_purchases
group by 1, 2;

-- Per day: bought vs delivered vs leftover (home dashboard + reports chart).
create view v_daily_milk_balance with (security_invoker = true) as
with days as (
  select purchase_date as day from milk_purchases
  union
  select delivery_date from deliveries
), bought as (
  select purchase_date as day, sum(litres) litres, sum(total_cost) cost
  from milk_purchases group by 1
), sold as (
  select delivery_date as day,
         sum(litres) filter (where status = 'delivered')                    as litres,
         sum(litres * price_per_litre) filter (where status = 'delivered')  as sales
  from deliveries group by 1
)
select d.day,
       coalesce(b.litres, 0)                       as litres_bought,
       coalesce(b.cost, 0)                         as purchase_cost,
       coalesce(s.litres, 0)                       as litres_delivered,
       coalesce(s.sales, 0)                        as sales,
       coalesce(b.litres, 0) - coalesce(s.litres, 0) as litres_leftover
from days d
left join bought b using (day)
left join sold   s using (day);

-- Monthly profit. Cost = litres BOUGHT (you pay for leftover milk too).
create view v_monthly_profit with (security_invoker = true) as
select date_trunc('month', day)::date as month,
       sum(sales)            as total_sales,
       sum(purchase_cost)    as supplier_cost,
       sum(sales) - sum(purchase_cost) as net_profit,
       sum(litres_bought)    as litres_bought,
       sum(litres_delivered) as litres_delivered,
       sum(litres_leftover)  as litres_leftover
from v_daily_milk_balance
group by 1;

-- Today's delivery list (Kigali date), with client + area details.
create view v_today_deliveries with (security_invoker = true) as
select d.id as delivery_id, d.client_id, c.full_name, c.phone,
       a.name as area, c.address_note,
       d.litres, d.status, d.price_per_litre
from deliveries d
join clients c      on c.id = d.client_id
left join areas a   on a.id = c.area_id
where d.delivery_date = (now() at time zone 'Africa/Kigali')::date;

-- =====================================================================
-- FUNCTIONS
-- =====================================================================

-- Creates a 'pending' delivery for every active client for a given day.
-- Safe to run twice (existing rows are skipped). Returns rows created.
create function generate_daily_deliveries(
  p_date date default (now() at time zone 'Africa/Kigali')::date
) returns integer
language plpgsql as $$
declare n integer;
begin
  insert into deliveries (client_id, delivery_date, litres, status)
  select id, p_date, litres_per_day, 'pending'
  from clients
  where status = 'active' and start_date <= p_date
  on conflict (client_id, delivery_date) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

-- Fills the reminder template for one client and month, using the amount
-- still owed. The app opens this text in a WhatsApp link or sends it by SMS.
create function build_reminder_message(p_client_id bigint, p_month date)
returns text
language sql stable as $$
  select replace(replace(replace(replace(s.reminder_template,
           '{name}',   c.full_name),
           '{month}',  trim(to_char(b.bill_month, 'Month')) || ' ' || to_char(b.bill_month, 'YYYY')),
           '{amount}', to_char(b.balance, 'FM999,999,999')),
           '{litres}', trim(to_char(b.litres, 'FM999,999,990.0')))
  from settings s
  join clients c on c.id = p_client_id
  join v_client_monthly_bills b
       on b.client_id = c.id and b.bill_month = date_trunc('month', p_month)::date
  where s.id = 1
$$;

-- =====================================================================
-- SECURITY (Supabase): only signed-in users can read or write anything.
-- To give staff limited access later, replace these policies.
-- =====================================================================
do $$
declare t text;
begin
  foreach t in array array['settings','areas','clients','deliveries','suppliers',
                           'milk_purchases','client_payments','supplier_payments',
                           'reminders_log']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy "signed-in users full access" on %I
                    for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;

revoke execute on function generate_daily_deliveries(date) from public, anon;
grant  execute on function generate_daily_deliveries(date) to authenticated;
grant  execute on function build_reminder_message(bigint, date) to authenticated;

-- =====================================================================
-- DAILY JOB (Supabase pg_cron). 02:00 UTC = 04:00 in Kigali.
-- If the extension is off, enable it in Dashboard > Database > Extensions.
-- =====================================================================
-- create extension if not exists pg_cron;
-- select cron.schedule('generate-daily-deliveries', '0 2 * * *',
--                      $$ select public.generate_daily_deliveries() $$);
