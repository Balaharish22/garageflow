import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Bike,
  Edit2,
  Loader2,
  MapPin,
  Phone,
  Plus,
  Search,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import {
  CUSTOMER_LIMIT_ERROR_MESSAGE,
  Customer,
  FREE_PLAN_CUSTOMER_LIMIT,
  RepairJob,
  Vehicle,
  WorkshopPlan,
} from '../types';
import { formatDateShort, getTelHref } from '../utils/format';
import { CustomerServiceHistory } from './CustomerServiceHistory';
import { Modal } from './ui/Modal';
import { ConfirmDialog } from './ui/ConfirmDialog';

interface CustomersViewProps {
  userId: string;
  workshopId: string | null;
  workshopPlan: WorkshopPlan;
  serviceHistoryVersion: number;
  customers: Customer[];
  vehicles: Vehicle[];
  jobs: RepairJob[];
  onAddCustomer: (input: Omit<Customer, 'id' | 'createdAt'>) => Promise<Customer>;
  onUpdateCustomer: (id: string, input: Omit<Customer, 'id' | 'createdAt'>) => void;
  onDeleteCustomer: (id: string) => void;
  onQuickAddVehicle: (customerId: string) => void;
  onQuickNewJob: (customerId: string, vehicleId?: string) => void;
  onOpenJobDetail: (jobId: string) => void;
  onViewPlans?: () => void;
  onNotify: (message: string) => void;
}

interface FormState {
  name: string;
  phone: string;
  address: string;
}

const EMPTY_FORM: FormState = {
  name: '',
  phone: '',
  address: '',
};

