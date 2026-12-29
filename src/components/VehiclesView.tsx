import React, { useEffect, useMemo, useState } from 'react';
import { Edit2, Plus, Search, Trash2, Wrench, X } from 'lucide-react';
import {
  Customer,
  POPULAR_INDIAN_BRANDS,
  RepairJob,
  VEHICLE_TYPES,
  Vehicle,
  VehicleType,
} from '../types';
import { formatRegistration } from '../utils/format';
import { Modal } from './ui/Modal';
import { ConfirmDialog } from './ui/ConfirmDialog';

interface VehiclesViewProps {
  customers: Customer[];
  vehicles: Vehicle[];
  jobs: RepairJob[];
  preselectedCustomerId?: string | null;
  onClearPreselectedCustomer?: () => void;
  onAddVehicle: (input: Omit<Vehicle, 'id' | 'createdAt'>) => Vehicle;
  onUpdateVehicle: (id: string, input: Omit<Vehicle, 'id' | 'createdAt'>) => void;
  onDeleteVehicle: (id: string) => void;
  onQuickNewJob: (customerId: string, vehicleId: string) => void;
  onNotify: (message: string) => void;
}

interface VehicleFormState {
  customerId: string;
  registrationNumber: string;
  brand: string;
  model: string;
  type: VehicleType;
  year: string;
}

const EMPTY_FORM: VehicleFormState = {
  customerId: '',
  registrationNumber: '',
  brand: '',
  model: '',
  type: 'Commuter',
  year: '',
};

