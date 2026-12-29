import React, { useMemo, useState } from 'react';
import {
  Bike,
  Edit2,
  MapPin,
  Phone,
  Plus,
  Search,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import { Customer, RepairJob, Vehicle } from '../types';
import {
  formatDateShort,
  formatINR,
  getStatusTextClass,
  getTelHref,
} from '../utils/format';
import { Modal } from './ui/Modal';
import { ConfirmDialog } from './ui/ConfirmDialog';

interface CustomersViewProps {
  customers: Customer[];
  vehicles: Vehicle[];
  jobs: RepairJob[];
  onAddCustomer: (input: Omit<Customer, 'id' | 'createdAt'>) => Customer;
  onUpdateCustomer: (id: string, input: Omit<Customer, 'id' | 'createdAt'>) => void;
  onDeleteCustomer: (id: string) => void;
  onQuickAddVehicle: (customerId: string) => void;
  onQuickNewJob: (customerId: string, vehicleId?: string) => void;
  onOpenJobDetail: (jobId: string) => void;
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
  customers,
  vehicles,
  jobs,
  onAddCustomer,
  onUpdateCustomer,
  onDeleteCustomer,
  onQuickAddVehicle,
  onQuickNewJob,
  onOpenJobDetail,
  onNotify,
}: CustomersViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);

  const [detailCustomerId, setDetailCustomerId] = useState<string | null>(null);
  const [deletingCustomer, setDeletingCustomer] = useState<Customer | null>(null);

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
    setFormError(null);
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = form.name.trim();
    const trimmedPhone = form.phone.trim();
    const trimmedAddress = form.address.trim();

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
    } else {
      onAddCustomer({
        name: trimmedName,
        phone: trimmedPhone,
        address: trimmedAddress,
      });
      onNotify(`Added customer ${trimmedName}`);
    }

    setFormOpen(false);
    setEditingCustomer(null);
    setForm(EMPTY_FORM);
  };

  const deletingVehicleCount = deletingCustomer
    ? (vehiclesByCustomer.get(deletingCustomer.id) || []).length
    : 0;
  const deletingJobCount = deletingCustomer
    ? (jobsByCustomer.get(deletingCustomer.id) || []).length
    : 0;

  return (
    <div className="space-y-5">
      {/* Header & Action */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Customers
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            <span className="font-mono tabular-nums">{customers.length}</span>{' '}
            {customers.length === 1 ? 'registered customer' : 'registered customers'}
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
                            onClick={() => setDetailCustomerId(customer.id)}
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
                        onClick={() => setDetailCustomerId(customer.id)}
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
              className="min-h-[44px] sm:min-h-[40px] px-5 py-2 text-sm font-medium text-white bg-brand-600 hover:bg-brand-700 active:bg-brand-800 rounded-lg transition-colors"
            >
              {editingCustomer ? 'Save Changes' : 'Save Customer'}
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

      {/* Customer Detail Modal */}
      <Modal
        open={Boolean(detailCustomer)}
        onClose={() => setDetailCustomerId(null)}
        title={detailCustomer?.name || 'Customer Details'}
        subtitle={
          detailCustomer ? `Customer since ${formatDateShort(detailCustomer.createdAt)}` : undefined
        }
        maxWidthClass="sm:max-w-xl"
        footer={
          detailCustomer ? (
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setDetailCustomerId(null);
                  setDeletingCustomer(detailCustomer);
                }}
                className="min-h-[42px] px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors"
              >
                Delete
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const c = detailCustomer;
                    setDetailCustomerId(null);
                    openEditModal(c);
                  }}
                  className="min-h-[42px] px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const c = detailCustomer;
                    setDetailCustomerId(null);
                    onQuickNewJob(c.id);
                  }}
                  className="min-h-[42px] px-4 py-2 text-sm font-medium text-white bg-brand-600 hover:bg-brand-700 rounded-lg inline-flex items-center gap-1.5 transition-colors"
                >
                  <Wrench className="w-4 h-4" />
                  <span>New Job</span>
                </button>
              </div>
            </div>
          ) : undefined
        }
      >
        {detailCustomer && (() => {
          const custVehicles = vehiclesByCustomer.get(detailCustomer.id) || [];
          const custJobs = jobsByCustomer.get(detailCustomer.id) || [];
          const totalSpent = custJobs.reduce((sum, j) => sum + j.repairCost, 0);

          return (
            <div className="space-y-6">
              {/* Contact info */}
              <div className="space-y-2 text-sm">
                <div className="flex items-center gap-2.5 text-slate-700">
                  <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                  <a
                    href={getTelHref(detailCustomer.phone)}
                    className="font-mono tabular-nums font-medium text-brand-600 hover:underline"
                  >
                    {detailCustomer.phone}
                  </a>
                </div>
                <div className="flex items-start gap-2.5 text-slate-600">
                  <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                  <span>{detailCustomer.address}</span>
                </div>
              </div>

              {/* Linked Vehicles */}
              <div className="pt-4 border-t border-slate-200">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Registered Vehicles ({custVehicles.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      const id = detailCustomer.id;
                      setDetailCustomerId(null);
                      onQuickAddVehicle(id);
                    }}
                    className="text-xs font-medium text-brand-600 hover:text-brand-700 inline-flex items-center gap-1 py-1"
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
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                    {custVehicles.map((v) => (
                      <div
                        key={v.id}
                        className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-white"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Bike className="w-4 h-4 text-slate-400 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-900 truncate">
                              {v.brand} {v.model}
                            </p>
                            <p className="text-xs text-slate-500">
                              <span className="font-mono tabular-nums">{v.registrationNumber}</span>
                              <span> · </span>
                              <span>{v.type}</span>
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setDetailCustomerId(null);
                            onQuickNewJob(detailCustomer.id, v.id);
                          }}
                          className="text-xs font-medium text-brand-600 hover:underline whitespace-nowrap shrink-0 py-1 px-2"
                        >
                          Log Job
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Repair History */}
              <div className="pt-4 border-t border-slate-200">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Repair History ({custJobs.length})
                  </h3>
                  <span className="text-xs font-mono tabular-nums text-slate-600">
                    Total {formatINR(totalSpent)}
                  </span>
                </div>

                {custJobs.length === 0 ? (
                  <p className="text-xs text-slate-500">No repair jobs logged yet.</p>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                    {custJobs.map((j) => (
                      <button
                        key={j.id}
                        type="button"
                        onClick={() => {
                          setDetailCustomerId(null);
                          onOpenJobDetail(j.id);
                        }}
                        className="w-full text-left px-3.5 py-2.5 hover:bg-slate-50 transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-mono tabular-nums font-semibold text-brand-600">
                            {j.id}
                          </span>
                          <span className="text-xs font-mono tabular-nums font-semibold text-slate-900">
                            {formatINR(j.repairCost)}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-700 truncate">
                          {j.problemDescription}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-500">
                          {formatDateShort(j.createdAt)} ·{' '}
                          <span className={`font-medium ${getStatusTextClass(j.status)}`}>
                            {j.status}
                          </span>
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })()}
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
