import React, { useEffect, useMemo, useState } from 'react';
import { Loader2, Plus } from 'lucide-react';
import {
  Customer,
  POPULAR_INDIAN_BRANDS,
  REPAIR_STATUSES,
  RepairJob,
  RepairStatus,
  VEHICLE_TYPES,
  Vehicle,
  VehicleType,
} from '../types';
import { formatRegistration, getOffsetDateISO } from '../utils/format';
import { Modal } from './ui/Modal';

interface JobFormModalProps {
  open: boolean;
  onClose: () => void;
  editingJob: RepairJob | null;
  previewNextJobId: string;
  customers: Customer[];
  vehicles: Vehicle[];
  defaultCustomerId?: string;
  defaultVehicleId?: string;
  onAddCustomer: (input: Omit<Customer, 'id' | 'createdAt'>) => Promise<Customer>;
  onAddVehicle: (input: Omit<Vehicle, 'id' | 'createdAt'>) => Vehicle;
  onCreateJob: (input: Omit<RepairJob, 'id' | 'createdAt' | 'updatedAt'>) => RepairJob;
  onUpdateJob: (id: string, input: Partial<Omit<RepairJob, 'id' | 'createdAt'>>) => void;
  onNotify: (message: string) => void;
}

export function JobFormModal({
  open,
  onClose,
  editingJob,
  previewNextJobId,
  customers,
  vehicles,
  defaultCustomerId,
  defaultVehicleId,
  onAddCustomer,
  onAddVehicle,
  onCreateJob,
  onUpdateJob,
  onNotify,
}: JobFormModalProps) {
  const [customerId, setCustomerId] = useState('');
  const [vehicleId, setVehicleId] = useState('');
  const [problemDescription, setProblemDescription] = useState('');
  const [repairCost, setRepairCost] = useState('');
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState(getOffsetDateISO(1));
  const [status, setStatus] = useState<RepairStatus>('Received');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Quick inline add customer / vehicle helpers
  const [showQuickVehicle, setShowQuickVehicle] = useState(false);
  const [newVehReg, setNewVehReg] = useState('');
  const [newVehBrand, setNewVehBrand] = useState('');
  const [newVehModel, setNewVehModel] = useState('');
  const [newVehType, setNewVehType] = useState<VehicleType>('Commuter');

  const [showQuickCustomer, setShowQuickCustomer] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustAddress, setNewCustAddress] = useState('');
  const [savingQuickCustomer, setSavingQuickCustomer] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setShowQuickVehicle(false);
    setShowQuickCustomer(false);

    if (editingJob) {
      setCustomerId(editingJob.customerId);
      setVehicleId(editingJob.vehicleId);
      setProblemDescription(editingJob.problemDescription);
      setRepairCost(String(editingJob.repairCost));
      setExpectedDeliveryDate(editingJob.expectedDeliveryDate);
      setStatus(editingJob.status);
      setNotes(editingJob.notes || '');
    } else {
      const initialCustomerId = defaultCustomerId || customers[0]?.id || '';
      const customerVehicles = vehicles.filter((v) => v.customerId === initialCustomerId);
      const initialVehicleId =
        defaultVehicleId && vehicles.some((v) => v.id === defaultVehicleId)
          ? defaultVehicleId
          : customerVehicles[0]?.id || '';

      setCustomerId(initialCustomerId);
      setVehicleId(initialVehicleId);
      setProblemDescription('');
      setRepairCost('');
      setExpectedDeliveryDate(getOffsetDateISO(1));
      setStatus('Received');
      setNotes('');
    }
  }, [open, editingJob, defaultCustomerId, defaultVehicleId, customers, vehicles]);

  const customerVehicles = useMemo(
    () => vehicles.filter((v) => v.customerId === customerId),
    [vehicles, customerId]
  );

  const handleCustomerChange = (nextCustomerId: string) => {
    setCustomerId(nextCustomerId);
    const matching = vehicles.filter((v) => v.customerId === nextCustomerId);
    setVehicleId(matching[0]?.id || '');
    setShowQuickVehicle(false);
    setError(null);
  };

  const handleSaveQuickCustomer = async () => {
    if (savingQuickCustomer) return;
    if (!newCustName.trim() || newCustPhone.replace(/\D/g, '').length < 10) {
      setError('Enter customer name and a valid 10-digit phone number.');
      return;
    }
    setSavingQuickCustomer(true);
    setError(null);
    try {
      const created = await onAddCustomer({
        name: newCustName.trim(),
        phone: newCustPhone.trim(),
        address: newCustAddress.trim() || 'Bengaluru',
      });
      setCustomerId(created.id);
      setVehicleId('');
      setNewCustName('');
      setNewCustPhone('');
      setNewCustAddress('');
      setShowQuickCustomer(false);
      setShowQuickVehicle(true);
      onNotify(`Added customer ${created.name}`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save customer right now.'
      );
    } finally {
      setSavingQuickCustomer(false);
    }
  };

  const handleSaveQuickVehicle = () => {
    if (!customerId) {
      setError('Please select a customer before adding a vehicle.');
      return;
    }
    const cleanReg = formatRegistration(newVehReg);
    if (cleanReg.length < 6 || !newVehBrand.trim() || !newVehModel.trim()) {
      setError('Enter registration number, brand, and model to add the vehicle.');
      return;
    }
    const created = onAddVehicle({
      customerId,
      registrationNumber: cleanReg,
      brand: newVehBrand.trim(),
      model: newVehModel.trim(),
      type: newVehType,
    });
    setVehicleId(created.id);
    setNewVehReg('');
    setNewVehBrand('');
    setNewVehModel('');
    setNewVehType('Commuter');
    setShowQuickVehicle(false);
    setError(null);
    onNotify(`Added vehicle ${created.registrationNumber}`);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerId) {
      setError('Please select a customer.');
      return;
    }
    if (!vehicleId) {
      setError('Please select or add a vehicle for this customer.');
      return;
    }
    if (!problemDescription.trim()) {
      setError('Please describe the problem or requested service.');
      return;
    }
    const costNum = Number(repairCost);
    if (repairCost === '' || Number.isNaN(costNum) || costNum < 0) {
      setError('Please enter a valid repair cost in ₹.');
      return;
    }
    if (!expectedDeliveryDate) {
      setError('Please choose an expected delivery date.');
      return;
    }

    if (editingJob) {
      onUpdateJob(editingJob.id, {
        customerId,
        vehicleId,
        problemDescription: problemDescription.trim(),
        repairCost: Math.round(costNum),
        expectedDeliveryDate,
        status,
        notes: notes.trim(),
      });
      onNotify(`Updated job ${editingJob.id}`);
    } else {
      const created = onCreateJob({
        customerId,
        vehicleId,
        problemDescription: problemDescription.trim(),
        repairCost: Math.round(costNum),
        expectedDeliveryDate,
        status,
        notes: notes.trim(),
      });
      onNotify(`Created repair job ${created.id}`);
    }

    onClose();
  };

  const jobIdDisplay = editingJob ? editingJob.id : previewNextJobId;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingJob ? 'Edit Repair Job' : 'New Repair Job'}
      subtitle={`Job ID: ${jobIdDisplay}`}
      maxWidthClass="sm:max-w-xl"
      footer={
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] sm:min-h-[40px] px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="repair-job-form"
            className="min-h-[44px] sm:min-h-[40px] px-5 py-2 text-sm font-medium text-white bg-brand-600 hover:bg-brand-700 active:bg-brand-800 rounded-lg transition-colors"
          >
            {editingJob ? 'Save Changes' : 'Create Repair Job'}
          </button>
        </div>
      }
    >
      <form id="repair-job-form" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        {/* Auto-generated Job ID field */}
        <div className="flex items-center justify-between px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg">
          <span className="text-xs font-medium text-slate-500">
            {editingJob ? 'Job ID' : 'Auto-Generated Job ID'}
          </span>
          <span className="font-mono tabular-nums text-sm font-semibold text-slate-900">
            {jobIdDisplay}
          </span>
        </div>

        {/* Customer Selector + Inline Quick Add */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="job-customer" className="text-xs font-medium text-slate-700">
              Customer <span className="text-red-500">*</span>
            </label>
            {!editingJob && (
              <button
                type="button"
                onClick={() => setShowQuickCustomer((v) => !v)}
                className="text-xs font-medium text-brand-600 hover:text-brand-700 inline-flex items-center gap-0.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{showQuickCustomer ? 'Cancel new' : 'New customer'}</span>
              </button>
            )}
          </div>

          {showQuickCustomer ? (
            <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70 space-y-2.5">
              <input
                type="text"
                placeholder="Customer name"
                value={newCustName}
                onChange={(e) => setNewCustName(e.target.value)}
                className="w-full min-h-[40px] px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-sm focus:border-brand-600 focus:outline-none"
              />
              <input
                type="tel"
                placeholder="Phone (+91 98450 12345)"
                value={newCustPhone}
                onChange={(e) => setNewCustPhone(e.target.value)}
                className="w-full min-h-[40px] px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-sm font-mono tabular-nums placeholder:font-sans focus:border-brand-600 focus:outline-none"
              />
              <input
                type="text"
                placeholder="Address (optional)"
                value={newCustAddress}
                onChange={(e) => setNewCustAddress(e.target.value)}
                className="w-full min-h-[40px] px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-sm focus:border-brand-600 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void handleSaveQuickCustomer()}
                disabled={savingQuickCustomer}
                className="min-h-[38px] px-3.5 py-1.5 text-xs font-semibold text-white bg-navy-900 hover:bg-navy-800 disabled:opacity-60 disabled:cursor-not-allowed rounded-lg inline-flex items-center gap-1.5 transition-colors"
              >
                {savingQuickCustomer && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                )}
                <span>
                  {savingQuickCustomer ? 'Saving...' : 'Save & Select Customer'}
                </span>
              </button>
            </div>
          ) : (
            <select
              id="job-customer"
              value={customerId}
              onChange={(e) => handleCustomerChange(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
            >
              <option value="">Select customer...</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.phone})
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Vehicle Selector + Inline Quick Add */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="job-vehicle" className="text-xs font-medium text-slate-700">
              Vehicle <span className="text-red-500">*</span>
            </label>
            {customerId && !editingJob && (
              <button
                type="button"
                onClick={() => setShowQuickVehicle((v) => !v)}
                className="text-xs font-medium text-brand-600 hover:text-brand-700 inline-flex items-center gap-0.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{showQuickVehicle ? 'Cancel new' : 'Add vehicle'}</span>
              </button>
            )}
          </div>

          {showQuickVehicle ? (
            <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70 space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  placeholder="Reg No. (KA-01-XX-1234)"
                  value={newVehReg}
                  onChange={(e) => setNewVehReg(e.target.value.toUpperCase())}
                  className="w-full min-h-[40px] px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-sm font-mono uppercase placeholder:font-sans placeholder:normal-case focus:border-brand-600 focus:outline-none"
                />
                <select
                  value={newVehType}
                  onChange={(e) => setNewVehType(e.target.value as VehicleType)}
                  className="w-full min-h-[40px] px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-sm focus:border-brand-600 focus:outline-none"
                >
                  {VEHICLE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  list="job-bike-brands"
                  placeholder="Brand (e.g. Honda)"
                  value={newVehBrand}
                  onChange={(e) => setNewVehBrand(e.target.value)}
                  className="w-full min-h-[40px] px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-sm focus:border-brand-600 focus:outline-none"
                />
                <datalist id="job-bike-brands">
                  {POPULAR_INDIAN_BRANDS.map((b) => (
                    <option key={b} value={b} />
                  ))}
                </datalist>
                <input
                  type="text"
                  placeholder="Model (e.g. Activa 6G)"
                  value={newVehModel}
                  onChange={(e) => setNewVehModel(e.target.value)}
                  className="w-full min-h-[40px] px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-sm focus:border-brand-600 focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={handleSaveQuickVehicle}
                className="min-h-[38px] px-3.5 py-1.5 text-xs font-semibold text-white bg-navy-900 hover:bg-navy-800 rounded-lg transition-colors"
              >
                Save &amp; Select Vehicle
              </button>
            </div>
          ) : (
            <select
              id="job-vehicle"
              value={vehicleId}
              onChange={(e) => {
                setVehicleId(e.target.value);
                setError(null);
              }}
              disabled={!customerId || customerVehicles.length === 0}
              className="w-full min-h-[44px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 disabled:bg-slate-50 disabled:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
            >
              {!customerId ? (
                <option value="">Select a customer first...</option>
              ) : customerVehicles.length === 0 ? (
                <option value="">No vehicles found — click "Add vehicle" above</option>
              ) : (
                <>
                  <option value="">Select vehicle...</option>
                  {customerVehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.registrationNumber} — {v.brand} {v.model} ({v.type})
                    </option>
                  ))}
                </>
              )}
            </select>
          )}
        </div>

        {/* Problem Description */}
        <div>
          <label
            htmlFor="job-problem"
            className="block text-xs font-medium text-slate-700 mb-1.5"
          >
            Problem Description <span className="text-red-500">*</span>
          </label>
          <textarea
            id="job-problem"
            rows={3}
            value={problemDescription}
            onChange={(e) => {
              setProblemDescription(e.target.value);
              setError(null);
            }}
            placeholder="Describe reported issues, service checklist, or parts needed..."
            className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15 resize-none"
          />
        </div>

        {/* Cost, Delivery Date & Status */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="job-cost"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Repair Cost (₹) <span className="text-red-500">*</span>
            </label>
            <input
              id="job-cost"
              type="number"
              min={0}
              step={1}
              value={repairCost}
              onChange={(e) => {
                setRepairCost(e.target.value);
                setError(null);
              }}
              placeholder="e.g. 2400"
              className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm font-mono tabular-nums text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
            />
          </div>

          <div>
            <label
              htmlFor="job-delivery"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Expected Delivery <span className="text-red-500">*</span>
            </label>
            <input
              id="job-delivery"
              type="date"
              value={expectedDeliveryDate}
              onChange={(e) => {
                setExpectedDeliveryDate(e.target.value);
                setError(null);
              }}
              className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono tabular-nums text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
            />
          </div>

          <div>
            <label
              htmlFor="job-status"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Repair Status
            </label>
            <select
              id="job-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as RepairStatus)}
              className="w-full min-h-[44px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
            >
              {REPAIR_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Mechanic Notes */}
        <div>
          <label
            htmlFor="job-notes"
            className="block text-xs font-medium text-slate-700 mb-1.5"
          >
            Workshop Notes (optional)
          </label>
          <input
            id="job-notes"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Bay number, ordered parts, oil grade, etc."
            className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
          />
        </div>
      </form>
    </Modal>
  );
}
