import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Session } from '@supabase/supabase-js';
import { AlertCircle, Check, CloudUpload, Copy, Loader2 } from 'lucide-react';
import schemaSql from '../supabase/schema.sql?raw';
import { PENDING_STATUSES, PageRoute, RepairJob, RepairStatus } from './types';
import {
  clearUserCache,
  readUnclaimedLegacyData,
  useGarageStore,
} from './hooks/useGarageStore';
import { isSupabaseConfigured, supabase } from './utils/supabase';
import { AuthScreen } from './components/AuthScreen';
import { AppShell } from './components/AppShell';
import { DashboardView } from './components/DashboardView';
import { CustomersView } from './components/CustomersView';
import { VehiclesView } from './components/VehiclesView';
import { JobsView } from './components/JobsView';
import { PaymentsView } from './components/PaymentsView';
import { InvoicesView } from './components/InvoicesView';
import { JobFormModal } from './components/JobFormModal';
import { JobDetailModal } from './components/JobDetailModal';
import { ConfirmDialog } from './components/ui/ConfirmDialog';
import { Toast } from './components/ui/Toast';

const OFFLINE_MODE_KEY = 'garageflow_offline_mode';

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);
  const [offlineMode, setOfflineMode] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem(OFFLINE_MODE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [sqlCopied, setSqlCopied] = useState(false);

  const notify = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

  const prevUserIdRef = useRef<string | null>(null);

  // Listen to Supabase Auth session changes
  useEffect(() => {
    if (!supabase || !isSupabaseConfigured) {
      setAuthReady(true);
      return;
    }

    let mounted = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return;
        prevUserIdRef.current = data.session?.user?.id || null;
        setSession(data.session);
        setAuthReady(true);
      })
      .catch(() => {
        if (mounted) setAuthReady(true);
      });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (event, nextSession) => {
        if (!mounted) return;
        const previousId = prevUserIdRef.current;
        const nextId = nextSession?.user?.id || null;

        if (event === 'SIGNED_OUT' || (previousId && previousId !== nextId)) {
          clearUserCache(previousId);
        }
        prevUserIdRef.current = nextId;
        setSession(nextSession);

        if (nextSession) {
          setOfflineMode(false);
          try {
            window.sessionStorage.removeItem(OFFLINE_MODE_KEY);
          } catch {
            // ignore
          }
        }
      }
    );

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const store = useGarageStore({
    session,
    offlineMode,
    onSyncError: notify,
    onSyncSuccess: notify,
  });

  const [activeRoute, setActiveRoute] = useState<PageRoute>('dashboard');
  const [jobStatusFilter, setJobStatusFilter] = useState<RepairStatus | 'All'>('All');

  // Shared modal states
  const [jobFormOpen, setJobFormOpen] = useState(false);
  const [editingJob, setEditingJob] = useState<RepairJob | null>(null);
  const [jobFormDefaults, setJobFormDefaults] = useState<{
    customerId?: string;
    vehicleId?: string;
  }>({});

  const [detailJobId, setDetailJobId] = useState<string | null>(null);
  const [deletingJob, setDeletingJob] = useState<RepairJob | null>(null);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  const [preselectedVehicleCustomerId, setPreselectedVehicleCustomerId] = useState<string | null>(
    null
  );
  const [preselectedPaymentJobId, setPreselectedPaymentJobId] = useState<string | null>(null);
  const [preselectedInvoiceJobId, setPreselectedInvoiceJobId] = useState<string | null>(null);

  const resetUiSelectionState = useCallback(() => {
    setActiveRoute('dashboard');
    setJobStatusFilter('All');
    setJobFormOpen(false);
    setEditingJob(null);
    setJobFormDefaults({});
    setDetailJobId(null);
    setDeletingJob(null);
    setResetConfirmOpen(false);
    setPreselectedVehicleCustomerId(null);
    setPreselectedPaymentJobId(null);
    setPreselectedInvoiceJobId(null);
  }, []);

  // Reset all open modals, selections, and route filters whenever the authenticated account changes
  const activeUserId = session?.user?.id || null;
  const lastUiUserIdRef = useRef<string | null>(activeUserId);
  useEffect(() => {
    if (lastUiUserIdRef.current !== activeUserId) {
      lastUiUserIdRef.current = activeUserId;
      resetUiSelectionState();
    }
  }, [activeUserId, resetUiSelectionState]);

  const pendingJobsCount = useMemo(
    () => store.jobs.filter((j) => PENDING_STATUSES.includes(j.status)).length,
    [store.jobs]
  );

  const detailJob = detailJobId
    ? store.jobs.find((j) => j.id === detailJobId) || null
    : null;
  const detailCustomer = detailJob
    ? store.customers.find((c) => c.id === detailJob.customerId) || null
    : null;
  const detailVehicle = detailJob
    ? store.vehicles.find((v) => v.id === detailJob.vehicleId) || null
    : null;

  const openNewJobModal = useCallback((customerId?: string, vehicleId?: string) => {
    setEditingJob(null);
    setJobFormDefaults({ customerId, vehicleId });
    setJobFormOpen(true);
  }, []);

  const openEditJobModal = useCallback((job: RepairJob) => {
    setEditingJob(job);
    setJobFormDefaults({});
    setJobFormOpen(true);
  }, []);

  const handleFilterJobsByStatus = useCallback((status: RepairStatus | 'All') => {
    setJobStatusFilter(status);
    setActiveRoute('jobs');
  }, []);

  const handleUpdateJobStatus = useCallback(
    (jobId: string, status: RepairStatus) => {
      store.updateJobStatus(jobId, status);
      notify(`${jobId} marked as ${status}`);
    },
    [store, notify]
  );

  const handleQuickAddVehicle = useCallback((customerId: string) => {
    setPreselectedVehicleCustomerId(customerId);
    setActiveRoute('vehicles');
  }, []);

  const handleRecordPaymentForJob = useCallback((jobId: string) => {
    setPreselectedPaymentJobId(jobId);
    setActiveRoute('payments');
  }, []);

  const handleCreateInvoiceForJob = useCallback((jobId: string) => {
    setPreselectedInvoiceJobId(jobId);
    setActiveRoute('invoices');
  }, []);

  const handleContinueOffline = useCallback(() => {
    setOfflineMode(true);
    try {
      window.sessionStorage.setItem(OFFLINE_MODE_KEY, 'true');
    } catch {
      // ignore
    }
  }, []);

  const handleOpenAuth = useCallback(() => {
    setOfflineMode(false);
    try {
      window.sessionStorage.removeItem(OFFLINE_MODE_KEY);
    } catch {
      // ignore
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    const signingOutUserId = session?.user?.id || null;
    store.clearUserCache(signingOutUserId);
    resetUiSelectionState();
    setOfflineMode(false);
    try {
      window.sessionStorage.removeItem(OFFLINE_MODE_KEY);
    } catch {
      // ignore
    }
    if (supabase) {
      await supabase.auth.signOut();
    }
    prevUserIdRef.current = null;
    setSession(null);
    notify('Signed out');
  }, [session, store, resetUiSelectionState, notify]);

  const handleImportLocal = useCallback(async () => {
    const summary = await store.importLocalToCloud();
    if (summary) {
      notify(
        `Uploaded ${summary.customers} customers, ${summary.vehicles} vehicles, ${summary.jobs} jobs, ${summary.payments} payments, and ${summary.invoices} invoices`
      );
    }
  }, [store, notify]);

  const handleCopySchemaSql = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(schemaSql);
      setSqlCopied(true);
      notify('Setup SQL copied — paste into Supabase SQL Editor and click Run');
      window.setTimeout(() => setSqlCopied(false), 3000);
    } catch {
      notify('Could not copy automatically — open supabase/schema.sql from project files');
    }
  }, [notify]);

  const unclaimedLegacyCount = useMemo(() => {
    if (session || offlineMode) return { customers: 0, vehicles: 0, jobs: 0 };
    const legacy = readUnclaimedLegacyData();
    return {
      customers: legacy?.customers.length || 0,
      vehicles: legacy?.vehicles.length || 0,
      jobs: legacy?.jobs.length || 0,
    };
  }, [session, offlineMode]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="flex items-center gap-2.5 text-sm text-slate-600">
          <Loader2 className="w-4 h-4 animate-spin text-brand-600" />
          <span>Checking session...</span>
        </div>
      </div>
    );
  }

  // Gate behind Supabase Auth when configured and user has not chosen offline mode
  if (isSupabaseConfigured && !session && !offlineMode) {
    return (
      <AuthScreen
        onContinueOffline={handleContinueOffline}
        onAuthSuccess={() => notify('Signed in — loading your cloud workshop')}
        existingLocalCount={unclaimedLegacyCount}
      />
    );
  }

  // Concise contextual banners for Cloud Sync states (no UI redesign)
  let topBanner: React.ReactNode = null;
  if (session && store.schemaMissing) {
    const missingTables =
      store.diagnostics?.tables
        .filter((t) => t.status === 'missing')
        .map((t) => t.table) || [];

    topBanner = (
      <div className="px-4 py-3.5 rounded-xl border border-amber-200 bg-amber-50 flex flex-col gap-3 text-sm">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 text-amber-900">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">
                Supabase tables are not created yet
              </p>
              <p className="text-xs text-amber-800 mt-0.5 leading-relaxed">
                Copy the setup SQL below, open your Supabase Dashboard →{' '}
                <strong>SQL Editor → New Query</strong>, paste it, and click{' '}
                <strong>Run</strong>. Then tap <strong>Verify &amp; Sync</strong>.
                {missingTables.length > 0 && (
                  <>
                    {' '}
                    Missing:{' '}
                    <span className="font-mono">{missingTables.join(', ')}</span>.
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopySchemaSql()}
              className="min-h-[38px] px-3 py-1.5 bg-white border border-amber-300 hover:bg-amber-100/70 text-amber-900 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              {sqlCopied ? (
                <Check className="w-3.5 h-3.5 text-emerald-700" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{sqlCopied ? 'SQL Copied' : 'Copy Setup SQL'}</span>
            </button>

            <button
              type="button"
              onClick={() => void store.syncNow()}
              disabled={store.cloudLoading}
              className="min-h-[38px] px-3.5 py-1.5 bg-amber-700 hover:bg-amber-800 disabled:opacity-60 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              {store.cloudLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Verify &amp; Sync</span>
            </button>
          </div>
        </div>
      </div>
    );
  } else if (session && store.cloudStatus === 'error' && store.cloudError) {
    topBanner = (
      <div className="px-4 py-3 rounded-xl border border-red-200 bg-red-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
        <div className="flex items-start gap-2.5 text-red-900">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Cloud sync issue</p>
            <p className="text-xs text-red-700 mt-0.5">{store.cloudError}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void store.syncNow()}
          disabled={store.cloudLoading}
          className="min-h-[38px] px-3.5 py-1.5 bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          {store.cloudLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          <span>Retry Sync</span>
        </button>
      </div>
    );
  } else if (session && store.canImportLocal) {
    const counts = store.localBackupCount;
    topBanner = (
      <div className="px-4 py-3 rounded-xl border border-blue-200 bg-blue-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
        <div className="flex items-start gap-2.5 text-slate-900">
          <CloudUpload className="w-4 h-4 text-brand-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Import existing local records to Supabase?</p>
            <p className="text-xs text-slate-600 mt-0.5">
              Found{' '}
              <span className="font-mono tabular-nums">{counts.customers}</span> customers,{' '}
              <span className="font-mono tabular-nums">{counts.vehicles}</span> vehicles,{' '}
              <span className="font-mono tabular-nums">{counts.jobs}</span> jobs,{' '}
              <span className="font-mono tabular-nums">{counts.payments}</span> payments, and{' '}
              <span className="font-mono tabular-nums">{counts.invoices}</span> invoices on this device.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={store.dismissImportPrompt}
            disabled={store.importingLocal}
            className="min-h-[38px] px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            Start empty
          </button>
          <button
            type="button"
            onClick={() => void handleImportLocal()}
            disabled={store.importingLocal}
            className="min-h-[38px] px-3.5 py-1.5 bg-brand-600 hover:bg-brand-700 disabled:bg-brand-600/70 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            {store.importingLocal && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>Import Local Data</span>
          </button>
        </div>
      </div>
    );
  }

  const tenantRenderKey = session?.user?.id || (offlineMode ? 'offline' : 'anon');

  return (
    <>
      <AppShell
        key={tenantRenderKey}
        activeRoute={activeRoute}
        onNavigate={setActiveRoute}
        onQuickNewJob={() => openNewJobModal()}
        onRequestReset={() => setResetConfirmOpen(true)}
        workshopName={store.workshopName}
        ownerName={store.ownerName}
        pendingJobsCount={pendingJobsCount}
        userEmail={session?.user?.email || null}
        cloudConnected={store.cloudConnected}
        cloudLoading={store.cloudLoading}
        onSyncNow={session ? () => void store.syncNow() : undefined}
        onSignOut={session ? () => void handleSignOut() : undefined}
        onOpenAuth={isSupabaseConfigured && !session ? handleOpenAuth : undefined}
        banner={topBanner}
      >
        {/* Show clean loading state on initial authenticated cloud fetch so stale local data never flashes */}
        {session && store.cloudStatus === 'loading' && !store.cloudConnected ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3 text-sm text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin text-brand-600" />
            <span>Loading your workshop from Supabase...</span>
          </div>
        ) : (
          <>
            {activeRoute === 'dashboard' && (
              <DashboardView
                customers={store.customers}
                vehicles={store.vehicles}
                jobs={store.jobs}
                onNavigate={setActiveRoute}
                onFilterJobsByStatus={handleFilterJobsByStatus}
                onUpdateJobStatus={handleUpdateJobStatus}
                onOpenJobDetail={(id) => setDetailJobId(id)}
                onQuickNewJob={() => openNewJobModal()}
              />
            )}

            {activeRoute === 'customers' && (
              <CustomersView
                customers={store.customers}
                vehicles={store.vehicles}
                jobs={store.jobs}
                onAddCustomer={store.addCustomer}
                onUpdateCustomer={store.updateCustomer}
                onDeleteCustomer={store.deleteCustomer}
                onQuickAddVehicle={handleQuickAddVehicle}
                onQuickNewJob={(custId, vehId) => openNewJobModal(custId, vehId)}
                onOpenJobDetail={(id) => setDetailJobId(id)}
                onNotify={notify}
              />
            )}

            {activeRoute === 'vehicles' && (
              <VehiclesView
                customers={store.customers}
                vehicles={store.vehicles}
                jobs={store.jobs}
                preselectedCustomerId={preselectedVehicleCustomerId}
                onClearPreselectedCustomer={() => setPreselectedVehicleCustomerId(null)}
                onAddVehicle={store.addVehicle}
                onUpdateVehicle={store.updateVehicle}
                onDeleteVehicle={store.deleteVehicle}
                onQuickNewJob={(custId, vehId) => openNewJobModal(custId, vehId)}
                onNotify={notify}
              />
            )}

            {activeRoute === 'jobs' && (
              <JobsView
                customers={store.customers}
                vehicles={store.vehicles}
                jobs={store.jobs}
                statusFilter={jobStatusFilter}
                onChangeStatusFilter={setJobStatusFilter}
                onUpdateJobStatus={handleUpdateJobStatus}
                onOpenNewJob={() => openNewJobModal()}
                onOpenEditJob={openEditJobModal}
                onOpenJobDetail={(id) => setDetailJobId(id)}
                onRequestDeleteJob={(job) => setDeletingJob(job)}
              />
            )}

            {activeRoute === 'payments' && (
              <PaymentsView
                customers={store.customers}
                vehicles={store.vehicles}
                jobs={store.jobs}
                payments={store.payments}
                previewNextPaymentId={store.previewNextPaymentId}
                preselectedJobId={preselectedPaymentJobId}
                onClearPreselectedJob={() => setPreselectedPaymentJobId(null)}
                onAddPayment={store.addPayment}
                onUpdatePayment={store.updatePayment}
                onDeletePayment={store.deletePayment}
                onCreateInvoiceForJob={handleCreateInvoiceForJob}
                onNotify={notify}
              />
            )}

            {activeRoute === 'invoices' && (
              <InvoicesView
                workshopDetails={store.workshopDetails}
                customers={store.customers}
                vehicles={store.vehicles}
                jobs={store.jobs}
                payments={store.payments}
                invoices={store.invoices}
                previewNextInvoiceNumber={store.previewNextInvoiceNumber}
                preselectedJobId={preselectedInvoiceJobId}
                onClearPreselectedJob={() => setPreselectedInvoiceJobId(null)}
                onSaveInvoice={store.saveInvoice}
                onDeleteInvoice={store.deleteInvoice}
                onUpdateWorkshopDetails={store.updateWorkshopDetails}
                onNotify={notify}
              />
            )}
          </>
        )}
      </AppShell>

      {/* Global Create / Edit Job Modal */}
      <JobFormModal
        open={jobFormOpen}
        onClose={() => setJobFormOpen(false)}
        editingJob={editingJob}
        previewNextJobId={store.previewNextJobId}
        customers={store.customers}
        vehicles={store.vehicles}
        defaultCustomerId={jobFormDefaults.customerId}
        defaultVehicleId={jobFormDefaults.vehicleId}
        onAddCustomer={store.addCustomer}
        onAddVehicle={store.addVehicle}
        onCreateJob={store.addJob}
        onUpdateJob={store.updateJob}
        onNotify={notify}
      />

      {/* Job Detail & Print Modal */}
      <JobDetailModal
        job={detailJob}
        customer={detailCustomer}
        vehicle={detailVehicle}
        workshopName={store.workshopName}
        onClose={() => setDetailJobId(null)}
        onUpdateStatus={handleUpdateJobStatus}
        onEdit={(job) => openEditJobModal(job)}
        onDelete={(job) => {
          setDetailJobId(null);
          setDeletingJob(job);
        }}
        onRecordPayment={handleRecordPaymentForJob}
        onCreateInvoice={handleCreateInvoiceForJob}
      />

      {/* Delete Job Confirmation */}
      <ConfirmDialog
        open={Boolean(deletingJob)}
        onClose={() => setDeletingJob(null)}
        onConfirm={() => {
          if (deletingJob) {
            store.deleteJob(deletingJob.id);
            notify(`Deleted job ${deletingJob.id}`);
          }
        }}
        title="Delete Repair Job"
        description={
          deletingJob
            ? `Are you sure you want to permanently delete repair job ${deletingJob.id}? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete Job"
      />

      {/* Reset Sample Data Confirmation */}
      <ConfirmDialog
        open={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        onConfirm={() => {
          store.resetToSampleData();
          setJobStatusFilter('All');
          setActiveRoute('dashboard');
          notify('Sample workshop data restored');
        }}
        title="Reset Sample Data"
        description="This will replace all customers, vehicles, repair jobs, payments, and invoices in this workspace with the sample dataset."
        confirmLabel="Reset Data"
        destructive={false}
      />

      {/* Toast Feedback */}
      <Toast message={toastMessage} onDismiss={() => setToastMessage(null)} />
    </>
  );
}
