import {
  ArrowRight,
  Edit2,
  FileText,
  IndianRupee,
  Phone,
  Printer,
  Trash2,
} from 'lucide-react';
import {
  Customer,
  REPAIR_STATUSES,
  RepairJob,
  RepairStatus,
  Vehicle,
} from '../types';
import {
  formatDateShort,
  formatINR,
  getNextSuggestedStatus,
  getStatusTextClass,
  getTelHref,
} from '../utils/format';
import { Modal } from './ui/Modal';

interface JobDetailModalProps {
  job: RepairJob | null;
  customer: Customer | null;
  vehicle: Vehicle | null;
  workshopName: string;
  onClose: () => void;
  onUpdateStatus: (jobId: string, status: RepairStatus) => void;
  onEdit: (job: RepairJob) => void;
  onDelete: (job: RepairJob) => void;
  onRecordPayment?: (jobId: string) => void;
  onCreateInvoice?: (jobId: string) => void;
}

export function JobDetailModal({
  job,
  customer,
  vehicle,
  workshopName,
  onClose,
  onUpdateStatus,
  onEdit,
  onDelete,
  onRecordPayment,
  onCreateInvoice,
}: JobDetailModalProps) {
  if (!job) return null;

  const currentIdx = REPAIR_STATUSES.indexOf(job.status);
  const nextStatus = getNextSuggestedStatus(job.status);

  const handlePrint = () => {
    window.print();
  };

  return (
    <>
      <Modal
        open={Boolean(job)}
        onClose={onClose}
        title={`Job Card ${job.id}`}
        subtitle={`Logged ${formatDateShort(job.createdAt)} · Expected delivery ${formatDateShort(job.expectedDeliveryDate)}`}
        maxWidthClass="sm:max-w-xl"
        footer={
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onDelete(job)}
                aria-label="Delete job"
                className="min-h-[42px] px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 rounded-lg inline-flex items-center gap-1.5 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                <span className="hidden sm:inline">Delete</span>
              </button>
              <button
                type="button"
                onClick={handlePrint}
                className="min-h-[42px] px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200/70 rounded-lg inline-flex items-center gap-1.5 transition-colors"
              >
                <Printer className="w-4 h-4" />
                <span className="hidden sm:inline">Print</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(job);
                }}
                className="min-h-[42px] px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5 transition-colors"
              >
                <Edit2 className="w-4 h-4" />
                <span>Edit</span>
              </button>

              {nextStatus && (
                <button
                  type="button"
                  onClick={() => onUpdateStatus(job.id, nextStatus)}
                  className="min-h-[42px] px-4 py-2 text-sm font-medium text-white bg-brand-600 hover:bg-brand-700 rounded-lg inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <span>Mark {nextStatus}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        }
      >
        <div className="space-y-5">
          {/* Interactive Status Selector Grid */}
          <div>
            <p className="text-xs font-medium text-slate-500 mb-2">
              Repair Status (tap to update)
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {REPAIR_STATUSES.map((s, idx) => {
                const isActive = s === job.status;
                const isPast = idx < currentIdx;
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => onUpdateStatus(job.id, s)}
                    className={`min-h-[40px] px-2.5 py-2 rounded-lg text-xs font-medium border text-center transition-colors whitespace-nowrap truncate ${
                      isActive
                        ? 'bg-navy-900 border-navy-900 text-white'
                        : isPast
                        ? 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                        : 'bg-white border-slate-200 text-slate-500 hover:text-slate-900 hover:border-slate-300'
                    }`}
                  >
                    {s}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Customer & Vehicle Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-200">
            <div>
              <p className="text-xs font-medium text-slate-500">Vehicle</p>
              <p className="mt-1 text-sm font-semibold text-slate-900">
                {vehicle ? `${vehicle.brand} ${vehicle.model}` : 'Unknown Vehicle'}
              </p>
              <p className="mt-0.5 text-xs text-slate-600">
                <span className="font-mono tabular-nums font-medium">
                  {vehicle?.registrationNumber || '—'}
                </span>
                {vehicle ? ` · ${vehicle.type}` : ''}
                {vehicle?.year ? ` · ${vehicle.year}` : ''}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium text-slate-500">Customer</p>
              <p className="mt-1 text-sm font-semibold text-slate-900">
                {customer?.name || 'Unknown Customer'}
              </p>
              {customer ? (
                <a
                  href={getTelHref(customer.phone)}
                  className="mt-0.5 text-xs font-mono tabular-nums text-brand-600 hover:underline inline-flex items-center gap-1"
                >
                  <Phone className="w-3 h-3" />
                  <span>{customer.phone}</span>
                </a>
              ) : null}
            </div>
          </div>

          {/* Problem Description */}
          <div className="pt-4 border-t border-slate-200">
            <p className="text-xs font-medium text-slate-500">Problem Description</p>
            <p className="mt-1 text-sm text-slate-800 leading-relaxed">
              {job.problemDescription}
            </p>
          </div>

          {/* Notes */}
          {job.notes && (
            <div className="pt-4 border-t border-slate-200">
              <p className="text-xs font-medium text-slate-500">Workshop Notes</p>
              <p className="mt-1 text-sm text-slate-600 leading-relaxed">{job.notes}</p>
            </div>
          )}

          {/* Cost & Status Summary */}
          <div className="pt-4 border-t border-slate-200 flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-slate-500">Current Stage</p>
              <p className={`mt-0.5 text-sm font-semibold ${getStatusTextClass(job.status)}`}>
                {job.status}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs font-medium text-slate-500">Estimated / Final Cost</p>
              <p className="mt-0.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
                {formatINR(job.repairCost)}
              </p>
            </div>
          </div>

          {/* Quick Billing Shortcuts */}
          {(onRecordPayment || onCreateInvoice) && (
            <div className="pt-4 border-t border-slate-100 grid grid-cols-2 gap-2.5">
              {onRecordPayment && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRecordPayment(job.id);
                  }}
                  className="min-h-[42px] px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <IndianRupee className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  <span>Record Payment</span>
                </button>
              )}
              {onCreateInvoice && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onCreateInvoice(job.id);
                  }}
                  className="min-h-[42px] px-3 py-2 text-xs font-semibold text-brand-600 bg-blue-50/70 hover:bg-blue-100/70 border border-blue-200 rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <FileText className="w-3.5 h-3.5 shrink-0" />
                  <span>Generate Invoice</span>
                </button>
              )}
            </div>
          )}
        </div>
      </Modal>

      {/* Clean Printable Job Card View */}
      <div className="hidden print-only p-8 text-black max-w-2xl mx-auto">
        <div className="flex items-start justify-between border-b-2 border-black pb-4">
          <div>
            <h1 className="text-2xl font-bold">{workshopName}</h1>
            <p className="text-sm mt-0.5">Motorcycle Service &amp; Repair Job Card</p>
          </div>
          <div className="text-right font-mono">
            <p className="text-lg font-bold">{job.id}</p>
            <p className="text-xs">Date: {formatDateShort(job.createdAt)}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-6 py-5 border-b border-gray-300 text-sm">
          <div>
            <p className="font-semibold mb-1">Customer Details</p>
            <p>{customer?.name}</p>
            <p className="font-mono">{customer?.phone}</p>
            <p className="text-gray-700">{customer?.address}</p>
          </div>
          <div>
            <p className="font-semibold mb-1">Vehicle Details</p>
            <p className="font-mono font-bold">{vehicle?.registrationNumber}</p>
            <p>
              {vehicle?.brand} {vehicle?.model} ({vehicle?.type})
            </p>
            <p>Expected Delivery: {formatDateShort(job.expectedDeliveryDate)}</p>
          </div>
        </div>

        <div className="py-5 border-b border-gray-300 text-sm space-y-3">
          <div>
            <p className="font-semibold mb-1">Problem Description</p>
            <p>{job.problemDescription}</p>
          </div>
          {job.notes && (
            <div>
              <p className="font-semibold mb-1">Workshop Notes</p>
              <p>{job.notes}</p>
            </div>
          )}
        </div>

        <div className="py-5 flex items-center justify-between">
          <div className="text-sm">
            <p>
              Status: <strong>{job.status}</strong>
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs uppercase">Total Repair Cost</p>
            <p className="text-2xl font-bold font-mono">{formatINR(job.repairCost)}</p>
          </div>
        </div>

        <div className="pt-12 flex justify-between text-xs text-gray-600">
          <div className="border-t border-gray-400 pt-2 w-44">Customer Signature</div>
          <div className="border-t border-gray-400 pt-2 w-44 text-right">
            Authorized Workshop Sign
          </div>
        </div>
      </div>
    </>
  );
}
