import { useEffect, useState } from 'react';
import { Plus, Check, Minus, Mail, UserX } from 'lucide-react';
import type { User } from 'firebase/auth';
import { PERMISSION_MATRIX, ROLE_META } from '../data/templates';
import { createMember, updateMember } from '../lib/firestoreService';
import { canAddStaffForPlan } from '../lib/planLimits';
import { isVerifiedPlatformAdmin } from '../lib/platformService';
import {
  createStaffInvitation,
  loadBusinessInvitations,
  revokeInvitation,
  revokeMemberAccess,
} from '../lib/identityService';
import { ImagePickerField } from './ImagePickerField';
import type {
  BranchRecord,
  BusinessRecord,
  BusinessRole,
  InvitationRecord,
  MemberRecord,
  PermissionKey,
} from '../types/sokostyle';

interface TeamRolesViewProps {
  user: User;
  business: BusinessRecord;
  branches: BranchRecord[];
  members: MemberRecord[];
  onRefresh: () => Promise<void>;
}

export function TeamRolesView({
  user,
  business,
  branches,
  members,
  onRefresh,
}: TeamRolesViewProps) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('+250 788 ');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<BusinessRole>('staff');
  const [selectedBranches, setSelectedBranches] = useState<string[]>(
    branches[0] ? [branches[0].id] : [],
  );
  const [selectedPerms, setSelectedPerms] = useState<PermissionKey[]>([]);
  const [commissionRate, setCommissionRate] = useState('0');
  const [photoUrl, setPhotoUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editingMember, setEditingMember] = useState<MemberRecord | null>(null);
  const [invitations, setInvitations] = useState<InvitationRecord[]>([]);

  const loadInvites = async () => {
    try {
      const list = await loadBusinessInvitations(business.id);
      setInvitations(list);
    } catch {
      // Non-blocking if viewer lacks owner scope
    }
  };

  useEffect(() => {
    void loadInvites();
  }, [business.id]);

  const showToast = (msg: string) => {
    setNotice(msg);
    setError(null);
    window.setTimeout(() => setNotice(null), 3500);
  };

  const handleSendInvite = async (member: MemberRecord) => {
    if (!member.email?.trim()) {
      setError(`Add an email address for ${member.name} before sending an invitation.`);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await createStaffInvitation(user, business, member);
      await Promise.all([onRefresh(), loadInvites()]);
      showToast(`Invitation sent to ${member.email}. They must accept it explicitly to join.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send invitation.');
    } finally {
      setSaving(false);
    }
  };

  const handleRevokeAccess = async (member: MemberRecord) => {
    setSaving(true);
    setError(null);
    try {
      await revokeMemberAccess(user, business, member);
      await onRefresh();
      showToast(`Revoked business membership for ${member.name}. Their personal account stays active.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to revoke membership.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddMember = async () => {
    if (name.trim().length < 2) {
      setError('Enter the team member’s full name.');
      return;
    }
    const activeStaffCount = members.filter((m) => m.status === 'active').length;
    const planCheck = canAddStaffForPlan(business, activeStaffCount, isVerifiedPlatformAdmin(user));
    if (!planCheck.allowed) {
      setError(planCheck.reason || 'Team member limit reached for your current subscription plan.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await createMember(user, business.id, {
        name,
        phone,
        email,
        role,
        permissions: selectedPerms,
        branchIds: selectedBranches,
        serviceIds: [],
        status: 'active',
        commissionRatePercent: Number(commissionRate) || 0,
        ...(photoUrl.trim() ? { photoUrl: photoUrl.trim() } : {}),
      });
      setName('');
      setEmail('');
      setCommissionRate('0');
      setPhotoUrl('');
      setSelectedPerms([]);
      await onRefresh();
      showToast(`Added ${name} (${ROLE_META[role].label}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add member.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!editingMember) return;
    setSaving(true);
    try {
      await updateMember(
        user,
        business.id,
        editingMember,
        {
          role: editingMember.role,
          branchIds: editingMember.branchIds,
          permissions: editingMember.permissions,
          status: editingMember.status,
          commissionRatePercent: Number(editingMember.commissionRatePercent) || 0,
          ...(editingMember.photoUrl !== undefined ? { photoUrl: editingMember.photoUrl } : {}),
        },
        `Updated role/branches for ${editingMember.name}.`,
      );
      setEditingMember(null);
      await onRefresh();
      showToast('Member access updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update member.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs text-neutral-500">Multi-branch staff &amp; RBAC</p>
        <h2 className="font-display text-2xl font-bold text-neutral-950 mt-0.5">Team &amp; Roles</h2>
        <p className="text-sm text-neutral-600 mt-1">
          Staff can belong to multiple branches with separate schedules. Delegated permissions must be explicitly granted.
        </p>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
          {error}
        </div>
      )}
      {notice && (
        <div className="p-3.5 rounded-lg bg-teal-50 border border-teal-200 text-sm text-teal-900">
          {notice}
        </div>
      )}

      {/* Invite / Add staff form */}
      <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-5">
        <h3 className="font-display text-base font-semibold text-neutral-950">Add staff member</h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
          <label className="block">
            <span className="text-xs font-medium text-neutral-700">Full name *</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Eric Niyonzima"
              className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-neutral-700">Phone</span>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="mt-1 w-full px-3 py-2 text-sm font-mono border border-neutral-300 rounded-lg"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-neutral-700">Role</span>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as BusinessRole)}
              className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
            >
              {(Object.keys(ROLE_META) as BusinessRole[]).map((r) => (
                <option key={r} value={r}>{ROLE_META[r].label}</option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={handleAddMember}
            disabled={saving}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add member
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-neutral-100">
          <label className="block max-w-[180px]">
            <span className="text-xs font-medium text-neutral-600 block mb-1">Default commission (%)</span>
            <input
              type="number"
              min={0}
              max={100}
              value={commissionRate}
              onChange={(e) => setCommissionRate(e.target.value)}
              className="w-full px-3 py-1.5 text-sm font-mono border border-neutral-300 rounded-lg"
            />
          </label>
          <ImagePickerField
            label="Profile photo (optional)"
            value={photoUrl}
            onChange={setPhotoUrl}
            preset="staff"
            aspect="logo"
            compact
            hint="Displayed on your storefront team & booking cards"
          />
          <div>
            <span className="text-xs font-medium text-neutral-600 block mb-2">Assigned branches</span>
            <div className="flex flex-wrap gap-2">
              {branches.map((b) => {
                const active = selectedBranches.includes(b.id);
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() =>
                      setSelectedBranches((p) =>
                        p.includes(b.id) ? p.filter((x) => x !== b.id) : [...p, b.id],
                      )
                    }
                    className={`px-3 py-1 text-xs rounded-md border cursor-pointer ${
                      active ? 'border-[#0f766e] bg-teal-50 text-teal-900' : 'border-neutral-200 text-neutral-600'
                    }`}
                  >
                    {b.name}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-neutral-600">Email (optional)</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="staff@salon.rw"
              className="mt-1.5 w-full px-3 py-1.5 text-sm border border-neutral-300 rounded-lg"
            />
          </label>
        </div>
      </div>

      {/* Members table */}
      <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#f6f7f8] border-b border-neutral-200 text-xs text-neutral-500">
              <tr>
                <th className="py-3 px-4 font-medium">Name</th>
                <th className="py-3 px-4 font-medium">Role</th>
                <th className="py-3 px-4 font-medium">Branches</th>
                <th className="py-3 px-4 font-medium">Phone</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {members.map((m) => (
                <tr key={m.id} className="border-b border-neutral-100">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full overflow-hidden bg-neutral-100 border border-neutral-200 flex items-center justify-center shrink-0">
                        {m.photoUrl ? (
                          <img
                            src={m.photoUrl}
                            alt={m.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-[11px] font-bold text-neutral-600">
                            {m.name
                              .split(/\s+/)
                              .filter(Boolean)
                              .slice(0, 2)
                              .map((w) => w[0]?.toUpperCase() ?? '')
                              .join('') || 'ST'}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-neutral-950 truncate">{m.name}</p>
                        <p className="text-[11px] text-neutral-500">
                          {m.linkedUid ? 'Linked account' : m.email ? m.email : 'No account linked'}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-neutral-700">{ROLE_META[m.role]?.label ?? m.role}</td>
                  <td className="py-3 px-4 text-xs text-neutral-600">
                    {m.branchIds.length === 0
                      ? 'All / Business scope'
                      : m.branchIds
                          .map((id) => branches.find((b) => b.id === id)?.name ?? 'Branch')
                          .join(' · ')}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-neutral-600 tabular-nums">{m.phone}</td>
                  <td className="py-3 px-4 text-xs capitalize text-neutral-700">{m.status}</td>
                  <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                    {!m.linkedUid && m.email && m.role !== 'owner' && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleSendInvite(m)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-neutral-800 hover:text-[#0f766e] cursor-pointer"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        Invite
                      </button>
                    )}
                    {m.role !== 'owner' && m.status === 'active' && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleRevokeAccess(m)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-red-700 hover:underline cursor-pointer"
                        title="Revoke business membership without deleting personal account"
                      >
                        <UserX className="w-3.5 h-3.5" />
                        Revoke
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setEditingMember({ ...m })}
                      className="text-xs font-medium text-[#0f766e] hover:underline cursor-pointer"
                    >
                      Manage
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {invitations.length > 0 && (
        <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-neutral-200">
            <h3 className="font-display text-sm font-semibold text-neutral-950">
              Staff invitations
            </h3>
            <p className="text-xs text-neutral-500 mt-0.5">
              Invitations never silently grant access. The invited person must accept using their verified SokoStyle account.
            </p>
          </div>
          <div className="divide-y divide-neutral-100">
            {invitations.map((inv) => (
              <div key={inv.id} className="px-4 py-3 flex items-center justify-between gap-4 text-xs">
                <div>
                  <p className="font-medium text-neutral-900">
                    {inv.invitedName} · <span className="font-mono text-neutral-600">{inv.invitedEmail}</span>
                  </p>
                  <p className="text-neutral-500 capitalize">
                    {ROLE_META[inv.role]?.label ?? inv.role} · Sent by {inv.invitedByName}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-medium capitalize text-neutral-700">{inv.status}</span>
                  {inv.status === 'pending' && (
                    <button
                      type="button"
                      onClick={async () => {
                        await revokeInvitation(inv.id);
                        await loadInvites();
                      }}
                      className="text-red-700 hover:underline cursor-pointer"
                    >
                      Revoke
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Edit drawer / inline panel */}
      {editingMember && (
        <div className="bg-white border border-neutral-950 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-neutral-950">
              Edit access: {editingMember.name}
            </h3>
            <button
              type="button"
              onClick={() => setEditingMember(null)}
              className="text-xs text-neutral-500 hover:text-neutral-950 cursor-pointer"
            >
              Close
            </button>
          </div>
          <ImagePickerField
            label="Profile photo"
            value={editingMember.photoUrl ?? ''}
            onChange={(next) => setEditingMember({ ...editingMember, photoUrl: next })}
            preset="staff"
            aspect="logo"
            compact
            hint="Square portrait shown on your public storefront"
          />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-neutral-700">Role</span>
              <select
                value={editingMember.role}
                onChange={(e) =>
                  setEditingMember({ ...editingMember, role: e.target.value as BusinessRole })
                }
                className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
              >
                {(Object.keys(ROLE_META) as BusinessRole[]).map((r) => (
                  <option key={r} value={r}>{ROLE_META[r].label}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-neutral-700">Status (removing never deletes history)</span>
              <select
                value={editingMember.status}
                onChange={(e) =>
                  setEditingMember({
                    ...editingMember,
                    status: e.target.value as MemberRecord['status'],
                  })
                }
                className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
              >
                <option value="active">Active</option>
                <option value="invited">Invited</option>
                <option value="inactive">Inactive</option>
                <option value="archived">Archived</option>
              </select>
            </label>
          </div>

          <div>
            <span className="text-xs font-medium text-neutral-700 block mb-2">Branch assignments</span>
            <div className="flex flex-wrap gap-2">
              {branches.map((b) => {
                const active = editingMember.branchIds.includes(b.id);
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() =>
                      setEditingMember({
                        ...editingMember,
                        branchIds: active
                          ? editingMember.branchIds.filter((x) => x !== b.id)
                          : [...editingMember.branchIds, b.id],
                      })
                    }
                    className={`px-3 py-1 text-xs rounded-md border cursor-pointer ${
                      active ? 'border-[#0f766e] bg-teal-50 text-teal-900' : 'border-neutral-200 text-neutral-600'
                    }`}
                  >
                    {b.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="text-xs font-medium text-neutral-700 block mb-2">Explicit delegated permissions</span>
            <div className="flex flex-wrap gap-2">
              {PERMISSION_MATRIX.map((p) => {
                const granted = editingMember.permissions.includes(p.key);
                return (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() =>
                      setEditingMember({
                        ...editingMember,
                        permissions: granted
                          ? editingMember.permissions.filter((x) => x !== p.key)
                          : [...editingMember.permissions, p.key],
                      })
                    }
                    className={`px-2.5 py-1 text-xs rounded-md border cursor-pointer ${
                      granted ? 'border-neutral-950 bg-neutral-950 text-white' : 'border-neutral-200 text-neutral-600'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block max-w-[180px]">
              <span className="text-xs font-medium text-neutral-700 block mb-1">Commission rate (%)</span>
              <input
                type="number"
                min={0}
                max={100}
                value={editingMember.commissionRatePercent ?? 0}
                onChange={(e) =>
                  setEditingMember({
                    ...editingMember,
                    commissionRatePercent: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                  })
                }
                className="w-full px-3 py-1.5 text-sm font-mono border border-neutral-300 rounded-lg"
              />
            </label>
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setEditingMember(null)}
              className="px-4 py-2 text-sm text-neutral-600 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveEdit}
              disabled={saving}
              className="px-5 py-2 text-sm font-medium text-white bg-[#0f766e] rounded-lg hover:bg-[#115e59] disabled:opacity-50 cursor-pointer"
            >
              Save access
            </button>
          </div>
        </div>
      )}

      {/* Module 1 Permission Matrix */}
      <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-neutral-200">
          <h3 className="font-display text-base font-semibold text-neutral-950">
            Module 1 Permission Matrix
          </h3>
          <p className="text-xs text-neutral-500 mt-1">
            Enforced independently by Firestore security rules. An asterisk (*) indicates delegated permission must be explicitly granted.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#f6f7f8] border-b border-neutral-200 text-neutral-500">
              <tr>
                <th className="py-2.5 px-4 font-medium">Action</th>
                <th className="py-2.5 px-3 font-medium text-center">Owner</th>
                <th className="py-2.5 px-3 font-medium text-center">Business manager</th>
                <th className="py-2.5 px-3 font-medium text-center">Branch manager</th>
                <th className="py-2.5 px-3 font-medium text-center">Receptionist</th>
                <th className="py-2.5 px-3 font-medium text-center">Staff</th>
              </tr>
            </thead>
            <tbody>
              {PERMISSION_MATRIX.map((row) => (
                <tr key={row.key} className="border-b border-neutral-100">
                  <td className="py-2.5 px-4 font-medium text-neutral-800">{row.label}</td>
                  {(['owner', 'business_manager', 'branch_manager', 'receptionist', 'staff'] as const).map(
                    (r) => {
                      const val = row.matrix[r];
                      return (
                        <td key={r} className="py-2.5 px-3 text-center">
                          {val === 'yes' ? (
                            <Check className="w-3.5 h-3.5 text-[#0f766e] mx-auto" />
                          ) : val === 'delegated' ? (
                            <span className="font-mono font-semibold text-amber-700">*</span>
                          ) : (
                            <Minus className="w-3.5 h-3.5 text-neutral-300 mx-auto" />
                          )}
                        </td>
                      );
                    },
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
