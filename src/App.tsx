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
import { LandingPage } from './components/LandingPage';
import { AuthScreen } from './components/AuthScreen';
import { AppShell } from './components/AppShell';
import { DashboardView } from './components/DashboardView';
import { CustomersView } from './components/CustomersView';
import { VehiclesView } from './components/VehiclesView';
import { JobsView } from './components/JobsView';
import { PaymentsView } from './components/PaymentsView';
import { InvoicesView } from './components/InvoicesView';
import { WorkshopProfileView } from './components/WorkshopProfileView';
import { SubscriptionPlansView } from './components/SubscriptionPlansView';
import { JobFormModal } from './components/JobFormModal';
import { JobDetailModal } from './components/JobDetailModal';
import { ConfirmDialog } from './components/ui/ConfirmDialog';
import { Toast } from './components/ui/Toast';
import { GarageFlowLogo } from './components/ui/GarageFlowLogo';

type PublicView = 'landing' | 'login' | 'signup' | 'plans';

const OFFLINE_MODE_KEY = 'garageflow_offline_mode';
const LANDING_PATH = '/';
const LOGIN_PATH = '/login';
const SIGNUP_PATH = '/signup';
const PLANS_PATH = '/plans';
const DASHBOARD_PATH = '/dashboard';
const PROTECTED_PATHS = new Set([
  '/dashboard',
  '/customers',
  '/vehicles',
  '/jobs',
  '/payments',
  '/invoices',
  '/profile',
]);

function resolveInitialPublicView(pathname: string): {
  view: PublicView;
  needsLoginRedirect: boolean;
} {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === SIGNUP_PATH) return { view: 'signup', needsLoginRedirect: false };
  if (clean === LOGIN_PATH) return { view: 'login', needsLoginRedirect: false };
  if (clean === PLANS_PATH) return { view: 'plans', needsLoginRedirect: false };
  if (PROTECTED_PATHS.has(clean)) {
    return { view: 'login', needsLoginRedirect: true };
  }
  return { view: 'landing', needsLoginRedirect: false };
}

function replaceUrlPath(path: string): void {
  try {
    if (window.location.pathname !== path) {
      window.history.replaceState(null, '', path);
    }
  } catch {
    // Ignore history API restrictions in sandboxed iframes
  }
}

