import { PaymentStatus, RepairStatus } from '../types';

export function getTodayISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getOffsetDateISO(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(amount) ? amount : 0);
}

/** Safe ASCII INR format for jsPDF standard Helvetica font so symbols never garble */
export function formatINRForPdf(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `Rs. ${new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 0,
  }).format(safe)}`;
}

export function formatDateShort(dateStr: string): string {
  if (!dateStr) return '—';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateDayMonth(dateStr: string): string {
  if (!dateStr) return '—';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
  });
}

export function formatWeekdayShort(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return '';
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-IN', { weekday: 'short' });
}

export function formatRegistration(reg: string): string {
  return reg.trim().toUpperCase().replace(/\s+/g, '-');
}

export function getStatusTextClass(status: RepairStatus): string {
  switch (status) {
    case 'Received':
      return 'text-slate-700';
    case 'Inspection':
      return 'text-sky-700';
    case 'Waiting for Parts':
      return 'text-amber-700';
    case 'Repairing':
      return 'text-blue-700';
    case 'Completed':
      return 'text-emerald-700';
    case 'Delivered':
      return 'text-slate-500';
  }
}

export function getStatusBarClass(status: RepairStatus): string {
  switch (status) {
    case 'Received':
      return 'bg-slate-400';
    case 'Inspection':
      return 'bg-sky-500';
    case 'Waiting for Parts':
      return 'bg-amber-500';
    case 'Repairing':
      return 'bg-blue-600';
    case 'Completed':
      return 'bg-emerald-600';
    case 'Delivered':
      return 'bg-slate-300';
  }
}

export function getNextSuggestedStatus(status: RepairStatus): RepairStatus | null {
  switch (status) {
    case 'Received':
      return 'Inspection';
    case 'Inspection':
      return 'Repairing';
    case 'Waiting for Parts':
      return 'Repairing';
    case 'Repairing':
      return 'Completed';
    case 'Completed':
      return 'Delivered';
    case 'Delivered':
      return null;
  }
}

export function derivePaymentStatus(
  totalCost: number,
  totalPaid: number
): PaymentStatus {
  const safeTotal = Math.max(0, Number(totalCost) || 0);
  const safePaid = Math.max(0, Number(totalPaid) || 0);
  if (safePaid <= 0) return 'Unpaid';
  if (safePaid >= safeTotal && safeTotal > 0) return 'Paid';
  if (safeTotal === 0 && safePaid === 0) return 'Paid';
  return 'Partially Paid';
}

export function getPaymentStatusTextClass(status: PaymentStatus): string {
  switch (status) {
    case 'Paid':
      return 'text-emerald-700';
    case 'Partially Paid':
      return 'text-amber-700';
    case 'Unpaid':
      return 'text-red-700';
  }
}

export function generateJobId(sequence: number): string {
  const yearShort = String(new Date().getFullYear()).slice(-2);
  return `GF-${yearShort}-${String(sequence).padStart(4, '0')}`;
}

export function generatePaymentId(sequence: number): string {
  const yearShort = String(new Date().getFullYear()).slice(-2);
  return `PAY-${yearShort}-${String(sequence).padStart(4, '0')}`;
}

export function generateInvoiceNumber(sequence: number): string {
  const yearShort = String(new Date().getFullYear()).slice(-2);
  return `INV-${yearShort}-${String(sequence).padStart(4, '0')}`;
}

export function createUid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function getTelHref(phone: string): string {
  const cleaned = phone.replace(/[^\d+]/g, '');
  return `tel:${cleaned}`;
}
