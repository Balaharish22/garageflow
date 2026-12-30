export type VehicleType = 'Commuter' | 'Scooter' | 'Cruiser' | 'Sports' | 'Electric';

export const VEHICLE_TYPES: VehicleType[] = [
  'Commuter',
  'Scooter',
  'Cruiser',
  'Sports',
  'Electric',
];

export type RepairStatus =
  | 'Received'
  | 'Inspection'
  | 'Waiting for Parts'
  | 'Repairing'
  | 'Completed'
  | 'Delivered';

export const REPAIR_STATUSES: RepairStatus[] = [
  'Received',
  'Inspection',
  'Waiting for Parts',
  'Repairing',
  'Completed',
  'Delivered',
];

export const PENDING_STATUSES: RepairStatus[] = [
  'Received',
  'Inspection',
  'Waiting for Parts',
  'Repairing',
];

export const COMPLETED_STATUSES: RepairStatus[] = ['Completed', 'Delivered'];

export type PageRoute =
  | 'dashboard'
  | 'jobs'
  | 'customers'
  | 'vehicles'
  | 'payments'
  | 'invoices'
  | 'profile'
  | 'plans';

export type PaymentMethod = 'Cash' | 'UPI' | 'Card';

export const PAYMENT_METHODS: PaymentMethod[] = ['Cash', 'UPI', 'Card'];

export type PaymentStatus = 'Paid' | 'Partially Paid' | 'Unpaid';

export const PAYMENT_STATUSES: PaymentStatus[] = [
  'Paid',
  'Partially Paid',
  'Unpaid',
];

export interface Customer {
  id: string;
  name: string;
  phone: string;
  address: string;
  createdAt: string; // YYYY-MM-DD
}

export interface Vehicle {
  id: string;
  customerId: string;
  registrationNumber: string;
  brand: string;
  model: string;
  type: VehicleType;
  year?: number;
  createdAt: string; // YYYY-MM-DD
}

export interface RepairJob {
  id: string; // Auto-generated e.g. GF-2026-0101
  customerId: string;
  vehicleId: string;
  problemDescription: string;
  repairCost: number; // INR
  expectedDeliveryDate: string; // YYYY-MM-DD
  status: RepairStatus;
  notes?: string;
  createdAt: string; // YYYY-MM-DD
  updatedAt: string; // ISO string
}

export interface PaymentRecord {
  id: string; // Auto-generated e.g. PAY-26-0001
  jobId: string;
  totalRepairCost: number; // Snapshot/linked job repair cost
  advancePayment: number;
  additionalPayment: number;
  remainingBalance: number; // Derived: max(0, totalRepairCost - advance - additional)
  method: PaymentMethod;
  status: PaymentStatus; // Paid | Partially Paid | Unpaid
  paymentDate: string; // YYYY-MM-DD
  notes?: string;
  updatedAt: string; // ISO string
}

export interface InvoiceRecord {
  id: string;
  invoiceNumber: string; // Auto-generated e.g. INV-26-0001
  jobId: string;
  invoiceDate: string; // YYYY-MM-DD
  customerName: string;
  customerPhone: string;
  vehicleRegistration: string;
  vehicleModel: string;
  jobDescription: string;
  partsCharges: number;
  labourCharges: number;
  totalAmount: number; // partsCharges + labourCharges
  advancePayment: number; // Total paid / advance applied
  balanceDue: number; // max(0, totalAmount - advancePayment)
  notes?: string;
  updatedAt: string; // ISO string
}

export type WorkshopPlan = 'free' | 'starter' | 'pro';

export const FREE_PLAN_CUSTOMER_LIMIT = 20;

export const CUSTOMER_LIMIT_ERROR_MESSAGE =
  'You have reached the 20 customer limit. Upgrade to Starter for unlimited customers.';

export interface WorkshopDetails {
  name: string;
  ownerName: string;
  phone: string;
  email: string;
  address: string;
  gstNumber?: string;
}

export interface GarageStoreData {
  customers: Customer[];
  vehicles: Vehicle[];
  jobs: RepairJob[];
  payments: PaymentRecord[];
  invoices: InvoiceRecord[];
  nextJobSequence: number;
  nextPaymentSequence: number;
  nextInvoiceSequence: number;
  workshopName: string;
  ownerName: string;
  workshopPhone: string;
  workshopEmail: string;
  workshopAddress: string;
  workshopGst: string;
}

export const POPULAR_INDIAN_BRANDS: string[] = [
  'Royal Enfield',
  'Honda',
  'Hero',
  'Bajaj',
  'TVS',
  'Yamaha',
  'Suzuki',
  'KTM',
  'Ather',
  'Ola Electric',
  'Jawa',
  'Triumph',
  'Revolt',
  'Bajaj Chetak',
];
