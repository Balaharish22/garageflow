import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Loader2,
  RefreshCw,
  Wrench,
  X,
} from 'lucide-react';
import { Vehicle } from '../types';
import {
  formatDateShort,
  formatINR,
  getPaymentStatusTextClass,
  getStatusTextClass,
} from '../utils/format';
import { supabase } from '../utils/supabase';
import {
  CustomerServiceHistoryItem,
  CustomerServiceHistorySummary,
  fetchCustomerServiceHistory,
} from '../utils/supabaseDb';

interface CustomerServiceHistoryProps {
  userId: string;
  workshopId: string | null;
  customerId: string;
  customerName: string;
  /** Bumps after Supabase writes complete (create/edit/complete job, payments, invoices). */
  refreshVersion: number;
  /** Optional controlled vehicle filter so parent "Filter history" actions on vehicle rows work. */
  selectedVehicleId: string;
  onChangeVehicleId: (vehicleId: string) => void;
  /** Fallback vehicle options shown while initial fetch is loading. */
  knownVehicles: Vehicle[];
  onOpenJobDetail: (jobId: string) => void;
  onQuickNewJob: (customerId: string, vehicleId?: string) => void;
}

const EMPTY_SUMMARY: CustomerServiceHistorySummary = {
  totalServices: 0,
  totalBilled: 0,
  totalPaid: 0,
  totalBalanceDue: 0,
};

