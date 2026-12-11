-- New profiles default to Philippine pesos.
-- This file was not executed against a database in this workspace.
-- Apply it after 20261209160000_shares_and_salary.sql.
-- Existing profiles keep the currency already stored.

alter table public.profiles alter column currency set default 'PHP';
