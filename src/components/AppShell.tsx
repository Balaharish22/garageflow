import React, { useState } from 'react';
import {
  Bike,
  FileText,
  IndianRupee,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  RotateCcw,
  Store,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { PageRoute } from '../types';

const OWNER_AVATAR_URL = '/src/assets/images/avatar_garage_owner_1798529571682.jpg';

interface AppShellProps {
  activeRoute: PageRoute;
  onNavigate: (route: PageRoute) => void;
  onQuickNewJob: () => void;
  onRequestReset: () => void;
  workshopName: string;
  ownerName: string;
  pendingJobsCount: number;
  userEmail?: string | null;
  cloudConnected?: boolean;
  cloudLoading?: boolean;
  signingOut?: boolean;
  onSyncNow?: () => void;
  onSignOut?: () => void;
  banner?: React.ReactNode;
  children: React.ReactNode;
}

const NAV_ITEMS: {
  id: PageRoute;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard },
  { id: 'jobs', label: 'Repair Jobs', shortLabel: 'Jobs', icon: Wrench },
  { id: 'customers', label: 'Customers', shortLabel: 'Customers', icon: Users },
  { id: 'vehicles', label: 'Vehicles', shortLabel: 'Vehicles', icon: Bike },
  { id: 'payments', label: 'Payments', shortLabel: 'Payments', icon: IndianRupee },
  { id: 'invoices', label: 'Invoices', shortLabel: 'Invoices', icon: FileText },
  { id: 'profile', label: 'Workshop Profile', shortLabel: 'Profile', icon: Store },
];

const MOBILE_BOTTOM_ITEMS: PageRoute[] = [
  'dashboard',
  'jobs',
  'payments',
  'invoices',
];

const ROUTE_TITLES: Record<PageRoute, string> = {
  dashboard: 'Dashboard',
  jobs: 'Repair Jobs',
  customers: 'Customers',
  vehicles: 'Vehicles',
  payments: 'Payments',
  invoices: 'Invoices',
  profile: 'Workshop Profile',
};

function BrandLogo() {
  return (
    <div className="flex items-center gap-2.5">
      <svg
        width="30"
        height="30"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-hidden="true"
      >
        <rect width="32" height="32" rx="8" fill="#1D4ED8" />
        <path
          d="M9 19.5C9 15.9101 11.9101 13 15.5 13H21.5L18.5 10"
          stroke="white"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="11.5" cy="21" r="2.2" fill="white" />
        <circle cx="21" cy="21" r="2.2" fill="white" />
      </svg>
      <span className="text-[17px] font-bold tracking-tight text-white whitespace-nowrap shrink-0">
        GarageFlow
      </span>
    </div>
  );
}

function OwnerAvatar({ name }: { name: string }) {
  const [imgError, setImgError] = useState(false);
  const initials = name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  if (imgError) {
    return (
      <div className="w-9 h-9 rounded-full bg-navy-700 text-white text-xs font-semibold flex items-center justify-center shrink-0">
        {initials}
      </div>
    );
  }

  return (
    <img
      src={OWNER_AVATAR_URL}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setImgError(true)}
      className="w-9 h-9 rounded-full object-cover object-top border border-white/15 shrink-0"
    />
  );
}

