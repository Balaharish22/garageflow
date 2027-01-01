-- ============================================================================
-- GarageFlow — Remove Customer Limit & Subscription Plan Restrictions
-- Safe, additive, and re-runnable.
-- Does NOT delete any tables, columns, user accounts, or customer records.
-- Does NOT modify or weaken any Row Level Security (RLS) policies.
-- ============================================================================

-- 1. Remove the 20-customer Free Plan limit trigger and function on customers
drop trigger if exists trg_customers_free_plan_limit on public.customers;
drop function if exists public.enforce_free_plan_customer_limit();

-- 2. Remove subscription plan lock/default triggers on workshops
drop trigger if exists trg_workshops_default_plan on public.workshops;
drop function if exists public.enforce_default_workshop_plan_on_insert();

drop trigger if exists trg_workshops_protect_plan on public.workshops;
drop function if exists public.prevent_workshop_plan_client_change();

-- 3. Remove the plan check constraint if it was previously added
--    (keeps any existing plan column untouched so no data or schema is destroyed)
alter table if exists public.workshops
  drop constraint if exists workshops_plan_check;
