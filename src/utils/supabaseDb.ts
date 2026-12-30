import {
  CUSTOMER_LIMIT_ERROR_MESSAGE,
  Customer,
  FREE_PLAN_CUSTOMER_LIMIT,
  GarageStoreData,
  InvoiceRecord,
  PaymentMethod,
  PaymentRecord,
  PaymentStatus,
  RepairJob,
  RepairStatus,
  Vehicle,
  VehicleType,
  WorkshopDetails,
  WorkshopPlan,
} from '../types';
import { derivePaymentStatus, getTodayISO } from './format';
import { isSupabaseConfigured, supabase } from './supabase';

export interface SupabaseWorkshopRow {
  id: string;
  owner_id: string;
  name: string;
  owner_name: string;
  phone: string;
  email: string;
  address: string;
  gst_number: string;
  next_job_sequence: number;
  next_payment_sequence: number;
  next_invoice_sequence: number;
  plan?: WorkshopPlan;
}

export type CloudTableName =
  | 'workshops'
  | 'workshop_members'
  | 'customers'
  | 'vehicles'
  | 'repair_jobs'
  | 'payments'
  | 'invoices';

export interface TableDiagnostic {
  table: CloudTableName;
  status: 'ok' | 'missing' | 'rls_denied' | 'error';
  message?: string;
}

export interface CloudDiagnostics {
  configured: boolean;
  authenticated: boolean;
  userEmail: string | null;
  tables: TableDiagnostic[];
  allTablesReady: boolean;
}

export const REQUIRED_TABLES: CloudTableName[] = [
  'workshops',
  'workshop_members',
  'customers',
  'vehicles',
  'repair_jobs',
  'payments',
  'invoices',
];

export class SchemaMissingError extends Error {
  missingTables: CloudTableName[];
  constructor(missingTables: CloudTableName[] = ['workshops']) {
    super(
      `Database tables not found in Supabase (${missingTables.join(', ')}). Run supabase/schema.sql in your Supabase SQL Editor.`
    );
    this.name = 'SchemaMissingError';
    this.missingTables = missingTables;
  }
}

export class CloudSyncError extends Error {
  code?: string;
  constructor(message: string, code?: string) {
    super(message);
    this.name = 'CloudSyncError';
    this.code = code;
  }
}

export class CustomerLimitError extends Error {
  constructor(message = CUSTOMER_LIMIT_ERROR_MESSAGE) {
    super(message);
    this.name = 'CustomerLimitError';
  }
}

function isCustomerLimitError(
  error: { code?: string; message?: string } | null
): boolean {
  if (!error) return false;
  const msg = (error.message || '').toLowerCase();
  return msg.includes('20 customer limit');
}

function isMissingColumnError(
  error: { code?: string; message?: string } | null,
  columnName: string
): boolean {
  if (!error) return false;
  if (error.code === '42703' || error.code === 'PGRST204') return true;
  const msg = (error.message || '').toLowerCase();
  return msg.includes(columnName.toLowerCase()) && msg.includes('column');
}

function isSchemaMissingError(
  error: { code?: string; message?: string } | null
): boolean {
  if (!error) return false;
  if (error.code === '42P01' || error.code === 'PGRST205') return true;
  const msg = (error.message || '').toLowerCase();
  return (
    msg.includes('could not find the table') ||
    msg.includes('schema cache') ||
    (msg.includes('relation') && msg.includes('does not exist'))
  );
}

function isRlsOrPermissionError(
  error: { code?: string; message?: string } | null
): boolean {
  if (!error) return false;
  if (error.code === '42501') return true;
  const msg = (error.message || '').toLowerCase();
  return (
    msg.includes('row-level security') ||
    msg.includes('permission denied') ||
    msg.includes('jwt')
  );
}

function formatSupabaseError(
  error: { code?: string; message?: string },
  context: string
): Error {
  if (isCustomerLimitError(error)) {
    return new CustomerLimitError(CUSTOMER_LIMIT_ERROR_MESSAGE);
  }
  if (isSchemaMissingError(error)) {
    return new SchemaMissingError();
  }
  if (isRlsOrPermissionError(error)) {
    return new CloudSyncError(
      `${context}: Access blocked by Row Level Security. Please sign in again or verify supabase/schema.sql policies.`,
      error.code
    );
  }
  return new CloudSyncError(`${context}: ${error.message || 'Unknown database error'}`, error.code);
}

function safeDate(val: string | undefined | null): string {
  if (val && /^\d{4}-\d{2}-\d{2}$/.test(val.trim())) {
    return val.trim();
  }
  return getTodayISO();
}

function requireClient() {
  if (!supabase || !isSupabaseConfigured) {
    throw new CloudSyncError(
      'Supabase is not configured. Check VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.'
    );
  }
  return supabase;
}

function requireWorkshopId(workshopId: string | null | undefined): string {
  const cleaned = (workshopId || '').trim();
  if (!cleaned) {
    throw new CloudSyncError(
      'No authenticated garage (workshop_id) is active. Please sign in again.'
    );
  }
  return cleaned;
}

function requireUserId(userId: string | null | undefined): string {
  const cleaned = (userId || '').trim();
  if (!cleaned) {
    throw new CloudSyncError(
      'No authenticated user session found. Please sign in again.'
    );
  }
  return cleaned;
}

// --- Live Database & Auth Diagnostic Check ---

