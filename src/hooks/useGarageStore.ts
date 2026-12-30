import { useCallback, useEffect, useRef, useState } from 'react';
import { Session } from '@supabase/supabase-js';
import {
  Customer,
  GarageStoreData,
  InvoiceRecord,
  PaymentMethod,
  PaymentRecord,
  RepairJob,
  RepairStatus,
  Vehicle,
  WorkshopDetails,
  WorkshopPlan,
} from '../types';
import {
  DEFAULT_WORKSHOP_DETAILS,
  buildSeedData,
  buildSeedInvoices,
  buildSeedPayments,
} from '../data/seed';
import {
  createUid,
  derivePaymentStatus,
  formatRegistration,
  generateInvoiceNumber,
  generateJobId,
  generatePaymentId,
  getTodayISO,
} from '../utils/format';
import {
  CloudDiagnostics,
  CustomerLimitError,
  SchemaMissingError,
  UploadSummary,
  WorkshopProfileRecord,
  dbCreateCustomer,
  dbDeleteCustomer,
  dbDeleteInvoice,
  dbDeleteJob,
  dbDeletePayment,
  dbDeleteVehicle,
  dbUpdateCustomer,
  dbUpdateWorkshopDetails,
  dbUpdateWorkshopSequences,
  dbUpsertInvoice,
  dbUpsertJob,
  dbUpsertPayment,
  dbUpsertVehicle,
  diagnoseCloudConnection,
  fetchWorkspaceData,
  getOrCreateWorkshop,
  uploadWorkspaceToSupabase,
} from '../utils/supabaseDb';

export const LEGACY_STORAGE_KEY = 'garageflow_v1_data';
export const OFFLINE_STORAGE_KEY = 'garageflow_offline_v1_data';
export const LEGACY_IMPORT_CLAIMED_BY_KEY = 'garageflow_legacy_claimed_by';

export function getUserCacheKey(userId: string): string {
  return `garageflow_user_${userId}_data`;
}

export function clearUserCache(userId?: string | null): void {
  if (!userId) return;
  try {
    window.localStorage.removeItem(getUserCacheKey(userId));
  } catch {
    // Ignore storage unavailability
  }
}

export const EMPTY_WORKSHOP_DATA: GarageStoreData = {
  workshopName: 'My Garage',
  ownerName: 'Workshop Owner',
  workshopPhone: '',
  workshopEmail: '',
  workshopAddress: '',
  workshopGst: '',
  customers: [],
  vehicles: [],
  jobs: [],
  payments: [],
  invoices: [],
  nextJobSequence: 1,
  nextPaymentSequence: 1,
  nextInvoiceSequence: 1,
};

export function hasWorkshopRecords(d: GarageStoreData): boolean {
  return (
    d.customers.length > 0 ||
    d.vehicles.length > 0 ||
    d.jobs.length > 0 ||
    d.payments.length > 0 ||
    d.invoices.length > 0
  );
}

export type CloudSyncStatus =
  | 'offline'
  | 'loading'
  | 'syncing'
  | 'synced'
  | 'schema_missing'
  | 'error';

function parseStoredWorkshopData(
  raw: string | null,
  seedMissingPaymentsAndInvoices: boolean
): GarageStoreData | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<GarageStoreData>;
    if (
      Array.isArray(parsed.customers) &&
      Array.isArray(parsed.vehicles) &&
      Array.isArray(parsed.jobs) &&
      typeof parsed.nextJobSequence === 'number'
    ) {
      const hasPayments = Array.isArray(parsed.payments);
      const seededPay = hasPayments
        ? {
            payments: parsed.payments as PaymentRecord[],
            nextPaymentSequence:
              typeof parsed.nextPaymentSequence === 'number'
                ? parsed.nextPaymentSequence
                : (parsed.payments?.length || 0) + 1,
          }
        : seedMissingPaymentsAndInvoices
        ? buildSeedPayments(parsed.jobs)
        : { payments: [] as PaymentRecord[], nextPaymentSequence: 1 };

      const hasInvoices = Array.isArray(parsed.invoices);
      const seededInv = hasInvoices
        ? {
            invoices: parsed.invoices as InvoiceRecord[],
            nextInvoiceSequence:
              typeof parsed.nextInvoiceSequence === 'number'
                ? parsed.nextInvoiceSequence
                : (parsed.invoices?.length || 0) + 1,
          }
        : seedMissingPaymentsAndInvoices
        ? buildSeedInvoices(
            parsed.jobs,
            parsed.customers,
            parsed.vehicles,
            seededPay.payments
          )
        : { invoices: [] as InvoiceRecord[], nextInvoiceSequence: 1 };

      return {
        workshopName:
          parsed.workshopName || DEFAULT_WORKSHOP_DETAILS.workshopName,
        ownerName: parsed.ownerName || DEFAULT_WORKSHOP_DETAILS.ownerName,
        workshopPhone:
          parsed.workshopPhone || DEFAULT_WORKSHOP_DETAILS.workshopPhone,
        workshopEmail:
          parsed.workshopEmail || DEFAULT_WORKSHOP_DETAILS.workshopEmail,
        workshopAddress:
          parsed.workshopAddress || DEFAULT_WORKSHOP_DETAILS.workshopAddress,
        workshopGst:
          parsed.workshopGst !== undefined
            ? parsed.workshopGst
            : DEFAULT_WORKSHOP_DETAILS.workshopGst,
        customers: parsed.customers,
        vehicles: parsed.vehicles,
        jobs: parsed.jobs,
        payments: seededPay.payments,
        invoices: seededInv.invoices,
        nextJobSequence: Math.max(1, parsed.nextJobSequence),
        nextPaymentSequence: Math.max(1, seededPay.nextPaymentSequence),
        nextInvoiceSequence: Math.max(1, seededInv.nextInvoiceSequence),
      };
    }
  } catch {
    // Ignore corrupted storage
  }
  return null;
}

