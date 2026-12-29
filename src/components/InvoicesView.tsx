import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Download,
  Edit2,
  Plus,
  Printer,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  Customer,
  InvoiceRecord,
  PaymentRecord,
  RepairJob,
  Vehicle,
  WorkshopDetails,
} from '../types';
import { InvoiceInput } from '../hooks/useGarageStore';
import { downloadInvoicePdf } from '../utils/invoicePdf';
import { formatDateShort, formatINR, getTodayISO } from '../utils/format';
import { ConfirmDialog } from './ui/ConfirmDialog';

interface InvoicesViewProps {
  workshopDetails: WorkshopDetails;
  customers: Customer[];
  vehicles: Vehicle[];
  jobs: RepairJob[];
  payments: PaymentRecord[];
  invoices: InvoiceRecord[];
  previewNextInvoiceNumber: string;
  preselectedJobId?: string | null;
  onClearPreselectedJob?: () => void;
  onSaveInvoice: (input: InvoiceInput, existingId?: string) => InvoiceRecord;
  onDeleteInvoice: (id: string) => void;
  onUpdateWorkshopDetails: (details: WorkshopDetails) => void;
  onNotify: (message: string) => void;
}

interface InvoiceFormState {
  jobId: string;
  invoiceDate: string;
  customerName: string;
  customerPhone: string;
  vehicleRegistration: string;
  vehicleModel: string;
  jobDescription: string;
  partsCharges: string;
  labourCharges: string;
  advancePayment: string;
  notes: string;
}