export async function diagnoseCloudConnection(): Promise<CloudDiagnostics> {
  if (!supabase || !isSupabaseConfigured) {
    return {
      configured: false,
      authenticated: false,
      userEmail: null,
      tables: REQUIRED_TABLES.map((table) => ({
        table,
        status: 'error',
        message: 'Supabase not configured',
      })),
      allTablesReady: false,
    };
  }

  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  const user = sessionError ? null : sessionData.session?.user ?? null;

  const tables = await Promise.all(
    REQUIRED_TABLES.map(async (table): Promise<TableDiagnostic> => {
      try {
        const { error } = await supabase!
          .from(table)
          .select('*', { count: 'exact', head: true })
          .limit(1);

        if (!error) {
          return { table, status: 'ok' };
        }
        if (isSchemaMissingError(error)) {
          return {
            table,
            status: 'missing',
            message: 'Table does not exist in public schema',
          };
        }
        if (isRlsOrPermissionError(error)) {
          // If unauthenticated and table returns permission denied, the table EXISTS and RLS is protecting it!
          return {
            table,
            status: user ? 'rls_denied' : 'ok',
            message: user
              ? error.message
              : 'Protected by RLS (sign in required)',
          };
        }
        return {
          table,
          status: 'error',
          message: error.message,
        };
      } catch (err) {
        return {
          table,
          status: 'error',
          message: err instanceof Error ? err.message : 'Network error',
        };
      }
    })
  );

  return {
    configured: true,
    authenticated: Boolean(user),
    userEmail: user?.email ?? null,
    tables,
    allTablesReady: tables.every((t) => t.status === 'ok'),
  };
}

// --- Row mappers (snake_case DB <-> camelCase UI) ---

function mapCustomerFromDb(row: Record<string, unknown>): Customer {
  return {
    id: String(row.id),
    name: String(row.name || ''),
    phone: String(row.phone || ''),
    address: String(row.address || ''),
    createdAt: String(row.created_at || ''),
  };
}

function mapVehicleFromDb(row: Record<string, unknown>): Vehicle {
  return {
    id: String(row.id),
    customerId: String(row.customer_id),
    registrationNumber: String(row.registration_number || ''),
    brand: String(row.brand || ''),
    model: String(row.model || ''),
    type: String(row.type || 'Commuter') as VehicleType,
    year:
      row.year === null || row.year === undefined ? undefined : Number(row.year),
    createdAt: String(row.created_at || ''),
  };
}