function pushUrlPath(path: string): void {
  try {
    if (window.location.pathname !== path) {
      window.history.pushState(null, '', path);
    }
  } catch {
    // Ignore history API restrictions in sandboxed iframes
  }
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [publicView, setPublicView] = useState<PublicView>(() =>
    resolveInitialPublicView(window.location.pathname).view
  );

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [sqlCopied, setSqlCopied] = useState(false);

  const notify = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

  const prevUserIdRef = useRef<string | null>(null);
  const manualSignOutRef = useRef(false);

  const navigatePublic = useCallback((view: PublicView, useReplace = false) => {
    setPublicView(view);
    const targetPath =
      view === 'signup'
        ? SIGNUP_PATH
        : view === 'login'
        ? LOGIN_PATH
        : view === 'plans'
        ? PLANS_PATH
        : LANDING_PATH;
    if (useReplace) {
      replaceUrlPath(targetPath);
    } else {
      pushUrlPath(targetPath);
    }
    try {
      window.scrollTo({ top: 0 });
    } catch {
      // ignore
    }
  }, []);

  // Support browser back/forward buttons across /, /login, and /signup
  useEffect(() => {
    const handlePopState = () => {
      if (session) return;
      const resolved = resolveInitialPublicView(window.location.pathname);
      setPublicView(resolved.view);
      if (resolved.needsLoginRedirect) {
        replaceUrlPath(LOGIN_PATH);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [session]);

  // Clean up any legacy offline-mode bypass flag and enforce real Supabase Auth session
  useEffect(() => {
    try {
      window.sessionStorage.removeItem(OFFLINE_MODE_KEY);
    } catch {
      // ignore
    }

    const initialRoute = resolveInitialPublicView(window.location.pathname);

    if (!supabase || !isSupabaseConfigured) {
      setSession(null);
      setAuthError(
        'Supabase Auth is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env and reload.'
      );
      if (initialRoute.needsLoginRedirect) {
        setPublicView('login');
        replaceUrlPath(LOGIN_PATH);
      }
      setAuthReady(true);
      return;
    }

    let mounted = true;
    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!mounted) return;
        if (error) {
          setSession(null);
          setAuthError(`Unable to verify your login session: ${error.message}`);
          setPublicView('login');
          replaceUrlPath(LOGIN_PATH);
        } else {
          prevUserIdRef.current = data.session?.user?.id || null;
          setSession(data.session);
          if (!data.session) {
            setPublicView(initialRoute.view);
            if (initialRoute.needsLoginRedirect) {
              replaceUrlPath(LOGIN_PATH);
            }
          } else {
            const p = window.location.pathname;
            if (p === LANDING_PATH || p === LOGIN_PATH || p === SIGNUP_PATH) {
              replaceUrlPath(DASHBOARD_PATH);
            }
          }
        }
        setAuthReady(true);
      })
      .catch((err) => {
        if (!mounted) return;
        setSession(null);
        setAuthError(
          err instanceof Error
            ? `Authentication service error: ${err.message}`
            : 'Unable to reach Supabase authentication service.'
        );
        if (initialRoute.needsLoginRedirect) {
          setPublicView('login');
          replaceUrlPath(LOGIN_PATH);
        }
        setAuthReady(true);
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
          setAuthError(null);
          setAuthNotice(null);
          const p = window.location.pathname;
          if (p === LANDING_PATH || p === LOGIN_PATH || p === SIGNUP_PATH) {
            replaceUrlPath(DASHBOARD_PATH);
          }
        } else if (event === 'SIGNED_OUT') {
          setPublicView('login');
          replaceUrlPath(LOGIN_PATH);
          if (!manualSignOutRef.current) {
            setAuthNotice('Your session has ended. Please sign in again.');
          }
        }
      }
    );

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  // Keep URL strictly synced with auth state once session check finishes
  useEffect(() => {
    if (!authReady) return;
    if (!session) {
      const resolved = resolveInitialPublicView(window.location.pathname);
      if (resolved.needsLoginRedirect) {
        setPublicView('login');
        replaceUrlPath(LOGIN_PATH);
      }
    } else {
      const p = window.location.pathname;
      if (p === LANDING_PATH || p === LOGIN_PATH || p === SIGNUP_PATH) {
        replaceUrlPath(DASHBOARD_PATH);
      }
    }
  }, [authReady, session]);

  const store = useGarageStore({
    session,
    offlineMode: false,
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

  const handleSignOut = useCallback(async () => {
    if (manualSignOutRef.current) return;
    manualSignOutRef.current = true;
    setSigningOut(true);
    setAuthError(null);
    setAuthNotice(null);

    const signingOutUserId = session?.user?.id || null;
    let signOutErrMsg: string | null = null;

    try {
      if (supabase) {
        const { error } = await supabase.auth.signOut();
        if (error) {
          signOutErrMsg = `Logout encountered a server error (${error.message}), so your local session was cleared.`;
          // Guarantee the browser's active Supabase session is removed even if server revoke failed
          await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
        }
      }
    } catch (err) {
      signOutErrMsg =
        err instanceof Error
          ? `Logout encountered a network error (${err.message}), so your local session was cleared.`
          : 'Logout encountered a network error, so your local session was cleared.';
      if (supabase) {
        await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
      }
    } finally {
      clearUserCache(signingOutUserId);
      resetUiSelectionState();
      try {
        window.sessionStorage.removeItem(OFFLINE_MODE_KEY);
      } catch {
        // ignore
      }
      prevUserIdRef.current = null;
      setSession(null);
      setPublicView('login');
      replaceUrlPath(LOGIN_PATH);
      if (signOutErrMsg) {
        setAuthError(signOutErrMsg);
        notify(signOutErrMsg);
      } else {
        setAuthNotice('You have been logged out successfully.');
        notify('Logged out successfully');
      }
      setSigningOut(false);
      manualSignOutRef.current = false;
    }
  }, [session, resetUiSelectionState, notify]);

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
    if (session) return { customers: 0, vehicles: 0, jobs: 0 };
    const legacy = readUnclaimedLegacyData();
    return {
      customers: legacy?.customers.length || 0,
      vehicles: legacy?.vehicles.length || 0,
      jobs: legacy?.jobs.length || 0,
    };
  }, [session]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center gap-4 px-4">
        <GarageFlowLogo variant="on-light" size="md" />
        <div className="flex items-center gap-2 text-sm text-slate-600">
          <Loader2 className="w-4 h-4 animate-spin text-brand-600" />
          <span>Verifying login session...</span>
        </div>
      </div>
    );
  }

  // Strictly block all dashboard and customer data until authenticated via Supabase Auth.
  // Public visitors land on LandingPage first; Get Started -> /signup; Login -> /login.
  if (!session) {
    if (publicView === 'landing') {
      return (
        <>
          <LandingPage
            onGetStarted={() => navigatePublic('signup')}
            onLogin={() => navigatePublic('login')}
            onViewPlans={() => navigatePublic('plans')}
          />
          <Toast message={toastMessage} onDismiss={() => setToastMessage(null)} />
        </>
      );
    }

    if (publicView === 'plans') {
      return (
        <>
          <SubscriptionPlansView
            mode="public"
            onBackHome={() => navigatePublic('landing')}
            onLogin={() => navigatePublic('login')}
            onGetStarted={() => navigatePublic('signup')}
          />
          <Toast message={toastMessage} onDismiss={() => setToastMessage(null)} />
        </>
      );
    }

    return (
      <>
        <AuthScreen
          initialMode={publicView === 'signup' ? 'signup' : 'signin'}
          onModeChange={(nextMode) =>
            navigatePublic(nextMode === 'signup' ? 'signup' : 'login', true)
          }
          onBackHome={() => navigatePublic('landing')}
          onAuthSuccess={() => notify('Signed in — loading your cloud workshop')}
          initialError={authError}
          initialNotice={authNotice}
          existingLocalCount={unclaimedLegacyCount}
        />
        <Toast message={toastMessage} onDismiss={() => setToastMessage(null)} />
      </>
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

  const tenantRenderKey = session.user.id;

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
        userEmail={session.user.email || null}
        cloudConnected={store.cloudConnected}
        cloudLoading={store.cloudLoading}
        signingOut={signingOut}
        onSyncNow={() => void store.syncNow()}
        onSignOut={() => void handleSignOut()}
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
                userId={session.user.id}
                workshopId={store.workshopId}
                workshopPlan={store.workshopPlan}
                serviceHistoryVersion={store.serviceHistoryVersion}
                customers={store.customers}
                vehicles={store.vehicles}
                jobs={store.jobs}
                onAddCustomer={store.addCustomer}
                onUpdateCustomer={store.updateCustomer}
                onDeleteCustomer={store.deleteCustomer}
                onQuickAddVehicle={handleQuickAddVehicle}
                onQuickNewJob={(custId, vehId) => openNewJobModal(custId, vehId)}
                onOpenJobDetail={(id) => setDetailJobId(id)}
                onViewPlans={() => setActiveRoute('plans')}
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

            {activeRoute === 'profile' && (
              <WorkshopProfileView
                userId={session.user.id}
                userEmail={session.user.email || ''}
                onProfileSaved={store.applyWorkshopProfile}
                onNotify={notify}
              />
            )}

            {activeRoute === 'plans' && (
              <SubscriptionPlansView mode="dashboard" />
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