export function CustomersView({
  userId,
  workshopId,
  workshopPlan,
  serviceHistoryVersion,
  customers,
  vehicles,
  jobs,
  onAddCustomer,
  onUpdateCustomer,
  onDeleteCustomer,
  onQuickAddVehicle,
  onQuickNewJob,
  onOpenJobDetail,
  onViewPlans,
  onNotify,
}: CustomersViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [savingCustomer, setSavingCustomer] = useState(false);

  const [detailCustomerId, setDetailCustomerId] = useState<string | null>(null);
  const [historyVehicleFilter, setHistoryVehicleFilter] = useState<string>('all');
  const [deletingCustomer, setDeletingCustomer] = useState<Customer | null>(null);

  const isFreePlan = workshopPlan === 'free';
  const atCustomerLimit =
    isFreePlan && customers.length >= FREE_PLAN_CUSTOMER_LIMIT;

  const openCustomerProfile = (customerId: string) => {
    setHistoryVehicleFilter('all');
    setDetailCustomerId(customerId);
  };

  const vehiclesByCustomer = useMemo(() => {
    const map = new Map<string, Vehicle[]>();
    vehicles.forEach((v) => {
      const list = map.get(v.customerId) || [];
      list.push(v);
      map.set(v.customerId, list);
    });
    return map;
  }, [vehicles]);

  const jobsByCustomer = useMemo(() => {
    const map = new Map<string, RepairJob[]>();
    jobs.forEach((j) => {
      const list = map.get(j.customerId) || [];
      list.push(j);
      map.set(j.customerId, list);
    });
    return map;
  }, [jobs]);

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter((c) => {
      const linkedRegs = (vehiclesByCustomer.get(c.id) || [])
        .map((v) => `${v.registrationNumber} ${v.brand} ${v.model}`.toLowerCase())
        .join(' ');
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.address.toLowerCase().includes(q) ||
        linkedRegs.includes(q)
      );
    });
  }, [customers, searchQuery, vehiclesByCustomer]);

  const detailCustomer = detailCustomerId
    ? customers.find((c) => c.id === detailCustomerId) || null
    : null;

  const openAddModal = () => {
    setEditingCustomer(null);
    setForm(EMPTY_FORM);
    setFormError(atCustomerLimit ? CUSTOMER_LIMIT_ERROR_MESSAGE : null);
    setFormOpen(true);
  };

  const openEditModal = (customer: Customer) => {
    setEditingCustomer(customer);
    setForm({
      name: customer.name,
      phone: customer.phone,
      address: customer.address,
    });
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingCustomer) return;

    const trimmedName = form.name.trim();
    const trimmedPhone = form.phone.trim();
    const trimmedAddress = form.address.trim();

    if (!editingCustomer && atCustomerLimit) {
      setFormError(CUSTOMER_LIMIT_ERROR_MESSAGE);
      onNotify(CUSTOMER_LIMIT_ERROR_MESSAGE);
      return;
    }

    if (!trimmedName) {
      setFormError('Please enter the customer name.');
      return;
    }
    const digitCount = trimmedPhone.replace(/\D/g, '').length;
    if (digitCount < 10) {
      setFormError('Please enter a valid 10-digit phone number.');
      return;
    }
    if (!trimmedAddress) {
      setFormError('Please enter the customer address.');
      return;
    }

    if (editingCustomer) {
      onUpdateCustomer(editingCustomer.id, {
        name: trimmedName,
        phone: trimmedPhone,
        address: trimmedAddress,
      });
      onNotify(`Updated ${trimmedName}`);
      setFormOpen(false);
      setEditingCustomer(null);
      setForm(EMPTY_FORM);
      return;
    }

    setSavingCustomer(true);
    setFormError(null);
    try {
      await onAddCustomer({
        name: trimmedName,
        phone: trimmedPhone,
        address: trimmedAddress,
      });
      onNotify(`Added customer ${trimmedName}`);
      setFormOpen(false);
      setEditingCustomer(null);
      setForm(EMPTY_FORM);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Unable to save customer right now.'
      );
    } finally {
      setSavingCustomer(false);
    }
  };

  const deletingVehicleCount = deletingCustomer
    ? (vehiclesByCustomer.get(deletingCustomer.id) || []).length
    : 0;
  const deletingJobCount = deletingCustomer
    ? (jobsByCustomer.get(deletingCustomer.id) || []).length
    : 0;

  if (detailCustomer) {
    const custVehicles = vehiclesByCustomer.get(detailCustomer.id) || [];

    return (
      <div className="space-y-5">
        {/* Back Breadcrumb */}
        <div>
          <button
            type="button"
            onClick={() => setDetailCustomerId(null)}
            className="min-h-[40px] px-2 -ml-2 text-sm font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1.5 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Customers</span>
          </button>
        </div>

        {/* Customer Profile Card */}
        <section className="border border-slate-200 rounded-xl bg-white overflow-hidden">
          <div className="px-4 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="min-w-0 space-y-2.5">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 break-words">
                  {detailCustomer.name}
                </h1>
                <p className="mt-0.5 text-xs text-slate-500">
                  Customer since {formatDateShort(detailCustomer.createdAt)}
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono tabular-nums">{custVehicles.length}</span>{' '}
                  {custVehicles.length === 1 ? 'vehicle' : 'vehicles'}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-x-5 gap-y-1.5 text-sm">
                <a
                  href={getTelHref(detailCustomer.phone)}
                  className="inline-flex items-center gap-2 font-mono tabular-nums font-medium text-brand-600 hover:underline w-fit"
                >
                  <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>{detailCustomer.phone}</span>
                </a>
                <p className="inline-flex items-start gap-2 text-slate-600">
                  <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                  <span>{detailCustomer.address}</span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => openEditModal(detailCustomer)}
                className="min-h-[42px] sm:min-h-[40px] px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <Edit2 className="w-4 h-4" />
                <span>Edit</span>
              </button>
              <button
                type="button"
                onClick={() => setDeletingCustomer(detailCustomer)}
                className="min-h-[42px] sm:min-h-[40px] px-3 py-2 text-sm font-medium text-red-600 bg-white border border-slate-200 hover:bg-red-50 hover:border-red-200 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete</span>
              </button>
              <button
                type="button"
                onClick={() => onQuickNewJob(detailCustomer.id)}
                className="min-h-[42px] sm:min-h-[40px] px-4 py-2 text-sm font-medium text-white bg-brand-600 hover:bg-brand-700 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <Wrench className="w-4 h-4" />
                <span>New Job</span>
              </button>
            </div>
          </div>

          {/* Registered Vehicles Strip */}
          <div className="border-t border-slate-200 px-4 sm:px-6 py-4 bg-slate-50/40">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="text-sm font-semibold text-slate-900">
                Registered Vehicles ({custVehicles.length})
              </h2>
              <button
                type="button"
                onClick={() => onQuickAddVehicle(detailCustomer.id)}
                className="min-h-[36px] px-2 text-xs font-medium text-brand-600 hover:text-brand-700 inline-flex items-center gap-1 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Vehicle</span>
              </button>
            </div>

            {custVehicles.length === 0 ? (
              <p className="text-xs text-slate-500">
                No motorcycles linked to this customer yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-200/80 border-t border-b border-slate-200/80">
                {custVehicles.map((v) => {
                  const isFiltered = historyVehicleFilter === v.id;
                  return (
                    <div
                      key={v.id}
                      className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Bike className="w-4 h-4 text-slate-400 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 truncate">
                            {v.brand} {v.model}
                          </p>
                          <p className="text-xs text-slate-500">
                            <span className="font-mono tabular-nums">
                              {v.registrationNumber}
                            </span>
                            <span> · </span>
                            <span>{v.type}</span>
                            {v.year ? ` · ${v.year}` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 pl-6 sm:pl-0 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setHistoryVehicleFilter(isFiltered ? 'all' : v.id)
                          }
                          className={`text-xs font-medium py-1 whitespace-nowrap transition-colors ${
                            isFiltered
                              ? 'text-navy-900 underline underline-offset-4'
                              : 'text-slate-600 hover:text-brand-600'
                          }`}
                        >
                          {isFiltered ? 'Showing History' : 'Filter History'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onQuickNewJob(detailCustomer.id, v.id)}
                          className="text-xs font-semibold text-brand-600 hover:text-brand-700 hover:underline py-1 whitespace-nowrap"
                        >
                          Log Job
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Live Supabase Customer Service History Section */}
        <CustomerServiceHistory
          userId={userId}
          workshopId={workshopId}
          customerId={detailCustomer.id}
          customerName={detailCustomer.name}
          refreshVersion={serviceHistoryVersion}
          selectedVehicleId={historyVehicleFilter}
          onChangeVehicleId={setHistoryVehicleFilter}
          knownVehicles={custVehicles}
          onOpenJobDetail={onOpenJobDetail}
          onQuickNewJob={onQuickNewJob}
        />

        {/* Shared Add / Edit Customer Modal */}
        <Modal
          open={formOpen}
          onClose={() => setFormOpen(false)}
          title={editingCustomer ? 'Edit Customer' : 'Add Customer'}
          subtitle={
            editingCustomer
              ? `Update contact details for ${editingCustomer.name}`
              : 'Save a new customer profile for your workshop'
          }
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
                form="customer-form-profile"
                className="min-h-[44px] sm:min-h-[40px] px-5 py-2 text-sm font-medium text-white bg-brand-600 hover:bg-brand-700 active:bg-brand-800 rounded-lg transition-colors"
              >
                {editingCustomer ? 'Save Changes' : 'Save Customer'}
              </button>
            </div>
          }
        >
          <form id="customer-form-profile" onSubmit={handleSubmit} className="space-y-4">
            {formError && (
              <div className="px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
                {formError}
              </div>
            )}
            <div>
              <label
                htmlFor="cust-prof-name"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Full Name <span className="text-red-500">*</span>
              </label>
              <input
                id="cust-prof-name"
                type="text"
                value={form.name}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, name: e.target.value }));
                  setFormError(null);
                }}
                placeholder="e.g. Rohan Mehta"
                autoFocus
                className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
              />
            </div>
            <div>
              <label
                htmlFor="cust-prof-phone"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Phone Number <span className="text-red-500">*</span>
              </label>
              <input
                id="cust-prof-phone"
                type="tel"
                value={form.phone}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, phone: e.target.value }));
                  setFormError(null);
                }}
                placeholder="+91 98450 12345"
                className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm font-mono tabular-nums text-slate-900 placeholder:text-slate-400 placeholder:font-sans focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
              />
            </div>
            <div>
              <label
                htmlFor="cust-prof-address"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Address <span className="text-red-500">*</span>
              </label>
              <textarea
                id="cust-prof-address"
                rows={3}
                value={form.address}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, address: e.target.value }));
                  setFormError(null);
                }}
                placeholder="House/flat no., area, city"
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15 resize-none"
              />
            </div>
          </form>
        </Modal>

        {/* Delete Customer Confirmation */}
        <ConfirmDialog
          open={Boolean(deletingCustomer)}
          onClose={() => setDeletingCustomer(null)}
          onConfirm={() => {
            if (deletingCustomer) {
              const idToDelete = deletingCustomer.id;
              const nameToDelete = deletingCustomer.name;
              onDeleteCustomer(idToDelete);
              if (detailCustomerId === idToDelete) {
                setDetailCustomerId(null);
              }
              onNotify(`Deleted ${nameToDelete}`);
            }
          }}
          title="Delete Customer"
          description={
            deletingCustomer
              ? `Are you sure you want to delete ${deletingCustomer.name}?${
                  deletingVehicleCount > 0 || deletingJobCount > 0
                    ? ` This will also remove ${deletingVehicleCount} linked ${
                        deletingVehicleCount === 1 ? 'vehicle' : 'vehicles'
                      } and ${deletingJobCount} repair ${
                        deletingJobCount === 1 ? 'job' : 'jobs'
                      }.`
                    : ' This action cannot be undone.'
                }`
              : ''
          }
          confirmLabel="Delete Customer"
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header & Action */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Customers
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            {isFreePlan ? (
              <>
                <span
                  className={`font-mono tabular-nums font-medium ${
                    atCustomerLimit ? 'text-amber-700' : 'text-slate-700'
                  }`}
                >
                  {customers.length} / {FREE_PLAN_CUSTOMER_LIMIT}
                </span>{' '}
                customers · Free plan
              </>
            ) : (
              <>
                <span className="font-mono tabular-nums">{customers.length}</span>{' '}
                {customers.length === 1 ? 'registered customer' : 'registered customers'}
              </>
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="min-h-[44px] sm:min-h-[40px] px-4 py-2 bg-brand-600 hover:bg-brand-700 active:bg-brand-800 text-white text-sm font-medium rounded-lg inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>Add Customer</span>
        </button>
      </div>

      {/* Free Plan Customer Limit Notice */}
      {atCustomerLimit && (
        <div
          role="status"
          className="px-4 py-3 rounded-xl border border-amber-200 bg-amber-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm"
        >
          <div className="flex items-start gap-2.5 text-amber-900">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <p className="font-medium leading-snug">{CUSTOMER_LIMIT_ERROR_MESSAGE}</p>
          </div>
          {onViewPlans && (
            <button
              type="button"
              onClick={onViewPlans}
              className="min-h-[38px] px-3.5 py-1.5 bg-white border border-amber-300 hover:bg-amber-100/60 text-amber-900 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 w-fit"
            >
              View Plans
            </button>
          )}
        </div>
      )}

      {/* Search Bar */}
      <div className="relative">
        <Search
          className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search by name, phone, address, or bike registration..."
          aria-label="Search customers"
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

      {/* Customer Directory */}
      <section className="border border-slate-200 rounded-xl bg-white overflow-hidden">
        {filteredCustomers.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-700">
              {searchQuery
                ? `No customers match "${searchQuery}".`
                : 'No customers added yet.'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {searchQuery
                ? 'Try searching with a different name or phone number.'
                : 'Add your first customer to start logging vehicles and repair jobs.'}
            </p>
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="mt-4 min-h-[40px] px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Clear Search
              </button>
            ) : (
              <button
                type="button"
                onClick={openAddModal}
                className="mt-4 min-h-[42px] px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium rounded-lg"
              >
                Add First Customer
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
                    <th className="py-3 pl-5 pr-3">Customer</th>
                    <th className="py-3 px-3">Phone</th>
                    <th className="py-3 px-3">Address</th>
                    <th className="py-3 px-3">Vehicles</th>
                    <th className="py-3 px-3 text-right">Jobs</th>
                    <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredCustomers.map((customer) => {
                    const custVehicles = vehiclesByCustomer.get(customer.id) || [];
                    const custJobs = jobsByCustomer.get(customer.id) || [];
                    return (
                      <tr
                        key={customer.id}
                        className="hover:bg-slate-50/70 transition-colors"
                      >
                        <td className="py-3.5 pl-5 pr-3">
                          <button
                            type="button"
                            onClick={() => openCustomerProfile(customer.id)}
                            className="font-semibold text-slate-900 hover:text-brand-600 text-left"
                          >
                            {customer.name}
                          </button>
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <a
                            href={getTelHref(customer.phone)}
                            className="font-mono tabular-nums text-xs text-slate-700 hover:text-brand-600 hover:underline"
                          >
                            {customer.phone}
                          </a>
                        </td>
                        <td className="py-3.5 px-3 max-w-[280px]">
                          <p className="text-slate-600 truncate">{customer.address}</p>
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap text-xs text-slate-600">
                          {custVehicles.length > 0 ? (
                            <span className="font-mono tabular-nums">
                              {custVehicles.length}
                              <span className="text-slate-400"> · </span>
                              {custVehicles[0].model}
                              {custVehicles.length > 1 ? ` +${custVehicles.length - 1}` : ''}
                            </span>
                          ) : (
                            <span className="text-slate-400">None</span>
                          )}
                        </td>
                        <td className="py-3.5 px-3 text-right whitespace-nowrap font-mono tabular-nums text-xs text-slate-700">
                          {custJobs.length}
                        </td>
                        <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditModal(customer)}
                              aria-label={`Edit ${customer.name}`}
                              className="p-2 rounded-lg text-slate-500 hover:text-brand-600 hover:bg-blue-50 transition-colors"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingCustomer(customer)}
                              aria-label={`Delete ${customer.name}`}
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
              {filteredCustomers.map((customer) => {
                const custVehicles = vehiclesByCustomer.get(customer.id) || [];
                const custJobs = jobsByCustomer.get(customer.id) || [];
                return (
                  <div key={customer.id} className="px-4 py-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => openCustomerProfile(customer.id)}
                        className="text-left flex-1 min-w-0"
                      >
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {customer.name}
                        </p>
                        <p className="mt-0.5 text-xs font-mono tabular-nums text-slate-600">
                          {customer.phone}
                        </p>
                        <p className="mt-1 text-xs text-slate-500 truncate">
                          {customer.address}
                        </p>
                      </button>

                      <div className="flex items-center shrink-0 -mr-2">
                        <a
                          href={getTelHref(customer.phone)}
                          aria-label={`Call ${customer.name}`}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-brand-600 hover:bg-blue-50"
                        >
                          <Phone className="w-4 h-4" />
                        </a>
                        <button
                          type="button"
                          onClick={() => openEditModal(customer)}
                          aria-label={`Edit ${customer.name}`}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between text-xs text-slate-500">
                      <span>
                        <span className="font-mono tabular-nums">{custVehicles.length}</span>{' '}
                        {custVehicles.length === 1 ? 'vehicle' : 'vehicles'} ·{' '}
                        <span className="font-mono tabular-nums">{custJobs.length}</span>{' '}
                        {custJobs.length === 1 ? 'job' : 'jobs'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setDeletingCustomer(customer)}
                        className="text-red-600 font-medium py-1 px-1"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* Add / Edit Customer Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingCustomer ? 'Edit Customer' : 'Add Customer'}
        subtitle={
          editingCustomer
            ? `Update contact details for ${editingCustomer.name}`
            : 'Save a new customer profile for your workshop'
        }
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
              form="customer-form"
              disabled={savingCustomer || (!editingCustomer && atCustomerLimit)}
              className="min-h-[44px] sm:min-h-[40px] px-5 py-2 text-sm font-medium text-white bg-brand-600 hover:bg-brand-700 disabled:bg-brand-600/60 disabled:cursor-not-allowed active:bg-brand-800 rounded-lg inline-flex items-center justify-center gap-2 transition-colors"
            >
              {savingCustomer && <Loader2 className="w-4 h-4 animate-spin shrink-0" />}
              <span>
                {editingCustomer
                  ? 'Save Changes'
                  : savingCustomer
                  ? 'Saving...'
                  : 'Save Customer'}
              </span>
            </button>
          </div>
        }
      >
        <form id="customer-form" onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
              {formError}
            </div>
          )}

          <div>
            <label
              htmlFor="cust-name"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Full Name <span className="text-red-500">*</span>
            </label>
            <input
              id="cust-name"
              type="text"
              value={form.name}
              onChange={(e) => {
                setForm((prev) => ({ ...prev, name: e.target.value }));
                setFormError(null);
              }}
              placeholder="e.g. Rohan Mehta"
              autoFocus
              className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
            />
          </div>

          <div>
            <label
              htmlFor="cust-phone"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Phone Number <span className="text-red-500">*</span>
            </label>
            <input
              id="cust-phone"
              type="tel"
              value={form.phone}
              onChange={(e) => {
                setForm((prev) => ({ ...prev, phone: e.target.value }));
                setFormError(null);
              }}
              placeholder="+91 98450 12345"
              className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm font-mono tabular-nums text-slate-900 placeholder:text-slate-400 placeholder:font-sans focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
            />
          </div>

          <div>
            <label
              htmlFor="cust-address"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Address <span className="text-red-500">*</span>
            </label>
            <textarea
              id="cust-address"
              rows={3}
              value={form.address}
              onChange={(e) => {
                setForm((prev) => ({ ...prev, address: e.target.value }));
                setFormError(null);
              }}
              placeholder="House/flat no., area, city"
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15 resize-none"
            />
          </div>
        </form>
      </Modal>

      {/* Delete Customer Confirmation */}
      <ConfirmDialog
        open={Boolean(deletingCustomer)}
        onClose={() => setDeletingCustomer(null)}
        onConfirm={() => {
          if (deletingCustomer) {
            onDeleteCustomer(deletingCustomer.id);
            onNotify(`Deleted ${deletingCustomer.name}`);
          }
        }}
        title="Delete Customer"
        description={
          deletingCustomer
            ? `Are you sure you want to delete ${deletingCustomer.name}?${
                deletingVehicleCount > 0 || deletingJobCount > 0
                  ? ` This will also remove ${deletingVehicleCount} linked ${
                      deletingVehicleCount === 1 ? 'vehicle' : 'vehicles'
                    } and ${deletingJobCount} repair ${
                      deletingJobCount === 1 ? 'job' : 'jobs'
                    }.`
                  : ' This action cannot be undone.'
              }`
            : ''
        }
        confirmLabel="Delete Customer"
      />
    </div>
  );
}
