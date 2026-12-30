-- ============================================================================
-- GarageFlow Multi-Tenant Schema & Row Level Security (RLS) for Supabase
-- Run this script in your Supabase Dashboard -> SQL Editor -> New Query
-- Free-tier compatible. Additive and safe to re-run (preserves all records).
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. Helper trigger for automatic updated_at timestamps
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 2. Workshops (Tenant / Garage table) & Workshop Members
-- ----------------------------------------------------------------------------
create table if not exists public.workshops (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null default 'My Garage',
  owner_name text not null default 'Workshop Owner',
  phone text not null default '',
  email text not null default '',
  address text not null default '',
  gst_number text not null default '',
  next_job_sequence integer not null default 1 check (next_job_sequence >= 1),
  next_payment_sequence integer not null default 1 check (next_payment_sequence >= 1),
  next_invoice_sequence integer not null default 1 check (next_invoice_sequence >= 1),
  plan text not null default 'free' check (plan in ('free', 'starter', 'pro')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Safely add plan column when upgrading an existing deployment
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

create index if not exists idx_workshops_owner_id on public.workshops(owner_id);

drop trigger if exists trg_workshops_updated_at on public.workshops;
create trigger trg_workshops_updated_at
  before update on public.workshops
  for each row execute function public.set_updated_at();

-- Prevent changing workshop ownership via normal UPDATE statements
create or replace function public.prevent_workshop_owner_change()
returns trigger
language plpgsql
as $$
begin
  if new.owner_id is distinct from old.owner_id then
    raise exception 'Workshop owner_id cannot be reassigned.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_workshops_protect_owner on public.workshops;
create trigger trg_workshops_protect_owner
  before update on public.workshops
  for each row execute function public.prevent_workshop_owner_change();

-- Prevent authenticated/anonymous clients from spoofing or self-upgrading plan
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

create table if not exists public.workshop_members (
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner', 'admin', 'staff')),
  created_at timestamptz not null default now(),
  primary key (workshop_id, user_id)
);

create index if not exists idx_workshop_members_user_id on public.workshop_members(user_id);

-- Automatically register the workshop owner in workshop_members on insert
create or replace function public.handle_new_workshop_owner()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.workshop_members (workshop_id, user_id, role)
  values (new.id, new.owner_id, 'owner')
  on conflict (workshop_id, user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists trg_workshop_add_owner on public.workshops;
create trigger trg_workshop_add_owner
  after insert on public.workshops
  for each row execute function public.handle_new_workshop_owner();

-- ----------------------------------------------------------------------------
-- 3. Profiles (1-to-1 with auth.users) & Auto-Provisioning Trigger
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  full_name text not null default '',
  default_workshop_id uuid references public.workshops(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_default_workshop_id on public.profiles(default_workshop_id);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Automatically provision a private workshop + owner membership + profile on every new signup
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  new_workshop_id uuid;
  initial_name text;
  initial_owner_name text;
begin
  initial_name := coalesce(nullif(trim(new.raw_user_meta_data ->> 'workshop_name'), ''), 'My Garage');
  initial_owner_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Workshop Owner'
  );

  select w.id into new_workshop_id
  from public.workshops w
  where w.owner_id = new.id
  order by w.created_at asc
  limit 1;

  if new_workshop_id is null then
    insert into public.workshops (owner_id, name, owner_name, email)
    values (new.id, initial_name, initial_owner_name, coalesce(new.email, ''))
    returning id into new_workshop_id;
  end if;

  insert into public.profiles (id, email, full_name, default_workshop_id)
  values (new.id, coalesce(new.email, ''), initial_owner_name, new_workshop_id)
  on conflict (id) do update
    set email = excluded.email,
        default_workshop_id = coalesce(public.profiles.default_workshop_id, excluded.default_workshop_id);

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- Safely backfill profiles for any existing auth users (never modifies or deletes records)
insert into public.profiles (id, email, full_name, default_workshop_id)
select
  u.id,
  coalesce(u.email, ''),
  coalesce(nullif(split_part(coalesce(u.email, ''), '@', 1), ''), 'Workshop Owner'),
  (select w.id from public.workshops w where w.owner_id = u.id order by w.created_at asc limit 1)
from auth.users u
on conflict (id) do nothing;

-- Security definer membership helpers (avoids recursive RLS lookups)
create or replace function public.is_workshop_member(target_workshop_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and exists (
    select 1
    from public.workshop_members wm
    where wm.workshop_id = target_workshop_id
      and wm.user_id = auth.uid()
  );
$$;

create or replace function public.is_workshop_owner(target_workshop_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and exists (
    select 1
    from public.workshops w
    where w.id = target_workshop_id
      and w.owner_id = auth.uid()
  );
$$;

-- ----------------------------------------------------------------------------
-- 4. Customers
-- ----------------------------------------------------------------------------
create table if not exists public.customers (
  id text not null,
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  name text not null,
  phone text not null,
  address text not null default '',
  created_at date not null default current_date,
  updated_at timestamptz not null default now(),
  primary key (workshop_id, id)
);

create index if not exists idx_customers_workshop_id on public.customers(workshop_id);

drop trigger if exists trg_customers_updated_at on public.customers;
create trigger trg_customers_updated_at
  before update on public.customers
  for each row execute function public.set_updated_at();

-- Enforce Free Plan maximum of 20 customers per garage atomically on INSERT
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
  -- Permit updating an existing customer in the same garage (e.g. ON CONFLICT DO UPDATE)
  if exists (
    select 1
    from public.customers c
    where c.workshop_id = new.workshop_id
      and c.id = new.id
  ) then
    return new;
  end if;

  -- Lock the garage row so concurrent inserts cannot bypass the 20-customer quota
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

-- ----------------------------------------------------------------------------
-- 5. Vehicles
-- ----------------------------------------------------------------------------
create table if not exists public.vehicles (
  id text not null,
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  customer_id text not null,
  registration_number text not null,
  brand text not null,
  model text not null,
  type text not null default 'Commuter' check (type in ('Commuter', 'Scooter', 'Cruiser', 'Sports', 'Electric')),
  year integer check (year is null or (year >= 1970 and year <= 2100)),
  created_at date not null default current_date,
  updated_at timestamptz not null default now(),
  primary key (workshop_id, id),
  foreign key (workshop_id, customer_id) references public.customers(workshop_id, id) on delete cascade
);

create index if not exists idx_vehicles_workshop_id on public.vehicles(workshop_id);
create index if not exists idx_vehicles_customer_id on public.vehicles(workshop_id, customer_id);

drop trigger if exists trg_vehicles_updated_at on public.vehicles;
create trigger trg_vehicles_updated_at
  before update on public.vehicles
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 6. Repair Jobs
-- ----------------------------------------------------------------------------
create table if not exists public.repair_jobs (
  id text not null,
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  customer_id text not null,
  vehicle_id text not null,
  problem_description text not null,
  repair_cost numeric(12, 2) not null default 0 check (repair_cost >= 0),
  expected_delivery_date date not null default current_date,
  status text not null default 'Received' check (status in ('Received', 'Inspection', 'Waiting for Parts', 'Repairing', 'Completed', 'Delivered')),
  notes text not null default '',
  created_at date not null default current_date,
  updated_at timestamptz not null default now(),
  primary key (workshop_id, id),
  foreign key (workshop_id, customer_id) references public.customers(workshop_id, id) on delete cascade,
  foreign key (workshop_id, vehicle_id) references public.vehicles(workshop_id, id) on delete cascade
);

create index if not exists idx_repair_jobs_workshop_id on public.repair_jobs(workshop_id);
create index if not exists idx_repair_jobs_status on public.repair_jobs(workshop_id, status);
create index if not exists idx_repair_jobs_created_at on public.repair_jobs(workshop_id, created_at desc);
create index if not exists idx_repair_jobs_customer_date on public.repair_jobs(workshop_id, customer_id, created_at desc);

drop trigger if exists trg_repair_jobs_updated_at on public.repair_jobs;
create trigger trg_repair_jobs_updated_at
  before update on public.repair_jobs
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 7. Payments
-- ----------------------------------------------------------------------------
create table if not exists public.payments (
  id text not null,
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  job_id text not null,
  total_repair_cost numeric(12, 2) not null default 0 check (total_repair_cost >= 0),
  advance_payment numeric(12, 2) not null default 0 check (advance_payment >= 0),
  additional_payment numeric(12, 2) not null default 0 check (additional_payment >= 0),
  remaining_balance numeric(12, 2) not null default 0 check (remaining_balance >= 0),
  method text not null default 'UPI' check (method in ('Cash', 'UPI', 'Card')),
  status text not null default 'Unpaid' check (status in ('Paid', 'Partially Paid', 'Unpaid')),
  payment_date date not null default current_date,
  notes text not null default '',
  updated_at timestamptz not null default now(),
  primary key (workshop_id, id),
  foreign key (workshop_id, job_id) references public.repair_jobs(workshop_id, id) on delete cascade
);

create index if not exists idx_payments_workshop_id on public.payments(workshop_id);
create index if not exists idx_payments_job_id on public.payments(workshop_id, job_id);

drop trigger if exists trg_payments_updated_at on public.payments;
create trigger trg_payments_updated_at
  before update on public.payments
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 8. Invoices
-- ----------------------------------------------------------------------------
create table if not exists public.invoices (
  id text not null,
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  invoice_number text not null,
  job_id text not null default '',
  invoice_date date not null default current_date,
  customer_name text not null,
  customer_phone text not null default '',
  vehicle_registration text not null,
  vehicle_model text not null default '',
  job_description text not null,
  parts_charges numeric(12, 2) not null default 0 check (parts_charges >= 0),
  labour_charges numeric(12, 2) not null default 0 check (labour_charges >= 0),
  total_amount numeric(12, 2) not null default 0 check (total_amount >= 0),
  advance_payment numeric(12, 2) not null default 0 check (advance_payment >= 0),
  balance_due numeric(12, 2) not null default 0 check (balance_due >= 0),
  notes text not null default '',
  updated_at timestamptz not null default now(),
  primary key (workshop_id, id),
  unique (workshop_id, invoice_number)
);

create index if not exists idx_invoices_workshop_id on public.invoices(workshop_id);
create index if not exists idx_invoices_date on public.invoices(workshop_id, invoice_date desc);

drop trigger if exists trg_invoices_updated_at on public.invoices;
create trigger trg_invoices_updated_at
  before update on public.invoices
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 9. Row Level Security (RLS) Policies — Strict Multi-Tenant Isolation
-- ----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.workshops enable row level security;
alter table public.workshop_members enable row level security;
alter table public.customers enable row level security;
alter table public.vehicles enable row level security;
alter table public.repair_jobs enable row level security;
alter table public.payments enable row level security;
alter table public.invoices enable row level security;

-- Profiles policies (strictly own row only)
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select to authenticated
  using (id = auth.uid());

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated
  with check (id = auth.uid());

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- Workshops policies
drop policy if exists "workshops_select_member" on public.workshops;
create policy "workshops_select_member" on public.workshops
  for select to authenticated
  using (owner_id = auth.uid() or public.is_workshop_member(id));

drop policy if exists "workshops_insert_owner" on public.workshops;
create policy "workshops_insert_owner" on public.workshops
  for insert to authenticated
  with check (owner_id = auth.uid());

drop policy if exists "workshops_update_member" on public.workshops;
create policy "workshops_update_member" on public.workshops
  for update to authenticated
  using (owner_id = auth.uid() or public.is_workshop_member(id))
  with check (owner_id = auth.uid() or public.is_workshop_member(id));

drop policy if exists "workshops_delete_owner" on public.workshops;
create policy "workshops_delete_owner" on public.workshops
  for delete to authenticated
  using (owner_id = auth.uid());

-- Workshop members policies
drop policy if exists "workshop_members_select_member" on public.workshop_members;
create policy "workshop_members_select_member" on public.workshop_members
  for select to authenticated
  using (user_id = auth.uid() or public.is_workshop_member(workshop_id));

drop policy if exists "workshop_members_insert_owner" on public.workshop_members;
create policy "workshop_members_insert_owner" on public.workshop_members
  for insert to authenticated
  with check (public.is_workshop_owner(workshop_id));

drop policy if exists "workshop_members_delete_owner" on public.workshop_members;
create policy "workshop_members_delete_owner" on public.workshop_members
  for delete to authenticated
  using (public.is_workshop_owner(workshop_id) or user_id = auth.uid());

-- Customers policies
drop policy if exists "customers_select_member" on public.customers;
create policy "customers_select_member" on public.customers
  for select to authenticated
  using (public.is_workshop_member(workshop_id));

drop policy if exists "customers_insert_member" on public.customers;
create policy "customers_insert_member" on public.customers
  for insert to authenticated
  with check (public.is_workshop_member(workshop_id));

drop policy if exists "customers_update_member" on public.customers;
create policy "customers_update_member" on public.customers
  for update to authenticated
  using (public.is_workshop_member(workshop_id))
  with check (public.is_workshop_member(workshop_id));

drop policy if exists "customers_delete_member" on public.customers;
create policy "customers_delete_member" on public.customers
  for delete to authenticated
  using (public.is_workshop_member(workshop_id));

-- Vehicles policies
drop policy if exists "vehicles_select_member" on public.vehicles;
create policy "vehicles_select_member" on public.vehicles
  for select to authenticated
  using (public.is_workshop_member(workshop_id));

drop policy if exists "vehicles_insert_member" on public.vehicles;
create policy "vehicles_insert_member" on public.vehicles
  for insert to authenticated
  with check (public.is_workshop_member(workshop_id));

drop policy if exists "vehicles_update_member" on public.vehicles;
create policy "vehicles_update_member" on public.vehicles
  for update to authenticated
  using (public.is_workshop_member(workshop_id))
  with check (public.is_workshop_member(workshop_id));

drop policy if exists "vehicles_delete_member" on public.vehicles;
create policy "vehicles_delete_member" on public.vehicles
  for delete to authenticated
  using (public.is_workshop_member(workshop_id));

-- Repair jobs policies
drop policy if exists "repair_jobs_select_member" on public.repair_jobs;
create policy "repair_jobs_select_member" on public.repair_jobs
  for select to authenticated
  using (public.is_workshop_member(workshop_id));

drop policy if exists "repair_jobs_insert_member" on public.repair_jobs;
create policy "repair_jobs_insert_member" on public.repair_jobs
  for insert to authenticated
  with check (public.is_workshop_member(workshop_id));

drop policy if exists "repair_jobs_update_member" on public.repair_jobs;
create policy "repair_jobs_update_member" on public.repair_jobs
  for update to authenticated
  using (public.is_workshop_member(workshop_id))
  with check (public.is_workshop_member(workshop_id));

drop policy if exists "repair_jobs_delete_member" on public.repair_jobs;
create policy "repair_jobs_delete_member" on public.repair_jobs
  for delete to authenticated
  using (public.is_workshop_member(workshop_id));

-- Payments policies
drop policy if exists "payments_select_member" on public.payments;
create policy "payments_select_member" on public.payments
  for select to authenticated
  using (public.is_workshop_member(workshop_id));

drop policy if exists "payments_insert_member" on public.payments;
create policy "payments_insert_member" on public.payments
  for insert to authenticated
  with check (public.is_workshop_member(workshop_id));

drop policy if exists "payments_update_member" on public.payments;
create policy "payments_update_member" on public.payments
  for update to authenticated
  using (public.is_workshop_member(workshop_id))
  with check (public.is_workshop_member(workshop_id));

drop policy if exists "payments_delete_member" on public.payments;
create policy "payments_delete_member" on public.payments
  for delete to authenticated
  using (public.is_workshop_member(workshop_id));

-- Invoices policies
drop policy if exists "invoices_select_member" on public.invoices;
create policy "invoices_select_member" on public.invoices
  for select to authenticated
  using (public.is_workshop_member(workshop_id));

drop policy if exists "invoices_insert_member" on public.invoices;
create policy "invoices_insert_member" on public.invoices
  for insert to authenticated
  with check (public.is_workshop_member(workshop_id));

drop policy if exists "invoices_update_member" on public.invoices;
create policy "invoices_update_member" on public.invoices
  for update to authenticated
  using (public.is_workshop_member(workshop_id))
  with check (public.is_workshop_member(workshop_id));

drop policy if exists "invoices_delete_member" on public.invoices;
create policy "invoices_delete_member" on public.invoices
  for delete to authenticated
  using (public.is_workshop_member(workshop_id));

-- Explicit table grants for authenticated role only (anon stays completely blocked)
revoke all on public.profiles, public.workshops, public.workshop_members, public.customers, public.vehicles, public.repair_jobs, public.payments, public.invoices from anon;
grant select, insert, update, delete on public.profiles, public.workshops, public.workshop_members, public.customers, public.vehicles, public.repair_jobs, public.payments, public.invoices to authenticated;
