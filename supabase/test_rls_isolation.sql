-- ============================================================================
-- GarageFlow Multi-Tenant RLS Isolation Verification Script
-- Run in Supabase Dashboard -> SQL Editor -> New Query.
-- Wrapped in BEGIN ... ROLLBACK so ZERO real data is modified or left behind.
-- ============================================================================
begin;

do $$
declare
  user_a uuid := gen_random_uuid();
  user_b uuid := gen_random_uuid();
  ws_a uuid;
  ws_b uuid;
  c_count integer;
  v_count integer;
  j_count integer;
  p_count integer;
  i_count integer;
  w_count integer;
  prof_count integer;
begin
  -- Create two temporary test users in auth.users (triggers auto-provisioning!)
  insert into auth.users (id, email, raw_user_meta_data, aud, role)
  values
    (user_a, 'rls_test_a@example.invalid', '{"workshop_name":"Garage A"}', 'authenticated', 'authenticated'),
    (user_b, 'rls_test_b@example.invalid', '{"workshop_name":"Garage B"}', 'authenticated', 'authenticated');

  -- Look up auto-created workshops
  select id into ws_a from public.workshops where owner_id = user_a limit 1;
  select id into ws_b from public.workshops where owner_id = user_b limit 1;

  if ws_a is null or ws_b is null or ws_a = ws_b then
    raise exception 'FAIL: Each new user must receive a distinct workshop record.';
  end if;

  -- Act as authenticated User A and seed tenant A records
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', user_a::text, 'role', 'authenticated')::text, true);

  insert into public.customers (id, workshop_id, name, phone, address)
  values ('test_cust_a', ws_a, 'Customer A', '+91 90000 00001', 'Address A');

  insert into public.vehicles (id, workshop_id, customer_id, registration_number, brand, model, type)
  values ('test_veh_a', ws_a, 'test_cust_a', 'KA-01-AA-0001', 'Honda', 'Activa', 'Scooter');

  insert into public.repair_jobs (id, workshop_id, customer_id, vehicle_id, problem_description, repair_cost, expected_delivery_date, status)
  values ('TEST-JOB-A', ws_a, 'test_cust_a', 'test_veh_a', 'Service A', 1000, current_date, 'Received');

  insert into public.payments (id, workshop_id, job_id, total_repair_cost, advance_payment, additional_payment, remaining_balance, method, status, payment_date)
  values ('TEST-PAY-A', ws_a, 'TEST-JOB-A', 1000, 500, 0, 500, 'UPI', 'Partially Paid', current_date);

  insert into public.invoices (id, workshop_id, invoice_number, job_id, invoice_date, customer_name, customer_phone, vehicle_registration, vehicle_model, job_description, parts_charges, labour_charges, total_amount, advance_payment, balance_due)
  values ('test_inv_a', ws_a, 'TEST-INV-A', 'TEST-JOB-A', current_date, 'Customer A', '+91 90000 00001', 'KA-01-AA-0001', 'Honda Activa', 'Service A', 600, 400, 1000, 500, 500);

  -- Switch JWT to authenticated User B and verify ZERO visibility into Tenant A
  perform set_config('request.jwt.claims', json_build_object('sub', user_b::text, 'role', 'authenticated')::text, true);

  select count(*) into w_count from public.workshops where id = ws_a;
  select count(*) into prof_count from public.profiles where id = user_a;
  select count(*) into c_count from public.customers where workshop_id = ws_a;
  select count(*) into v_count from public.vehicles where workshop_id = ws_a;
  select count(*) into j_count from public.repair_jobs where workshop_id = ws_a;
  select count(*) into p_count from public.payments where workshop_id = ws_a;
  select count(*) into i_count from public.invoices where workshop_id = ws_a;

  if w_count + prof_count + c_count + v_count + j_count + p_count + i_count > 0 then
    raise exception 'FAIL: User B leaked Tenant A rows (w=%, prof=%, c=%, v=%, j=%, p=%, i=%)',
      w_count, prof_count, c_count, v_count, j_count, p_count, i_count;
  end if;

  -- Verify User B cannot UPDATE or DELETE Tenant A's customer
  update public.customers set name = 'HACKED' where workshop_id = ws_a;
  get diagnostics c_count = row_count;
  if c_count > 0 then
    raise exception 'FAIL: User B updated Tenant A customer!';
  end if;

  delete from public.customers where workshop_id = ws_a;
  get diagnostics c_count = row_count;
  if c_count > 0 then
    raise exception 'FAIL: User B deleted Tenant A customer!';
  end if;

  -- Verify User B cannot INSERT a customer into Tenant A's workshop_id
  begin
    insert into public.customers (id, workshop_id, name, phone, address)
    values ('evil_cust', ws_a, 'Evil', '+91 99999 99999', 'Nowhere');
    raise exception 'FAIL: User B inserted a customer into Tenant A!';
  exception
    when insufficient_privilege then
      null; -- Expected RLS rejection
  end;

  -- Reset role back to postgres for rollback reporting
  perform set_config('role', 'postgres', true);
  raise notice 'PASS: Full multi-tenant RLS isolation verified for User A (%) vs User B (%).', ws_a, ws_b;
end $$;

rollback;
