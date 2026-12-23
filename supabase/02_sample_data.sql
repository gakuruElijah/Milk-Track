-- =====================================================================
-- MilkTrack SAMPLE data (for testing the screens). Delete before real use.
-- Run after 01_schema.sql. Fully consistent: sales, purchases, bills and
-- supplier balances all calculate from these rows.
-- =====================================================================

update settings set shop_name = 'Ntambara''s Milk Shop', owner_phone = '+250 788 104 220' where id = 1;

insert into areas (name) values
  ('Kicukiro · Niboye'), ('Kicukiro · Kagarama'), ('Kimironko · Bibare'),
  ('Kimironko · Zindiro'), ('Remera · Gisimenti'), ('Remera · Rukiri');

insert into suppliers (full_name, phone, farm_name) values
  ('Niyonkuru Emmanuel', '+250 788 210 445', 'Rwamagana Farm'),
  ('Mukasine Beatrice',  '+250 788 330 120', 'Kayonza Farm'),
  ('Mugisha Bosco',      '+250 788 450 981', 'Nyagatare Farm');

-- 4 named clients (first names of the last three are placeholders) + 37 generated ones
insert into clients (full_name, phone, area_id, litres_per_day, start_date, status) values
  ('Mukamana Claudine',  '+250 788 412 390', 1, 2.0, '2026-10-15', 'active'),
  ('Uwase Marie Claire', '+250 788 551 204', 3, 1.5, '2026-10-15', 'active'),
  ('Habimana Jean',      '+250 788 663 718', 5, 3.0, '2026-10-15', 'active'),
  ('Ndayisaba Eric',     '+250 788 774 092', 2, 2.0, '2026-10-15', 'active'),
  ('Bizimana Alice',     '+250 788 885 330', 4, 1.0, '2026-10-15', 'paused');

insert into clients (full_name, phone, area_id, litres_per_day, start_date, status)
select 'Sample client ' || lpad(n::text, 2, '0'),
       '+250 788 000 ' || lpad(n::text, 3, '0'),
       ((n - 1) % 6) + 1, 2.0, '2026-10-15', 'active'
from generate_series(1, 37) n;

-- Deliveries Nov 1 -> Dec 14: delivered until Dec 13, today (Dec 14) pending.
insert into deliveries (client_id, delivery_date, litres, status)
select c.id, d::date, c.litres_per_day,
       case when d::date < date '2026-12-14' then 'delivered'::delivery_status
            else 'pending'::delivery_status end
from clients c
cross join generate_series(date '2026-11-01', date '2026-12-14', interval '1 day') d
where c.status = 'active' and c.start_date <= d::date;

-- Mukamana missed Dec 8 (not billed)
update deliveries set status = 'missed'
where delivery_date = '2026-12-08'
  and client_id = (select id from clients where full_name = 'Mukamana Claudine');

-- Supplier purchases Nov 1 -> Dec 14 at 400 RWF/L
insert into milk_purchases (supplier_id, purchase_date, litres, price_per_litre)
select s.id, d::date,
       case s.full_name when 'Niyonkuru Emmanuel' then 50
                        when 'Mukasine Beatrice'  then 25 else 15 end,
       400
from suppliers s
cross join generate_series(date '2026-11-01', date '2026-12-14', interval '1 day') d;

-- November client payments: Habimana paid in full, Ndayisaba paid in full,
-- Mukamana partial, Uwase unpaid, sample clients unpaid.
insert into client_payments (client_id, bill_month, amount, paid_on, method)
select id, '2026-11-01', 45000, '2026-12-02', 'mobile_money' from clients where full_name = 'Habimana Jean';
insert into client_payments (client_id, bill_month, amount, paid_on, method)
select id, '2026-11-01', 30000, '2026-12-03', 'cash' from clients where full_name = 'Ndayisaba Eric';
insert into client_payments (client_id, bill_month, amount, paid_on, method)
select id, '2026-11-01', 20000, '2026-12-05', 'mobile_money' from clients where full_name = 'Mukamana Claudine';

-- Supplier payments
insert into supplier_payments (supplier_id, amount, paid_on, method)
select id, 700000, '2026-12-05', 'mobile_money' from suppliers where full_name = 'Niyonkuru Emmanuel';
insert into supplier_payments (supplier_id, amount, paid_on, method)
select id, 300000, '2026-12-05', 'mobile_money' from suppliers where full_name = 'Mukasine Beatrice';
insert into supplier_payments (supplier_id, amount, paid_on, method)
select id, 200000, '2026-12-05', 'cash' from suppliers where full_name = 'Mugisha Bosco';
