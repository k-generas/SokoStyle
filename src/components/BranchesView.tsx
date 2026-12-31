import { useEffect, useState } from 'react';
import { Plus, Lock, Save, Archive, X, AlertTriangle } from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  DAY_LABELS,
  DEFAULT_WEEKLY_HOURS,
  ENTRY_METHOD_META,
  formatRwf,
  RWANDA_DISTRICTS,
} from '../data/templates';
import { resolveEffectiveConfig } from '../lib/configEngine';
import { canAddBranchForPlan } from '../lib/planLimits';
import { isVerifiedPlatformAdmin } from '../lib/platformService';
import {
  archiveBranch,
  createBranch,
  updateBranchTransactional,
  VersionConflictError,
} from '../lib/firestoreService';
import type {
  AppointmentMode,
  AssignmentControl,
  BranchConfigOverrides,
  BranchRecord,
  BranchServiceOverride,
  BranchStatus,
  BusinessRecord,
  EntryMethod,
  QueueAllocation,
  QueueOrganization,
  ServiceRecord,
  WeeklyHours,
} from '../types/sokostyle';

interface BranchesViewProps {
  user: User;
  business: BusinessRecord;
  branches: BranchRecord[];
  services: ServiceRecord[];
  onRefresh: () => Promise<void>;
}

const STATUS_LABEL: Record<BranchStatus, string> = {
  draft: 'Draft',
  active: 'Active',
  temporarily_closed: 'Temporarily closed',
  suspended: 'Suspended',
  archived: 'Archived',
};

const STATUS_COLOR: Record<BranchStatus, string> = {
  draft: 'text-neutral-600',
  active: 'text-[#0f766e]',
  temporarily_closed: 'text-amber-700',
  suspended: 'text-red-700',
  archived: 'text-neutral-400',
};