function mapJobFromDb(row: Record<string, unknown>): RepairJob {
  return {
    id: String(row.id),
    customerId: String(row.customer_id),
    vehicleId: String(row.vehicle_id),
    problemDescription: String(row.problem_description || ''),
    repairCost: Number(row.repair_cost) || 0,
    expectedDeliveryDate: String(row.expected_delivery_date || ''),
    status: String(row.status || 'Received') as RepairStatus,
    notes: String(row.notes || ''),
    createdAt: String(row.created_at || ''),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

function mapPaymentFromDb(row: Record<string, unknown>): PaymentRecord {
  return {
    id: String(row.id),
    jobId: String(row.job_id),
    totalRepairCost: Number(row.total_repair_cost) || 0,
    advancePayment: Number(row.advance_payment) || 0,
    additionalPayment: Number(row.additional_payment) || 0,
    remainingBalance: Number(row.remaining_balance) || 0,
    method: String(row.method || 'UPI') as PaymentMethod,
    status: String(row.status || 'Unpaid') as PaymentStatus,
    paymentDate: String(row.payment_date || ''),
    notes: String(row.notes || ''),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

function mapInvoiceFromDb(row: Record<string, unknown>): InvoiceRecord {
  return {
    id: String(row.id),
    invoiceNumber: String(row.invoice_number || ''),
    jobId: String(row.job_id || ''),
    invoiceDate: String(row.invoice_date || ''),
    customerName: String(row.customer_name || ''),
    customerPhone: String(row.customer_phone || ''),
    vehicleRegistration: String(row.vehicle_registration || ''),
    vehicleModel: String(row.vehicle_model || ''),
    jobDescription: String(row.job_description || ''),
    partsCharges: Number(row.parts_charges) || 0,
    labourCharges: Number(row.labour_charges) || 0,
    totalAmount: Number(row.total_amount) || 0,
    advancePayment: Number(row.advance_payment) || 0,
    balanceDue: Number(row.balance_due) || 0,
    notes: String(row.notes || ''),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

// --- Workshop Tenant Lifecycle & Profile ---

export interface NewWorkshopMeta {
  workshopName?: string;
  fullName?: string;
}

/**
 * Ensures the authenticated user has a row in public.profiles linked to their workshop.
 * Gracefully skips if the optional profiles table has not yet been created via supabase/schema.sql.
 */
export async function ensureUserProfile(
  userId: string,
  userEmail: string,
  fullName: string,
  workshopId: string
): Promise<void> {
  const client = requireClient();
  const uid = requireUserId(userId);
  const wid = requireWorkshopId(workshopId);

  const { error } = await client.from('profiles').upsert(
    {
      id: uid,
      email: userEmail || '',
      full_name: fullName || userEmail.split('@')[0] || 'Workshop Owner',
      default_workshop_id: wid,
    },
    { onConflict: 'id' }
  );

  if (error && !isSchemaMissingError(error)) {
    // Non-fatal if profiles policy hasn't been applied yet; never blocks workshop load
    return;
  }
}

export async function getOrCreateWorkshop(
  userId: string,
  userEmail: string,
  meta?: NewWorkshopMeta
): Promise<SupabaseWorkshopRow> {
  const client = requireClient();
  const uid = requireUserId(userId);
  const cleanEmail = (userEmail || '').trim();
  const fallbackOwnerName =
    meta?.fullName?.trim() || cleanEmail.split('@')[0] || 'Workshop Owner';

  // 1. Look up explicit membership for this authenticated user only
  const { data: membershipRows, error: memberError } = await client
    .from('workshop_members')
    .select('workshop_id')
    .eq('user_id', uid)
    .order('created_at', { ascending: true })
    .limit(1);

  if (memberError) {
    throw formatSupabaseError(memberError, 'Load workshop membership failed');
  }

  if (membershipRows && membershipRows.length > 0 && membershipRows[0].workshop_id) {
    const memberWorkshopId = String(membershipRows[0].workshop_id);
    const { data: memberWs, error: wsByIdErr } = await client
      .from('workshops')
      .select('*')
      .eq('id', memberWorkshopId)
      .maybeSingle();

    if (wsByIdErr) {
      throw formatSupabaseError(wsByIdErr, 'Load workshop failed');
    }

    if (memberWs) {
      const wsRow = memberWs as SupabaseWorkshopRow;
      await ensureUserProfile(uid, cleanEmail, wsRow.owner_name || fallbackOwnerName, wsRow.id);
      return wsRow;
    }
  }

  // 2. Fallback: look up a workshop explicitly owned by this authenticated user
  const { data: ownedList, error: ownedError } = await client
    .from('workshops')
    .select('*')
    .eq('owner_id', uid)
    .order('created_at', { ascending: true })
    .limit(1);

  if (ownedError) {
    throw formatSupabaseError(ownedError, 'Load workshop failed');
  }

  if (ownedList && ownedList.length > 0) {
    const wsRow = ownedList[0] as SupabaseWorkshopRow;
    // Ensure owner membership exists (trigger normally inserts this on workshop creation)
    await client
      .from('workshop_members')
      .upsert(
        { workshop_id: wsRow.id, user_id: uid, role: 'owner' },
        { onConflict: 'workshop_id,user_id', ignoreDuplicates: true }
      );
    await ensureUserProfile(uid, cleanEmail, wsRow.owner_name || fallbackOwnerName, wsRow.id);
    return wsRow;
  }

  // 3. Provision a brand-new, clean, empty workshop strictly owned by this user
  const { data: created, error: insertError } = await client
    .from('workshops')
    .insert({
      owner_id: uid,
      name: meta?.workshopName?.trim() || 'My Garage',
      owner_name: fallbackOwnerName,
      phone: '',
      email: cleanEmail,
      address: '',
      gst_number: '',
      next_job_sequence: 1,
      next_payment_sequence: 1,
      next_invoice_sequence: 1,
    })
    .select('*')
    .single();

  if (insertError) {
    throw formatSupabaseError(insertError, 'Create workshop failed');
  }

  const createdRow = created as SupabaseWorkshopRow;
  if (createdRow.owner_id !== uid) {
    throw new CloudSyncError('Workshop ownership verification failed.');
  }

  // Ensure owner membership row exists even if DB trigger wasn't re-run
  await client
    .from('workshop_members')
    .upsert(
      { workshop_id: createdRow.id, user_id: uid, role: 'owner' },
      { onConflict: 'workshop_id,user_id', ignoreDuplicates: true }
    );
  await ensureUserProfile(uid, cleanEmail, createdRow.owner_name || fallbackOwnerName, createdRow.id);

  return createdRow;
}

export async function fetchWorkspaceData(
  workshop: SupabaseWorkshopRow
): Promise<GarageStoreData> {
  const client = requireClient();
  const wid = requireWorkshopId(workshop.id);

  const [custRes, vehRes, jobRes, payRes, invRes] = await Promise.all([
    client
      .from('customers')
      .select('*')
      .eq('workshop_id', wid)
      .order('created_at', { ascending: false }),
    client
      .from('vehicles')
      .select('*')
      .eq('workshop_id', wid)
      .order('created_at', { ascending: false }),
    client
      .from('repair_jobs')
      .select('*')
      .eq('workshop_id', wid)
      .order('created_at', { ascending: false }),
    client
      .from('payments')
      .select('*')
      .eq('workshop_id', wid)
      .order('payment_date', { ascending: false }),
    client
      .from('invoices')
      .select('*')
      .eq('workshop_id', wid)
      .order('invoice_date', { ascending: false }),
  ]);

  const firstError =
    custRes.error || vehRes.error || jobRes.error || payRes.error || invRes.error;
  if (firstError) {
    throw formatSupabaseError(firstError, 'Fetch workspace data failed');
  }

  const sameTenant = (row: Record<string, unknown>) =>
    String(row.workshop_id || '') === wid;

  return {
    workshopName: workshop.name,
    ownerName: workshop.owner_name,
    workshopPhone: workshop.phone,
    workshopEmail: workshop.email,
    workshopAddress: workshop.address,
    workshopGst: workshop.gst_number,
    nextJobSequence: workshop.next_job_sequence,
    nextPaymentSequence: workshop.next_payment_sequence,
    nextInvoiceSequence: workshop.next_invoice_sequence,
    customers: (custRes.data || []).filter(sameTenant).map(mapCustomerFromDb),
    vehicles: (vehRes.data || []).filter(sameTenant).map(mapVehicleFromDb),
    jobs: (jobRes.data || []).filter(sameTenant).map(mapJobFromDb),
    payments: (payRes.data || []).filter(sameTenant).map(mapPaymentFromDb),
    invoices: (invRes.data || []).filter(sameTenant).map(mapInvoiceFromDb),
  };
}

// --- Full Local-to-Cloud Migration (Preserves existing records in FK order) ---

export interface UploadSummary {
  customers: number;
  vehicles: number;
  jobs: number;
  payments: number;
  invoices: number;
}

export async function uploadWorkspaceToSupabase(
  workshopId: string,
  data: GarageStoreData
): Promise<UploadSummary> {
  const client = requireClient();
  const wid = requireWorkshopId(workshopId);

  const validCustomerIds = new Set(data.customers.map((c) => c.id));
  const validVehicles = data.vehicles.filter((v) =>
    validCustomerIds.has(v.customerId)
  );
  const validVehicleIds = new Set(validVehicles.map((v) => v.id));
  const validJobs = data.jobs.filter(
    (j) => validCustomerIds.has(j.customerId) && validVehicleIds.has(j.vehicleId)
  );
  const validJobIds = new Set(validJobs.map((j) => j.id));
  const validPayments = data.payments.filter((p) => validJobIds.has(p.jobId));

  // Ensure invoice numbers are unique before bulk upsert
  const seenInvoiceNums = new Set<string>();
  const validInvoices = data.invoices.map((inv) => {
    let num = inv.invoiceNumber;
    if (seenInvoiceNums.has(num)) {
      num = `${num}-${inv.id.slice(-3).toUpperCase()}`;
    }
    seenInvoiceNums.add(num);
    return { ...inv, invoiceNumber: num };
  });

  if (data.customers.length > 0) {
    const { error } = await client.from('customers').upsert(
      data.customers.map((c) => ({
        id: c.id,
        workshop_id: wid,
        name: c.name,
        phone: c.phone,
        address: c.address || '',
        created_at: safeDate(c.createdAt),
      })),
      { onConflict: 'workshop_id,id' }
    );
    if (error) throw formatSupabaseError(error, 'Customers sync failed');
  }

  if (validVehicles.length > 0) {
    const { error } = await client.from('vehicles').upsert(
      validVehicles.map((v) => ({
        id: v.id,
        workshop_id: wid,
        customer_id: v.customerId,
        registration_number: v.registrationNumber,
        brand: v.brand,
        model: v.model,
        type: v.type,
        year: v.year ?? null,
        created_at: safeDate(v.createdAt),
      })),
      { onConflict: 'workshop_id,id' }
    );
    if (error) throw formatSupabaseError(error, 'Vehicles sync failed');
  }

  if (validJobs.length > 0) {
    const { error } = await client.from('repair_jobs').upsert(
      validJobs.map((j) => ({
        id: j.id,
        workshop_id: wid,
        customer_id: j.customerId,
        vehicle_id: j.vehicleId,
        problem_description: j.problemDescription,
        repair_cost: Math.max(0, Number(j.repairCost) || 0),
        expected_delivery_date: safeDate(j.expectedDeliveryDate),
        status: j.status,
        notes: j.notes || '',
        created_at: safeDate(j.createdAt),
      })),
      { onConflict: 'workshop_id,id' }
    );
    if (error) throw formatSupabaseError(error, 'Repair jobs sync failed');
  }

  if (validPayments.length > 0) {
    const { error } = await client.from('payments').upsert(
      validPayments.map((p) => ({
        id: p.id,
        workshop_id: wid,
        job_id: p.jobId,
        total_repair_cost: Math.max(0, Number(p.totalRepairCost) || 0),
        advance_payment: Math.max(0, Number(p.advancePayment) || 0),
        additional_payment: Math.max(0, Number(p.additionalPayment) || 0),
        remaining_balance: Math.max(0, Number(p.remainingBalance) || 0),
        method: p.method,
        status: p.status,
        payment_date: safeDate(p.paymentDate),
        notes: p.notes || '',
      })),
      { onConflict: 'workshop_id,id' }
    );
    if (error) throw formatSupabaseError(error, 'Payments sync failed');
  }

  if (validInvoices.length > 0) {
    const { error } = await client.from('invoices').upsert(
      validInvoices.map((i) => ({
        id: i.id,
        workshop_id: wid,
        invoice_number: i.invoiceNumber,
        job_id: i.jobId || '',
        invoice_date: safeDate(i.invoiceDate),
        customer_name: i.customerName,
        customer_phone: i.customerPhone || '',
        vehicle_registration: i.vehicleRegistration,
        vehicle_model: i.vehicleModel || '',
        job_description: i.jobDescription,
        parts_charges: Math.max(0, Number(i.partsCharges) || 0),
        labour_charges: Math.max(0, Number(i.labourCharges) || 0),
        total_amount: Math.max(0, Number(i.totalAmount) || 0),
        advance_payment: Math.max(0, Number(i.advancePayment) || 0),
        balance_due: Math.max(0, Number(i.balanceDue) || 0),
        notes: i.notes || '',
      })),
      { onConflict: 'workshop_id,id' }
    );
    if (error) throw formatSupabaseError(error, 'Invoices sync failed');
  }

  // Safely fetch current sequences so we never decrement counters
  const { data: currentWs } = await client
    .from('workshops')
    .select('next_job_sequence, next_payment_sequence, next_invoice_sequence')
    .eq('id', wid)
    .single();

  const { error: wsErr } = await client
    .from('workshops')
    .update({
      name: data.workshopName,
      owner_name: data.ownerName,
      phone: data.workshopPhone,
      email: data.workshopEmail,
      address: data.workshopAddress,
      gst_number: data.workshopGst,
      next_job_sequence: Math.max(
        1,
        data.nextJobSequence,
        Number(currentWs?.next_job_sequence) || 1
      ),
      next_payment_sequence: Math.max(
        1,
        data.nextPaymentSequence,
        Number(currentWs?.next_payment_sequence) || 1
      ),
      next_invoice_sequence: Math.max(
        1,
        data.nextInvoiceSequence,
        Number(currentWs?.next_invoice_sequence) || 1
      ),
    })
    .eq('id', wid);
  if (wsErr) throw formatSupabaseError(wsErr, 'Workshop update failed');

  return {
    customers: data.customers.length,
    vehicles: validVehicles.length,
    jobs: validJobs.length,
    payments: validPayments.length,
    invoices: validInvoices.length,
  };
}

// --- Individual Table CRUD ---

function normalizeWorkshopPlan(raw: unknown): WorkshopPlan {
  const val = String(raw || '').trim().toLowerCase();
  if (val === 'starter' || val === 'pro') return val;
  return 'free';
}

export async function fetchWorkshopPlanAndCustomerCount(
  workshopId: string
): Promise<{ plan: WorkshopPlan; customerCount: number }> {
  const client = requireClient();
  const wid = requireWorkshopId(workshopId);

  const [planRes, countRes] = await Promise.all([
    client.from('workshops').select('plan').eq('id', wid).maybeSingle(),
    client
      .from('customers')
      .select('id', { count: 'exact', head: true })
      .eq('workshop_id', wid),
  ]);

  if (countRes.error) {
    throw formatSupabaseError(countRes.error, 'Count customers failed');
  }

  let plan: WorkshopPlan = 'free';
  if (planRes.error) {
    // Before supabase/customer_limit.sql is applied, default strictly to Free plan
    if (!isMissingColumnError(planRes.error, 'plan')) {
      throw formatSupabaseError(planRes.error, 'Load workshop plan failed');
    }
  } else if (planRes.data) {
    plan = normalizeWorkshopPlan((planRes.data as Record<string, unknown>).plan);
  }

  return {
    plan,
    customerCount: countRes.count ?? 0,
  };
}

/**
 * Creates a new customer strictly inside the authenticated user's garage.
 * Checks the garage's live plan & customer count before inserting, and also relies
 * on the PostgreSQL BEFORE INSERT trigger in supabase/customer_limit.sql for atomic
 * server-side enforcement.
 */
export async function dbCreateCustomer(
  expectedUserId: string,
  workshopId: string,
  c: Customer
): Promise<Customer> {
  await verifyAuthenticatedUser(expectedUserId);
  const wid = requireWorkshopId(workshopId);
  const client = requireClient();

  const { plan, customerCount } = await fetchWorkshopPlanAndCustomerCount(wid);
  if (plan === 'free' && customerCount >= FREE_PLAN_CUSTOMER_LIMIT) {
    throw new CustomerLimitError(CUSTOMER_LIMIT_ERROR_MESSAGE);
  }

  const { data, error } = await client
    .from('customers')
    .insert({
      id: c.id,
      workshop_id: wid,
      name: c.name,
      phone: c.phone,
      address: c.address || '',
      created_at: safeDate(c.createdAt),
    })
    .select('*')
    .single();

  if (error) {
    if (isCustomerLimitError(error)) {
      throw new CustomerLimitError(CUSTOMER_LIMIT_ERROR_MESSAGE);
    }
    throw formatSupabaseError(error, 'Save customer failed');
  }

  return mapCustomerFromDb(data as Record<string, unknown>);
}

/**
 * Updates an existing customer strictly inside the authenticated user's garage.
 * Uses UPDATE (not UPSERT) so editing existing customers at the 20-customer cap always works.
 */
export async function dbUpdateCustomer(workshopId: string, c: Customer) {
  const wid = requireWorkshopId(workshopId);
  const { error } = await requireClient()
    .from('customers')
    .update({
      name: c.name,
      phone: c.phone,
      address: c.address || '',
    })
    .eq('workshop_id', wid)
    .eq('id', c.id);
  if (error) throw formatSupabaseError(error, 'Update customer failed');
}

export async function dbUpsertCustomer(workshopId: string, c: Customer) {
  const wid = requireWorkshopId(workshopId);
  const { error } = await requireClient()
    .from('customers')
    .upsert(
      {
        id: c.id,
        workshop_id: wid,
        name: c.name,
        phone: c.phone,
        address: c.address || '',
        created_at: safeDate(c.createdAt),
      },
      { onConflict: 'workshop_id,id' }
    );
  if (error) {
    if (isCustomerLimitError(error)) {
      throw new CustomerLimitError(CUSTOMER_LIMIT_ERROR_MESSAGE);
    }
    throw formatSupabaseError(error, 'Save customer failed');
  }
}

export async function dbDeleteCustomer(workshopId: string, id: string) {
  const wid = requireWorkshopId(workshopId);
  const { error } = await requireClient()
    .from('customers')
    .delete()
    .eq('workshop_id', wid)
    .eq('id', id);
  if (error) throw formatSupabaseError(error, 'Delete customer failed');
}

export async function dbUpsertVehicle(workshopId: string, v: Vehicle) {
  const wid = requireWorkshopId(workshopId);
  const { error } = await requireClient()
    .from('vehicles')
    .upsert(
      {
        id: v.id,
        workshop_id: wid,
        customer_id: v.customerId,
        registration_number: v.registrationNumber,
        brand: v.brand,
        model: v.model,
        type: v.type,
        year: v.year ?? null,
        created_at: safeDate(v.createdAt),
      },
      { onConflict: 'workshop_id,id' }
    );
  if (error) throw formatSupabaseError(error, 'Save vehicle failed');
}

export async function dbDeleteVehicle(workshopId: string, id: string) {
  const wid = requireWorkshopId(workshopId);
  const { error } = await requireClient()
    .from('vehicles')
    .delete()
    .eq('workshop_id', wid)
    .eq('id', id);
  if (error) throw formatSupabaseError(error, 'Delete vehicle failed');
}

export async function dbUpsertJob(workshopId: string, j: RepairJob) {
  const wid = requireWorkshopId(workshopId);
  const { error } = await requireClient()
    .from('repair_jobs')
    .upsert(
      {
        id: j.id,
        workshop_id: wid,
        customer_id: j.customerId,
        vehicle_id: j.vehicleId,
        problem_description: j.problemDescription,
        repair_cost: Math.max(0, Number(j.repairCost) || 0),
        expected_delivery_date: safeDate(j.expectedDeliveryDate),
        status: j.status,
        notes: j.notes || '',
        created_at: safeDate(j.createdAt),
      },
      { onConflict: 'workshop_id,id' }
    );
  if (error) throw formatSupabaseError(error, 'Save repair job failed');
}

export async function dbDeleteJob(workshopId: string, id: string) {
  const wid = requireWorkshopId(workshopId);
  const { error } = await requireClient()
    .from('repair_jobs')
    .delete()
    .eq('workshop_id', wid)
    .eq('id', id);
  if (error) throw formatSupabaseError(error, 'Delete repair job failed');
}

export async function dbUpsertPayment(workshopId: string, p: PaymentRecord) {
  const wid = requireWorkshopId(workshopId);
  const { error } = await requireClient()
    .from('payments')
    .upsert(
      {
        id: p.id,
        workshop_id: wid,
        job_id: p.jobId,
        total_repair_cost: Math.max(0, Number(p.totalRepairCost) || 0),
        advance_payment: Math.max(0, Number(p.advancePayment) || 0),
        additional_payment: Math.max(0, Number(p.additionalPayment) || 0),
        remaining_balance: Math.max(0, Number(p.remainingBalance) || 0),
        method: p.method,
        status: p.status,
        payment_date: safeDate(p.paymentDate),
        notes: p.notes || '',
      },
      { onConflict: 'workshop_id,id' }
    );
  if (error) throw formatSupabaseError(error, 'Save payment failed');
}

export async function dbDeletePayment(workshopId: string, id: string) {
  const wid = requireWorkshopId(workshopId);
  const { error } = await requireClient()
    .from('payments')
    .delete()
    .eq('workshop_id', wid)
    .eq('id', id);
  if (error) throw formatSupabaseError(error, 'Delete payment failed');
}

export async function dbUpsertInvoice(workshopId: string, i: InvoiceRecord) {
  const wid = requireWorkshopId(workshopId);
  const { error } = await requireClient()
    .from('invoices')
    .upsert(
      {
        id: i.id,
        workshop_id: wid,
        invoice_number: i.invoiceNumber,
        job_id: i.jobId || '',
        invoice_date: safeDate(i.invoiceDate),
        customer_name: i.customerName,
        customer_phone: i.customerPhone || '',
        vehicle_registration: i.vehicleRegistration,
        vehicle_model: i.vehicleModel || '',
        job_description: i.jobDescription,
        parts_charges: Math.max(0, Number(i.partsCharges) || 0),
        labour_charges: Math.max(0, Number(i.labourCharges) || 0),
        total_amount: Math.max(0, Number(i.totalAmount) || 0),
        advance_payment: Math.max(0, Number(i.advancePayment) || 0),
        balance_due: Math.max(0, Number(i.balanceDue) || 0),
        notes: i.notes || '',
      },
      { onConflict: 'workshop_id,id' }
    );
  if (error) throw formatSupabaseError(error, 'Save invoice failed');
}

export async function dbDeleteInvoice(workshopId: string, id: string) {
  const wid = requireWorkshopId(workshopId);
  const { error } = await requireClient()
    .from('invoices')
    .delete()
    .eq('workshop_id', wid)
    .eq('id', id);
  if (error) throw formatSupabaseError(error, 'Delete invoice failed');
}

export async function dbUpdateWorkshopSequences(
  workshopId: string,
  seq: {
    nextJobSequence?: number;
    nextPaymentSequence?: number;
    nextInvoiceSequence?: number;
  }
) {
  const wid = requireWorkshopId(workshopId);
  const payload: Record<string, number> = {};
  if (seq.nextJobSequence !== undefined)
    payload.next_job_sequence = seq.nextJobSequence;
  if (seq.nextPaymentSequence !== undefined)
    payload.next_payment_sequence = seq.nextPaymentSequence;
  if (seq.nextInvoiceSequence !== undefined)
    payload.next_invoice_sequence = seq.nextInvoiceSequence;
  if (Object.keys(payload).length === 0) return;

  const { error } = await requireClient()
    .from('workshops')
    .update(payload)
    .eq('id', wid);
  if (error) throw formatSupabaseError(error, 'Update sequence failed');
}

export async function dbUpdateWorkshopDetails(
  workshopId: string,
  details: WorkshopDetails
) {
  const wid = requireWorkshopId(workshopId);
  const { error } = await requireClient()
    .from('workshops')
    .update({
      name: details.name.trim(),
      owner_name: details.ownerName.trim(),
      phone: details.phone.trim(),
      email: details.email.trim(),
      address: details.address.trim(),
      gst_number: (details.gstNumber || '').trim().toUpperCase(),
    })
    .eq('id', wid);
  if (error) throw formatSupabaseError(error, 'Update workshop details failed');
}

// --- Workshop Profile (direct Supabase read/write, strictly scoped to active user's garage) ---

export interface WorkshopProfileRecord {
  workshopId: string;
  ownerId: string;
  workshopName: string;
  ownerName: string;
  phone: string;
  address: string;
  email: string;
  gstNumber: string;
  updatedAt: string | null;
}

export interface WorkshopProfileInput {
  workshopName: string;
  ownerName: string;
  phone: string;
  address: string;
}

async function verifyAuthenticatedUser(expectedUserId?: string): Promise<{
  id: string;
  email: string;
}> {
  const client = requireClient();
  const { data, error } = await client.auth.getUser();
  if (error || !data?.user) {
    throw new CloudSyncError(
      'Your login session has expired. Please sign in again to manage your workshop profile.',
      error?.code || 'AUTH_REQUIRED'
    );
  }
  if (expectedUserId && data.user.id !== expectedUserId) {
    throw new CloudSyncError(
      'Session mismatch detected. Please refresh and sign in again.',
      'SESSION_MISMATCH'
    );
  }
  return { id: data.user.id, email: data.user.email || '' };
}

function mapWorkshopProfileRow(row: Record<string, unknown>): WorkshopProfileRecord {
  return {
    workshopId: String(row.id || ''),
    ownerId: String(row.owner_id || ''),
    workshopName: String(row.name || ''),
    ownerName: String(row.owner_name || ''),
    phone: String(row.phone || ''),
    address: String(row.address || ''),
    email: String(row.email || ''),
    gstNumber: String(row.gst_number || ''),
    updatedAt: row.updated_at ? String(row.updated_at) : null,
  };
}

export async function fetchWorkshopProfile(
  expectedUserId: string
): Promise<WorkshopProfileRecord> {
  const user = await verifyAuthenticatedUser(expectedUserId);
  const ws = await getOrCreateWorkshop(user.id, user.email);
  const client = requireClient();

  const { data: freshRow, error } = await client
    .from('workshops')
    .select('id, owner_id, name, owner_name, phone, address, email, gst_number, updated_at')
    .eq('id', ws.id)
    .single();

  if (error) {
    throw formatSupabaseError(error, 'Load workshop profile failed');
  }

  return mapWorkshopProfileRow(freshRow as Record<string, unknown>);
}

export async function saveWorkshopProfile(
  expectedUserId: string,
  workshopId: string,
  input: WorkshopProfileInput
): Promise<WorkshopProfileRecord> {
  const user = await verifyAuthenticatedUser(expectedUserId);
  const wid = requireWorkshopId(workshopId);
  const client = requireClient();

  const workshopName = input.workshopName.trim();
  const ownerName = input.ownerName.trim();
  const phone = input.phone.trim();
  const address = input.address.trim();

  if (!workshopName) {
    throw new CloudSyncError('Workshop Name is required.');
  }
  if (!ownerName) {
    throw new CloudSyncError('Owner Name is required.');
  }

  const { data: updated, error } = await client
    .from('workshops')
    .update({
      name: workshopName,
      owner_name: ownerName,
      phone,
      address,
    })
    .eq('id', wid)
    .select('id, owner_id, name, owner_name, phone, address, email, gst_number, updated_at')
    .single();

  if (error) {
    throw formatSupabaseError(error, 'Save workshop profile failed');
  }

  if (!updated) {
    throw new CloudSyncError(
      'Unable to update this workshop profile. You may not have permission for this garage.'
    );
  }

  // Keep optional public.profiles row in sync (gracefully skips if schema not yet upgraded)
  await ensureUserProfile(user.id, user.email, ownerName, wid);

  return mapWorkshopProfileRow(updated as Record<string, unknown>);
}

// --- Customer Service History (direct Supabase read, strictly scoped to active workshop & customer) ---

export interface ServiceHistoryFilters {
  vehicleId?: string;
  dateFrom?: string;
  dateTo?: string;
}

export interface CustomerServiceHistoryItem {
  jobId: string;
  serviceDate: string; // YYYY-MM-DD (repair_jobs.created_at)
  expectedDeliveryDate: string;
  updatedAt: string;
  vehicleId: string;
  vehicleLabel: string;
  vehicleRegistration: string;
  vehicleType: VehicleType | null;
  problemDescription: string;
  notes: string;
  totalBillAmount: number;
  totalPaid: number;
  balanceDue: number;
  paymentStatus: PaymentStatus;
  paymentCount: number;
  lastPaymentMethod: PaymentMethod | null;
  jobStatus: RepairStatus;
  invoiceNumber: string | null;
}

export interface CustomerServiceHistorySummary {
  totalServices: number;
  totalBilled: number;
  totalPaid: number;
  totalBalanceDue: number;
}

export interface CustomerServiceHistoryResult {
  customerExists: boolean;
  vehicles: Vehicle[];
  items: CustomerServiceHistoryItem[];
  summary: CustomerServiceHistorySummary;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Fetches actual repair job service history for a single customer strictly inside
 * the authenticated user's workshop. Deduplicates by job id and aggregates linked
 * payments and invoices from Supabase so each repair job appears exactly once.
 */
export async function fetchCustomerServiceHistory(
  expectedUserId: string,
  workshopId: string,
  customerId: string,
  filters?: ServiceHistoryFilters
): Promise<CustomerServiceHistoryResult> {
  await verifyAuthenticatedUser(expectedUserId);
  const wid = requireWorkshopId(workshopId);
  const cid = (customerId || '').trim();
  if (!cid) {
    throw new CloudSyncError('Invalid customer ID.');
  }

  const client = requireClient();

  // 1. Confirm customer exists inside this authenticated workshop (RLS enforced)
  const { data: customerRow, error: custErr } = await client
    .from('customers')
    .select('id, workshop_id')
    .eq('workshop_id', wid)
    .eq('id', cid)
    .maybeSingle();

  if (custErr) {
    throw formatSupabaseError(custErr, 'Load customer failed');
  }
  if (!customerRow || String(customerRow.workshop_id || '') !== wid) {
    return {
      customerExists: false,
      vehicles: [],
      items: [],
      summary: { totalServices: 0, totalBilled: 0, totalPaid: 0, totalBalanceDue: 0 },
    };
  }

  // 2. Load all vehicles belonging to this customer (for labels + vehicle filter options)
  const { data: vehRows, error: vehErr } = await client
    .from('vehicles')
    .select('*')
    .eq('workshop_id', wid)
    .eq('customer_id', cid)
    .order('created_at', { ascending: false });

  if (vehErr) {
    throw formatSupabaseError(vehErr, 'Load customer vehicles failed');
  }

  const vehicles = (vehRows || [])
    .filter(
      (r) =>
        String(r.workshop_id || '') === wid &&
        String(r.customer_id || '') === cid
    )
    .map(mapVehicleFromDb);
  const vehicleById = new Map<string, Vehicle>();
  vehicles.forEach((v) => vehicleById.set(v.id, v));

  // 3. Query repair jobs strictly scoped to workshop_id + customer_id + optional filters
  let jobsQuery = client
    .from('repair_jobs')
    .select('*')
    .eq('workshop_id', wid)
    .eq('customer_id', cid);

  const vehicleFilter = (filters?.vehicleId || '').trim();
  if (vehicleFilter && vehicleFilter !== 'all') {
    jobsQuery = jobsQuery.eq('vehicle_id', vehicleFilter);
  }
  const dateFrom = (filters?.dateFrom || '').trim();
  if (dateFrom && ISO_DATE_RE.test(dateFrom)) {
    jobsQuery = jobsQuery.gte('created_at', dateFrom);
  }
  const dateTo = (filters?.dateTo || '').trim();
  if (dateTo && ISO_DATE_RE.test(dateTo)) {
    jobsQuery = jobsQuery.lte('created_at', dateTo);
  }

  const { data: jobRows, error: jobErr } = await jobsQuery
    .order('created_at', { ascending: false })
    .order('updated_at', { ascending: false });

  if (jobErr) {
    throw formatSupabaseError(jobErr, 'Load service history failed');
  }

  // Defense-in-depth tenant/customer filter + strict deduplication by job id
  const uniqueJobs = new Map<string, RepairJob>();
  (jobRows || []).forEach((row) => {
    if (
      String(row.workshop_id || '') !== wid ||
      String(row.customer_id || '') !== cid
    ) {
      return;
    }
    const mapped = mapJobFromDb(row as Record<string, unknown>);
    if (!uniqueJobs.has(mapped.id)) {
      uniqueJobs.set(mapped.id, mapped);
    }
  });

  const jobs = Array.from(uniqueJobs.values());
  if (jobs.length === 0) {
    return {
      customerExists: true,
      vehicles,
      items: [],
      summary: { totalServices: 0, totalBilled: 0, totalPaid: 0, totalBalanceDue: 0 },
    };
  }

  const jobIds = jobs.map((j) => j.id);

  // 4. Fetch linked payments and invoices for these exact job IDs inside this workshop
  const [payRes, invRes] = await Promise.all([
    client
      .from('payments')
      .select('*')
      .eq('workshop_id', wid)
      .in('job_id', jobIds)
      .order('payment_date', { ascending: false }),
    client
      .from('invoices')
      .select('id, workshop_id, job_id, invoice_number, total_amount, invoice_date, updated_at')
      .eq('workshop_id', wid)
      .in('job_id', jobIds)
      .order('invoice_date', { ascending: false }),
  ]);

  if (payRes.error) {
    throw formatSupabaseError(payRes.error, 'Load payment history failed');
  }
  if (invRes.error) {
    throw formatSupabaseError(invRes.error, 'Load invoice references failed');
  }

  // Aggregate payments per job_id so multiple payment entries never duplicate a repair job row
  const paymentAggByJob = new Map<
    string,
    { totalPaid: number; count: number; lastMethod: PaymentMethod | null }
  >();
  (payRes.data || []).forEach((row) => {
    if (String(row.workshop_id || '') !== wid) return;
    const jobId = String(row.job_id || '');
    if (!uniqueJobs.has(jobId)) return;
    const paid =
      Math.max(0, Number(row.advance_payment) || 0) +
      Math.max(0, Number(row.additional_payment) || 0);
    const existing = paymentAggByJob.get(jobId);
    const method = (row.method ? String(row.method) : null) as PaymentMethod | null;
    if (existing) {
      existing.totalPaid += paid;
      existing.count += 1;
    } else {
      paymentAggByJob.set(jobId, {
        totalPaid: paid,
        count: 1,
        lastMethod: method,
      });
    }
  });

  // Latest invoice per job_id (for display reference)
  const latestInvoiceByJob = new Map<string, { invoiceNumber: string; totalAmount: number }>();
  (invRes.data || []).forEach((row) => {
    if (String(row.workshop_id || '') !== wid) return;
    const jobId = String(row.job_id || '');
    if (!uniqueJobs.has(jobId) || latestInvoiceByJob.has(jobId)) return;
    const invNum = String(row.invoice_number || '').trim();
    if (invNum) {
      latestInvoiceByJob.set(jobId, {
        invoiceNumber: invNum,
        totalAmount: Math.max(0, Number(row.total_amount) || 0),
      });
    }
  });

  let totalBilled = 0;
  let totalPaidSum = 0;
  let totalBalanceDue = 0;

  const items: CustomerServiceHistoryItem[] = jobs.map((job) => {
    const vehicle = vehicleById.get(job.vehicleId);
    const payAgg = paymentAggByJob.get(job.id);
    const inv = latestInvoiceByJob.get(job.id);

    const totalBillAmount = Math.max(0, Number(job.repairCost) || 0);
    const totalPaid = Math.max(0, payAgg?.totalPaid || 0);
    const balanceDue = Math.max(0, totalBillAmount - totalPaid);
    const paymentStatus = derivePaymentStatus(totalBillAmount, totalPaid);

    totalBilled += totalBillAmount;
    totalPaidSum += totalPaid;
    totalBalanceDue += balanceDue;

    return {
      jobId: job.id,
      serviceDate: job.createdAt,
      expectedDeliveryDate: job.expectedDeliveryDate,
      updatedAt: job.updatedAt,
      vehicleId: job.vehicleId,
      vehicleLabel: vehicle
        ? `${vehicle.brand} ${vehicle.model}`
        : 'Vehicle record unavailable',
      vehicleRegistration: vehicle?.registrationNumber || '—',
      vehicleType: vehicle?.type ?? null,
      problemDescription: job.problemDescription,
      notes: job.notes || '',
      totalBillAmount,
      totalPaid,
      balanceDue,
      paymentStatus,
      paymentCount: payAgg?.count || 0,
      lastPaymentMethod: payAgg?.lastMethod ?? null,
      jobStatus: job.status,
      invoiceNumber: inv?.invoiceNumber ?? null,
    };
  });

  return {
    customerExists: true,
    vehicles,
    items,
    summary: {
      totalServices: items.length,
      totalBilled,
      totalPaid: totalPaidSum,
      totalBalanceDue,
    },
  };
}