export function AppShell({
  activeRoute,
  onNavigate,
  onQuickNewJob,
  onRequestReset,
  workshopName,
  ownerName,
  pendingJobsCount,
  userEmail,
  cloudConnected,
  cloudLoading,
  signingOut,
  onSyncNow,
  onSignOut,
  banner,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNavClick = (route: PageRoute) => {
    onNavigate(route);
    setMobileMenuOpen(false);
  };

  const renderSidebarContents = (isDrawer: boolean) => (
    <div className="flex flex-col h-full bg-navy-900 text-slate-200 select-none">
      {/* Brand header */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-white/10 shrink-0">
        <BrandLogo />
        {isDrawer && (
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Primary Action inside Sidebar */}
      <div className="px-4 pt-5 pb-3 shrink-0">
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            onQuickNewJob();
          }}
          className="w-full min-h-[44px] px-4 py-2.5 bg-brand-600 hover:bg-brand-700 active:bg-brand-800 text-white text-sm font-semibold rounded-lg flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>New Repair Job</span>
        </button>
      </div>

      {/* Navigation Links */}
      <nav aria-label="Main Navigation" className="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeRoute === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-lg flex items-center justify-between text-sm font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-navy-800 text-white'
                  : 'text-slate-300 hover:bg-white/5 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 ${
                    active ? 'text-blue-400' : 'text-slate-400'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'jobs' && pendingJobsCount > 0 && (
                <span className="font-mono tabular-nums text-xs text-slate-300">
                  {pendingJobsCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Sync / Auth Utility & Owner Footer */}
      <div className="border-t border-white/10 p-4 space-y-2 shrink-0">
        {userEmail && onSyncNow && (
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onSyncNow();
            }}
            disabled={cloudLoading}
            className="w-full min-h-[38px] px-3 py-1.5 rounded-lg flex items-center gap-2.5 text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 shrink-0 ${cloudLoading ? 'animate-spin' : ''}`}
            />
            <span>
              {cloudLoading
                ? 'Syncing...'
                : cloudConnected
                ? 'Sync Cloud Data'
                : 'Enable Cloud Sync'}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            onRequestReset();
          }}
          className="w-full min-h-[38px] px-3 py-1.5 rounded-lg flex items-center gap-2.5 text-xs font-medium text-slate-400 hover:text-white hover:bg-white/5 transition-colors whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5 shrink-0" />
          <span>Reset sample data</span>
        </button>

        {onSignOut && (
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onSignOut();
            }}
            disabled={signingOut}
            className="w-full min-h-[40px] px-3 py-2 rounded-lg flex items-center gap-2.5 text-xs font-semibold text-slate-100 bg-white/5 border border-white/15 hover:bg-red-500/15 hover:border-red-400/40 hover:text-red-200 disabled:opacity-60 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
          >
            {signingOut ? (
              <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" />
            ) : (
              <LogOut className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{signingOut ? 'Logging out...' : 'Logout'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => handleNavClick('profile')}
          className="w-full flex items-center gap-3 pt-2 border-t border-white/10 text-left rounded-lg hover:bg-white/5 transition-colors px-1 py-1.5 -mx-1"
          aria-label="Open Workshop Profile"
        >
          <OwnerAvatar name={ownerName} />
          <div className="min-w-0">
            <p className="text-sm font-medium text-white truncate tracking-wide">
              {ownerName}
            </p>
            <p className="text-xs text-slate-400 truncate">
              {workshopName || userEmail}
            </p>
          </div>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-white flex flex-col md:flex-row">
      {/* Desktop Fixed Dark Navy Sidebar */}
      <aside className="no-print hidden md:flex md:flex-col md:w-64 md:fixed md:inset-y-0 md:left-0 z-30">
        {renderSidebarContents(false)}
      </aside>

      {/* Mobile Slide-Over Sidebar Drawer */}
      {mobileMenuOpen && (
        <div
          className="no-print fixed inset-0 z-50 md:hidden flex animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[82vw] h-full shadow-2xl">
            {renderSidebarContents(true)}
          </div>
        </div>
      )}

      {/* Main Content Wrapper */}
      <div className="flex-1 flex flex-col min-w-0 md:pl-64">
        {/* Mobile Top App Bar (compact 56px) */}
        <header className="no-print md:hidden sticky top-0 z-30 h-14 bg-navy-900 text-white px-3 flex items-center justify-between border-b border-white/10">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-200 hover:bg-white/10 transition-colors shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0 leading-tight">
              <span className="block text-[14px] font-semibold tracking-tight truncate">
                {ROUTE_TITLES[activeRoute]}
              </span>
              {workshopName && (
                <span className="block text-[11px] text-slate-300 truncate">
                  {workshopName}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onQuickNewJob}
              className="min-h-[38px] px-2.5 py-1.5 bg-brand-600 hover:bg-brand-700 active:bg-brand-800 text-white text-xs font-semibold rounded-lg flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>New</span>
            </button>
            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                disabled={signingOut}
                aria-label="Logout"
                className="min-h-[38px] px-2.5 py-1.5 bg-white/10 hover:bg-red-500/20 border border-white/15 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
              >
                {signingOut ? (
                  <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" />
                ) : (
                  <LogOut className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>Logout</span>
              </button>
            )}
          </div>
        </header>

        {/* Desktop Context Top Bar */}
        <header className="no-print hidden md:flex sticky top-0 z-20 h-16 bg-white border-b border-slate-200 px-8 items-center justify-between gap-6">
          <div className="flex items-center gap-2.5 text-sm min-w-0">
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="text-slate-700 hover:text-brand-600 font-semibold whitespace-nowrap shrink-0 transition-colors truncate max-w-[260px]"
              title="Open Workshop Profile"
            >
              {workshopName || 'My Garage'}
            </button>
            <span className="text-slate-300" aria-hidden="true">
              /
            </span>
            <span className="text-slate-900 font-semibold whitespace-nowrap shrink-0">
              {ROUTE_TITLES[activeRoute]}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {userEmail && (
              <span className="hidden lg:inline text-xs font-medium text-slate-500 max-w-[200px] truncate">
                {userEmail}
              </span>
            )}
            <button
              type="button"
              onClick={onQuickNewJob}
              className="px-4 py-2 bg-brand-600 hover:bg-brand-700 active:bg-brand-800 text-white text-sm font-medium rounded-lg flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>New Repair Job</span>
            </button>
            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                disabled={signingOut}
                className="px-3.5 py-2 bg-white border border-slate-300 hover:border-red-300 hover:bg-red-50 hover:text-red-700 disabled:opacity-60 disabled:cursor-not-allowed text-slate-700 text-sm font-medium rounded-lg flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                {signingOut ? (
                  <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
                ) : (
                  <LogOut className="w-4 h-4 shrink-0" />
                )}
                <span>{signingOut ? 'Logging out...' : 'Logout'}</span>
              </button>
            )}
          </div>
        </header>

        {/* Scrollable Content Canvas */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 md:py-7 pb-24 md:pb-10">
          {banner && <div className="no-print mb-5">{banner}</div>}
          {children}
        </main>
      </div>

      {/* Mobile Fixed Bottom Tab Bar (5 crisp slots; More opens full menu with Customers & Vehicles) */}
      <nav
        aria-label="Mobile Navigation"
        className="no-print md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
      >
        <div className="grid grid-cols-5 h-16">
          {MOBILE_BOTTOM_ITEMS.map((routeId) => {
            const item = NAV_ITEMS.find((n) => n.id === routeId)!;
            const Icon = item.icon;
            const active = activeRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-1 min-h-[44px] transition-colors ${
                  active ? 'text-brand-600' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span
                  className={`text-[11px] leading-none whitespace-nowrap ${
                    active ? 'font-semibold' : 'font-medium'
                  }`}
                >
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open all modules menu"
            className={`flex flex-col items-center justify-center gap-1 min-h-[44px] transition-colors ${
              activeRoute === 'customers' ||
              activeRoute === 'vehicles' ||
              activeRoute === 'profile'
                ? 'text-brand-600'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <Menu className="w-5 h-5" />
            <span
              className={`text-[11px] leading-none whitespace-nowrap ${
                activeRoute === 'customers' ||
                activeRoute === 'vehicles' ||
                activeRoute === 'profile'
                  ? 'font-semibold'
                  : 'font-medium'
              }`}
            >
              More
            </span>
          </button>
        </div>
      </nav>
    </div>
  );
}