export function loadOfflineData(): GarageStoreData {
  try {
    const offlineRaw = window.localStorage.getItem(OFFLINE_STORAGE_KEY);
    const parsedOffline = parseStoredWorkshopData(offlineRaw, true);
    if (parsedOffline) return parsedOffline;

    // Read-only fallback to pre-migration legacy key (never mutates it)
    const legacyRaw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    const parsedLegacy = parseStoredWorkshopData(legacyRaw, true);
    if (parsedLegacy) return parsedLegacy;
  } catch {
    // Fall back to fresh seed data if storage is unavailable
  }
  return buildSeedData();
}

export function readUnclaimedLegacyData(): GarageStoreData | null {
  try {
    const claimedBy = window.localStorage.getItem(LEGACY_IMPORT_CLAIMED_BY_KEY);
    if (claimedBy) return null;

    const legacyRaw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    const parsed = parseStoredWorkshopData(legacyRaw, true);
    if (parsed && hasWorkshopRecords(parsed)) return parsed;
  } catch {
    // Ignore storage errors
  }
  return null;
}

function claimLegacyImport(userId: string): void {
  try {
    if (!window.localStorage.getItem(LEGACY_IMPORT_CLAIMED_BY_KEY)) {
      window.localStorage.setItem(LEGACY_IMPORT_CLAIMED_BY_KEY, userId);
    }
  } catch {
    // Ignore storage errors
  }
}

export interface PaymentInput {
  jobId: string;
  totalRepairCost: number;
  advancePayment: number;
  additionalPayment: number;
  method: PaymentMethod;
  paymentDate: string;
  notes?: string;
}

export interface InvoiceInput {
  jobId: string;
  invoiceDate: string;
  customerName: string;
  customerPhone: string;
  vehicleRegistration: string;
  vehicleModel: string;
  jobDescription: string;
  partsCharges: number;
  labourCharges: number;
  advancePayment: number;
  notes?: string;
}

interface UseGarageStoreOptions {
  session: Session | null;
  offlineMode?: boolean;
  onSyncError?: (message: string) => void;
  onSyncSuccess?: (message: string) => void;
}

