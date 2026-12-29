import { useMemo, useState } from 'react';
import { ArrowRight, ChevronRight } from 'lucide-react';
import {
  COMPLETED_STATUSES,
  Customer,
  PENDING_STATUSES,
  PageRoute,
  REPAIR_STATUSES,
  RepairJob,
  RepairStatus,
  Vehicle,
} from '../types';
import {
  formatDateDayMonth,
  formatINR,
  formatWeekdayShort,
  getOffsetDateISO,
  getStatusBarClass,
  getStatusTextClass,
  getTodayISO,
} from '../utils/format';

interface DashboardViewProps {
  customers: Customer[];
  vehicles: Vehicle[];
  jobs: RepairJob[];
  onNavigate: (route: PageRoute) => void;
  onFilterJobsByStatus: (status: RepairStatus | 'All') => void;
  onUpdateJobStatus: (jobId: string, status: RepairStatus) => void;
  onOpenJobDetail: (jobId: string) => void;
  onQuickNewJob: () => void;
}

export function DashboardView({
  customers,
  vehicles,
  jobs,
  onNavigate,
  onFilterJobsByStatus,
  onUpdateJobStatus,
  onOpenJobDetail,
  onQuickNewJob,
}: DashboardViewProps) {
  const today = getTodayISO();
  const [selectedBarDate, setSelectedBarDate] = useState<string>(today);

  const customerMap = useMemo(() => {
    const m = new Map<string, Customer>();
    customers.forEach((c) => m.set(c.id, c));
    return m;
  }, [customers]);

  const vehicleMap = useMemo(() => {
    const m = new Map<string, Vehicle>();
    vehicles.forEach((v) => m.set(v.id, v));
    return m;
  }, [vehicles]);

  const stats = useMemo(() => {
    const todaysJobs = jobs.filter((j) => j.createdAt === today);
    const pendingJobs = jobs.filter((j) => PENDING_STATUSES.includes(j.status));
    const completedJobs = jobs.filter((j) => COMPLETED_STATUSES.includes(j.status));

    const realizedRevenue = completedJobs.reduce((sum, j) => sum + j.repairCost, 0);
    const pipelineRevenue = pendingJobs.reduce((sum, j) => sum + j.repairCost, 0);
    const totalRevenue = realizedRevenue + pipelineRevenue;

    return {
      totalCustomers: customers.length,
      totalVehicles: vehicles.length,
      todaysJobsCount: todaysJobs.length,
      pendingJobsCount: pendingJobs.length,
      completedJobsCount: completedJobs.length,
      realizedRevenue,
      pipelineRevenue,
      totalRevenue,
    };
  }, [customers.length, vehicles.length, jobs, today]);

  const statusBreakdown = useMemo(() => {
    return REPAIR_STATUSES.map((status) => {
      const count = jobs.filter((j) => j.status === status).length;
      const pct = jobs.length > 0 ? Math.round((count / jobs.length) * 100) : 0;
      return { status, count, pct };
    });
  }, [jobs]);

  const revenueSeries = useMemo(() => {
    const days: {
      date: string;
      weekday: string;
      label: string;
      revenue: number;
      jobCount: number;
    }[] = [];

    for (let offset = -6; offset <= 0; offset += 1) {
      const date = getOffsetDateISO(offset);
      const dayJobs = jobs.filter((j) => j.createdAt === date);
      const revenue = dayJobs.reduce((sum, j) => sum + j.repairCost, 0);
      days.push({
        date,
        weekday: offset === 0 ? 'Today' : formatWeekdayShort(date),
        label: formatDateDayMonth(date),
        revenue,
        jobCount: dayJobs.length,
      });
    }
    return days;
  }, [jobs]);

  const maxRevenue = useMemo(
    () => Math.max(1000, ...revenueSeries.map((d) => d.revenue)),
    [revenueSeries]
  );

  const selectedDayData =
    revenueSeries.find((d) => d.date === selectedBarDate) ||
    revenueSeries[revenueSeries.length - 1];

  const recentJobs = useMemo(() => {
    return [...jobs]
      .sort((a, b) => {
        if (a.createdAt !== b.createdAt) {
          return b.createdAt.localeCompare(a.createdAt);
        }
        return b.id.localeCompare(a.id);
      })
      .slice(0, 6);
  }, [jobs]);

  const todayDisplay = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="space-y-6 md:space-y-8">
      {/* Page Heading */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Workshop Overview
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">{todayDisplay}</p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('jobs')}
          className="self-start sm:self-auto text-sm font-medium text-brand-600 hover:text-brand-700 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 min-h-[36px]"
        >
          <span>Open job queue</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Primary KPI Strip (6 required dashboard metrics, flat hairline layout) */}
      <section
        aria-label="Key workshop metrics"
        className="border border-slate-200 rounded-xl bg-white overflow-hidden"
      >
        <div className="grid grid-cols-2 lg:grid-cols-6 divide-x divide-y lg:divide-y-0 divide-slate-200">
          <button
            type="button"
            onClick={() => onNavigate('customers')}
            className="text-left p-4 sm:p-5 hover:bg-slate-50/80 transition-colors"
          >
            <p className="text-xs font-medium text-slate-500">Total Customers</p>
            <p className="mt-1.5 text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {stats.totalCustomers}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('vehicles')}
            className="text-left p-4 sm:p-5 hover:bg-slate-50/80 transition-colors"
          >
            <p className="text-xs font-medium text-slate-500">Total Vehicles</p>
            <p className="mt-1.5 text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {stats.totalVehicles}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onFilterJobsByStatus('All')}
            className="text-left p-4 sm:p-5 hover:bg-slate-50/80 transition-colors"
          >
            <p className="text-xs font-medium text-slate-500">Today's Jobs</p>
            <p className="mt-1.5 text-2xl font-bold text-brand-600 font-mono tabular-nums">
              {stats.todaysJobsCount}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onFilterJobsByStatus('Repairing')}
            className="text-left p-4 sm:p-5 hover:bg-slate-50/80 transition-colors"
          >
            <p className="text-xs font-medium text-slate-500">Pending Jobs</p>
            <p className="mt-1.5 text-2xl font-bold text-amber-700 font-mono tabular-nums">
              {stats.pendingJobsCount}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onFilterJobsByStatus('Completed')}
            className="text-left p-4 sm:p-5 hover:bg-slate-50/80 transition-colors"
          >
            <p className="text-xs font-medium text-slate-500">Completed Jobs</p>
            <p className="mt-1.5 text-2xl font-bold text-emerald-700 font-mono tabular-nums">
              {stats.completedJobsCount}
            </p>
          </button>

          <div className="p-4 sm:p-5 bg-slate-50/50">
            <p className="text-xs font-medium text-slate-500">Revenue Summary</p>
            <p className="mt-1.5 text-xl sm:text-2xl font-bold text-slate-900 font-mono tabular-nums truncate">
              {formatINR(stats.realizedRevenue)}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums truncate">
              +{formatINR(stats.pipelineRevenue)} active
            </p>
          </div>
        </div>
      </section>

      {/* Revenue Chart + Repair Status Pipeline */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* 7-Day Revenue Summary Chart */}
        <section className="lg:col-span-7 border border-slate-200 rounded-xl bg-white p-5 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Revenue Summary (Last 7 Days)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Total booked value:{' '}
                <span className="font-mono tabular-nums font-medium text-slate-700">
                  {formatINR(stats.totalRevenue)}
                </span>{' '}
                across {jobs.length} jobs
              </p>
            </div>
            {selectedDayData && (
              <div className="text-left sm:text-right shrink-0">
                <p className="text-sm font-semibold text-slate-900 font-mono tabular-nums">
                  {formatINR(selectedDayData.revenue)}
                </p>
                <p className="text-xs text-slate-500">
                  {selectedDayData.label} · {selectedDayData.jobCount}{' '}
                  {selectedDayData.jobCount === 1 ? 'job' : 'jobs'}
                </p>
              </div>
            )}
          </div>

          <div className="flex-1 pt-6 flex items-end justify-between gap-2 sm:gap-3 min-h-[196px]">
            {revenueSeries.map((day) => {
              const heightPct = day.revenue > 0 ? Math.max(10, Math.round((day.revenue / maxRevenue) * 100)) : 3;
              const isSelected = day.date === selectedBarDate;
              return (
                <button
                  key={day.date}
                  type="button"
                  onClick={() => setSelectedBarDate(day.date)}
                  onMouseEnter={() => setSelectedBarDate(day.date)}
                  className="flex-1 flex flex-col items-center gap-2 h-full justify-end group focus-visible:outline-offset-4 rounded-md"
                >
                  <span className="text-[11px] font-mono tabular-nums text-slate-500 group-hover:text-slate-900 hidden sm:block">
                    {day.revenue > 0 ? `${Math.round(day.revenue / 1000 * 10) / 10}k` : '—'}
                  </span>
                  <div className="w-full h-32 flex items-end justify-center">
                    <div
                      style={{ height: `${heightPct}%` }}
                      className={`w-full max-w-[44px] rounded-t-md transition-colors duration-150 ${
                        day.revenue === 0
                          ? 'bg-slate-100'
                          : isSelected
                          ? 'bg-brand-600'
                          : 'bg-slate-200 group-hover:bg-blue-400'
                      }`}
                    />
                  </div>
                  <span
                    className={`text-[11px] whitespace-nowrap ${
                      isSelected
                        ? 'font-semibold text-slate-900'
                        : 'font-medium text-slate-500'
                    }`}
                  >
                    {day.weekday}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Status Pipeline Breakdown */}
        <section className="lg:col-span-5 border border-slate-200 rounded-xl bg-white p-5 flex flex-col">
          <div className="pb-4 border-b border-slate-100">
            <h2 className="text-base font-semibold text-slate-900">
              Job Status Breakdown
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tap a stage to filter repair jobs
            </p>
          </div>

          <div className="flex-1 pt-3 flex flex-col justify-between divide-y divide-slate-100">
            {statusBreakdown.map(({ status, count, pct }) => (
              <button
                key={status}
                type="button"
                onClick={() => onFilterJobsByStatus(status)}
                className="w-full py-2.5 px-2 -mx-2 rounded-lg hover:bg-slate-50 transition-colors flex flex-col gap-1.5 text-left"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className={`text-sm font-medium ${getStatusTextClass(status)}`}>
                    {status}
                  </span>
                  <span className="text-xs font-mono tabular-nums text-slate-600">
                    {count} {count === 1 ? 'job' : 'jobs'} · {pct}%
                  </span>
                </div>
                <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    style={{ width: `${pct}%` }}
                    className={`h-full rounded-full ${getStatusBarClass(status)}`}
                  />
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Recent Repair Jobs */}
      <section className="border border-slate-200 rounded-xl bg-white overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Recent Repair Jobs
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Latest entries sorted by intake date
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('jobs')}
            className="text-xs sm:text-sm font-medium text-brand-600 hover:text-brand-700 inline-flex items-center gap-1 whitespace-nowrap shrink-0 min-h-[36px]"
          >
            <span>View all ({jobs.length})</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {recentJobs.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm text-slate-600">No repair jobs logged yet.</p>
            <button
              type="button"
              onClick={onQuickNewJob}
              className="mt-4 min-h-[42px] px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium rounded-lg transition-colors"
            >
              Create First Repair Job
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-3 pl-5 pr-3">Job ID</th>
                    <th className="py-3 px-3">Vehicle &amp; Customer</th>
                    <th className="py-3 px-3">Problem</th>
                    <th className="py-3 px-3">Delivery</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 pl-3 pr-5 text-right">Cost</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {recentJobs.map((job) => {
                    const customer = customerMap.get(job.customerId);
                    const vehicle = vehicleMap.get(job.vehicleId);
                    return (
                      <tr
                        key={job.id}
                        className="hover:bg-slate-50/70 transition-colors"
                      >
                        <td className="py-3 pl-5 pr-3 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onOpenJobDetail(job.id)}
                            className="font-mono tabular-nums text-xs font-semibold text-brand-600 hover:text-brand-800 hover:underline"
                          >
                            {job.id}
                          </button>
                        </td>
                        <td className="py-3 px-3 min-w-[200px]">
                          <button
                            type="button"
                            onClick={() => onOpenJobDetail(job.id)}
                            className="text-left group"
                          >
                            <div className="font-medium text-slate-900 group-hover:text-brand-600">
                              {vehicle ? `${vehicle.brand} ${vehicle.model}` : 'Unknown Vehicle'}
                            </div>
                            <div className="text-xs text-slate-500 mt-0.5">
                              <span className="font-mono tabular-nums">
                                {vehicle?.registrationNumber || '—'}
                              </span>
                              <span aria-hidden="true"> · </span>
                              <span>{customer?.name || 'Unknown Customer'}</span>
                            </div>
                          </button>
                        </td>
                        <td className="py-3 px-3 max-w-[280px]">
                          <p className="text-slate-600 truncate">
                            {job.problemDescription}
                          </p>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap font-mono tabular-nums text-xs text-slate-600">
                          {formatDateDayMonth(job.expectedDeliveryDate)}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <select
                            aria-label={`Change status for ${job.id}`}
                            value={job.status}
                            onChange={(e) =>
                              onUpdateJobStatus(job.id, e.target.value as RepairStatus)
                            }
                            className={`bg-transparent border border-slate-200 hover:border-slate-300 rounded-md px-2 py-1 text-xs font-medium cursor-pointer focus:border-brand-600 ${getStatusTextClass(
                              job.status
                            )}`}
                          >
                            {REPAIR_STATUSES.map((s) => (
                              <option key={s} value={s} className="text-slate-900">
                                {s}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap font-mono tabular-nums font-semibold text-slate-900">
                          {formatINR(job.repairCost)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Touch Cards */}
            <div className="md:hidden divide-y divide-slate-100">
              {recentJobs.map((job) => {
                const customer = customerMap.get(job.customerId);
                const vehicle = vehicleMap.get(job.vehicleId);
                return (
                  <button
                    key={job.id}
                    type="button"
                    onClick={() => onOpenJobDetail(job.id)}
                    className="w-full text-left px-4 py-3.5 hover:bg-slate-50 active:bg-slate-100 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-mono tabular-nums text-slate-500">
                          {job.id} · {vehicle?.registrationNumber || '—'}
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-slate-900 truncate">
                          {vehicle ? `${vehicle.brand} ${vehicle.model}` : 'Unknown Vehicle'}
                        </p>
                      </div>
                      <span className="font-mono tabular-nums text-sm font-semibold text-slate-900 shrink-0">
                        {formatINR(job.repairCost)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600 truncate">
                      {job.problemDescription}
                    </p>
                    <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-500 truncate">
                        {customer?.name || 'Unknown'} · Due {formatDateDayMonth(job.expectedDeliveryDate)}
                      </span>
                      <span className={`font-medium shrink-0 ${getStatusTextClass(job.status)}`}>
                        {job.status}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