export function BranchesView({
  user,
  business,
  branches,
  services,
  onRefresh,
}: BranchesViewProps) {
  const [selectedId, setSelectedId] = useState<string | null>(branches[0]?.id ?? null);
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [subTab, setSubTab] = useState<'general' | 'workflow' | 'hours' | 'services'>('general');

  // Add branch form
  const [newName, setNewName] = useState('');
  const [newCode, setNewCode] = useState('');
  const [newDistrict, setNewDistrict] = useState(RWANDA_DISTRICTS[1]);
  const [newAddress, setNewAddress] = useState('');
  const [newPhone, setNewPhone] = useState(business.phone || '+250 788 ');
  const [copyDefaults, setCopyDefaults] = useState(true);

  const selected = branches.find((b) => b.id === selectedId) ?? branches[0] ?? null;

  // Edit drafts bound to selected branch
  const [editName, setEditName] = useState(selected?.name ?? '');
  const [editDistrict, setEditDistrict] = useState(selected?.district ?? RWANDA_DISTRICTS[1]);
  const [editAddress, setEditAddress] = useState(selected?.address ?? '');
  const [editPhone, setEditPhone] = useState(selected?.phone ?? '');
  const [editMapEmbedUrl, setEditMapEmbedUrl] = useState(selected?.mapEmbedUrl ?? '');
  const [editStatus, setEditStatus] = useState<BranchStatus>(selected?.status ?? 'active');
  const [editHours, setEditHours] = useState<WeeklyHours>(selected?.hours ?? DEFAULT_WEEKLY_HOURS);
  const [editOverrides, setEditOverrides] = useState<BranchConfigOverrides>(
    selected?.configOverrides ?? {},
  );
  const [editSvcOverrides, setEditSvcOverrides] = useState<Record<string, BranchServiceOverride>>(
    selected?.serviceOverrides ?? {},
  );
  const [closureDate, setClosureDate] = useState('');
  const [closureReason, setClosureReason] = useState('');

  useEffect(() => {
    if (!selected) return;
    setEditName(selected.name);
    setEditDistrict(selected.district);
    setEditAddress(selected.address);
    setEditPhone(selected.phone);
    setEditMapEmbedUrl(selected.mapEmbedUrl ?? '');
    setEditStatus(selected.status);
    setEditHours(selected.hours);
    setEditOverrides(JSON.parse(JSON.stringify(selected.configOverrides ?? {})) as BranchConfigOverrides);
    setEditSvcOverrides(
      JSON.parse(JSON.stringify(selected.serviceOverrides ?? {})) as Record<string, BranchServiceOverride>,
    );
  }, [selected?.id, selected?.configVersion, business.id]);

  const selectBranch = (b: BranchRecord) => {
    setSelectedId(b.id);
    setEditName(b.name);
    setEditDistrict(b.district);
    setEditAddress(b.address);
    setEditPhone(b.phone);
    setEditStatus(b.status);
    setEditHours(b.hours);
    setEditOverrides(JSON.parse(JSON.stringify(b.configOverrides ?? {})) as BranchConfigOverrides);
    setEditSvcOverrides(
      JSON.parse(JSON.stringify(b.serviceOverrides ?? {})) as Record<string, BranchServiceOverride>,
    );
    setError(null);
  };

  const locked = new Set(business.config.lockedKeys ?? []);
  const effectiveInfo = selected ? resolveEffectiveConfig(business, selected) : null;

  const showToast = (msg: string) => {
    setNotice(msg);
    setError(null);
    window.setTimeout(() => setNotice(null), 4000);
  };

  const handleCreateBranch = async () => {
    if (newName.trim().length < 2) {
      setError('Branch name must be at least 2 characters.');
      return;
    }
    const activeBranchesCount = branches.filter((b) => b.status !== 'archived').length;
    const planCheck = canAddBranchForPlan(business, activeBranchesCount, isVerifiedPlatformAdmin(user));
    if (!planCheck.allowed) {
      setError(planCheck.reason || 'Branch limit reached for your current subscription plan.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const code =
        newCode.trim() ||
        `KGL-${newName.trim().slice(0, 3).toUpperCase().replace(/[^A-Z0-9]/g, 'X')}`;
      const createdId = await createBranch(user, business.id, {
        name: newName,
        code,
        district: newDistrict,
        address: newAddress || newDistrict,
        phone: newPhone,
        status: 'active',
        copyDefaults,
      });
      await onRefresh();
      setSelectedId(createdId);
      setShowAdd(false);
      setNewName('');
      setNewCode('');
      setNewAddress('');
      showToast(`Branch "${newName}" created (no staff schedules or history duplicated).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create branch.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveBranch = async () => {
    if (!selected) return;
    setSaving(true);
    setError(null);
    try {
      const nextVer = await updateBranchTransactional(
        user,
        business.id,
        selected.id,
        selected.configVersion,
        {
          name: editName,
          district: editDistrict,
          address: editAddress,
          phone: editPhone,
          mapEmbedUrl: editMapEmbedUrl.trim().slice(0, 600),
          status: editStatus,
          hours: editHours,
          configOverrides: editOverrides,
          serviceOverrides: editSvcOverrides,
        },
        `Updated branch "${editName}" (${subTab} settings).`,
      );
      await onRefresh();
      showToast(`Saved branch "${editName}" as v${nextVer}.`);
    } catch (err) {
      if (err instanceof VersionConflictError) {
        setError(err.message);
      } else {
        setError(err instanceof Error ? err.message : 'Unable to save branch.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleArchiveBranch = async () => {
    if (!selected) return;
    setSaving(true);
    setError(null);
    try {
      await archiveBranch(user, business.id, selected);
      await onRefresh();
      setEditStatus('archived');
      showToast(`Archived "${selected.name}". All records and audit logs remain preserved.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to archive branch.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddClosure = async () => {
    if (!selected || !closureDate || !closureReason.trim()) return;
    setSaving(true);
    try {
      const nextClosures = [
        ...selected.closures,
        {
          id: `cls_${Date.now()}`,
          startsAt: closureDate,
          endsAt: closureDate,
          reason: closureReason.trim(),
        },
      ];
      await updateBranchTransactional(
        user,
        business.id,
        selected.id,
        selected.configVersion,
        { closures: nextClosures },
        `Added temporary closure date ${closureDate} (${closureReason.trim()}).`,
      );
      setClosureDate('');
      setClosureReason('');
      await onRefresh();
      showToast('Closure date added.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add closure.');
    } finally {
      setSaving(false);
    }
  };

  const toggleOverrideEntry = (method: EntryMethod) => {
    if (locked.has('entryMethods')) return;
    const base = editOverrides.entryMethods ?? business.config.entryMethods;
    const next = base.includes(method) ? base.filter((m) => m !== method) : [...base, method];
    setEditOverrides((prev) => ({ ...prev, entryMethods: next }));
  };

  const activeServices = services.filter((s) => s.status === 'active');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-neutral-500">Multi-branch directory</p>
          <h2 className="font-display text-2xl font-bold text-neutral-950 mt-0.5">Branches</h2>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add branch
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 p-4 rounded-lg bg-red-50 border border-red-200 text-sm text-red-900">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="p-3.5 rounded-lg bg-teal-50 border border-teal-200 text-sm text-teal-900">
          {notice}
        </div>
      )}

      {showAdd && (
        <div className="bg-white border border-neutral-300 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-semibold text-neutral-950">Add new branch</h3>
            <button type="button" onClick={() => setShowAdd(false)} className="text-neutral-500 hover:text-neutral-900 cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-neutral-700">Branch name *</span>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Remera"
                className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-neutral-700">Branch code</span>
              <input
                type="text"
                value={newCode}
                onChange={(e) => setNewCode(e.target.value)}
                placeholder="KGL-REM"
                className="mt-1 w-full px-3 py-2 text-sm font-mono uppercase border border-neutral-300 rounded-lg"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-neutral-700">District</span>
              <select
                value={newDistrict}
                onChange={(e) => setNewDistrict(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
              >
                {RWANDA_DISTRICTS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </label>
            <label className="block md:col-span-2">
              <span className="text-xs font-medium text-neutral-700">Physical address</span>
              <input
                type="text"
                value={newAddress}
                onChange={(e) => setNewAddress(e.target.value)}
                placeholder="Street, avenue, or landmark"
                className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-neutral-700">Branch phone</span>
              <input
                type="tel"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm font-mono border border-neutral-300 rounded-lg"
              />
            </label>
          </div>
          <label className="flex items-center gap-2 text-sm text-neutral-700 cursor-pointer">
            <input
              type="checkbox"
              checked={copyDefaults}
              onChange={(e) => setCopyDefaults(e.target.checked)}
            />
            Copy business operational defaults (staff schedules and active appointments are not duplicated)
          </label>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="px-4 py-2 text-sm text-neutral-600 hover:text-neutral-950 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleCreateBranch}
              disabled={saving}
              className="px-5 py-2 text-sm font-medium text-white bg-[#0f766e] rounded-lg hover:bg-[#115e59] disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Creating...' : 'Create branch'}
            </button>
          </div>
        </div>
      )}

      {branches.length === 0 ? (
        <div className="bg-white border border-neutral-200 rounded-xl p-10 text-center">
          <p className="font-display font-semibold text-neutral-900">No branches yet</p>
          <p className="text-sm text-neutral-500 mt-1">Create your first physical location to configure hours and local workflows.</p>
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="mt-5 px-4 py-2 text-sm font-medium text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 cursor-pointer"
          >
            Add first branch
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Branch selector rail */}
          <div className="lg:col-span-4 space-y-2.5">
            {branches.map((br) => {
              const isSelected = selected?.id === br.id;
              const eff = resolveEffectiveConfig(business, br).effective;
              return (
                <button
                  key={br.id}
                  type="button"
                  onClick={() => selectBranch(br)}
                  className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-white border-neutral-950'
                      : 'bg-white border-neutral-200 hover:border-neutral-400'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-semibold text-sm text-neutral-950">{br.name}</span>
                    <span className={`text-xs font-medium ${STATUS_COLOR[br.status]}`}>
                      {STATUS_LABEL[br.status]}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-500 mt-1 font-mono tabular-nums">
                    {br.code} · v{br.configVersion}
                  </p>
                  <p className="text-xs text-neutral-600 mt-2">
                    {eff.appointments.mode === 'disabled'
                      ? 'Walk-ins only'
                      : eff.appointments.mode === 'appointments_only'
                        ? 'Appointments only'
                        : 'Walk-ins + Appointments'}{' '}
                    · {eff.queue.organization.replace('_', ' ')} queue
                  </p>
                </button>
              );
            })}
          </div>

          {/* Selected branch detail panel */}
          {selected && effectiveInfo && (
            <div className="lg:col-span-8 bg-white border border-neutral-200 rounded-xl p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-neutral-200">
                <div>
                  <p className="text-xs text-neutral-500 font-mono">
                    {selected.code} · {selected.district}
                  </p>
                  <h3 className="font-display text-xl font-bold text-neutral-950 mt-0.5">
                    {selected.name}
                  </h3>
                </div>
                <div className="flex items-center gap-1 p-1 bg-neutral-200/70 rounded-lg">
                  {(
                    [
                      { id: 'general', label: 'Details' },
                      { id: 'workflow', label: 'Overrides' },
                      { id: 'hours', label: 'Hours' },
                      { id: 'services', label: 'Pricing' },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSubTab(t.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                        subTab === t.id ? 'bg-white text-neutral-950 shadow-sm' : 'text-neutral-600 hover:text-neutral-950'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {subTab === 'general' && (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <label className="block">
                      <span className="text-xs font-medium text-neutral-700">Branch name</span>
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-medium text-neutral-700">Status lifecycle</span>
                      <select
                        value={editStatus}
                        onChange={(e) => setEditStatus(e.target.value as BranchStatus)}
                        className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
                      >
                        <option value="draft">Draft</option>
                        <option value="active">Active</option>
                        <option value="temporarily_closed">Temporarily closed</option>
                        <option value="suspended">Suspended</option>
                        <option value="archived">Archived</option>
                      </select>
                    </label>
                    <label className="block">
                      <span className="text-xs font-medium text-neutral-700">District</span>
                      <select
                        value={editDistrict}
                        onChange={(e) => setEditDistrict(e.target.value)}
                        className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
                      >
                        {RWANDA_DISTRICTS.map((d) => (
                          <option key={d} value={d}>{d}</option>
                        ))}
                      </select>
                    </label>
                    <label className="block">
                      <span className="text-xs font-medium text-neutral-700">Branch phone</span>
                      <input
                        type="tel"
                        value={editPhone}
                        onChange={(e) => setEditPhone(e.target.value)}
                        className="mt-1 w-full px-3 py-2 text-sm font-mono border border-neutral-300 rounded-lg"
                      />
                    </label>
                    <label className="block md:col-span-2">
                      <span className="text-xs font-medium text-neutral-700">Physical address</span>
                      <input
                        type="text"
                        value={editAddress}
                        onChange={(e) => setEditAddress(e.target.value)}
                        className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                      />
                    </label>
                    <label className="block md:col-span-2">
                      <span className="text-xs font-medium text-neutral-700">Google Maps embed URL (optional)</span>
                      <input
                        type="url"
                        value={editMapEmbedUrl}
                        onChange={(e) => setEditMapEmbedUrl(e.target.value)}
                        placeholder="Leave blank to auto-embed from your branch address & district"
                        className="mt-1 w-full px-3 py-2 text-xs font-mono border border-neutral-300 rounded-lg"
                      />
                    </label>
                  </div>

                  {selected.status !== 'archived' && (
                    <div className="pt-4 border-t border-neutral-200 flex items-center justify-between gap-4">
                      <p className="text-xs text-neutral-500">
                        Archiving stops new entries without deleting financial records or history.
                      </p>
                      <button
                        type="button"
                        onClick={handleArchiveBranch}
                        disabled={saving}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 border border-red-200 rounded-lg hover:bg-red-50 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Archive className="w-3.5 h-3.5" />
                        Archive branch
                      </button>
                    </div>
                  )}
                </div>
              )}

              {subTab === 'workflow' && (
                <div className="space-y-5">
                  <p className="text-xs text-neutral-600">
                    Override business settings for <strong>{selected.name}</strong>. Policies locked by the business owner cannot be changed here.
                  </p>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-medium text-neutral-700">Customer entry methods</span>
                      {locked.has('entryMethods') && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-neutral-500">
                          <Lock className="w-3 h-3" /> Locked by business
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {ENTRY_METHOD_META.map((em) => {
                        const active = (editOverrides.entryMethods ?? business.config.entryMethods).includes(em.id);
                        return (
                          <button
                            key={em.id}
                            type="button"
                            disabled={locked.has('entryMethods')}
                            onClick={() => toggleOverrideEntry(em.id)}
                            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                              active ? 'border-[#0f766e] bg-teal-50 text-teal-900' : 'border-neutral-200 text-neutral-600'
                            }`}
                          >
                            {em.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-neutral-200">
                    <label className="block">
                      <span className="text-xs font-medium text-neutral-700">
                        Appointment mode · <span className="text-neutral-400 font-normal">origin: {effectiveInfo.origins['appointments.mode']}</span>
                      </span>
                      <select
                        disabled={locked.has('appointments.mode')}
                        value={editOverrides.appointments?.mode ?? business.config.appointments.mode}
                        onChange={(e) =>
                          setEditOverrides((p) => ({
                            ...p,
                            appointments: { ...p.appointments, mode: e.target.value as AppointmentMode },
                          }))
                        }
                        className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white disabled:bg-neutral-100"
                      >
                        <option value="disabled">Walk-ins only</option>
                        <option value="appointments_only">Appointments only</option>
                        <option value="hybrid">Appointments + walk-ins</option>
                      </select>
                    </label>

                    <label className="block">
                      <span className="text-xs font-medium text-neutral-700">
                        Queue organization · <span className="text-neutral-400 font-normal">origin: {effectiveInfo.origins['queue.organization']}</span>
                      </span>
                      <select
                        disabled={locked.has('queue.organization')}
                        value={editOverrides.queue?.organization ?? business.config.queue.organization}
                        onChange={(e) =>
                          setEditOverrides((p) => ({
                            ...p,
                            queue: { ...p.queue, organization: e.target.value as QueueOrganization },
                          }))
                        }
                        className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white disabled:bg-neutral-100"
                      >
                        <option value="shared">Shared queue</option>
                        <option value="per_staff">Per staff member</option>
                        <option value="per_service">Per service</option>
                      </select>
                    </label>

                    <label className="block">
                      <span className="text-xs font-medium text-neutral-700">Queue allocation</span>
                      <select
                        disabled={locked.has('queue.allocation')}
                        value={editOverrides.queue?.allocation ?? business.config.queue.allocation}
                        onChange={(e) =>
                          setEditOverrides((p) => ({
                            ...p,
                            queue: { ...p.queue, allocation: e.target.value as QueueAllocation },
                          }))
                        }
                        className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white disabled:bg-neutral-100"
                      >
                        <option value="fifo">First-come-first-served</option>
                        <option value="next_available">Next available</option>
                        <option value="manual">Manual</option>
                      </select>
                    </label>

                    <label className="block">
                      <span className="text-xs font-medium text-neutral-700">Assignment control</span>
                      <select
                        disabled={locked.has('queue.assignmentControl')}
                        value={editOverrides.queue?.assignmentControl ?? business.config.queue.assignmentControl}
                        onChange={(e) =>
                          setEditOverrides((p) => ({
                            ...p,
                            queue: { ...p.queue, assignmentControl: e.target.value as AssignmentControl },
                          }))
                        }
                        className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white disabled:bg-neutral-100"
                      >
                        <option value="automatic">Automatic</option>
                        <option value="receptionist">Receptionist</option>
                        <option value="assigned_staff">Assigned staff</option>
                      </select>
                    </label>
                  </div>
                </div>
              )}

              {subTab === 'hours' && (
                <div className="space-y-6">
                  <div className="space-y-2">
                    {DAY_LABELS.map(({ key, label }) => {
                      const d = editHours[key];
                      return (
                        <div key={key} className="grid grid-cols-12 items-center gap-3 py-1.5 border-b border-neutral-100 text-sm">
                          <span className="col-span-3 font-medium text-neutral-800">{label}</span>
                          <label className="col-span-3 flex items-center gap-2 text-xs text-neutral-600 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={d.closed}
                              onChange={(e) =>
                                setEditHours((p) => ({
                                  ...p,
                                  [key]: { ...p[key], closed: e.target.checked },
                                }))
                              }
                            />
                            Closed
                          </label>
                          <div className="col-span-6 flex items-center gap-2">
                            <input
                              type="time"
                              disabled={d.closed}
                              value={d.open}
                              onChange={(e) =>
                                setEditHours((p) => ({
                                  ...p,
                                  [key]: { ...p[key], open: e.target.value },
                                }))
                              }
                              className="px-2 py-1 text-xs font-mono border border-neutral-300 rounded disabled:bg-neutral-100"
                            />
                            <span className="text-neutral-400">–</span>
                            <input
                              type="time"
                              disabled={d.closed}
                              value={d.close}
                              onChange={(e) =>
                                setEditHours((p) => ({
                                  ...p,
                                  [key]: { ...p[key], close: e.target.value },
                                }))
                              }
                              className="px-2 py-1 text-xs font-mono border border-neutral-300 rounded disabled:bg-neutral-100"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="pt-4 border-t border-neutral-200 space-y-3">
                    <p className="text-xs font-medium text-neutral-700">Special holidays &amp; temporary closures</p>
                    <div className="flex flex-wrap gap-2">
                      <input
                        type="date"
                        value={closureDate}
                        onChange={(e) => setClosureDate(e.target.value)}
                        className="px-3 py-1.5 text-xs font-mono border border-neutral-300 rounded-lg"
                      />
                      <input
                        type="text"
                        value={closureReason}
                        onChange={(e) => setClosureReason(e.target.value)}
                        placeholder="Reason (e.g. Umuganda morning)"
                        className="flex-1 min-w-[180px] px-3 py-1.5 text-xs border border-neutral-300 rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={handleAddClosure}
                        disabled={saving || !closureDate || !closureReason.trim()}
                        className="px-3 py-1.5 text-xs font-medium text-neutral-900 border border-neutral-300 rounded-lg hover:bg-neutral-100 disabled:opacity-50 cursor-pointer"
                      >
                        Add closure
                      </button>
                    </div>
                    {selected.closures.length > 0 && (
                      <div className="space-y-1 text-xs text-neutral-600">
                        {selected.closures.map((c) => (
                          <p key={c.id} className="font-mono tabular-nums">
                            {c.startsAt} — <span className="font-sans text-neutral-800">{c.reason}</span>
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {subTab === 'services' && (
                <div className="space-y-3">
                  <p className="text-xs text-neutral-500">
                    Override branch availability or RWF pricing locally without altering the business-wide service catalogue.
                  </p>
                  {activeServices.length === 0 ? (
                    <p className="text-sm text-neutral-500 py-4">Add services in Services &amp; Resources first.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm text-left">
                        <thead>
                          <tr className="border-b border-neutral-200 text-xs text-neutral-500">
                            <th className="py-2 pr-3 font-medium">Service</th>
                            <th className="py-2 px-3 font-medium">Offered here</th>
                            <th className="py-2 px-3 font-medium text-right">Default</th>
                            <th className="py-2 pl-3 font-medium text-right">Local price (RWF)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {activeServices.map((svc) => {
                            const ov = editSvcOverrides[svc.id] ?? { enabled: true, priceRwfOverride: null };
                            return (
                              <tr key={svc.id} className="border-b border-neutral-100">
                                <td className="py-2.5 pr-3 font-medium text-neutral-900">{svc.name}</td>
                                <td className="py-2.5 px-3">
                                  <input
                                    type="checkbox"
                                    checked={ov.enabled}
                                    onChange={(e) =>
                                      setEditSvcOverrides((p) => ({
                                        ...p,
                                        [svc.id]: { ...ov, enabled: e.target.checked },
                                      }))
                                    }
                                  />
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono text-xs text-neutral-500 tabular-nums">
                                  {formatRwf(svc.priceRwf)}
                                </td>
                                <td className="py-2.5 pl-3 text-right">
                                  <input
                                    type="number"
                                    min={0}
                                    placeholder={String(svc.priceRwf)}
                                    value={ov.priceRwfOverride ?? ''}
                                    onChange={(e) =>
                                      setEditSvcOverrides((p) => ({
                                        ...p,
                                        [svc.id]: {
                                          ...ov,
                                          priceRwfOverride:
                                            e.target.value === '' ? null : Math.max(0, Number(e.target.value)),
                                        },
                                      }))
                                    }
                                    className="w-28 px-2 py-1 text-xs font-mono tabular-nums text-right border border-neutral-300 rounded"
                                  />
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              <div className="pt-5 border-t border-neutral-200 flex justify-end">
                <button
                  type="button"
                  onClick={handleSaveBranch}
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#0f766e] rounded-lg hover:bg-[#115e59] disabled:opacity-50 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  {saving ? 'Saving...' : `Save branch v${selected.configVersion + 1}`}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
