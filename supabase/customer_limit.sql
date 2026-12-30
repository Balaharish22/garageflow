-- ============================================================================
-- GarageFlow Free Plan Customer Limit (Server / Database Enforcement)
-- Run this additive script in Supabase Dashboard -> SQL Editor -> New Query.
-- Preserves all existing customers, auth settings, and RLS policies.
-- Safe to re-run multiple times.
-- ============================================================================

-- 1. Add plan column to public.workshops (defaults every existing & new garage to 'free')
alter table public.workshops
  add column if not exists plan text not null default 'free';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'workshops_plan_check'
      and conrelid = 'public.workshops'::regclass
  ) then
    alter table public.workshops
      add constraint workshops_plan_check
      check (plan in ('free', 'starter', 'pro'));
  end if;
end $$;

-- 2. Prevent authenticated/anonymous clients from spoofing or self-upgrading plan
create or replace function public.enforce_default_workshop_plan_on_insert()
returns trigger
language plpgsql
as $$
begin
  if coalesce(auth.role(), '') in ('authenticated', 'anon') then
    new.plan := 'free';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_workshops_default_plan on public.workshops;
create trigger trg_workshops_default_plan
  before insert on public.workshops
  for each row execute function public.enforce_default_workshop_plan_on_insert();

create or replace function public.prevent_workshop_plan_client_change()
returns trigger
language plpgsql
as $$
begin
  if new.plan is distinct from old.plan
     and coalesce(auth.role(), '') in ('authenticated', 'anon') then
    raise exception 'Workshop plan cannot be changed directly by the client.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_workshops_protect_plan on public.workshops;
create trigger trg_workshops_protect_plan
  before update on public.workshops
  for each row execute function public.prevent_workshop_plan_client_change();

-- 3. Enforce max 20 customers per Free-plan garage atomically on INSERT
--    - Counts strictly customers belonging to NEW.workshop_id
--    - Locks the workshop row FOR UPDATE to prevent concurrent race conditions
--    - Allows updates / upserts to existing customer rows (editing at 20/20 still works)
--    - Preserves any existing data without deleting records
create or replace function public.enforce_free_plan_customer_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  ws_plan text;
  current_count integer;
begin
  -- Permit updating an existing row in the same garage (e.g. ON CONFLICT DO UPDATE)
  if exists (
    select 1
    from public.customers c
    where c.workshop_id = new.workshop_id
      and c.id = new.id
  ) then
    return new;
  end if;

  -- Lock this garage row so concurrent inserts cannot bypass the limit
  select w.plan
    into ws_plan
  from public.workshops w
  where w.id = new.workshop_id
  for update;

  if ws_plan is null then
    raise exception 'Workshop not found.';
  end if;

  if lower(ws_plan) = 'free' then
    select count(*)
      into current_count
    from public.customers c
    where c.workshop_id = new.workshop_id;

    if current_count >= 20 then
      raise exception 'You have reached the 20 customer limit. Upgrade to Starter for unlimited customers.'
        using errcode = 'P0001';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_customers_free_plan_limit on public.customers;
create trigger trg_customers_free_plan_limit
  before insert on public.customers
  for each row execute function public.enforce_free_plan_customer_limit();
