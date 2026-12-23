-- Grant table, sequence, and view privileges to authenticated users.
-- RLS policies in 01_schema.sql already allow authenticated users full access,
-- but PostgreSQL also requires explicit GRANT privileges when default public
-- privileges are restricted.

grant usage on schema public to authenticated;

grant select, insert, update, delete on
  public.settings,
  public.areas,
  public.clients,
  public.deliveries,
  public.suppliers,
  public.milk_purchases,
  public.client_payments,
  public.supplier_payments,
  public.reminders_log
to authenticated;

grant usage, select on all sequences in schema public to authenticated;

grant select on
  public.v_client_monthly_bills,
  public.v_supplier_balances,
  public.v_supplier_monthly,
  public.v_daily_milk_balance,
  public.v_monthly_profit,
  public.v_today_deliveries
to authenticated;