export function InvoicesView({
  workshopDetails,
  customers,
  vehicles,
  jobs,
  payments,
  invoices,
  previewNextInvoiceNumber,
  preselectedJobId,
  onClearPreselectedJob,
  onSaveInvoice,
  onDeleteInvoice,
  onUpdateWorkshopDetails,
  onNotify,
}: InvoicesViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingInvoiceId, setEditingInvoiceId] = useState<string | null>(null);
  const [deletingInvoice, setDeletingInvoice] = useState<InvoiceRecord | null>(null);
  const [workshopOpen, setWorkshopOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [wsForm, setWsForm] = useState<WorkshopDetails>(workshopDetails);

  useEffect(() => {
    setWsForm(workshopDetails);
  }, [workshopDetails]);

  const customerMap = useMemo(
    () => new Map(customers.map((c) => [c.id, c])),
    [customers]
  );
  const vehicleMap = useMemo(
    () => new Map(vehicles.map((v) => [v.id, v])),
    [vehicles]
  );
  const jobMap = useMemo(() => new Map(jobs.map((j) => [j.id, j])), [jobs]);

  const buildFormFromJob = (job: RepairJob): InvoiceFormState => {
    const cust = customerMap.get(job.customerId);
    const veh = vehicleMap.get(job.vehicleId);
    const jobPayments = payments.filter((p) => p.jobId === job.id);
    const totalPaid = jobPayments.reduce(
      (sum, p) => sum + p.advancePayment + p.additionalPayment,
      0
    );
    const parts = Math.round((job.repairCost * 0.6) / 10) * 10;
    const labour = Math.max(0, job.repairCost - parts);

    return {
      jobId: job.id,
      invoiceDate: getTodayISO(),
      customerName: cust?.name || '',
      customerPhone: cust?.phone || '',
      vehicleRegistration: veh?.registrationNumber || '',
      vehicleModel: veh ? `${veh.brand} ${veh.model}` : '',
      jobDescription: job.problemDescription,
      partsCharges: String(parts),
      labourCharges: String(labour),
      advancePayment: String(totalPaid),
      notes: `Thank you for servicing with ${workshopDetails.name}.`,
    };
  };

  const [form, setForm] = useState<InvoiceFormState>(() => {
    if (jobs[0]) {
      return buildFormFromJob(jobs[0]);
    }
    return {
      jobId: '',
      invoiceDate: getTodayISO(),
      customerName: '',
      customerPhone: '',
      vehicleRegistration: '',
      vehicleModel: '',
      jobDescription: '',
      partsCharges: '0',
      labourCharges: '0',
      advancePayment: '0',
      notes: `Thank you for servicing with ${workshopDetails.name}.`,
    };
  });

  // Handle shortcut routing from Jobs or Payments
  useEffect(() => {
    if (!preselectedJobId) return;
    const job = jobMap.get(preselectedJobId);
    if (job) {
      setEditingInvoiceId(null);
      setForm(buildFormFromJob(job));
      setFormError(null);
    }
    onClearPreselectedJob?.();
  }, [preselectedJobId, jobMap, onClearPreselectedJob]);

  const handleJobSelect = (nextJobId: string) => {
    const job = jobMap.get(nextJobId);
    if (job) {
      setEditingInvoiceId(null);
      setForm(buildFormFromJob(job));
      setFormError(null);
    } else {
      setForm((prev) => ({ ...prev, jobId: '' }));
    }
  };

  const loadSavedInvoice = (inv: InvoiceRecord) => {
    setEditingInvoiceId(inv.id);
    setForm({
      jobId: inv.jobId,
      invoiceDate: inv.invoiceDate,
      customerName: inv.customerName,
      customerPhone: inv.customerPhone,
      vehicleRegistration: inv.vehicleRegistration,
      vehicleModel: inv.vehicleModel,
      jobDescription: inv.jobDescription,
      partsCharges: String(inv.partsCharges),
      labourCharges: String(inv.labourCharges),
      advancePayment: String(inv.advancePayment),
      notes: inv.notes || '',
    });
    setFormError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNewBlank = () => {
    setEditingInvoiceId(null);
    setFormError(null);
    setForm({
      jobId: '',
      invoiceDate: getTodayISO(),
      customerName: '',
      customerPhone: '',
      vehicleRegistration: '',
      vehicleModel: '',
      jobDescription: '',
      partsCharges: '0',
      labourCharges: '0',
      advancePayment: '0',
      notes: `Thank you for servicing with ${workshopDetails.name}.`,
    });
  };

  const partsNum = Math.max(0, Math.round(Number(form.partsCharges) || 0));
  const labourNum = Math.max(0, Math.round(Number(form.labourCharges) || 0));
  const totalAmount = partsNum + labourNum;
  const advanceNum = Math.max(0, Math.round(Number(form.advancePayment) || 0));
  const balanceDue = Math.max(0, totalAmount - advanceNum);

  const activeInvoiceNumber = editingInvoiceId
    ? invoices.find((i) => i.id === editingInvoiceId)?.invoiceNumber ||
      previewNextInvoiceNumber
    : previewNextInvoiceNumber;

  const previewRecord: InvoiceRecord = {
    id: editingInvoiceId || 'preview',
    invoiceNumber: activeInvoiceNumber,
    jobId: form.jobId,
    invoiceDate: form.invoiceDate || getTodayISO(),
    customerName: form.customerName || 'Customer Name',
    customerPhone: form.customerPhone || '—',
    vehicleRegistration: form.vehicleRegistration || '—',
    vehicleModel: form.vehicleModel || 'Motorcycle',
    jobDescription: form.jobDescription || 'Repair job description',
    partsCharges: partsNum,
    labourCharges: labourNum,
    totalAmount,
    advancePayment: advanceNum,
    balanceDue,
    notes: form.notes,
    updatedAt: new Date().toISOString(),
  };

  const validateForm = (): boolean => {
    if (!form.customerName.trim()) {
      setFormError('Please enter customer name.');
      return false;
    }
    if (!form.vehicleRegistration.trim()) {
      setFormError('Please enter vehicle registration number.');
      return false;
    }
    if (!form.jobDescription.trim()) {
      setFormError('Please enter repair job description.');
      return false;
    }
    setFormError(null);
    return true;
  };

  const handleSave = (): InvoiceRecord | null => {
    if (!validateForm()) return null;
    const saved = onSaveInvoice(
      {
        jobId: form.jobId,
        invoiceDate: form.invoiceDate || getTodayISO(),
        customerName: form.customerName,
        customerPhone: form.customerPhone,
        vehicleRegistration: form.vehicleRegistration,
        vehicleModel: form.vehicleModel,
        jobDescription: form.jobDescription,
        partsCharges: partsNum,
        labourCharges: labourNum,
        advancePayment: advanceNum,
        notes: form.notes,
      },
      editingInvoiceId || undefined
    );
    setEditingInvoiceId(saved.id);
    onNotify(`Saved invoice ${saved.invoiceNumber}`);
    return saved;
  };

  const handleDownloadPdf = () => {
    if (!validateForm()) return;
    const saved = handleSave();
    if (!saved) return;
    downloadInvoicePdf(saved, workshopDetails);
    onNotify(`Downloaded ${saved.invoiceNumber}.pdf`);
  };

  const handleSaveWorkshop = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateWorkshopDetails(wsForm);
    setWorkshopOpen(false);
    onNotify('Updated garage contact details');
  };

  const filteredInvoices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return invoices;
    return invoices.filter(
      (i) =>
        i.invoiceNumber.toLowerCase().includes(q) ||
        i.jobId.toLowerCase().includes(q) ||
        i.customerName.toLowerCase().includes(q) ||
        i.vehicleRegistration.toLowerCase().includes(q)
    );
  }, [invoices, searchQuery]);

  const statusText =
    balanceDue <= 0
      ? 'Paid in Full'
      : advanceNum > 0
      ? 'Partially Paid'
      : 'Unpaid';
  const statusColor =
    balanceDue <= 0
      ? 'text-emerald-700'
      : advanceNum > 0
      ? 'text-amber-700'
      : 'text-red-700';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="no-print flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Invoices
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Generate, save, and download PDF invoices for repair jobs
          </p>
        </div>

        <button
          type="button"
          onClick={handleNewBlank}
          className="min-h-[42px] px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>New Invoice</span>
        </button>
      </div>

      {/* Collapsible Workshop Contact Details */}
      <section className="no-print border border-slate-200 rounded-xl bg-white overflow-hidden">
        <button
          type="button"
          onClick={() => setWorkshopOpen((v) => !v)}
          className="w-full px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors text-left"
        >
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500">
              Garage Header Details (printed on PDF)
            </p>
            <p className="text-sm font-semibold text-slate-900 truncate mt-0.5">
              {workshopDetails.name}
              <span className="font-normal text-slate-500">
                {' · '}
                {workshopDetails.phone}
              </span>
            </p>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 shrink-0">
            <span>{workshopOpen ? 'Hide' : 'Edit'}</span>
            {workshopOpen ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </span>
        </button>

        {workshopOpen && (
          <form
            onSubmit={handleSaveWorkshop}
            className="px-5 py-4 border-t border-slate-200 bg-slate-50/50 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Garage Name
                </label>
                <input
                  type="text"
                  value={wsForm.name}
                  onChange={(e) => setWsForm((p) => ({ ...p, name: e.target.value }))}
                  className="w-full min-h-[40px] px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={wsForm.phone}
                  onChange={(e) => setWsForm((p) => ({ ...p, phone: e.target.value }))}
                  className="w-full min-h-[40px] px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Email
                </label>
                <input
                  type="email"
                  value={wsForm.email}
                  onChange={(e) => setWsForm((p) => ({ ...p, email: e.target.value }))}
                  className="w-full min-h-[40px] px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Workshop Address
                </label>
                <input
                  type="text"
                  value={wsForm.address}
                  onChange={(e) =>
                    setWsForm((p) => ({ ...p, address: e.target.value }))
                  }
                  className="w-full min-h-[40px] px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  GSTIN (optional)
                </label>
                <input
                  type="text"
                  value={wsForm.gstNumber || ''}
                  onChange={(e) =>
                    setWsForm((p) => ({
                      ...p,
                      gstNumber: e.target.value.toUpperCase(),
                    }))
                  }
                  className="w-full min-h-[40px] px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-sm font-mono uppercase"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                className="min-h-[40px] px-4 py-1.5 bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold rounded-lg"
              >
                Save Garage Details
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Builder + Live Preview Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Invoice Builder Form */}
        <section className="no-print lg:col-span-7 border border-slate-200 rounded-xl bg-white p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {editingInvoiceId ? 'Edit Invoice' : 'Invoice Details'}
              </h2>
              <p className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
                {activeInvoiceNumber}
              </p>
            </div>
            {editingInvoiceId && (
              <button
                type="button"
                onClick={handleNewBlank}
                className="text-xs font-medium text-slate-500 hover:text-slate-900"
              >
                Switch to new
              </button>
            )}
          </div>

          {formError && (
            <div className="px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
              {formError}
            </div>
          )}

          {/* Auto-fill from existing repair job */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label
                htmlFor="inv-job"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Load from Repair Job
              </label>
              <select
                id="inv-job"
                value={form.jobId}
                onChange={(e) => handleJobSelect(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
              >
                <option value="">Manual entry (no job linked)</option>
                {jobs.map((job) => {
                  const cust = customerMap.get(job.customerId);
                  const veh = vehicleMap.get(job.vehicleId);
                  return (
                    <option key={job.id} value={job.id}>
                      {job.id} — {cust?.name || 'Customer'} ({veh?.registrationNumber || '—'})
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label
                htmlFor="inv-date"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Invoice Date
              </label>
              <input
                id="inv-date"
                type="date"
                value={form.invoiceDate}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, invoiceDate: e.target.value }))
                }
                className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono tabular-nums text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
              />
            </div>
          </div>

          {/* Customer Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="inv-cust-name"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Customer Name <span className="text-red-500">*</span>
              </label>
              <input
                id="inv-cust-name"
                type="text"
                value={form.customerName}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, customerName: e.target.value }))
                }
                placeholder="Customer full name"
                className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
              />
            </div>
            <div>
              <label
                htmlFor="inv-cust-phone"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Customer Phone
              </label>
              <input
                id="inv-cust-phone"
                type="tel"
                value={form.customerPhone}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, customerPhone: e.target.value }))
                }
                placeholder="+91 98450 12345"
                className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm font-mono tabular-nums placeholder:font-sans focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
              />
            </div>
          </div>

          {/* Vehicle Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="inv-reg"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Vehicle Registration No. <span className="text-red-500">*</span>
              </label>
              <input
                id="inv-reg"
                type="text"
                value={form.vehicleRegistration}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    vehicleRegistration: e.target.value.toUpperCase(),
                  }))
                }
                placeholder="KA-01-MJ-4821"
                className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm font-mono uppercase placeholder:font-sans placeholder:normal-case focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
              />
            </div>
            <div>
              <label
                htmlFor="inv-model"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Brand &amp; Model
              </label>
              <input
                id="inv-model"
                type="text"
                value={form.vehicleModel}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, vehicleModel: e.target.value }))
                }
                placeholder="Royal Enfield Classic 350"
                className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
              />
            </div>
          </div>

          {/* Job Description */}
          <div>
            <label
              htmlFor="inv-desc"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Repair Job Description <span className="text-red-500">*</span>
            </label>
            <textarea
              id="inv-desc"
              rows={2}
              value={form.jobDescription}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, jobDescription: e.target.value }))
              }
              placeholder="Summary of repairs, parts replaced, and service work..."
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm resize-none focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
            />
          </div>

          {/* Charges */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="inv-parts"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Parts Charges (₹)
              </label>
              <input
                id="inv-parts"
                type="number"
                min={0}
                value={form.partsCharges}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, partsCharges: e.target.value }))
                }
                className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm font-mono tabular-nums focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
              />
            </div>
            <div>
              <label
                htmlFor="inv-labour"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Labour Charges (₹)
              </label>
              <input
                id="inv-labour"
                type="number"
                min={0}
                value={form.labourCharges}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, labourCharges: e.target.value }))
                }
                className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm font-mono tabular-nums focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
              />
            </div>
            <div>
              <label
                htmlFor="inv-advance"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Advance / Paid (₹)
              </label>
              <input
                id="inv-advance"
                type="number"
                min={0}
                value={form.advancePayment}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, advancePayment: e.target.value }))
                }
                className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm font-mono tabular-nums focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
              />
            </div>
          </div>

          {/* Notes */}
          <div>
            <label
              htmlFor="inv-notes"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Notes / Warranty Terms
            </label>
            <input
              id="inv-notes"
              type="text"
              value={form.notes}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, notes: e.target.value }))
              }
              className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
            />
          </div>

          {/* Action Buttons */}
          <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="flex-1 min-h-[46px] px-5 py-2.5 bg-brand-600 hover:bg-brand-700 active:bg-brand-800 text-white text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>Download PDF Invoice</span>
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="min-h-[46px] px-4 py-2.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-medium rounded-lg inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <Save className="w-4 h-4 shrink-0" />
              <span>Save</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              aria-label="Print invoice preview"
              className="min-h-[46px] px-4 py-2.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-medium rounded-lg inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <Printer className="w-4 h-4 shrink-0" />
              <span className="sm:hidden">Print</span>
            </button>
          </div>
        </section>

        {/* Live Document Preview */}
        <section
          aria-label="Live invoice preview"
          className="lg:col-span-5 border border-slate-200 rounded-xl bg-white overflow-hidden"
        >
          {/* Preview dark navy letterhead */}
          <div className="bg-navy-900 text-white px-5 py-4 border-b-2 border-brand-600">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-base font-bold tracking-tight truncate">
                  {workshopDetails.name}
                </p>
                <p className="text-[11px] text-slate-300 mt-0.5 line-clamp-2">
                  {workshopDetails.address}
                </p>
                <p className="text-[11px] font-mono tabular-nums text-slate-300 mt-0.5">
                  {workshopDetails.phone}
                </p>
                {workshopDetails.gstNumber && (
                  <p className="text-[10px] font-mono text-slate-400 mt-0.5">
                    GSTIN: {workshopDetails.gstNumber}
                  </p>
                )}
              </div>
              <div className="text-right shrink-0">
                <p className="text-xs font-semibold tracking-wider text-slate-300">
                  INVOICE
                </p>
                <p className="text-xs font-mono tabular-nums font-semibold mt-0.5">
                  {activeInvoiceNumber}
                </p>
                <p className="text-[11px] font-mono tabular-nums text-slate-300 mt-0.5">
                  {formatDateShort(previewRecord.invoiceDate)}
                </p>
              </div>
            </div>
          </div>

          <div className="p-5 space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-4 pb-3 border-b border-slate-100">
              <div>
                <p className="text-[11px] font-medium text-slate-400">Customer</p>
                <p className="text-sm font-semibold text-slate-900 mt-0.5 truncate">
                  {previewRecord.customerName}
                </p>
                <p className="font-mono tabular-nums text-slate-500 mt-0.5">
                  {previewRecord.customerPhone}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[11px] font-medium text-slate-400">Vehicle</p>
                <p className="text-sm font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
                  {previewRecord.vehicleRegistration}
                </p>
                <p className="text-slate-500 mt-0.5 truncate">
                  {previewRecord.vehicleModel}
                </p>
              </div>
            </div>

            <div className="pb-3 border-b border-slate-100">
              <p className="text-[11px] font-medium text-slate-400">
                Repair Job Description
              </p>
              <p className="text-xs text-slate-700 leading-relaxed mt-1">
                {previewRecord.jobDescription}
              </p>
            </div>

            <div className="space-y-2 pb-3 border-b border-slate-200">
              <div className="flex items-center justify-between text-slate-700">
                <span>Parts Charges</span>
                <span className="font-mono tabular-nums">
                  {formatINR(partsNum)}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-700">
                <span>Labour Charges</span>
                <span className="font-mono tabular-nums">
                  {formatINR(labourNum)}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm font-semibold text-slate-900">
                <span>Total Amount</span>
                <span className="font-mono tabular-nums">
                  {formatINR(totalAmount)}
                </span>
              </div>
              <div className="flex items-center justify-between text-emerald-700">
                <span>Advance / Paid</span>
                <span className="font-mono tabular-nums font-medium">
                  - {formatINR(advanceNum)}
                </span>
              </div>
              <div className="flex items-center justify-between pt-2.5 border-t border-slate-200">
                <div>
                  <p className="text-sm font-bold text-slate-900">Balance Due</p>
                  <p className={`text-[11px] font-semibold mt-0.5 ${statusColor}`}>
                    {statusText}
                  </p>
                </div>
                <span className="text-xl font-bold font-mono tabular-nums text-brand-600">
                  {formatINR(balanceDue)}
                </span>
              </div>
            </div>

            {previewRecord.notes && (
              <p className="pt-3 border-t border-slate-100 text-[11px] text-slate-500">
                {previewRecord.notes}
              </p>
            )}
          </div>
        </section>
      </div>

      {/* Saved Invoices History */}
      <section className="no-print border border-slate-200 rounded-xl bg-white overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Saved Invoices ({invoices.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Download, edit, or delete previously generated bills
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search invoices..."
              aria-label="Search saved invoices"
              className="w-full min-h-[38px] pl-9 pr-8 py-1.5 bg-white border border-slate-300 rounded-lg text-xs focus:border-brand-600 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {filteredInvoices.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No saved invoices found. Click <strong>Download PDF Invoice</strong> or{' '}
            <strong>Save</strong> above to create one.
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-3 pl-5 pr-3">Invoice No.</th>
                    <th className="py-3 px-3">Date</th>
                    <th className="py-3 px-3">Customer &amp; Vehicle</th>
                    <th className="py-3 px-3 text-right">Total</th>
                    <th className="py-3 px-3 text-right">Balance Due</th>
                    <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredInvoices.map((inv) => (
                    <tr
                      key={inv.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-3.5 pl-5 pr-3 whitespace-nowrap">
                        <div className="font-mono tabular-nums text-xs font-semibold text-slate-900">
                          {inv.invoiceNumber}
                        </div>
                        {inv.jobId && (
                          <div className="font-mono tabular-nums text-[11px] text-brand-600">
                            {inv.jobId}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap font-mono tabular-nums text-xs text-slate-600">
                        {formatDateShort(inv.invoiceDate)}
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="font-medium text-slate-900">
                          {inv.customerName}
                        </div>
                        <div className="text-xs font-mono tabular-nums text-slate-500">
                          {inv.vehicleRegistration}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-right whitespace-nowrap font-mono tabular-nums text-slate-900 font-medium">
                        {formatINR(inv.totalAmount)}
                      </td>
                      <td className="py-3.5 px-3 text-right whitespace-nowrap font-mono tabular-nums font-semibold">
                        <span
                          className={
                            inv.balanceDue === 0
                              ? 'text-emerald-700'
                              : 'text-amber-700'
                          }
                        >
                          {formatINR(inv.balanceDue)}
                        </span>
                      </td>
                      <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              downloadInvoicePdf(inv, workshopDetails);
                              onNotify(`Downloaded ${inv.invoiceNumber}.pdf`);
                            }}
                            aria-label={`Download PDF ${inv.invoiceNumber}`}
                            title="Download PDF"
                            className="p-2 rounded-lg text-brand-600 hover:bg-blue-50 transition-colors"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => loadSavedInvoice(inv)}
                            aria-label={`Edit ${inv.invoiceNumber}`}
                            className="p-2 rounded-lg text-slate-500 hover:text-brand-600 hover:bg-blue-50 transition-colors"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingInvoice(inv)}
                            aria-label={`Delete ${inv.invoiceNumber}`}
                            className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-slate-100">
              {filteredInvoices.map((inv) => (
                <div key={inv.id} className="px-4 py-3.5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-mono tabular-nums font-semibold text-slate-900">
                        {inv.invoiceNumber}
                        <span className="font-normal text-slate-400"> · </span>
                        <span className="font-normal text-slate-500">
                          {formatDateShort(inv.invoiceDate)}
                        </span>
                      </p>
                      <p className="mt-0.5 text-sm font-semibold text-slate-900 truncate">
                        {inv.customerName}
                      </p>
                      <p className="text-xs font-mono tabular-nums text-slate-500">
                        {inv.vehicleRegistration}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono tabular-nums text-sm font-semibold text-slate-900">
                        {formatINR(inv.totalAmount)}
                      </p>
                      <p
                        className={`font-mono tabular-nums text-[11px] font-medium ${
                          inv.balanceDue === 0
                            ? 'text-emerald-700'
                            : 'text-amber-700'
                        }`}
                      >
                        Due {formatINR(inv.balanceDue)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        downloadInvoicePdf(inv, workshopDetails);
                        onNotify(`Downloaded ${inv.invoiceNumber}.pdf`);
                      }}
                      className="min-h-[38px] px-3 text-xs font-semibold text-brand-600 hover:bg-blue-50 rounded-lg inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => loadSavedInvoice(inv)}
                      className="min-h-[38px] px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg inline-flex items-center gap-1"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingInvoice(inv)}
                      aria-label={`Delete ${inv.invoiceNumber}`}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center text-red-600 hover:bg-red-50 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(deletingInvoice)}
        onClose={() => setDeletingInvoice(null)}
        onConfirm={() => {
          if (deletingInvoice) {
            onDeleteInvoice(deletingInvoice.id);
            if (editingInvoiceId === deletingInvoice.id) {
              handleNewBlank();
            }
            onNotify(`Deleted invoice ${deletingInvoice.invoiceNumber}`);
          }
        }}
        title="Delete Invoice"
        description={
          deletingInvoice
            ? `Are you sure you want to delete invoice ${deletingInvoice.invoiceNumber}? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete Invoice"
      />
    </div>
  );
}
