import { ArrowRight, Building2, Globe, Mail, Plus, ShieldCheck, UserCog } from 'lucide-react';
import type { User } from 'firebase/auth';
import { ROLE_META } from '../data/templates';
import { isPhoneAliasEmail } from '../lib/authService';
import type {
  BusinessRecord,
  InvitationRecord,
  UserMembershipRecord,
} from '../types/sokostyle';

interface WorkspaceHubViewProps {
  user: User;
  businesses: BusinessRecord[];
  memberships: UserMembershipRecord[];
  invitations: InvitationRecord[];
  isAdmin: boolean;
  busyInviteId: string | null;
  onOpenCustomer: () => void;
  onOpenBusiness: (businessId: string) => void;
  onCreateBusiness: () => void;
  onOpenAdmin: () => void;
  onOpenAccount: () => void;
  onAcceptInvite: (inv: InvitationRecord) => void;
  onDeclineInvite: (inv: InvitationRecord) => void;
}

export function WorkspaceHubView({
  user,
  businesses,
  memberships,
  invitations,
  isAdmin,
  busyInviteId,
  onOpenCustomer,
  onOpenBusiness,
  onCreateBusiness,
  onOpenAdmin,
  onOpenAccount,
  onAcceptInvite,
  onDeclineInvite,
}: WorkspaceHubViewProps) {
  const activeMemberships = memberships.filter((m) => m.status === 'active');
  const revokedMemberships = memberships.filter((m) => m.status === 'revoked');
  const identityLabel = isPhoneAliasEmail(user.email)
    ? `+${user.email?.split('@')[0] ?? ''}`
    : user.email;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-[#006e51]">
            My SokoStyle · One personal account
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#0b1526] mt-1 tracking-[-0.03em]">
            {user.displayName || 'Your Workspaces'}
          </h1>
          <p className="text-sm text-slate-600 mt-1.5">
            {identityLabel} · Personal identity status: <span className="font-bold text-[#006e51]">Active</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenAccount}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-semibold text-slate-800 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <UserCog className="w-4 h-4" />
            Profile &amp; Security
          </button>
          <button
            type="button"
            onClick={onCreateBusiness}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-extrabold text-[#0b1526] bg-[#19c35b] rounded-xl hover:bg-[#14a84d] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            Register a business
          </button>
        </div>
      </div>

      {/* Explicit pending staff invitations */}
      {invitations.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-base font-semibold text-neutral-950 flex items-center gap-2">
            <Mail className="w-4 h-4 text-[#0f766e]" />
            Pending staff invitations ({invitations.length})
          </h2>
          <div className="space-y-2.5">
            {invitations.map((inv) => (
              <div
                key={inv.id}
                className="bg-teal-50/70 border border-teal-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <p className="font-display font-semibold text-neutral-950">{inv.businessName}</p>
                  <p className="text-xs text-neutral-700 mt-0.5">
                    Role: <span className="font-medium">{ROLE_META[inv.role]?.label ?? inv.role}</span> · Invited by {inv.invitedByName}
                  </p>
                  <p className="text-[11px] text-neutral-500 mt-1">
                    Access is only granted after you accept this invitation. Your personal account and other workspaces stay unchanged.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busyInviteId === inv.id}
                    onClick={() => onDeclineInvite(inv)}
                    className="px-3.5 py-2 text-xs font-medium text-neutral-700 bg-white border border-neutral-300 rounded-lg hover:bg-neutral-50 cursor-pointer"
                  >
                    Decline
                  </button>
                  <button
                    type="button"
                    disabled={busyInviteId === inv.id}
                    onClick={() => onAcceptInvite(inv)}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#0f766e] rounded-lg hover:bg-[#115e59] disabled:opacity-50 cursor-pointer"
                  >
                    {busyInviteId === inv.id ? 'Joining...' : 'Accept invitation'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Customer personal capability */}
      <section className="space-y-3">
        <h2 className="font-display text-xs font-bold uppercase tracking-wider text-slate-400">
          Customer capability
        </h2>
        <button
          type="button"
          onClick={onOpenCustomer}
          className="w-full text-left bg-white border border-slate-200 hover:border-[#006e51] rounded-2xl p-6 flex items-center justify-between gap-4 transition-colors cursor-pointer"
        >
          <div className="flex items-start gap-4">
            <div className="w-11 h-11 rounded-xl bg-[#ecfdf5] border border-[#a7f3d0] flex items-center justify-center shrink-0">
              <Globe className="w-5 h-5 text-[#006e51]" />
            </div>
            <div>
              <h3 className="font-display text-lg font-extrabold text-[#0b1526]">Customer App</h3>
              <p className="text-sm text-slate-600 mt-0.5">
                Discover barbershops &amp; salons in Rwanda, join queues, track ticket codes, save favorites, and manage personal bookings.
              </p>
            </div>
          </div>
          <ArrowRight className="w-5 h-5 text-[#006e51] shrink-0" />
        </button>
      </section>

      {/* Authorized business memberships */}
      <section className="space-y-3">
        <h2 className="font-display text-sm font-semibold text-neutral-700">
          My businesses ({activeMemberships.length})
        </h2>
        {activeMemberships.length === 0 ? (
          <div className="bg-white border border-dashed border-neutral-300 rounded-xl p-8 text-center">
            <Building2 className="w-6 h-6 text-neutral-400 mx-auto mb-2" />
            <p className="text-sm font-medium text-neutral-900">No business memberships yet</p>
            <p className="text-xs text-neutral-500 mt-1">
              Register your own barbershop or salon, or accept a staff invitation using {user.email}.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {activeMemberships.map((mem) => {
              const biz = businesses.find((b) => b.id === mem.businessId);
              return (
                <button
                  key={mem.businessId}
                  type="button"
                  onClick={() => onOpenBusiness(mem.businessId)}
                  className="text-left bg-white border border-neutral-200 hover:border-neutral-950 rounded-xl p-5 flex items-start justify-between gap-3 transition-colors cursor-pointer"
                >
                  <div>
                    <p className="text-xs font-medium text-[#0f766e]">
                      {ROLE_META[mem.role]?.label ?? mem.role}
                      {mem.branchIds.length > 0 ? ` · ${mem.branchIds.length} branch(es)` : ' · All branches'}
                    </p>
                    <h3 className="font-display text-lg font-bold text-neutral-950 mt-0.5">
                      {biz?.name ?? mem.businessName}
                    </h3>
                    <p className="text-xs text-neutral-500 capitalize mt-1">
                      {mem.businessCategory.replace('_', ' ')}
                      {biz ? ` · ${biz.status.replace('_', ' ')}` : ''}
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-neutral-400 mt-1 shrink-0" />
                </button>
              );
            })}
          </div>
        )}

        {revokedMemberships.length > 0 && (
          <div className="pt-3">
            <p className="text-xs text-neutral-500 mb-2">Previous / revoked memberships</p>
            <div className="space-y-2">
              {revokedMemberships.map((mem) => (
                <div
                  key={mem.businessId}
                  className="bg-neutral-100 border border-neutral-200 rounded-lg px-4 py-2.5 flex items-center justify-between text-xs text-neutral-600"
                >
                  <span>
                    <strong className="text-neutral-800">{mem.businessName}</strong> · {ROLE_META[mem.role]?.label ?? mem.role}
                  </span>
                  <span className="font-medium text-neutral-500">Access revoked (account active)</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Platform Administration (strictly hidden for non-admins) */}
      {isAdmin && (
        <section className="space-y-3 pt-2 border-t border-slate-200">
          <h2 className="font-display text-xs font-bold uppercase tracking-wider text-slate-400">
            Platform administration
          </h2>
          <button
            type="button"
            onClick={onOpenAdmin}
            className="w-full text-left bg-[#0b1526] border border-[#0b1526] hover:bg-slate-900 rounded-2xl p-6 flex items-center justify-between gap-4 transition-colors cursor-pointer text-white shadow-sm"
          >
            <div className="flex items-start gap-4">
              <div className="w-11 h-11 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5 text-[#fbbf24]" />
              </div>
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.08em] text-[#fbbf24]">
                  Super Admin Suite
                </p>
                <h3 className="font-display text-lg font-extrabold text-white mt-0.5">
                  Platform Admin Command Center
                </h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  Manage businesses, read-only configuration inspection, support cases, templates, and central audit logs.
                </p>
              </div>
            </div>
            <ArrowRight className="w-5 h-5 text-[#fbbf24] shrink-0" />
          </button>
        </section>
      )}
    </div>
  );
}
