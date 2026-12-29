import React, { useEffect, useMemo, useState } from 'react';
import {
  Edit2,
  FileText,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  Customer,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  PaymentMethod,
  PaymentRecord,
  PaymentStatus,
  RepairJob,
  Vehicle,
} from '../types';
import { PaymentInput } from '../hooks/useGarageStore';
import {
  derivePaymentStatus,
  formatDateDayMonth,
  formatINR,
  getPaymentStatusTextClass,
  getTodayISO,
} from '../utils/format';
import { Modal } from './ui/Modal';
import { ConfirmDialog } from './ui/ConfirmDialog';

interface PaymentsViewProps {
  customers: Customer[];
  vehicles: Vehicle[];
  jobs: RepairJob[];
  payments: PaymentRecord[];
  previewNextPaymentId: string;
  preselectedJobId?: string | null;
  onClearPreselectedJob?: () => void;
  onAddPayment: (input: PaymentInput) => PaymentRecord;
  onUpdatePayment: (id: string, input: PaymentInput) => void;
  onDeletePayment: (id: string) => void;
  onCreateInvoiceForJob: (jobId: string) => void;
  onNotify: (message: string) => void;
}

interface PaymentFormState {
  jobId: string;
  totalRepairCost: string;
  advancePayment: string;
  additionalPayment: string;
  method: PaymentMethod;
  paymentDate: string;
  notes: string;
}