export function useGarageStore(options?: UseGarageStoreOptions) {
  const session = options?.session ?? null;
  const offlineMode = Boolean(options?.offlineMode);
  const onSyncError = options?.onSyncError;
  const onSyncSuccess = options?.onSyncSuccess;

  const [data, setData] = useState<GarageStoreData>(() =>
    !session && offlineMode ? loadOfflineData() : EMPTY_WORKSHOP_DATA
  );
  const [workshopId, setWorkshopId] = useState<string | null>(null);
  const [workshopPlan, setWorkshopPlan] = useState<WorkshopPlan>('free');
  const [cloudStatus, setCloudStatus] = useState<CloudSyncStatus>(() =>
    session ? 'loading' : 'offline'
  );
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [diagnostics, setDiagnostics] = useState<CloudDiagnostics | null>(null);
  const [pendingWriteCount, setPendingWriteCount] = useState(0);
  const [serviceHistoryVersion, setServiceHistoryVersion] = useState(0);

  const [canImportLocal, setCanImportLocal] = useState(false);
  const [importingLocal, setImportingLocal] = useState(false);

  // Snapshot of unclaimed legacy records captured prior to loading an empty cloud workshop
  const localSnapshotRef = useRef<GarageStoreData | null>(null);
  const loadedUserIdRef = useRef<string | null>(null);
  const requestIdRef = useRef(0);
  const nextJobSequenceRef = useRef(1);

  useEffect(() => {
    if (data.nextJobSequence > nextJobSequenceRef.current) {
      nextJobSequenceRef.current = data.nextJobSequence;
    }
  }, [data.nextJobSequence]);

  // Persist changes ONLY to the strictly isolated key for the active mode/user
  useEffect(() => {
    try {
      if (session?.user?.id) {
        // Never cache another user's or still-loading data
        if (
          !workshopId ||
          loadedUserIdRef.current !== session.user.id ||
          cloudStatus === 'loading'
        ) {
          return;
        }
        window.localStorage.setItem(
          getUserCacheKey(session.user.id),
          JSON.stringify(data)
        );
        return;
      }

      if (offlineMode) {
        window.localStorage.setItem(OFFLINE_STORAGE_KEY, JSON.stringify(data));
      }
    } catch {
      // Ignore quota errors gracefully
    }
  }, [data, session, offlineMode, workshopId, cloudStatus]);

  const reportError = useCallback(
    (err: unknown, context: string) => {
      if (err instanceof SchemaMissingError) {
        setCloudStatus('schema_missing');
        setCloudError(err.message);
        onSyncError?.(err.message);
        return;
      }
      const msg =
        err instanceof Error ? err.message : 'Unable to sync with database.';
      setCloudStatus('error');
      setCloudError(msg);
      onSyncError?.(msg.startsWith(context) ? msg : `${context}: ${msg}`);
    },
    [onSyncError]
  );

  // Helper that tracks live write progress & status honestly
  const runCloudWrite = useCallback(
    (task: () => Promise<void>, context: string) => {
      const activeUserId = session?.user?.id || null;
      if (!workshopId || (activeUserId && loadedUserIdRef.current !== activeUserId)) {
        if (session) {
          onSyncError?.(
            'Saved locally only — Supabase database is not connected yet.'
          );
        }
        return;
      }

      const reqUserId = activeUserId;
      setPendingWriteCount((c) => c + 1);
      setCloudStatus('syncing');
      task()
        .then(() => {
          if (reqUserId && loadedUserIdRef.current !== reqUserId) return;
          setLastSyncedAt(new Date().toISOString());
          setServiceHistoryVersion((v) => v + 1);
          setCloudError(null);
          setPendingWriteCount((c) => {
            const next = Math.max(0, c - 1);
            if (next === 0) setCloudStatus('synced');
            return next;
          });
        })
        .catch((err) => {
          if (reqUserId && loadedUserIdRef.current !== reqUserId) return;
          setPendingWriteCount((c) => Math.max(0, c - 1));
          reportError(err, context);
        });
    },
    [workshopId, session, onSyncError, reportError]
  );

  const loadCloudWorkspace = useCallback(
    async (activeSession: Session, showToast = false) => {
      const userId = activeSession.user.id;
      const reqId = ++requestIdRef.current;
      loadedUserIdRef.current = userId;

      setCloudStatus('loading');
      setCloudError(null);

      // Only check unclaimed pre-migration legacy data (never another user's cache)
      const unclaimedLegacy = readUnclaimedLegacyData();

      try {
        const diag = await diagnoseCloudConnection();
        if (requestIdRef.current !== reqId || loadedUserIdRef.current !== userId) {
          return false;
        }
        setDiagnostics(diag);

        if (!diag.allTablesReady) {
          const missing = diag.tables
            .filter((t) => t.status === 'missing')
            .map((t) => t.table);
          const rlsDenied = diag.tables
            .filter((t) => t.status === 'rls_denied')
            .map((t) => t.table);

          setWorkshopId(null);
          setData(EMPTY_WORKSHOP_DATA);
          if (missing.length > 0) {
            setCloudStatus('schema_missing');
            setCloudError(
              `Missing Supabase tables: ${missing.join(', ')}. Run supabase/schema.sql in SQL Editor.`
            );
            return false;
          }
          if (rlsDenied.length > 0) {
            setCloudStatus('error');
            setCloudError(
              `Row Level Security blocked access to: ${rlsDenied.join(', ')}. Verify RLS policies from supabase/schema.sql.`
            );
            return false;
          }
          const firstErr = diag.tables.find((t) => t.status === 'error');
          setCloudStatus('error');
          setCloudError(
            firstErr?.message || 'Unable to verify Supabase database tables.'
          );
          return false;
        }

        const metaWorkshopName = String(
          activeSession.user.user_metadata?.workshop_name || ''
        ).trim();
        const metaFullName = String(
          activeSession.user.user_metadata?.full_name || ''
        ).trim();

        const ws = await getOrCreateWorkshop(
          userId,
          activeSession.user.email || '',
          {
            workshopName: metaWorkshopName || undefined,
            fullName: metaFullName || undefined,
          }
        );
        if (requestIdRef.current !== reqId || loadedUserIdRef.current !== userId) {
          return false;
        }

        const remoteData = await fetchWorkspaceData(ws);
        if (requestIdRef.current !== reqId || loadedUserIdRef.current !== userId) {
          return false;
        }

        const isCloudEmpty = !hasWorkshopRecords(remoteData);

        const rawPlan = String(ws.plan || '').toLowerCase();
        const resolvedPlan: WorkshopPlan =
          rawPlan === 'starter' || rawPlan === 'pro' ? rawPlan : 'free';
        nextJobSequenceRef.current = Math.max(1, remoteData.nextJobSequence);
        setWorkshopId(ws.id);
        setWorkshopPlan(resolvedPlan);
        setData(remoteData);
        setCloudStatus('synced');
        setLastSyncedAt(new Date().toISOString());
        setServiceHistoryVersion((v) => v + 1);

        if (!isCloudEmpty) {
          // Existing user with cloud data — prevent legacy offline records from being offered later
          claimLegacyImport(userId);
          localSnapshotRef.current = null;
          setCanImportLocal(false);
        } else if (unclaimedLegacy) {
          localSnapshotRef.current = unclaimedLegacy;
          setCanImportLocal(true);
        } else {
          localSnapshotRef.current = null;
          setCanImportLocal(false);
        }

        if (showToast) {
          onSyncSuccess?.(
            `Synced from Supabase (${remoteData.customers.length} customers, ${remoteData.jobs.length} jobs)`
          );
        }
        return true;
      } catch (err) {
        if (requestIdRef.current !== reqId || loadedUserIdRef.current !== userId) {
          return false;
        }
        setWorkshopId(null);
        setData(EMPTY_WORKSHOP_DATA);
        reportError(err, 'Cloud sync failed');
        return false;
      }
    },
    [reportError, onSyncSuccess]
  );

  // Isolate state immediately on login, logout, offline toggle, or account switch
  useEffect(() => {
    const userId = session?.user?.id || null;
    if (!userId) {
      requestIdRef.current += 1;
      loadedUserIdRef.current = null;
      nextJobSequenceRef.current = 1;
      setWorkshopId(null);
      setWorkshopPlan('free');
      setCloudStatus('offline');
      setCloudError(null);
      setLastSyncedAt(null);
      setPendingWriteCount(0);
      setServiceHistoryVersion(0);
      setCanImportLocal(false);
      localSnapshotRef.current = null;
      setData(offlineMode ? loadOfflineData() : EMPTY_WORKSHOP_DATA);
      return;
    }

    if (loadedUserIdRef.current === userId) return;

    // Immediately wipe previous user's in-memory records before fetching the new tenant
    nextJobSequenceRef.current = 1;
    setWorkshopId(null);
    setWorkshopPlan('free');
    setData(EMPTY_WORKSHOP_DATA);
    setCloudError(null);
    setLastSyncedAt(null);
    setPendingWriteCount(0);
    setServiceHistoryVersion(0);
    setCanImportLocal(false);
    localSnapshotRef.current = null;

    void loadCloudWorkspace(session!, false);
  }, [session, offlineMode, loadCloudWorkspace]);

  const syncNow = useCallback(async () => {
    if (!session) return false;
    return await loadCloudWorkspace(session, true);
  }, [session, loadCloudWorkspace]);

  const runDiagnostics = useCallback(async () => {
    const diag = await diagnoseCloudConnection();
    setDiagnostics(diag);
    return diag;
  }, []);

  const importLocalToCloud = useCallback(async (): Promise<UploadSummary | null> => {
    if (!workshopId || !session?.user?.id || !localSnapshotRef.current) return null;
    const activeUserId = session.user.id;
    setImportingLocal(true);
    setCloudStatus('syncing');
    setCloudError(null);
    try {
      const snapshot = localSnapshotRef.current;
      const summary = await uploadWorkspaceToSupabase(workshopId, snapshot);
      claimLegacyImport(activeUserId);

      // Reload straight from Supabase so state reflects verified tenant rows
      const ws = await getOrCreateWorkshop(
        activeUserId,
        session.user.email || ''
      );
      const verified = await fetchWorkspaceData(ws);
      if (loadedUserIdRef.current !== activeUserId) return null;

      setData(verified);
      setCanImportLocal(false);
      localSnapshotRef.current = null;
      setLastSyncedAt(new Date().toISOString());
      setCloudStatus('synced');
      return summary;
    } catch (err) {
      if (err instanceof CustomerLimitError) {
        setCloudStatus('synced');
        onSyncError?.(err.message);
        return null;
      }
      reportError(err, 'Import failed');
      return null;
    } finally {
      setImportingLocal(false);
    }
  }, [workshopId, session, reportError]);

  const dismissImportPrompt = useCallback(() => {
    if (session?.user?.id) {
      claimLegacyImport(session.user.id);
    }
    setCanImportLocal(false);
    localSnapshotRef.current = null;
  }, [session]);

  const addCustomer = useCallback(
    async (input: Omit<Customer, 'id' | 'createdAt'>): Promise<Customer> => {
      const activeUserId = session?.user?.id || null;
      if (!activeUserId || !workshopId || loadedUserIdRef.current !== activeUserId) {
        throw new Error(
          'Your workshop database connection is not ready. Please sign in again.'
        );
      }

      const candidate: Customer = {
        id: createUid('cust'),
        name: input.name.trim(),
        phone: input.phone.trim(),
        address: input.address.trim(),
        createdAt: getTodayISO(),
      };

      setPendingWriteCount((c) => c + 1);
      setCloudStatus('syncing');
      try {
        const saved = await dbCreateCustomer(activeUserId, workshopId, candidate);
        if (loadedUserIdRef.current === activeUserId) {
          setData((prev) => ({
            ...prev,
            customers: [saved, ...prev.customers],
          }));
          setLastSyncedAt(new Date().toISOString());
          setServiceHistoryVersion((v) => v + 1);
          setCloudError(null);
          setPendingWriteCount((c) => {
            const next = Math.max(0, c - 1);
            if (next === 0) setCloudStatus('synced');
            return next;
          });
        }
        return saved;
      } catch (err) {
        if (loadedUserIdRef.current === activeUserId) {
          setPendingWriteCount((c) => {
            const next = Math.max(0, c - 1);
            if (next === 0 && err instanceof CustomerLimitError) {
              setCloudStatus('synced');
            }
            return next;
          });
        }
        if (err instanceof CustomerLimitError) {
          onSyncError?.(err.message);
          throw err;
        }
        reportError(err, 'Save customer failed');
        throw err;
      }
    },
    [session, workshopId, onSyncError, reportError]
  );

  const updateCustomer = useCallback(
    (id: string, input: Omit<Customer, 'id' | 'createdAt'>) => {
      const existing = data.customers.find((c) => c.id === id);
      if (!existing) return;
      const updated: Customer = {
        ...existing,
        name: input.name.trim(),
        phone: input.phone.trim(),
        address: input.address.trim(),
      };
      setData((prev) => ({
        ...prev,
        customers: prev.customers.map((c) => (c.id === id ? updated : c)),
      }));
      runCloudWrite(
        () => dbUpdateCustomer(workshopId!, updated),
        'Update customer failed'
      );
    },
    [data.customers, workshopId, runCloudWrite]
  );

  const deleteCustomer = useCallback(
    (id: string) => {
      setData((prev) => {
        const removedJobIds = new Set(
          prev.jobs.filter((j) => j.customerId === id).map((j) => j.id)
        );
        return {
          ...prev,
          customers: prev.customers.filter((c) => c.id !== id),
          vehicles: prev.vehicles.filter((v) => v.customerId !== id),
          jobs: prev.jobs.filter((j) => j.customerId !== id),
          payments: prev.payments.filter((p) => !removedJobIds.has(p.jobId)),
        };
      });
      runCloudWrite(
        () => dbDeleteCustomer(workshopId!, id),
        'Delete customer failed'
      );
    },
    [workshopId, runCloudWrite]
  );

  const addVehicle = useCallback(
    (input: Omit<Vehicle, 'id' | 'createdAt'>): Vehicle => {
      const newVehicle: Vehicle = {
        id: createUid('veh'),
        customerId: input.customerId,
        registrationNumber: formatRegistration(input.registrationNumber),
        brand: input.brand.trim(),
        model: input.model.trim(),
        type: input.type,
        year: input.year ? Number(input.year) : undefined,
        createdAt: getTodayISO(),
      };
      setData((prev) => ({
        ...prev,
        vehicles: [newVehicle, ...prev.vehicles],
      }));
      runCloudWrite(
        () => dbUpsertVehicle(workshopId!, newVehicle),
        'Save vehicle failed'
      );
      return newVehicle;
    },
    [workshopId, runCloudWrite]
  );

  const updateVehicle = useCallback(
    (id: string, input: Omit<Vehicle, 'id' | 'createdAt'>) => {
      const existing = data.vehicles.find((v) => v.id === id);
      if (!existing) return;
      const updated: Vehicle = {
        ...existing,
        customerId: input.customerId,
        registrationNumber: formatRegistration(input.registrationNumber),
        brand: input.brand.trim(),
        model: input.model.trim(),
        type: input.type,
        year: input.year ? Number(input.year) : undefined,
      };
      setData((prev) => ({
        ...prev,
        vehicles: prev.vehicles.map((v) => (v.id === id ? updated : v)),
      }));
      runCloudWrite(
        () => dbUpsertVehicle(workshopId!, updated),
        'Update vehicle failed'
      );
    },
    [data.vehicles, workshopId, runCloudWrite]
  );

  const deleteVehicle = useCallback(
    (id: string) => {
      setData((prev) => {
        const removedJobIds = new Set(
          prev.jobs.filter((j) => j.vehicleId === id).map((j) => j.id)
        );
        return {
          ...prev,
          vehicles: prev.vehicles.filter((v) => v.id !== id),
          jobs: prev.jobs.filter((j) => j.vehicleId !== id),
          payments: prev.payments.filter((p) => !removedJobIds.has(p.jobId)),
        };
      });
      runCloudWrite(
        () => dbDeleteVehicle(workshopId!, id),
        'Delete vehicle failed'
      );
    },
    [workshopId, runCloudWrite]
  );

  const previewNextJobId = generateJobId(data.nextJobSequence);
  const previewNextPaymentId = generatePaymentId(data.nextPaymentSequence);
  const previewNextInvoiceNumber = generateInvoiceNumber(
    data.nextInvoiceSequence
  );

  const addJob = useCallback(
    (input: Omit<RepairJob, 'id' | 'createdAt' | 'updatedAt'>): RepairJob => {
      const sequence = Math.max(data.nextJobSequence, nextJobSequenceRef.current);
      const nextSeq = sequence + 1;
      nextJobSequenceRef.current = nextSeq;
      const createdJob: RepairJob = {
        id: generateJobId(sequence),
        customerId: input.customerId,
        vehicleId: input.vehicleId,
        problemDescription: input.problemDescription.trim(),
        repairCost: Math.max(0, Number(input.repairCost) || 0),
        expectedDeliveryDate: input.expectedDeliveryDate,
        status: input.status,
        notes: input.notes?.trim() || '',
        createdAt: getTodayISO(),
        updatedAt: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        nextJobSequence: Math.max(prev.nextJobSequence + 1, nextSeq),
        jobs: [createdJob, ...prev.jobs],
      }));
      runCloudWrite(async () => {
        await dbUpsertJob(workshopId!, createdJob);
        await dbUpdateWorkshopSequences(workshopId!, { nextJobSequence: nextSeq });
      }, 'Save repair job failed');
      return createdJob;
    },
    [data.nextJobSequence, workshopId, runCloudWrite]
  );

  const updateJob = useCallback(
    (id: string, input: Partial<Omit<RepairJob, 'id' | 'createdAt'>>) => {
      const existing = data.jobs.find((j) => j.id === id);
      if (!existing) return;
      const updatedJob: RepairJob = {
        ...existing,
        ...input,
        problemDescription:
          input.problemDescription !== undefined
            ? input.problemDescription.trim()
            : existing.problemDescription,
        repairCost:
          input.repairCost !== undefined
            ? Math.max(0, Number(input.repairCost) || 0)
            : existing.repairCost,
        notes: input.notes !== undefined ? input.notes.trim() : existing.notes,
        updatedAt: new Date().toISOString(),
      };

      const affectedPayments: PaymentRecord[] = [];
      const nextPayments =
        input.repairCost !== undefined
          ? data.payments.map((p) => {
              if (p.jobId !== id) return p;
              const totalCost = Math.max(0, Number(input.repairCost) || 0);
              const paid = p.advancePayment + p.additionalPayment;
              const updatedPayment: PaymentRecord = {
                ...p,
                totalRepairCost: totalCost,
                remainingBalance: Math.max(0, totalCost - paid),
                status: derivePaymentStatus(totalCost, paid),
                updatedAt: new Date().toISOString(),
              };
              affectedPayments.push(updatedPayment);
              return updatedPayment;
            })
          : data.payments;

      setData((prev) => ({
        ...prev,
        jobs: prev.jobs.map((j) => (j.id === id ? updatedJob : j)),
        payments: nextPayments,
      }));

      runCloudWrite(async () => {
        await dbUpsertJob(workshopId!, updatedJob);
        for (const p of affectedPayments) {
          await dbUpsertPayment(workshopId!, p);
        }
      }, 'Update repair job failed');
    },
    [data.jobs, data.payments, workshopId, runCloudWrite]
  );

  const updateJobStatus = useCallback(
    (id: string, status: RepairStatus) => {
      const existing = data.jobs.find((j) => j.id === id);
      if (!existing) return;
      const updatedJob: RepairJob = {
        ...existing,
        status,
        updatedAt: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        jobs: prev.jobs.map((j) => (j.id === id ? updatedJob : j)),
      }));
      runCloudWrite(
        () => dbUpsertJob(workshopId!, updatedJob),
        'Update status failed'
      );
    },
    [data.jobs, workshopId, runCloudWrite]
  );

  const deleteJob = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        jobs: prev.jobs.filter((j) => j.id !== id),
        payments: prev.payments.filter((p) => p.jobId !== id),
      }));
      runCloudWrite(() => dbDeleteJob(workshopId!, id), 'Delete repair job failed');
    },
    [workshopId, runCloudWrite]
  );

  const addPayment = useCallback(
    (input: PaymentInput): PaymentRecord => {
      const sequence = data.nextPaymentSequence;
      const nextSeq = sequence + 1;
      const totalRepairCost = Math.max(0, Number(input.totalRepairCost) || 0);
      const advancePayment = Math.max(0, Number(input.advancePayment) || 0);
      const additionalPayment = Math.max(
        0,
        Number(input.additionalPayment) || 0
      );
      const totalPaid = advancePayment + additionalPayment;
      const remainingBalance = Math.max(0, totalRepairCost - totalPaid);

      const created: PaymentRecord = {
        id: generatePaymentId(sequence),
        jobId: input.jobId,
        totalRepairCost,
        advancePayment,
        additionalPayment,
        remainingBalance,
        method: input.method,
        status: derivePaymentStatus(totalRepairCost, totalPaid),
        paymentDate: input.paymentDate || getTodayISO(),
        notes: input.notes?.trim() || '',
        updatedAt: new Date().toISOString(),
      };

      setData((prev) => ({
        ...prev,
        nextPaymentSequence: Math.max(prev.nextPaymentSequence + 1, nextSeq),
        payments: [created, ...prev.payments],
      }));

      runCloudWrite(async () => {
        await dbUpsertPayment(workshopId!, created);
        await dbUpdateWorkshopSequences(workshopId!, {
          nextPaymentSequence: nextSeq,
        });
      }, 'Save payment failed');
      return created;
    },
    [data.nextPaymentSequence, workshopId, runCloudWrite]
  );

  const updatePayment = useCallback(
    (id: string, input: PaymentInput) => {
      const existing = data.payments.find((p) => p.id === id);
      if (!existing) return;
      const totalRepairCost = Math.max(0, Number(input.totalRepairCost) || 0);
      const advancePayment = Math.max(0, Number(input.advancePayment) || 0);
      const additionalPayment = Math.max(
        0,
        Number(input.additionalPayment) || 0
      );
      const totalPaid = advancePayment + additionalPayment;
      const remainingBalance = Math.max(0, totalRepairCost - totalPaid);

      const updated: PaymentRecord = {
        ...existing,
        jobId: input.jobId,
        totalRepairCost,
        advancePayment,
        additionalPayment,
        remainingBalance,
        method: input.method,
        status: derivePaymentStatus(totalRepairCost, totalPaid),
        paymentDate: input.paymentDate || existing.paymentDate,
        notes: input.notes?.trim() || '',
        updatedAt: new Date().toISOString(),
      };

      setData((prev) => ({
        ...prev,
        payments: prev.payments.map((p) => (p.id === id ? updated : p)),
      }));

      runCloudWrite(
        () => dbUpsertPayment(workshopId!, updated),
        'Update payment failed'
      );
    },
    [data.payments, workshopId, runCloudWrite]
  );

  const deletePayment = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        payments: prev.payments.filter((p) => p.id !== id),
      }));
      runCloudWrite(
        () => dbDeletePayment(workshopId!, id),
        'Delete payment failed'
      );
    },
    [workshopId, runCloudWrite]
  );

  const saveInvoice = useCallback(
    (input: InvoiceInput, existingId?: string): InvoiceRecord => {
      const partsCharges = Math.max(
        0,
        Math.round(Number(input.partsCharges) || 0)
      );
      const labourCharges = Math.max(
        0,
        Math.round(Number(input.labourCharges) || 0)
      );
      const totalAmount = partsCharges + labourCharges;
      const advancePayment = Math.max(
        0,
        Math.round(Number(input.advancePayment) || 0)
      );
      const balanceDue = Math.max(0, totalAmount - advancePayment);
      const nowIso = new Date().toISOString();

      if (existingId) {
        const existing = data.invoices.find((i) => i.id === existingId);
        const updated: InvoiceRecord = {
          id: existingId,
          invoiceNumber: existing?.invoiceNumber || previewNextInvoiceNumber,
          jobId: input.jobId,
          invoiceDate: input.invoiceDate || getTodayISO(),
          customerName: input.customerName.trim(),
          customerPhone: input.customerPhone.trim(),
          vehicleRegistration: formatRegistration(input.vehicleRegistration),
          vehicleModel: input.vehicleModel.trim(),
          jobDescription: input.jobDescription.trim(),
          partsCharges,
          labourCharges,
          totalAmount,
          advancePayment,
          balanceDue,
          notes: input.notes?.trim() || '',
          updatedAt: nowIso,
        };
        setData((prev) => ({
          ...prev,
          invoices: prev.invoices.map((i) => (i.id === existingId ? updated : i)),
        }));
        runCloudWrite(
          () => dbUpsertInvoice(workshopId!, updated),
          'Update invoice failed'
        );
        return updated;
      }

      const sequence = data.nextInvoiceSequence;
      const nextSeq = sequence + 1;
      const created: InvoiceRecord = {
        id: createUid('inv'),
        invoiceNumber: generateInvoiceNumber(sequence),
        jobId: input.jobId,
        invoiceDate: input.invoiceDate || getTodayISO(),
        customerName: input.customerName.trim(),
        customerPhone: input.customerPhone.trim(),
        vehicleRegistration: formatRegistration(input.vehicleRegistration),
        vehicleModel: input.vehicleModel.trim(),
        jobDescription: input.jobDescription.trim(),
        partsCharges,
        labourCharges,
        totalAmount,
        advancePayment,
        balanceDue,
        notes: input.notes?.trim() || '',
        updatedAt: nowIso,
      };
      setData((prev) => ({
        ...prev,
        nextInvoiceSequence: Math.max(prev.nextInvoiceSequence + 1, nextSeq),
        invoices: [created, ...prev.invoices],
      }));
      runCloudWrite(async () => {
        await dbUpsertInvoice(workshopId!, created);
        await dbUpdateWorkshopSequences(workshopId!, {
          nextInvoiceSequence: nextSeq,
        });
      }, 'Save invoice failed');
      return created;
    },
    [data.invoices, data.nextInvoiceSequence, previewNextInvoiceNumber, workshopId, runCloudWrite]
  );

  const deleteInvoice = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        invoices: prev.invoices.filter((i) => i.id !== id),
      }));
      runCloudWrite(
        () => dbDeleteInvoice(workshopId!, id),
        'Delete invoice failed'
      );
    },
    [workshopId, runCloudWrite]
  );

  const updateWorkshopDetails = useCallback(
    (details: WorkshopDetails) => {
      setData((prev) => ({
        ...prev,
        workshopName: details.name.trim() || prev.workshopName,
        ownerName: details.ownerName.trim() || prev.ownerName,
        workshopPhone: details.phone.trim(),
        workshopEmail: details.email.trim(),
        workshopAddress: details.address.trim(),
        workshopGst: (details.gstNumber || '').trim().toUpperCase(),
      }));
      runCloudWrite(
        () => dbUpdateWorkshopDetails(workshopId!, details),
        'Update workshop details failed'
      );
    },
    [workshopId, runCloudWrite]
  );

  const applyWorkshopProfile = useCallback((profile: WorkshopProfileRecord) => {
    setData((prev) => {
      if (
        prev.workshopName === profile.workshopName &&
        prev.ownerName === profile.ownerName &&
        prev.workshopPhone === profile.phone &&
        prev.workshopAddress === profile.address &&
        prev.workshopEmail === (profile.email || prev.workshopEmail) &&
        prev.workshopGst === (profile.gstNumber || prev.workshopGst)
      ) {
        return prev;
      }
      return {
        ...prev,
        workshopName: profile.workshopName || prev.workshopName,
        ownerName: profile.ownerName || prev.ownerName,
        workshopPhone: profile.phone,
        workshopAddress: profile.address,
        workshopEmail: profile.email || prev.workshopEmail,
        workshopGst: profile.gstNumber || prev.workshopGst,
      };
    });
    if (profile.workshopId) {
      setWorkshopId((prevId) => prevId || profile.workshopId);
    }
  }, []);

  const resetToSampleData = useCallback(() => {
    const seed = buildSeedData();
    setData(seed);
    setCanImportLocal(false);
    localSnapshotRef.current = null;
    if (workshopId) {
      runCloudWrite(async () => {
        await uploadWorkspaceToSupabase(workshopId, seed);
      }, 'Reset cloud sample data failed');
    }
  }, [workshopId, runCloudWrite]);

  const workshopDetails: WorkshopDetails = {
    name: data.workshopName,
    ownerName: data.ownerName,
    phone: data.workshopPhone,
    email: data.workshopEmail,
    address: data.workshopAddress,
    gstNumber: data.workshopGst,
  };

  return {
    workshopId,
    workshopPlan,
    workshopName: data.workshopName,
    ownerName: data.ownerName,
    workshopDetails,
    customers: data.customers,
    vehicles: data.vehicles,
    jobs: data.jobs,
    payments: data.payments,
    invoices: data.invoices,
    previewNextJobId,
    previewNextPaymentId,
    previewNextInvoiceNumber,
    cloudConnected: Boolean(workshopId) && cloudStatus !== 'schema_missing',
    cloudStatus,
    cloudLoading: cloudStatus === 'loading' || cloudStatus === 'syncing' || pendingWriteCount > 0,
    cloudError,
    lastSyncedAt,
    serviceHistoryVersion,
    diagnostics,
    schemaMissing: cloudStatus === 'schema_missing',
    canImportLocal,
    importingLocal,
    localBackupCount: {
      customers: localSnapshotRef.current?.customers.length || 0,
      vehicles: localSnapshotRef.current?.vehicles.length || 0,
      jobs: localSnapshotRef.current?.jobs.length || 0,
      payments: localSnapshotRef.current?.payments.length || 0,
      invoices: localSnapshotRef.current?.invoices.length || 0,
    },
    syncNow,
    runDiagnostics,
    importLocalToCloud,
    dismissImportPrompt,
    clearUserCache,
    addCustomer,
    updateCustomer,
    deleteCustomer,
    addVehicle,
    updateVehicle,
    deleteVehicle,
    addJob,
    updateJob,
    updateJobStatus,
    deleteJob,
    addPayment,
    updatePayment,
    deletePayment,
    saveInvoice,
    deleteInvoice,
    updateWorkshopDetails,
    applyWorkshopProfile,
    resetToSampleData,
  };
}
