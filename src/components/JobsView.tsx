import { useMemo, useState } from 'react';
import { Edit2, Plus, Search, Trash2, X } from 'lucide-react';
import {
  Customer,
  REPAIR_STATUSES,
  RepairJob,
  RepairStatus,
  Vehicle,
} from '../types';
import {
  formatDateDayMonth,
  formatINR,
  getStatusTextClass,
} from '../utils/format';

type SortOption = 'newest' | 'delivery' | 'cost';

interface JobsViewProps {
  customers: Customer[];
  vehicles: Vehicle[];
  jobs: RepairJob[];
  statusFilter: RepairStatus | 'All';
  onChangeStatusFilter: (status: RepairStatus | 'All') => void;
  onUpdateJobStatus: (jobId: string, status: RepairStatus) => void;
  onOpenNewJob: () => void;
  onOpenEditJob: (job: RepairJob) => void;
  onOpenJobDetail: (jobId: string) => void;
  onRequestDeleteJob: (job: RepairJob) => void;
}

export function JobsView({
  customers,
  vehicles,
  jobs,
  statusFilter,
  onChangeStatusFilter,
  onUpdateJobStatus,
  onOpenNewJob,
  onOpenEditJob,
  onOpenJobDetail,
  onRequestDeleteJob,
}: JobsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('newest');

  const customerMap = useMemo(() => {
    const map = new Map<string, Customer>();
    customers.forEach((c) => map.set(c.id, c));
    return map;
  }, [customers]);

  const vehicleMap = useMemo(() => {
    const map = new Map<string, Vehicle>();
    vehicles.forEach((v) => map.set(v.id, v));
    return map;
  }, [vehicles]);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { All: jobs.length };
    REPAIR_STATUSES.forEach((s) => {
      counts[s] = 0;
    });
    jobs.forEach((j) => {
      counts[j.status] = (counts[j.status] || 0) + 1;
    });
    return counts;
  }, [jobs]);

  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = jobs.filter((job) => {
      if (statusFilter !== 'All' && job.status !== statusFilter) return false;
      if (!q) return true;
      const customer = customerMap.get(job.customerId);
      const vehicle = vehicleMap.get(job.vehicleId);
      return (
        job.id.toLowerCase().includes(q) ||
        job.problemDescription.toLowerCase().includes(q) ||
        job.status.toLowerCase().includes(q) ||
        (customer?.name.toLowerCase().includes(q) ?? false) ||
        (customer?.phone.toLowerCase().includes(q) ?? false) ||
        (vehicle?.registrationNumber.toLowerCase().includes(q) ?? false) ||
        (vehicle?.brand.toLowerCase().includes(q) ?? false) ||
        (vehicle?.model.toLowerCase().includes(q) ?? false)
      );
    });

    return list.sort((a, b) => {
      if (sortBy === 'delivery') {
        return a.expectedDeliveryDate.localeCompare(b.expectedDeliveryDate);
      }
      if (sortBy === 'cost') {
        return b.repairCost - a.repairCost;
      }
      // newest
      if (a.createdAt !== b.createdAt) {
        return b.createdAt.localeCompare(a.createdAt);
      }
      return b.id.localeCompare(a.id);
    });
  }, [jobs, statusFilter, searchQuery, sortBy, customerMap, vehicleMap]);

  const filteredValue = useMemo(
    () => filteredJobs.reduce((sum, j) => sum + j.repairCost, 0),
    [filteredJobs]
  );

  return (
    <div className="space-y-5">
      {/* Header & Action */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Repair Jobs
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            <span className="font-mono tabular-nums">{filteredJobs.length}</span>{' '}
            {filteredJobs.length === 1 ? 'job' : 'jobs'} shown ·{' '}
            <span className="font-mono tabular-nums text-slate-700 font-medium">
              {formatINR(filteredValue)}
            </span>{' '}
            total value
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenNewJob}
          className="min-h-[44px] sm:min-h-[40px] px-4 py-2 bg-brand-600 hover:bg-brand-700 active:bg-brand-800 text-white text-sm font-medium rounded-lg inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>New Repair Job</span>
        </button>
      </div>

      {/* Search & Sort Row */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search job ID, customer, reg. no., or problem..."
            aria-label="Search repair jobs"
            className="w-full min-h-[44px] pl-10 pr-10 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="min-h-[40px] min-w-[40px] absolute right-1 top-1/2 -translate-y-1/2 flex items-center justify-center text-slate-400 hover:text-slate-700 rounded-md"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <select
          aria-label="Sort repair jobs"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as SortOption)}
          className="min-h-[44px] px-3.5 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-700 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15 shrink-0"
        >
          <option value="newest">Sort: Newest</option>
          <option value="delivery">Sort: Delivery Date</option>
          <option value="cost">Sort: Highest Cost</option>
        </select>
      </div>

      {/* Horizontal Scrollable Status Filter Tabs */}
      <div
        className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto no-scrollbar"
        role="group"
        aria-label="Filter repair jobs by status"
      >
        {(['All', ...REPAIR_STATUSES] as const).map((status) => {
          const active = statusFilter === status;
          return (
            <button
              key={status}
              type="button"
              onClick={() => onChangeStatusFilter(status)}
              className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                active
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>{status}</span>
              <span className="font-mono tabular-nums text-[11px] text-slate-400">
                {statusCounts[status] ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      {/* Jobs List */}
      <section className="border border-slate-200 rounded-xl bg-white overflow-hidden">
        {filteredJobs.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-700">
              {jobs.length === 0
                ? 'No repair jobs created yet.'
                : 'No repair jobs match your current filters.'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {jobs.length === 0
                ? 'Log your first repair job with automatic Job ID generation.'
                : 'Try selecting "All" statuses or clearing your search query.'}
            </p>
            {jobs.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  onChangeStatusFilter('All');
                }}
                className="mt-4 min-h-[40px] px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Reset Filters
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenNewJob}
                className="mt-4 min-h-[42px] px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium rounded-lg"
              >
                Create First Job
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-3 pl-5 pr-3">Job ID</th>
                    <th className="py-3 px-3">Customer &amp; Vehicle</th>
                    <th className="py-3 px-3">Problem</th>
                    <th className="py-3 px-3">Delivery</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3 text-right">Cost</th>
                    <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredJobs.map((job) => {
                    const customer = customerMap.get(job.customerId);
                    const vehicle = vehicleMap.get(job.vehicleId);
                    return (
                      <tr
                        key={job.id}
                        className="hover:bg-slate-50/70 transition-colors"
                      >
                        <td className="py-3.5 pl-5 pr-3 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onOpenJobDetail(job.id)}
                            className="font-mono tabular-nums text-xs font-semibold text-brand-600 hover:text-brand-800 hover:underline"
                          >
                            {job.id}
                          </button>
                        </td>
                        <td className="py-3.5 px-3 min-w-[200px]">
                          <button
                            type="button"
                            onClick={() => onOpenJobDetail(job.id)}
                            className="text-left group"
                          >
                            <div className="font-medium text-slate-900 group-hover:text-brand-600">
                              {customer?.name || 'Unknown Customer'}
                            </div>
                            <div className="text-xs text-slate-500 mt-0.5">
                              <span className="font-mono tabular-nums">
                                {vehicle?.registrationNumber || '—'}
                              </span>
                              <span> · </span>
                              <span>
                                {vehicle ? `${vehicle.brand} ${vehicle.model}` : 'No vehicle'}
                              </span>
                            </div>
                          </button>
                        </td>
                        <td className="py-3.5 px-3 max-w-[240px]">
                          <p className="text-slate-600 truncate">
                            {job.problemDescription}
                          </p>
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap font-mono tabular-nums text-xs text-slate-600">
                          {formatDateDayMonth(job.expectedDeliveryDate)}
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <select
                            aria-label={`Status for ${job.id}`}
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
                        <td className="py-3.5 px-3 text-right whitespace-nowrap font-mono tabular-nums font-semibold text-slate-900">
                          {formatINR(job.repairCost)}
                        </td>
                        <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onOpenEditJob(job)}
                              aria-label={`Edit ${job.id}`}
                              className="p-2 rounded-lg text-slate-500 hover:text-brand-600 hover:bg-blue-50 transition-colors"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onRequestDeleteJob(job)}
                              aria-label={`Delete ${job.id}`}
                              className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-slate-100">
              {filteredJobs.map((job) => {
                const customer = customerMap.get(job.customerId);
                const vehicle = vehicleMap.get(job.vehicleId);
                return (
                  <div key={job.id} className="px-4 py-3.5">
                    <button
                      type="button"
                      onClick={() => onOpenJobDetail(job.id)}
                      className="w-full text-left"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-mono tabular-nums text-slate-500">
                            <span className="font-semibold text-brand-600">{job.id}</span>
                            {' · '}
                            {vehicle?.registrationNumber || '—'}
                          </p>
                          <p className="mt-0.5 text-sm font-semibold text-slate-900 truncate">
                            {vehicle ? `${vehicle.brand} ${vehicle.model}` : 'Unknown Vehicle'}
                          </p>
                        </div>
                        <span className="font-mono tabular-nums text-sm font-semibold text-slate-900 shrink-0">
                          {formatINR(job.repairCost)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600 line-clamp-2">
                        {job.problemDescription}
                      </p>
                      <p className="mt-1.5 text-xs text-slate-500 truncate">
                        {customer?.name || 'Unknown'} · Due {formatDateDayMonth(job.expectedDeliveryDate)}
                      </p>
                    </button>

                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <select
                        aria-label={`Update status for ${job.id}`}
                        value={job.status}
                        onChange={(e) =>
                          onUpdateJobStatus(job.id, e.target.value as RepairStatus)
                        }
                        className={`min-h-[38px] bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-xs font-medium ${getStatusTextClass(
                          job.status
                        )}`}
                      >
                        {REPAIR_STATUSES.map((s) => (
                          <option key={s} value={s} className="text-slate-900">
                            {s}
                          </option>
                        ))}
                      </select>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onOpenEditJob(job)}
                          aria-label={`Edit ${job.id}`}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRequestDeleteJob(job)}
                          aria-label={`Delete ${job.id}`}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