export function CustomerServiceHistory({
  userId,
  workshopId,
  customerId,
  customerName,
  refreshVersion,
  selectedVehicleId,
  onChangeVehicleId,
  knownVehicles,
  onOpenJobDetail,
  onQuickNewJob,
}: CustomerServiceHistoryProps) {
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<CustomerServiceHistoryItem[]>([]);
  const [summary, setSummary] = useState<CustomerServiceHistorySummary>(EMPTY_SUMMARY);
  const [vehicleOptions, setVehicleOptions] = useState<Vehicle[]>(knownVehicles);

  const reqSeqRef = useRef(0);
  const loadedKeyRef = useRef<string | null>(null);
  const tenantCustomerKey = `${workshopId || ''}:${customerId}`;

  // Keep vehicle dropdown synced if parent adds/removes a vehicle before refetch completes
  useEffect(() => {
    setVehicleOptions(knownVehicles);
  }, [knownVehicles]);

  // Reset date filters and displayed rows when switching to a different customer
  useEffect(() => {
    setDateFrom('');
    setDateTo('');
    setItems([]);
    setSummary(EMPTY_SUMMARY);
    setError(null);
    loadedKeyRef.current = null;
  }, [customerId, workshopId]);

  const dateRangeInvalid = Boolean(dateFrom && dateTo && dateFrom > dateTo);
  const hasActiveFilters =
    selectedVehicleId !== 'all' || Boolean(dateFrom) || Boolean(dateTo);

  const loadHistory = useCallback(
    async (preferBackground = false) => {
      if (!workshopId || !userId || !customerId) {
        setLoading(false);
        setRefreshing(false);
        setError(
          'Your workshop cloud connection is not ready yet. Please wait or retry.'
        );
        return;
      }

      if (dateRangeInvalid) {
        setLoading(false);
        setRefreshing(false);
        setError('Start date cannot be after end date.');
        return;
      }

      const myReqId = ++reqSeqRef.current;
      const isSameLoadedCustomer = loadedKeyRef.current === tenantCustomerKey;
      if (preferBackground && isSameLoadedCustomer) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const result = await fetchCustomerServiceHistory(
          userId,
          workshopId,
          customerId,
          {
            vehicleId: selectedVehicleId !== 'all' ? selectedVehicleId : undefined,
            dateFrom: dateFrom || undefined,
            dateTo: dateTo || undefined,
          }
        );

        if (reqSeqRef.current !== myReqId) return;

        if (!result.customerExists) {
          setItems([]);
          setSummary(EMPTY_SUMMARY);
          setError('Customer record was not found in this workshop.');
          return;
        }

        setVehicleOptions(result.vehicles);
        setItems(result.items);
        setSummary(result.summary);
        loadedKeyRef.current = tenantCustomerKey;
      } catch (err) {
        if (reqSeqRef.current !== myReqId) return;
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load customer service history from Supabase.'
        );
      } finally {
        if (reqSeqRef.current === myReqId) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [
      userId,
      workshopId,
      customerId,
      tenantCustomerKey,
      selectedVehicleId,
      dateFrom,
      dateTo,
      dateRangeInvalid,
    ]
  );

  // Fetch directly from Supabase whenever customer, filters, or committed write version changes
  useEffect(() => {
    void loadHistory(loadedKeyRef.current === tenantCustomerKey);
  }, [loadHistory, tenantCustomerKey, refreshVersion]);

  // Subscribe to live workshop-scoped changes so history updates across tabs/devices too
  useEffect(() => {
    if (!supabase || !workshopId || !customerId) return;

    const channelName = `service-history-${workshopId}-${customerId}`;
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'repair_jobs',
          filter: `workshop_id=eq.${workshopId}`,
        },
        (payload) => {
          const newCust = (payload.new as { customer_id?: string } | null)?.customer_id;
          const oldCust = (payload.old as { customer_id?: string } | null)?.customer_id;
          if (newCust === customerId || oldCust === customerId || (!newCust && !oldCust)) {
            void loadHistory(true);
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'payments',
          filter: `workshop_id=eq.${workshopId}`,
        },
        () => {
          void loadHistory(true);
        }
      )
      .subscribe();

    return () => {
      void supabase?.removeChannel(channel);
    };
  }, [workshopId, customerId, loadHistory]);

  const handleClearFilters = () => {
    onChangeVehicleId('all');
    setDateFrom('');
    setDateTo('');
    setError(null);
  };

  return (
    <section
      aria-labelledby="service-history-heading"
      className="border border-slate-200 rounded-xl bg-white overflow-hidden"
    >
      {/* Section Header */}
      <div className="px-4 sm:px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2
            id="service-history-heading"
            className="text-base font-semibold text-slate-900"
          >
            Service History
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            All repair jobs for {customerName}, loaded live from Supabase
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadHistory(true)}
            disabled={loading || refreshing}
            className="min-h-[40px] px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-60 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`}
            />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() =>
              onQuickNewJob(
                customerId,
                selectedVehicleId !== 'all' ? selectedVehicleId : undefined
              )
            }
            className="min-h-[40px] px-3.5 py-1.5 text-xs font-medium text-white bg-brand-600 hover:bg-brand-700 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <Wrench className="w-3.5 h-3.5" />
            <span>Log Repair Job</span>
          </button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="px-4 sm:px-5 py-3.5 bg-slate-50/60 border-b border-slate-200 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label
              htmlFor="sh-vehicle-filter"
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              Vehicle
            </label>
            <select
              id="sh-vehicle-filter"
              value={selectedVehicleId}
              onChange={(e) => onChangeVehicleId(e.target.value)}
              className="w-full min-h-[44px] sm:min-h-[40px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
            >
              <option value="all">All Vehicles ({vehicleOptions.length})</option>
              {vehicleOptions.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.brand} {v.model} ({v.registrationNumber})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="sh-date-from"
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              Service Date From
            </label>
            <input
              id="sh-date-from"
              type="date"
              value={dateFrom}
              max={dateTo || undefined}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full min-h-[44px] sm:min-h-[40px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-mono tabular-nums text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
            />
          </div>

          <div>
            <label
              htmlFor="sh-date-to"
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              Service Date To
            </label>
            <input
              id="sh-date-to"
              type="date"
              value={dateTo}
              min={dateFrom || undefined}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full min-h-[44px] sm:min-h-[40px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-mono tabular-nums text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
            />
          </div>
        </div>

        {hasActiveFilters && (
          <div className="flex items-center justify-between gap-2 text-xs text-slate-600">
            <span>
              Showing filtered records
              {selectedVehicleId !== 'all' ? ' · selected vehicle' : ''}
              {dateFrom ? ` · from ${formatDateShort(dateFrom)}` : ''}
              {dateTo ? ` · to ${formatDateShort(dateTo)}` : ''}
            </span>
            <button
              type="button"
              onClick={handleClearFilters}
              className="font-medium text-brand-600 hover:text-brand-700 inline-flex items-center gap-1 py-1 whitespace-nowrap shrink-0"
            >
              <X className="w-3.5 h-3.5" />
              <span>Clear Filters</span>
            </button>
          </div>
        )}
      </div>

      {/* Unboxed Summary Strip */}
      {!loading && !error && items.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 divide-x divide-slate-100 border-b border-slate-200 bg-white">
          <div className="px-4 sm:px-5 py-3">
            <p className="text-xs text-slate-500">Total Services</p>
            <p className="mt-0.5 text-lg font-bold font-mono tabular-nums text-slate-900">
              {summary.totalServices}
            </p>
          </div>
          <div className="px-4 sm:px-5 py-3">
            <p className="text-xs text-slate-500">Total Billed</p>
            <p className="mt-0.5 text-lg font-bold font-mono tabular-nums text-slate-900">
              {formatINR(summary.totalBilled)}
            </p>
          </div>
          <div className="px-4 sm:px-5 py-3">
            <p className="text-xs text-slate-500">Total Paid</p>
            <p className="mt-0.5 text-lg font-bold font-mono tabular-nums text-emerald-700">
              {formatINR(summary.totalPaid)}
            </p>
          </div>
          <div className="px-4 sm:px-5 py-3">
            <p className="text-xs text-slate-500">Balance Due</p>
            <p
              className={`mt-0.5 text-lg font-bold font-mono tabular-nums ${
                summary.totalBalanceDue > 0 ? 'text-red-700' : 'text-slate-900'
              }`}
            >
              {formatINR(summary.totalBalanceDue)}
            </p>
          </div>
        </div>
      )}

      {/* Content Area: Loading / Error / Empty / Data */}
      {loading ? (
        <div className="px-4 sm:px-5 py-12 flex flex-col items-center justify-center gap-2.5 text-sm text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin text-brand-600" />
          <span>Loading service history from Supabase...</span>
        </div>
      ) : error ? (
        <div className="px-4 sm:px-5 py-8">
          <div className="px-4 py-3.5 rounded-lg border border-red-200 bg-red-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-sm text-red-900">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Could not load service history</p>
                <p className="text-xs text-red-700 mt-0.5">{error}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadHistory(false)}
              className="min-h-[40px] px-3.5 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
            >
              Retry
            </button>
          </div>
        </div>
      ) : items.length === 0 ? (
        <div className="px-4 sm:px-5 py-12 text-center">
          <p className="text-sm font-medium text-slate-700">
            {hasActiveFilters
              ? 'No service records match the selected filters.'
              : 'No repair jobs recorded for this customer yet.'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {hasActiveFilters
              ? 'Try clearing the vehicle or service date filter to view all records.'
              : 'When you create a repair job for this customer, it will appear here automatically.'}
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={handleClearFilters}
                className="min-h-[40px] px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Clear Filters
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onQuickNewJob(customerId)}
                className="min-h-[42px] px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium rounded-lg inline-flex items-center gap-1.5"
              >
                <Wrench className="w-4 h-4" />
                <span>Log First Repair Job</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 pl-5 pr-3 whitespace-nowrap">Service Date</th>
                  <th className="py-3 px-3 whitespace-nowrap">Vehicle</th>
                  <th className="py-3 px-3">Repair Description</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Total Bill</th>
                  <th className="py-3 px-3 whitespace-nowrap">Payment Status</th>
                  <th className="py-3 pl-3 pr-5 whitespace-nowrap">Job Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {items.map((item) => (
                  <tr
                    key={item.jobId}
                    onClick={() => onOpenJobDetail(item.jobId)}
                    tabIndex={0}
                    role="button"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onOpenJobDetail(item.jobId);
                      }
                    }}
                    className="hover:bg-slate-50/80 focus:bg-blue-50/40 focus:outline-none cursor-pointer transition-colors"
                  >
                    <td className="py-3.5 pl-5 pr-3 whitespace-nowrap align-top">
                      <p className="font-mono tabular-nums text-xs font-medium text-slate-900">
                        {formatDateShort(item.serviceDate)}
                      </p>
                      <p className="mt-0.5 font-mono tabular-nums text-[11px] text-brand-600">
                        {item.jobId}
                      </p>
                    </td>

                    <td className="py-3.5 px-3 whitespace-nowrap align-top">
                      <p className="text-sm font-medium text-slate-900">
                        {item.vehicleLabel}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        <span className="font-mono tabular-nums">
                          {item.vehicleRegistration}
                        </span>
                        {item.vehicleType ? ` · ${item.vehicleType}` : ''}
                      </p>
                    </td>

                    <td className="py-3.5 px-3 max-w-[300px] align-top">
                      <p
                        className="text-sm text-slate-800 line-clamp-2"
                        title={item.problemDescription}
                      >
                        {item.problemDescription}
                      </p>
                      {item.invoiceNumber && (
                        <p className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
                          Invoice {item.invoiceNumber}
                        </p>
                      )}
                    </td>

                    <td className="py-3.5 px-3 text-right whitespace-nowrap align-top">
                      <p className="font-mono tabular-nums text-sm font-semibold text-slate-900">
                        {formatINR(item.totalBillAmount)}
                      </p>
                      {item.balanceDue > 0 && item.totalPaid > 0 && (
                        <p className="mt-0.5 font-mono tabular-nums text-[11px] text-slate-500">
                          Due {formatINR(item.balanceDue)}
                        </p>
                      )}
                    </td>

                    <td className="py-3.5 px-3 whitespace-nowrap align-top">
                      <p
                        className={`text-xs font-semibold ${getPaymentStatusTextClass(
                          item.paymentStatus
                        )}`}
                      >
                        {item.paymentStatus}
                      </p>
                      {item.totalPaid > 0 && (
                        <p className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
                          Paid {formatINR(item.totalPaid)}
                          {item.lastPaymentMethod ? ` · ${item.lastPaymentMethod}` : ''}
                        </p>
                      )}
                    </td>

                    <td className="py-3.5 pl-3 pr-5 whitespace-nowrap align-top">
                      <p
                        className={`text-xs font-semibold ${getStatusTextClass(
                          item.jobStatus
                        )}`}
                      >
                        {item.jobStatus}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
                        Est. {formatDateShort(item.expectedDeliveryDate)}
                      </p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked List (Android friendly, zero horizontal scroll) */}
          <div className="md:hidden divide-y divide-slate-100">
            {items.map((item) => (
              <button
                key={item.jobId}
                type="button"
                onClick={() => onOpenJobDetail(item.jobId)}
                className="w-full text-left px-4 py-3.5 hover:bg-slate-50 active:bg-slate-100/70 transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-mono tabular-nums text-slate-600">
                      {formatDateShort(item.serviceDate)}
                      <span className="text-slate-400"> · </span>
                      <span className="font-semibold text-brand-600">
                        {item.jobId}
                      </span>
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-900 truncate">
                      {item.vehicleLabel}
                    </p>
                    <p className="text-xs text-slate-500">
                      <span className="font-mono tabular-nums">
                        {item.vehicleRegistration}
                      </span>
                      {item.vehicleType ? ` · ${item.vehicleType}` : ''}
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold font-mono tabular-nums text-slate-900">
                      {formatINR(item.totalBillAmount)}
                    </p>
                    {item.balanceDue > 0 && item.totalPaid > 0 && (
                      <p className="mt-0.5 text-[11px] font-mono tabular-nums text-slate-500">
                        Due {formatINR(item.balanceDue)}
                      </p>
                    )}
                  </div>
                </div>

                <p className="mt-2 text-xs text-slate-700 line-clamp-2 leading-relaxed">
                  {item.problemDescription}
                </p>

                <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                  <span
                    className={`font-semibold ${getStatusTextClass(item.jobStatus)}`}
                  >
                    {item.jobStatus}
                  </span>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span
                    className={`font-semibold ${getPaymentStatusTextClass(
                      item.paymentStatus
                    )}`}
                  >
                    {item.paymentStatus}
                  </span>
                  {item.invoiceNumber && (
                    <>
                      <span className="text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-mono tabular-nums text-slate-500">
                        {item.invoiceNumber}
                      </span>
                    </>
                  )}
                </div>
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