export function PaymentsView({
  customers,
  vehicles,
  jobs,
  payments,
  previewNextPaymentId,
  preselectedJobId,
  onClearPreselectedJob,
  onAddPayment,
  onUpdatePayment,
  onDeletePayment,
  onCreateInvoiceForJob,
  onNotify,
}: PaymentsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<PaymentStatus | 'All'>('All');
  const [methodFilter, setMethodFilter] = useState<PaymentMethod | 'All'>('All');

  const [formOpen, setFormOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState<PaymentRecord | null>(null);
  const [deletingPayment, setDeletingPayment] = useState<PaymentRecord | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [form, setForm] = useState<PaymentFormState>({
    jobId: '',
    totalRepairCost: '0',
    advancePayment: '0',
    additionalPayment: '0',
    method: 'UPI',
    paymentDate: getTodayISO(),
    notes: '',
  });

  const jobMap = useMemo(() => new Map(jobs.map((j) => [j.id, j])), [jobs]);
  const customerMap = useMemo(
    () => new Map(customers.map((c) => [c.id, c])),
    [customers]
  );
  const vehicleMap = useMemo(
    () => new Map(vehicles.map((v) => [v.id, v])),
    [vehicles]
  );

  // Open preselected job automatically when routed from Job Detail
  useEffect(() => {
    if (!preselectedJobId) return;
    const job = jobMap.get(preselectedJobId);
    const existing = payments.find((p) => p.jobId === preselectedJobId);
    setFormError(null);

    if (existing) {
      setEditingPayment(existing);
      setForm({
        jobId: existing.jobId,
        totalRepairCost: String(existing.totalRepairCost),
        advancePayment: String(existing.advancePayment),
        additionalPayment: String(existing.additionalPayment),
        method: existing.method,
        paymentDate: existing.paymentDate,
        notes: existing.notes || '',
      });
    } else if (job) {
      setEditingPayment(null);
      setForm({
        jobId: job.id,
        totalRepairCost: String(job.repairCost),
        advancePayment: '0',
        additionalPayment: '0',
        method: 'UPI',
        paymentDate: getTodayISO(),
        notes: '',
      });
    }
    setFormOpen(true);
    onClearPreselectedJob?.();
  }, [preselectedJobId, jobMap, payments, onClearPreselectedJob]);

  const stats = useMemo(() => {
    const totalCollected = payments.reduce(
      (sum, p) => sum + p.advancePayment + p.additionalPayment,
      0
    );
    const totalRemaining = payments.reduce(
      (sum, p) => sum + p.remainingBalance,
      0
    );
    const paidCount = payments.filter((p) => p.status === 'Paid').length;
    const partialCount = payments.filter(
      (p) => p.status === 'Partially Paid'
    ).length;
    const unpaidCount = payments.filter((p) => p.status === 'Unpaid').length;

    return {
      totalCollected,
      totalRemaining,
      paidCount,
      partialCount,
      unpaidCount,
    };
  }, [payments]);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { All: payments.length };
    PAYMENT_STATUSES.forEach((s) => {
      counts[s] = 0;
    });
    payments.forEach((p) => {
      counts[p.status] = (counts[p.status] || 0) + 1;
    });
    return counts;
  }, [payments]);

  const filteredPayments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return payments
      .filter((payment) => {
        if (statusFilter !== 'All' && payment.status !== statusFilter) return false;
        if (methodFilter !== 'All' && payment.method !== methodFilter) return false;
        if (!q) return true;
        const job = jobMap.get(payment.jobId);
        const customer = job ? customerMap.get(job.customerId) : undefined;
        const vehicle = job ? vehicleMap.get(job.vehicleId) : undefined;
        return (
          payment.id.toLowerCase().includes(q) ||
          payment.jobId.toLowerCase().includes(q) ||
          payment.method.toLowerCase().includes(q) ||
          (payment.notes?.toLowerCase().includes(q) ?? false) ||
          (customer?.name.toLowerCase().includes(q) ?? false) ||
          (customer?.phone.toLowerCase().includes(q) ?? false) ||
          (vehicle?.registrationNumber.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => {
        if (a.paymentDate !== b.paymentDate) {
          return b.paymentDate.localeCompare(a.paymentDate);
        }
        return b.id.localeCompare(a.id);
      });
  }, [payments, statusFilter, methodFilter, searchQuery, jobMap, customerMap, vehicleMap]);

  const openNewPaymentModal = () => {
    // Prefer a job that does not yet have a payment record
    const paidJobIds = new Set(payments.map((p) => p.jobId));
    const defaultJob = jobs.find((j) => !paidJobIds.has(j.id)) || jobs[0];

    setEditingPayment(null);
    setFormError(null);
    setForm({
      jobId: defaultJob?.id || '',
      totalRepairCost: defaultJob ? String(defaultJob.repairCost) : '0',
      advancePayment: '0',
      additionalPayment: '0',
      method: 'UPI',
      paymentDate: getTodayISO(),
      notes: '',
    });
    setFormOpen(true);
  };

  const openEditPaymentModal = (payment: PaymentRecord) => {
    setEditingPayment(payment);
    setFormError(null);
    setForm({
      jobId: payment.jobId,
      totalRepairCost: String(payment.totalRepairCost),
      advancePayment: String(payment.advancePayment),
      additionalPayment: String(payment.additionalPayment),
      method: payment.method,
      paymentDate: payment.paymentDate,
      notes: payment.notes || '',
    });
    setFormOpen(true);
  };

  const handleJobSelect = (nextJobId: string) => {
    const job = jobMap.get(nextJobId);
    setForm((prev) => ({
      ...prev,
      jobId: nextJobId,
      totalRepairCost: job ? String(job.repairCost) : '0',
    }));
    setFormError(null);
  };

  // Live calculated figures inside form
  const formTotalCost = Math.max(0, Number(form.totalRepairCost) || 0);
  const formAdvance = Math.max(0, Number(form.advancePayment) || 0);
  const formAdditional = Math.max(0, Number(form.additionalPayment) || 0);
  const formTotalPaid = formAdvance + formAdditional;
  const formRemaining = Math.max(0, formTotalCost - formTotalPaid);
  const formStatus = derivePaymentStatus(formTotalCost, formTotalPaid);

  const selectedFormJob = form.jobId ? jobMap.get(form.jobId) : undefined;
  const selectedFormCustomer = selectedFormJob
    ? customerMap.get(selectedFormJob.customerId)
    : undefined;
  const selectedFormVehicle = selectedFormJob
    ? vehicleMap.get(selectedFormJob.vehicleId)
    : undefined;

  const handleFillBalance = () => {
    const needed = Math.max(0, formTotalCost - formAdvance);
    setForm((prev) => ({ ...prev, additionalPayment: String(needed) }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.jobId) {
      setFormError('Please select a repair job.');
      return;
    }
    if (formAdvance < 0 || formAdditional < 0) {
      setFormError('Payment amounts cannot be negative.');
      return;
    }

    const payload: PaymentInput = {
      jobId: form.jobId,
      totalRepairCost: formTotalCost,
      advancePayment: formAdvance,
      additionalPayment: formAdditional,
      method: form.method,
      paymentDate: form.paymentDate || getTodayISO(),
      notes: form.notes,
    };

    if (editingPayment) {
      onUpdatePayment(editingPayment.id, payload);
      onNotify(`Updated payment ${editingPayment.id}`);
    } else {
      const created = onAddPayment(payload);
      onNotify(`Recorded payment ${created.id}`);
    }

    setFormOpen(false);
    setEditingPayment(null);
  };

  return (
    <div className="space-y-5">
      {/* Header & CTA */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Payments
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            <span className="font-mono tabular-nums">{payments.length}</span>{' '}
            {payments.length === 1 ? 'payment record' : 'payment records'} · track advances, balances &amp; methods
          </p>
        </div>

        <button
          type="button"
          onClick={openNewPaymentModal}
          disabled={jobs.length === 0}
          className="min-h-[44px] sm:min-h-[40px] px-4 py-2 bg-brand-600 hover:bg-brand-700 disabled:bg-slate-300 active:bg-brand-800 text-white text-sm font-medium rounded-lg inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>Record Payment</span>
        </button>
      </div>

      {/* KPI Strip */}
      <section
        aria-label="Payment summary metrics"
        className="border border-slate-200 rounded-xl bg-white overflow-hidden"
      >
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-x divide-y lg:divide-y-0 divide-slate-200">
          <div className="p-4 sm:p-5">
            <p className="text-xs font-medium text-slate-500">Total Collected</p>
            <p className="mt-1.5 text-xl sm:text-2xl font-bold font-mono tabular-nums text-emerald-700 truncate">
              {formatINR(stats.totalCollected)}
            </p>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-xs font-medium text-slate-500">Remaining Balance</p>
            <p className="mt-1.5 text-xl sm:text-2xl font-bold font-mono tabular-nums text-amber-700 truncate">
              {formatINR(stats.totalRemaining)}
            </p>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-xs font-medium text-slate-500">Paid Records</p>
            <p className="mt-1.5 text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900">
              {stats.paidCount}
            </p>
          </div>
          <div className="p-4 sm:p-5 bg-slate-50/50">
            <p className="text-xs font-medium text-slate-500">Partial / Unpaid</p>
            <p className="mt-1.5 text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900">
              {stats.partialCount + stats.unpaidCount}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
              {stats.partialCount} partial · {stats.unpaidCount} unpaid
            </p>
          </div>
        </div>
      </section>

      {/* Search + Method Filter */}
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
            placeholder="Search payment ID, job ID, customer, or reg. no..."
            aria-label="Search payments"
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
          aria-label="Filter by payment method"
          value={methodFilter}
          onChange={(e) => setMethodFilter(e.target.value as PaymentMethod | 'All')}
          className="min-h-[44px] px-3.5 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-700 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15 shrink-0"
        >
          <option value="All">All Methods</option>
          {PAYMENT_METHODS.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </div>

      {/* Status Filter Tabs */}
      <div
        className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto no-scrollbar"
        role="group"
        aria-label="Filter payments by status"
      >
        {(['All', ...PAYMENT_STATUSES] as const).map((status) => {
          const active = statusFilter === status;
          return (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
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

      {/* Payment History List */}
      <section className="border border-slate-200 rounded-xl bg-white overflow-hidden">
        {filteredPayments.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-700">
              {payments.length === 0
                ? 'No payment records yet.'
                : 'No payment records match your current filters.'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {payments.length === 0
                ? 'Record an advance or final payment against any repair job.'
                : 'Try resetting your search or status filter.'}
            </p>
            {payments.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('All');
                  setMethodFilter('All');
                }}
                className="mt-4 min-h-[40px] px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Reset Filters
              </button>
            ) : (
              <button
                type="button"
                onClick={openNewPaymentModal}
                disabled={jobs.length === 0}
                className="mt-4 min-h-[42px] px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium rounded-lg"
              >
                Record First Payment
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
                    <th className="py-3 pl-5 pr-3">Payment / Job</th>
                    <th className="py-3 px-3">Customer &amp; Vehicle</th>
                    <th className="py-3 px-3">Method &amp; Date</th>
                    <th className="py-3 px-3 text-right">Total Cost</th>
                    <th className="py-3 px-3 text-right">Paid</th>
                    <th className="py-3 px-3 text-right">Balance</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredPayments.map((payment) => {
                    const job = jobMap.get(payment.jobId);
                    const customer = job ? customerMap.get(job.customerId) : undefined;
                    const vehicle = job ? vehicleMap.get(job.vehicleId) : undefined;
                    const totalPaid = payment.advancePayment + payment.additionalPayment;

                    return (
                      <tr
                        key={payment.id}
                        className="hover:bg-slate-50/70 transition-colors"
                      >
                        <td className="py-3.5 pl-5 pr-3 whitespace-nowrap">
                          <div className="font-mono tabular-nums text-xs font-semibold text-slate-900">
                            {payment.id}
                          </div>
                          <div className="font-mono tabular-nums text-[11px] text-brand-600 mt-0.5">
                            {payment.jobId}
                          </div>
                        </td>
                        <td className="py-3.5 px-3 min-w-[180px]">
                          <div className="font-medium text-slate-900">
                            {customer?.name || 'Unknown Customer'}
                          </div>
                          <div className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
                            {vehicle?.registrationNumber || '—'}
                          </div>
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap text-xs">
                          <div className="font-medium text-slate-700">{payment.method}</div>
                          <div className="font-mono tabular-nums text-slate-500 mt-0.5">
                            {formatDateDayMonth(payment.paymentDate)}
                          </div>
                        </td>
                        <td className="py-3.5 px-3 text-right whitespace-nowrap font-mono tabular-nums text-slate-700">
                          {formatINR(payment.totalRepairCost)}
                        </td>
                        <td className="py-3.5 px-3 text-right whitespace-nowrap">
                          <div className="font-mono tabular-nums font-medium text-emerald-700">
                            {formatINR(totalPaid)}
                          </div>
                          <div className="font-mono tabular-nums text-[11px] text-slate-400">
                            {formatINR(payment.advancePayment)} + {formatINR(payment.additionalPayment)}
                          </div>
                        </td>
                        <td className="py-3.5 px-3 text-right whitespace-nowrap font-mono tabular-nums font-semibold text-slate-900">
                          {formatINR(payment.remainingBalance)}
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <span
                            className={`text-xs font-semibold ${getPaymentStatusTextClass(
                              payment.status
                            )}`}
                          >
                            {payment.status}
                          </span>
                        </td>
                        <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onCreateInvoiceForJob(payment.jobId)}
                              aria-label={`Create invoice for ${payment.jobId}`}
                              title="Generate Invoice"
                              className="p-2 rounded-lg text-slate-500 hover:text-brand-600 hover:bg-blue-50 transition-colors"
                            >
                              <FileText className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditPaymentModal(payment)}
                              aria-label={`Edit payment ${payment.id}`}
                              className="p-2 rounded-lg text-slate-500 hover:text-brand-600 hover:bg-blue-50 transition-colors"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingPayment(payment)}
                              aria-label={`Delete payment ${payment.id}`}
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
              {filteredPayments.map((payment) => {
                const job = jobMap.get(payment.jobId);
                const customer = job ? customerMap.get(job.customerId) : undefined;
                const vehicle = job ? vehicleMap.get(job.vehicleId) : undefined;
                const totalPaid = payment.advancePayment + payment.additionalPayment;

                return (
                  <div key={payment.id} className="px-4 py-3.5 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-mono tabular-nums text-slate-500">
                          <span className="font-semibold text-slate-900">{payment.id}</span>
                          {' · '}
                          <span className="text-brand-600">{payment.jobId}</span>
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-slate-900 truncate">
                          {customer?.name || 'Unknown Customer'}
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          <span className="font-mono tabular-nums">
                            {vehicle?.registrationNumber || '—'}
                          </span>
                          {' · '}
                          {payment.method} · {formatDateDayMonth(payment.paymentDate)}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-semibold shrink-0 ${getPaymentStatusTextClass(
                          payment.status
                        )}`}
                      >
                        {payment.status}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-xs">
                      <div>
                        <p className="text-slate-500">Total</p>
                        <p className="font-mono tabular-nums font-medium text-slate-800">
                          {formatINR(payment.totalRepairCost)}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Paid</p>
                        <p className="font-mono tabular-nums font-medium text-emerald-700">
                          {formatINR(totalPaid)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-slate-500">Balance</p>
                        <p className="font-mono tabular-nums font-semibold text-slate-900">
                          {formatINR(payment.remainingBalance)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onCreateInvoiceForJob(payment.jobId)}
                        className="min-h-[38px] px-3 text-xs font-medium text-brand-600 hover:bg-blue-50 rounded-lg inline-flex items-center gap-1"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Invoice</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditPaymentModal(payment)}
                        className="min-h-[38px] px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg inline-flex items-center gap-1"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingPayment(payment)}
                        aria-label={`Delete payment ${payment.id}`}
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center text-red-600 hover:bg-red-50 rounded-lg"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* Record / Edit Payment Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingPayment ? 'Edit Payment Record' : 'Record Customer Payment'}
        subtitle={`Reference: ${editingPayment ? editingPayment.id : previewNextPaymentId}`}
        maxWidthClass="sm:max-w-lg"
        footer={
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="min-h-[44px] sm:min-h-[40px] px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="payment-form"
              className="min-h-[44px] sm:min-h-[40px] px-5 py-2 text-sm font-medium text-white bg-brand-600 hover:bg-brand-700 active:bg-brand-800 rounded-lg transition-colors"
            >
              {editingPayment ? 'Save Changes' : 'Save Payment'}
            </button>
          </div>
        }
      >
        <form id="payment-form" onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
              {formError}
            </div>
          )}

          {/* Repair Job Selector */}
          <div>
            <label
              htmlFor="pay-job"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Repair Job <span className="text-red-500">*</span>
            </label>
            <select
              id="pay-job"
              value={form.jobId}
              onChange={(e) => handleJobSelect(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
            >
              <option value="">Select repair job...</option>
              {jobs.map((job) => {
                const cust = customerMap.get(job.customerId);
                const veh = vehicleMap.get(job.vehicleId);
                return (
                  <option key={job.id} value={job.id}>
                    {job.id} — {cust?.name || 'Customer'} ({veh?.registrationNumber || '—'}) ·{' '}
                    {formatINR(job.repairCost)}
                  </option>
                );
              })}
            </select>
            {selectedFormCustomer && (
              <p className="mt-1.5 text-xs text-slate-500">
                {selectedFormCustomer.name} ·{' '}
                <span className="font-mono tabular-nums">
                  {selectedFormVehicle?.registrationNumber || '—'}
                </span>{' '}
                · Total job cost:{' '}
                <span className="font-mono tabular-nums font-semibold text-slate-800">
                  {formatINR(formTotalCost)}
                </span>
              </p>
            )}
          </div>

          {/* Total Repair Cost & Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="pay-total"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Total Repair Cost (₹)
              </label>
              <input
                id="pay-total"
                type="number"
                min={0}
                value={form.totalRepairCost}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, totalRepairCost: e.target.value }))
                }
                className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm font-mono tabular-nums text-slate-900 bg-slate-50 focus:bg-white focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
              />
            </div>

            <div>
              <label
                htmlFor="pay-date"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Payment Date
              </label>
              <input
                id="pay-date"
                type="date"
                value={form.paymentDate}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, paymentDate: e.target.value }))
                }
                className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono tabular-nums text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
              />
            </div>
          </div>

          {/* Advance & Additional Payments */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="pay-advance"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Advance Payment (₹)
              </label>
              <input
                id="pay-advance"
                type="number"
                min={0}
                value={form.advancePayment}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, advancePayment: e.target.value }))
                }
                className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm font-mono tabular-nums text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="pay-additional"
                  className="text-xs font-medium text-slate-700"
                >
                  Additional Payment (₹)
                </label>
                {formRemaining > 0 && (
                  <button
                    type="button"
                    onClick={handleFillBalance}
                    className="text-[11px] font-medium text-brand-600 hover:underline"
                  >
                    Fill full balance
                  </button>
                )}
              </div>
              <input
                id="pay-additional"
                type="number"
                min={0}
                value={form.additionalPayment}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    additionalPayment: e.target.value,
                  }))
                }
                className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm font-mono tabular-nums text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
              />
            </div>
          </div>

          {/* Payment Method Segmented Controls */}
          <div>
            <p className="text-xs font-medium text-slate-700 mb-1.5">
              Payment Method
            </p>
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg">
              {PAYMENT_METHODS.map((method) => {
                const active = form.method === method;
                return (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, method }))}
                    className={`min-h-[40px] rounded-md text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {method}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Calculated Balance Summary */}
          <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Total Paid (Advance + Additional)</span>
              <span className="font-mono tabular-nums font-semibold text-emerald-700">
                {formatINR(formTotalPaid)}
              </span>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-200">
              <span className="font-medium text-slate-700">Remaining Balance</span>
              <span className="font-mono tabular-nums text-base font-bold text-slate-900">
                {formatINR(formRemaining)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Calculated Status</span>
              <span className={`font-semibold ${getPaymentStatusTextClass(formStatus)}`}>
                {formStatus}
              </span>
            </div>
          </div>

          {/* Notes */}
          <div>
            <label
              htmlFor="pay-notes"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Notes / Reference (optional)
            </label>
            <input
              id="pay-notes"
              type="text"
              value={form.notes}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, notes: e.target.value }))
              }
              placeholder="e.g. UPI Ref #482192, settled on delivery"
              className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
            />
          </div>
        </form>
      </Modal>

      {/* Delete Payment Confirmation */}
      <ConfirmDialog
        open={Boolean(deletingPayment)}
        onClose={() => setDeletingPayment(null)}
        onConfirm={() => {
          if (deletingPayment) {
            onDeletePayment(deletingPayment.id);
            onNotify(`Deleted payment ${deletingPayment.id}`);
          }
        }}
        title="Delete Payment Record"
        description={
          deletingPayment
            ? `Are you sure you want to delete payment record ${deletingPayment.id} for job ${deletingPayment.jobId}? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete Payment"
      />
    </div>
  );
}
