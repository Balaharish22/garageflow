import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Edit2,
  Loader2,
  MapPin,
  Phone,
  RefreshCw,
  Save,
  ShieldCheck,
  Store,
  User,
  X,
} from 'lucide-react';
import {
  WorkshopProfileRecord,
  fetchWorkshopProfile,
  saveWorkshopProfile,
} from '../utils/supabaseDb';

interface WorkshopProfileViewProps {
  userId: string;
  userEmail: string;
  onProfileSaved: (profile: WorkshopProfileRecord) => void;
  onNotify: (message: string) => void;
}

interface ProfileFormState {
  workshopName: string;
  ownerName: string;
  phone: string;
  address: string;
}

export function WorkshopProfileView({
  userId,
  userEmail,
  onProfileSaved,
  onNotify,
}: WorkshopProfileViewProps) {
  const [profile, setProfile] = useState<WorkshopProfileRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  const [form, setForm] = useState<ProfileFormState>({
    workshopName: '',
    ownerName: '',
    phone: '',
    address: '',
  });

  const syncFormFromProfile = (record: WorkshopProfileRecord) => {
    setForm({
      workshopName: record.workshopName,
      ownerName: record.ownerName,
      phone: record.phone,
      address: record.address,
    });
  };

  const loadFromSupabase = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    setFormError(null);
    try {
      const record = await fetchWorkshopProfile(userId);
      setProfile(record);
      syncFormFromProfile(record);
      onProfileSaved(record);
    } catch (err) {
      setProfile(null);
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Unable to load workshop profile from Supabase.'
      );
    } finally {
      setLoading(false);
    }
  }, [userId, onProfileSaved]);

  useEffect(() => {
    void loadFromSupabase();
  }, [loadFromSupabase]);

  const handleStartEdit = () => {
    if (!profile) return;
    syncFormFromProfile(profile);
    setFormError(null);
    setSaveSuccess(null);
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    if (profile) {
      syncFormFromProfile(profile);
    }
    setFormError(null);
    setIsEditing(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || saving) return;

    setFormError(null);
    setSaveSuccess(null);

    const workshopName = form.workshopName.trim();
    const ownerName = form.ownerName.trim();
    const phone = form.phone.trim();
    const address = form.address.trim();

    if (!workshopName) {
      setFormError('Please enter your Workshop Name.');
      return;
    }
    if (!ownerName) {
      setFormError('Please enter the Owner Name.');
      return;
    }
    if (phone && !/^[0-9+\-\s()]{7,20}$/.test(phone)) {
      setFormError('Please enter a valid phone number (digits, +, -, or spaces).');
      return;
    }

    setSaving(true);
    try {
      const updated = await saveWorkshopProfile(userId, profile.workshopId, {
        workshopName,
        ownerName,
        phone,
        address,
      });
      setProfile(updated);
      syncFormFromProfile(updated);
      setIsEditing(false);
      setSaveSuccess('Workshop profile saved to your account.');
      onProfileSaved(updated);
      onNotify('Workshop profile updated');
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Unable to save workshop profile. Please try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Workshop Profile
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Manage your garage details stored in Supabase
          </p>
        </div>
        <div className="border border-slate-200 rounded-xl bg-white py-16 px-6 flex flex-col items-center justify-center gap-3 text-sm text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin text-brand-600" />
          <span>Loading your workshop profile from Supabase...</span>
        </div>
      </div>
    );
  }

  if (loadError || !profile) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Workshop Profile
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Manage your garage details stored in Supabase
          </p>
        </div>
        <div className="border border-red-200 rounded-xl bg-red-50 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3 text-red-900">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold">Could not load workshop profile</p>
              <p className="text-xs text-red-700 mt-1 leading-relaxed">
                {loadError || 'No workshop record was returned for your account.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadFromSupabase()}
            className="min-h-[42px] px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-medium rounded-lg inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Retry</span>
          </button>
        </div>
      </div>
    );
  }

  const lastUpdatedLabel = profile.updatedAt
    ? new Date(profile.updatedAt).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  return (
    <div className="max-w-3xl space-y-6">
      {/* Page Heading + Action */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Workshop Profile
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Your saved garage details appear in the dashboard header and PDF invoices.
          </p>
        </div>

        {!isEditing && (
          <button
            type="button"
            onClick={handleStartEdit}
            className="self-start sm:self-auto min-h-[44px] px-4 py-2.5 bg-brand-600 hover:bg-brand-700 active:bg-brand-800 text-white text-sm font-semibold rounded-lg inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
          >
            <Edit2 className="w-4 h-4 shrink-0" />
            <span>Edit Profile</span>
          </button>
        )}
      </div>

      {/* Feedback banners */}
      {saveSuccess && (
        <div
          role="status"
          className="px-4 py-3 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-900 text-sm flex items-start gap-2.5"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          <span>{saveSuccess}</span>
        </div>
      )}

      {formError && (
        <div
          role="alert"
          className="px-4 py-3 rounded-xl border border-red-200 bg-red-50 text-red-800 text-sm flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <span>{formError}</span>
        </div>
      )}

      {/* Main Profile Card */}
      <section className="border border-slate-200 rounded-xl bg-white overflow-hidden">
        <div className="px-5 sm:px-6 py-4 bg-slate-50/70 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-navy-900 text-blue-300 flex items-center justify-center shrink-0">
              <Store className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-slate-900 truncate">
                {profile.workshopName || 'My Garage'}
              </h2>
              <p className="text-xs text-slate-500 truncate">
                {userEmail || profile.email}
              </p>
            </div>
          </div>

          {!isEditing && (
            <button
              type="button"
              onClick={handleStartEdit}
              className="hidden sm:inline-flex min-h-[38px] px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Edit2 className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
          )}
        </div>

        {isEditing ? (
          <form onSubmit={handleSave} className="p-5 sm:p-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label
                  htmlFor="wp-workshop-name"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Workshop Name <span className="text-red-600">*</span>
                </label>
                <input
                  id="wp-workshop-name"
                  type="text"
                  required
                  value={form.workshopName}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, workshopName: e.target.value }))
                  }
                  placeholder="e.g. Sri Murugan Moto Care"
                  className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
                />
              </div>

              <div>
                <label
                  htmlFor="wp-owner-name"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Owner Name <span className="text-red-600">*</span>
                </label>
                <input
                  id="wp-owner-name"
                  type="text"
                  required
                  value={form.ownerName}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, ownerName: e.target.value }))
                  }
                  placeholder="e.g. Rajesh Kumar"
                  className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="wp-phone"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Phone Number
              </label>
              <input
                id="wp-phone"
                type="tel"
                value={form.phone}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, phone: e.target.value }))
                }
                placeholder="e.g. +91 98765 43210"
                className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
              />
            </div>

            <div>
              <label
                htmlFor="wp-address"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Workshop Address
              </label>
              <textarea
                id="wp-address"
                rows={3}
                value={form.address}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, address: e.target.value }))
                }
                placeholder="Street, area, city, state, and PIN code"
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15 resize-y"
              />
            </div>

            <div className="pt-2 border-t border-slate-100 flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-3">
              <button
                type="button"
                onClick={handleCancelEdit}
                disabled={saving}
                className="min-h-[44px] px-4 py-2 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-60 text-slate-700 text-sm font-medium rounded-lg inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <X className="w-4 h-4" />
                <span>Cancel</span>
              </button>

              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] px-5 py-2 bg-brand-600 hover:bg-brand-700 disabled:bg-brand-600/60 disabled:cursor-not-allowed text-white text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>{saving ? 'Saving...' : 'Save Changes'}</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="divide-y divide-slate-100">
            <div className="p-5 sm:px-6 grid grid-cols-1 sm:grid-cols-3 gap-1.5 sm:gap-4">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                <Store className="w-4 h-4 text-slate-400 shrink-0" />
                <span>Workshop Name</span>
              </div>
              <p className="sm:col-span-2 text-sm font-semibold text-slate-900">
                {profile.workshopName || (
                  <span className="text-slate-400 font-normal">Not added yet</span>
                )}
              </p>
            </div>

            <div className="p-5 sm:px-6 grid grid-cols-1 sm:grid-cols-3 gap-1.5 sm:gap-4">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                <User className="w-4 h-4 text-slate-400 shrink-0" />
                <span>Owner Name</span>
              </div>
              <p className="sm:col-span-2 text-sm font-medium text-slate-900">
                {profile.ownerName || (
                  <span className="text-slate-400 font-normal">Not added yet</span>
                )}
              </p>
            </div>

            <div className="p-5 sm:px-6 grid grid-cols-1 sm:grid-cols-3 gap-1.5 sm:gap-4">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                <span>Phone Number</span>
              </div>
              <p className="sm:col-span-2 text-sm font-medium text-slate-900 font-mono tabular-nums">
                {profile.phone || (
                  <span className="text-slate-400 font-sans font-normal">
                    Not added yet
                  </span>
                )}
              </p>
            </div>

            <div className="p-5 sm:px-6 grid grid-cols-1 sm:grid-cols-3 gap-1.5 sm:gap-4">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                <span>Workshop Address</span>
              </div>
              <p className="sm:col-span-2 text-sm text-slate-800 whitespace-pre-line leading-relaxed">
                {profile.address || (
                  <span className="text-slate-400">Not added yet</span>
                )}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Account Privacy & Sync Footnote */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500 px-1">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-brand-600 shrink-0" />
          <span>Stored privately for your garage account in Supabase</span>
        </span>
        {lastUpdatedLabel && (
          <span className="tabular-nums">Last updated {lastUpdatedLabel}</span>
        )}
      </div>
    </div>
  );
}