export function VehiclesView({
  customers,
  vehicles,
  jobs,
  preselectedCustomerId,
  onClearPreselectedCustomer,
  onAddVehicle,
  onUpdateVehicle,
  onDeleteVehicle,
  onQuickNewJob,
  onNotify,
}: VehiclesViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<VehicleType | 'All'>('All');

  const [formOpen, setFormOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null);
  const [form, setForm] = useState<VehicleFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);

  const [deletingVehicle, setDeletingVehicle] = useState<Vehicle | null>(null);

  useEffect(() => {
    if (preselectedCustomerId) {
      setEditingVehicle(null);
      setForm({
        ...EMPTY_FORM,
        customerId: preselectedCustomerId,
      });
      setFormError(null);
      setFormOpen(true);
      onClearPreselectedCustomer?.();
    }
  }, [preselectedCustomerId, onClearPreselectedCustomer]);

  const customerMap = useMemo(() => {
    const map = new Map<string, Customer>();
    customers.forEach((c) => map.set(c.id, c));
    return map;
  }, [customers]);

  const jobCountByVehicle = useMemo(() => {
    const map = new Map<string, number>();
    jobs.forEach((j) => {
      map.set(j.vehicleId, (map.get(j.vehicleId) || 0) + 1);
    });
    return map;
  }, [jobs]);

  const filteredVehicles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return vehicles.filter((v) => {
      if (typeFilter !== 'All' && v.type !== typeFilter) return false;
      if (!q) return true;
      const customer = customerMap.get(v.customerId);
      return (
        v.registrationNumber.toLowerCase().includes(q) ||
        v.brand.toLowerCase().includes(q) ||
        v.model.toLowerCase().includes(q) ||
        v.type.toLowerCase().includes(q) ||
        (customer?.name.toLowerCase().includes(q) ?? false) ||
        (customer?.phone.toLowerCase().includes(q) ?? false)
      );
    });
  }, [vehicles, typeFilter, searchQuery, customerMap]);

  const openAddModal = () => {
    setEditingVehicle(null);
    setForm({
      ...EMPTY_FORM,
      customerId: customers[0]?.id || '',
    });
    setFormError(null);
    setFormOpen(true);
  };

  const openEditModal = (vehicle: Vehicle) => {
    setEditingVehicle(vehicle);
    setForm({
      customerId: vehicle.customerId,
      registrationNumber: vehicle.registrationNumber,
      brand: vehicle.brand,
      model: vehicle.model,
      type: vehicle.type,
      year: vehicle.year ? String(vehicle.year) : '',
    });
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.customerId) {
      setFormError('Please select a customer.');
      return;
    }
    const cleanReg = formatRegistration(form.registrationNumber);
    if (cleanReg.length < 6) {
      setFormError('Please enter a valid registration number (e.g. KA-01-MJ-4821).');
      return;
    }
    if (!form.brand.trim()) {
      setFormError('Please enter the motorcycle brand.');
      return;
    }
    if (!form.model.trim()) {
      setFormError('Please enter the model name.');
      return;
    }

    const parsedYear = form.year.trim() ? Number(form.year.trim()) : undefined;
    if (
      parsedYear !== undefined &&
      (Number.isNaN(parsedYear) || parsedYear < 1980 || parsedYear > new Date().getFullYear() + 1)
    ) {
      setFormError('Please enter a valid manufacturing year.');
      return;
    }

    if (editingVehicle) {
      onUpdateVehicle(editingVehicle.id, {
        customerId: form.customerId,
        registrationNumber: cleanReg,
        brand: form.brand.trim(),
        model: form.model.trim(),
        type: form.type,
        year: parsedYear,
      });
      onNotify(`Updated ${cleanReg}`);
    } else {
      onAddVehicle({
        customerId: form.customerId,
        registrationNumber: cleanReg,
        brand: form.brand.trim(),
        model: form.model.trim(),
        type: form.type,
        year: parsedYear,
      });
      onNotify(`Added vehicle ${cleanReg}`);
    }

    setFormOpen(false);
    setEditingVehicle(null);
    setForm(EMPTY_FORM);
  };

  const deletingJobCount = deletingVehicle
    ? jobCountByVehicle.get(deletingVehicle.id) || 0
    : 0;

  return (
    <div className="space-y-5">
      {/* Header & CTA */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Vehicles
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            <span className="font-mono tabular-nums">{vehicles.length}</span>{' '}
            {vehicles.length === 1 ? 'motorcycle registered' : 'motorcycles registered'}
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          disabled={customers.length === 0}
          className="min-h-[44px] sm:min-h-[40px] px-4 py-2 bg-brand-600 hover:bg-brand-700 disabled:bg-slate-300 active:bg-brand-800 text-white text-sm font-medium rounded-lg inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>Add Vehicle</span>
        </button>
      </div>

      {/* Search + Vehicle Type Filter Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search registration no., brand, model, or owner..."
            aria-label="Search vehicles"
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

        {/* Interactive filter segmented buttons */}
        <div
          className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto no-scrollbar shrink-0"
          role="group"
          aria-label="Filter by vehicle type"
        >
          {(['All', ...VEHICLE_TYPES] as const).map((type) => {
            const active = typeFilter === type;
            return (
              <button
                key={type}
                type="button"
                onClick={() => setTypeFilter(type)}
                className={`min-h-[34px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {type}
              </button>
            );
          })}
        </div>
      </div>

      {/* Vehicles Table / Mobile Cards */}
      <section className="border border-slate-200 rounded-xl bg-white overflow-hidden">
        {filteredVehicles.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-700">
              {vehicles.length === 0
                ? 'No vehicles registered yet.'
                : 'No vehicles match your current filters.'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {customers.length === 0
                ? 'Add a customer first before registering a vehicle.'
                : 'Try adjusting the search or vehicle type filter.'}
            </p>
            {vehicles.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setTypeFilter('All');
                }}
                className="mt-4 min-h-[40px] px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Reset Filters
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
                    <th className="py-3 pl-5 pr-3">Registration No.</th>
                    <th className="py-3 px-3">Brand &amp; Model</th>
                    <th className="py-3 px-3">Type</th>
                    <th className="py-3 px-3">Customer</th>
                    <th className="py-3 px-3 text-right">Jobs</th>
                    <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredVehicles.map((vehicle) => {
                    const customer = customerMap.get(vehicle.customerId);
                    const count = jobCountByVehicle.get(vehicle.id) || 0;
                    return (
                      <tr
                        key={vehicle.id}
                        className="hover:bg-slate-50/70 transition-colors"
                      >
                        <td className="py-3.5 pl-5 pr-3 whitespace-nowrap">
                          <span className="font-mono tabular-nums text-xs font-semibold text-slate-900 tracking-wide">
                            {vehicle.registrationNumber}
                          </span>
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="font-medium text-slate-900">
                            {vehicle.brand} {vehicle.model}
                          </div>
                          {vehicle.year && (
                            <div className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
                              {vehicle.year}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap text-xs font-medium text-slate-600">
                          {vehicle.type}
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="text-slate-900 font-medium">
                            {customer?.name || 'Unknown Customer'}
                          </div>
                          <div className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
                            {customer?.phone || '—'}
                          </div>
                        </td>
                        <td className="py-3.5 px-3 text-right whitespace-nowrap font-mono tabular-nums text-xs text-slate-700">
                          {count}
                        </td>
                        <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onQuickNewJob(vehicle.customerId, vehicle.id)}
                              className="px-2.5 py-1.5 mr-1 text-xs font-medium text-brand-600 hover:bg-blue-50 rounded-lg transition-colors whitespace-nowrap"
                            >
                              New Job
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(vehicle)}
                              aria-label={`Edit ${vehicle.registrationNumber}`}
                              className="p-2 rounded-lg text-slate-500 hover:text-brand-600 hover:bg-blue-50 transition-colors"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingVehicle(vehicle)}
                              aria-label={`Delete ${vehicle.registrationNumber}`}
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
              {filteredVehicles.map((vehicle) => {
                const customer = customerMap.get(vehicle.customerId);
                const count = jobCountByVehicle.get(vehicle.id) || 0;
                return (
                  <div key={vehicle.id} className="px-4 py-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-mono tabular-nums font-semibold text-slate-600">
                          {vehicle.registrationNumber}
                          <span className="font-sans font-normal text-slate-400"> · </span>
                          <span className="font-sans font-medium text-slate-500">
                            {vehicle.type}
                          </span>
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-slate-900 truncate">
                          {vehicle.brand} {vehicle.model}
                          {vehicle.year ? (
                            <span className="font-mono font-normal text-xs text-slate-500 ml-1.5">
                              {vehicle.year}
                            </span>
                          ) : null}
                        </p>
                        <p className="mt-1 text-xs text-slate-500 truncate">
                          {customer?.name || 'Unknown'} · {customer?.phone || '—'}
                        </p>
                      </div>

                      <div className="flex items-center shrink-0 -mr-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(vehicle)}
                          aria-label={`Edit ${vehicle.registrationNumber}`}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between text-xs">
                      <span className="text-slate-500 font-mono tabular-nums">
                        {count} {count === 1 ? 'repair job' : 'repair jobs'}
                      </span>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setDeletingVehicle(vehicle)}
                          className="text-red-600 font-medium py-1"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => onQuickNewJob(vehicle.customerId, vehicle.id)}
                          className="text-brand-600 font-semibold inline-flex items-center gap-1 py-1"
                        >
                          <Wrench className="w-3.5 h-3.5" />
                          <span>New Job</span>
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

      {/* Add / Edit Vehicle Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingVehicle ? 'Edit Vehicle' : 'Add Vehicle'}
        subtitle={
          editingVehicle
            ? `Update details for ${editingVehicle.registrationNumber}`
            : 'Register a motorcycle or scooter under a customer'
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
              form="vehicle-form"
              className="min-h-[44px] sm:min-h-[40px] px-5 py-2 text-sm font-medium text-white bg-brand-600 hover:bg-brand-700 active:bg-brand-800 rounded-lg transition-colors"
            >
              {editingVehicle ? 'Save Changes' : 'Save Vehicle'}
            </button>
          </div>
        }
      >
        <form id="vehicle-form" onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
              {formError}
            </div>
          )}

          <div>
            <label
              htmlFor="veh-customer"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Customer <span className="text-red-500">*</span>
            </label>
            <select
              id="veh-customer"
              value={form.customerId}
              onChange={(e) => {
                setForm((prev) => ({ ...prev, customerId: e.target.value }));
                setFormError(null);
              }}
              className="w-full min-h-[44px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
            >
              <option value="">Select customer...</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.phone})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="veh-reg"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Registration Number <span className="text-red-500">*</span>
            </label>
            <input
              id="veh-reg"
              type="text"
              value={form.registrationNumber}
              onChange={(e) => {
                setForm((prev) => ({
                  ...prev,
                  registrationNumber: e.target.value.toUpperCase(),
                }));
                setFormError(null);
              }}
              placeholder="e.g. KA-01-MJ-4821"
              className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm font-mono uppercase tabular-nums text-slate-900 placeholder:text-slate-400 placeholder:normal-case placeholder:font-sans focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="veh-brand"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Brand <span className="text-red-500">*</span>
              </label>
              <input
                id="veh-brand"
                type="text"
                list="indian-bike-brands"
                value={form.brand}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, brand: e.target.value }));
                  setFormError(null);
                }}
                placeholder="e.g. Royal Enfield"
                className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
              />
              <datalist id="indian-bike-brands">
                {POPULAR_INDIAN_BRANDS.map((b) => (
                  <option key={b} value={b} />
                ))}
              </datalist>
            </div>

            <div>
              <label
                htmlFor="veh-model"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Model <span className="text-red-500">*</span>
              </label>
              <input
                id="veh-model"
                type="text"
                value={form.model}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, model: e.target.value }));
                  setFormError(null);
                }}
                placeholder="e.g. Classic 350"
                className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="veh-type"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Vehicle Type
              </label>
              <select
                id="veh-type"
                value={form.type}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    type: e.target.value as VehicleType,
                  }))
                }
                className="w-full min-h-[44px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
              >
                {VEHICLE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="veh-year"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Year (optional)
              </label>
              <input
                id="veh-year"
                type="number"
                min={1980}
                max={new Date().getFullYear() + 1}
                value={form.year}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, year: e.target.value }));
                  setFormError(null);
                }}
                placeholder="e.g. 2023"
                className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm font-mono tabular-nums text-slate-900 placeholder:text-slate-400 placeholder:font-sans focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
              />
            </div>
          </div>
        </form>
      </Modal>

      {/* Delete Vehicle Confirmation */}
      <ConfirmDialog
        open={Boolean(deletingVehicle)}
        onClose={() => setDeletingVehicle(null)}
        onConfirm={() => {
          if (deletingVehicle) {
            onDeleteVehicle(deletingVehicle.id);
            onNotify(`Deleted ${deletingVehicle.registrationNumber}`);
          }
        }}
        title="Delete Vehicle"
        description={
          deletingVehicle
            ? `Are you sure you want to delete ${deletingVehicle.brand} ${deletingVehicle.model} (${deletingVehicle.registrationNumber})?${
                deletingJobCount > 0
                  ? ` This will also remove ${deletingJobCount} associated repair ${
                      deletingJobCount === 1 ? 'job' : 'jobs'
                    }.`
                  : ' This action cannot be undone.'
              }`
            : ''
        }
        confirmLabel="Delete Vehicle"
      />
    </div>
  );
}
