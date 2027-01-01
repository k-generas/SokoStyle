import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Lock,
  MessageCircle,
  Play,
  Sparkles,
  Ticket,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { formatRwf } from '../data/templates';
import { getKigaliTodayKey } from '../lib/dateUtils';
import {
  assignNextAvailableAtomic,
  updateMemberAvailability,
} from '../lib/operationsService';
import {
  createQuickBlock,
  toBusinessSlug,
  updateAppointmentStatus,
  updateQueueTicketStatus,
} from '../lib/platformService';
import {
  buildBookingWhatsAppMessage,
  buildQueueWhatsAppMessage,
  buildWhatsAppShareUrl,
} from '../lib/whatsappUtils';
import { buildBusinessReviewUrl, buildReviewWhatsAppUrl } from '../lib/reviewLinks';
import type {
  AppointmentRecord,
  BranchRecord,
  BusinessRecord,
  MemberRecord,
  QueueTicketRecord,
  StaffAvailabilityStatus,
} from '../types/sokostyle';

interface StylistChairViewProps {
  user: User;
  business: BusinessRecord;
  branches: BranchRecord[];
  members: MemberRecord[];
  queueTickets: QueueTicketRecord[];
  appointments: AppointmentRecord[];
  onRefresh: () => Promise<void>;
}

const AVAILABILITY_OPTIONS: Array<{
  value: StaffAvailabilityStatus;
  label: string;
  activeClass: string;
}> = [
  {
    value: 'available',
    label: 'Available',
    activeClass: 'bg-[#19c35b] text-[#0b1526] border-[#19c35b]',
  },
  {
    value: 'serving',
    label: 'Serving',
    activeClass: 'bg-amber-400 text-[#0b1526] border-amber-400',
  },
  {
    value: 'on_break',
    label: 'On break',
    activeClass: 'bg-sky-500 text-white border-sky-500',
  },
  {
    value: 'off_duty',
    label: 'Off duty',
    activeClass: 'bg-slate-700 text-white border-slate-700',
  },
];

const ACTIVE_QUEUE_STATUSES = new Set(['waiting', 'called', 'in_service']);

export function StylistChairView({
  user,
  business,
  branches,
  members,
  queueTickets,
  appointments,
  onRefresh,
}: StylistChairViewProps) {
  const todayKey = useMemo(() => getKigaliTodayKey(), []);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reviewPrompt, setReviewPrompt] = useState<{
    code: string;
    customerName: string;
    customerPhone?: string;
    serviceName: string;
  } | null>(null);
  const [copiedPromptCode, setCopiedPromptCode] = useState(false);

  // Quick-Block state
  const activeBranches = useMemo(
    () => branches.filter((b) => b.status === 'active'),
    [branches],
  );
  const [qbOpen, setQbOpen] = useState(false);
  const [qbBranchId, setQbBranchId] = useState(activeBranches[0]?.id ?? '');
  const [qbDate, setQbDate] = useState(todayKey);
  const [qbTime, setQbTime] = useState('12:00');
  const [qbDuration, setQbDuration] = useState(30);
  const [qbReason, setQbReason] = useState('Break / Offline booking');
  const [qbBusy, setQbBusy] = useState(false);

  // Match the logged-in user to their staff MemberRecord
  const myMember = useMemo(() => {
    const emailLower = (user.email ?? '').toLowerCase();
    return (
      members.find((m) => m.linkedUid && m.linkedUid === user.uid) ??
      members.find((m) => Boolean(emailLower && m.email && m.email.toLowerCase() === emailLower)) ??
      null
    );
  }, [members, user.uid, user.email]);

  const myDisplayName = myMember?.name ?? user.displayName ?? user.email ?? 'Stylist';
  const myNameLower = myDisplayName.trim().toLowerCase();

  // Filter today's assigned & claimable queue tickets
  const myActiveTickets = useMemo(
    () =>
      queueTickets.filter(
        (t) =>
          ACTIVE_QUEUE_STATUSES.has(t.status) &&
          (t.assignedStaffId === user.uid ||
            (t.assignedStaffName ?? '').trim().toLowerCase() === myNameLower),
      ),
    [queueTickets, user.uid, myNameLower],
  );

  const openWaitingTickets = useMemo(
    () =>
      queueTickets.filter((t) => {
        if (t.status !== 'waiting') return false;
        const staffName = (t.assignedStaffName ?? '').trim().toLowerCase();
        if (staffName && staffName !== 'next available' && staffName !== 'assigned on arrival') {
          return false;
        }
        if (myMember && myMember.serviceIds.length > 0 && t.serviceId) {
          return myMember.serviceIds.includes(t.serviceId);
        }
        return true;
      }),
    [queueTickets, myMember],
  );

  // Today's appointments assigned to this stylist
  const myTodayAppointments = useMemo(
    () =>
      appointments
        .filter((a) => {
          if (a.scheduledDate !== todayKey) return false;
          if (a.status === 'cancelled') return false;
          const staffName = (a.assignedStaffName ?? '').trim().toLowerCase();
          return staffName === myNameLower || a.assignedStaffName === myMember?.name;
        })
        .sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime)),
    [appointments, todayKey, myNameLower, myMember],
  );

  const flash = (msg: string) => {
    setNotice(msg);
    setError(null);
    window.setTimeout(() => setNotice((curr) => (curr === msg ? null : curr)), 3200);
  };

  const handleAvailability = async (next: StaffAvailabilityStatus) => {
    if (!myMember) return;
    setBusyId('availability');
    setError(null);
    try {
      await updateMemberAvailability(user, business.id, myMember, next);
      await onRefresh();
      flash(`Status updated to ${next.replace('_', ' ')}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update availability.');
    } finally {
      setBusyId(null);
    }
  };

  const handleClaimTicket = async (ticket: QueueTicketRecord) => {
    if (!myMember) {
      setError('Ask your manager to link your account email in Team & Roles to claim queue tickets.');
      return;
    }
    setBusyId(ticket.id);
    setError(null);
    try {
      await assignNextAvailableAtomic(user, business.id, ticket, myMember);
      await onRefresh();
      flash(`Claimed ticket ${ticket.ticketCode}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to claim ticket.');
    } finally {
      setBusyId(null);
    }
  };

  const handleQueueStatus = async (
    ticket: QueueTicketRecord,
    next: 'called' | 'in_service' | 'completed' | 'left' | 'no_show',
  ) => {
    setBusyId(ticket.id);
    setError(null);
    try {
      await updateQueueTicketStatus(user, business.id, ticket, next, myDisplayName);
      await onRefresh();
      flash(`${ticket.ticketCode} marked ${next.replace('_', ' ')}.`);
      if (next === 'completed') {
        setCopiedPromptCode(false);
        setReviewPrompt({
          code: ticket.ticketCode,
          customerName: ticket.customerName,
          customerPhone: ticket.customerPhone,
          serviceName: ticket.serviceName,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update ticket.');
    } finally {
      setBusyId(null);
    }
  };

  const handleAptStatus = async (
    apt: AppointmentRecord,
    next: 'confirmed' | 'completed' | 'no_show' | 'cancelled',
  ) => {
    setBusyId(apt.id);
    setError(null);
    try {
      await updateAppointmentStatus(user, business.id, apt, next);
      await onRefresh();
      flash(`${apt.bookingCode} marked ${next.replace('_', ' ')}.`);
      if (next === 'completed' && apt.serviceId !== 'quick_block') {
        setCopiedPromptCode(false);
        setReviewPrompt({
          code: apt.bookingCode,
          customerName: apt.customerName,
          customerPhone: apt.customerPhone,
          serviceName: apt.serviceName,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update appointment.');
    } finally {
      setBusyId(null);
    }
  };

  const handleQuickBlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetBranch =
      activeBranches.find((b) => b.id === qbBranchId) ?? activeBranches[0];
    if (!targetBranch) {
      setError('No active branch available for Quick-Block.');
      return;
    }
    setQbBusy(true);
    setError(null);
    try {
      await createQuickBlock(user, {
        businessId: business.id,
        branchId: targetBranch.id,
        branchName: targetBranch.name,
        staffName: myDisplayName,
        scheduledDate: qbDate,
        scheduledTime: qbTime,
        durationMinutes: qbDuration,
        reason: qbReason,
      });
      setQbOpen(false);
      await onRefresh();
      flash(`Blocked ${qbTime} (${qbDuration} min) on ${qbDate}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create Quick-Block.');
    } finally {
      setQbBusy(false);
    }
  };

  const currentAvailability: StaffAvailabilityStatus =
    myMember?.availabilityStatus ?? 'available';

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      {/* Header & Live Availability Card */}
      <section className="rounded-2xl bg-[#0b1526] text-white p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#19c35b]">
              My Chair · {todayKey} (CAT)
            </p>
            <h1 className="font-display text-2xl font-extrabold tracking-[-0.02em] mt-1">
              {myDisplayName}
            </h1>
            <p className="text-xs text-slate-300 mt-0.5">
              {business.name} · {myActiveTickets.length} active queue ·{' '}
              {myTodayAppointments.length} booking(s) today
            </p>
          </div>
          <button
            type="button"
            onClick={() => setQbOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white border border-white/15 shrink-0 cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5 text-[#19c35b]" />
            Quick-Block
          </button>
        </div>

        {myMember ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {AVAILABILITY_OPTIONS.map((opt) => {
              const active = currentAvailability === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  disabled={busyId === 'availability'}
                  onClick={() => void handleAvailability(opt.value)}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-extrabold transition-colors cursor-pointer disabled:opacity-60 ${
                    active
                      ? opt.activeClass
                      : 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/10'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl bg-white/10 border border-white/15 px-3.5 py-2.5 text-xs text-slate-200">
            Your login email isn&apos;t linked to a staff profile yet. Ask the business
            owner to add or link your email in <strong>Team &amp; Roles</strong> to
            toggle availability and claim tickets atomically.
          </div>
        )}
      </section>

      {error && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-900">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-[#006e51]">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {reviewPrompt && (() => {
        const promptUrl = buildBusinessReviewUrl(
          {
            slug: toBusinessSlug(business.name, business.id),
            customDomain: business.customDomain,
            customDomainStatus: business.customDomainStatus,
          },
          reviewPrompt.code,
        );
        const promptWaUrl = buildReviewWhatsAppUrl(reviewPrompt.customerPhone, {
          businessName: business.name,
          reviewUrl: promptUrl,
          customerName: reviewPrompt.customerName,
          serviceName: reviewPrompt.serviceName,
          code: reviewPrompt.code,
        });
        return (
          <div className="rounded-2xl bg-[#ecfdf5] border border-[#a7f3d0] p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-0.5">
                <p className="text-xs font-extrabold text-[#006e51]">
                  Ask {reviewPrompt.customerName} for a verified review
                </p>
                <p className="text-[11px] text-emerald-900/80">
                  {reviewPrompt.serviceName} · <span className="font-mono">{reviewPrompt.code}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewPrompt(null)}
                aria-label="Dismiss review invite"
                className="p-1 text-emerald-800/70 hover:text-emerald-950 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {promptWaUrl && (
                <a
                  href={promptWaUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#006e51] hover:bg-[#005a42] text-white text-xs font-bold"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  Send review link via WhatsApp
                </a>
              )}
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(promptUrl);
                    setCopiedPromptCode(true);
                    window.setTimeout(() => setCopiedPromptCode(false), 2000);
                  } catch {
                    setCopiedPromptCode(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-300 bg-white hover:bg-emerald-50 text-xs font-bold text-[#006e51] cursor-pointer"
              >
                {copiedPromptCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedPromptCode ? 'Link copied' : 'Copy review link'}
              </button>
            </div>
          </div>
        );
      })()}

      {/* Inline Quick-Block Drawer */}
      {qbOpen && (
        <form
          onSubmit={(e) => void handleQuickBlockSubmit(e)}
          className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4 shadow-xs"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-extrabold text-[#0b1526]">
              Block time on my chair
            </h2>
            <button
              type="button"
              onClick={() => setQbOpen(false)}
              className="text-xs font-semibold text-slate-500 hover:text-[#0b1526] cursor-pointer"
            >
              Cancel
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-slate-600">Branch</span>
              <select
                value={qbBranchId || activeBranches[0]?.id || ''}
                onChange={(e) => setQbBranchId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                {activeBranches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-slate-600">Date</span>
              <input
                type="date"
                required
                value={qbDate}
                onChange={(e) => setQbDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-slate-600">Start time</span>
              <input
                type="time"
                required
                value={qbTime}
                onChange={(e) => setQbTime(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-slate-600">Duration</span>
              <select
                value={qbDuration}
                onChange={(e) => setQbDuration(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value={30}>30 minutes</option>
                <option value={60}>1 hour</option>
                <option value={90}>1 hour 30 min</option>
                <option value={120}>2 hours</option>
              </select>
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-slate-600">Reason</span>
            <input
              type="text"
              maxLength={120}
              value={qbReason}
              onChange={(e) => setQbReason(e.target.value)}
              placeholder="e.g. Lunch break, walk-in regular"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </label>
          <button
            type="submit"
            disabled={qbBusy}
            className="w-full py-2.5 rounded-xl bg-[#0b1526] hover:bg-slate-800 text-white text-sm font-extrabold disabled:opacity-60 cursor-pointer"
          >
            {qbBusy ? 'Blocking slot...' : 'Save Quick-Block'}
          </button>
        </form>
      )}

      {/* My Active Queue Tickets */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-extrabold text-[#0b1526] inline-flex items-center gap-2">
            <Ticket className="w-4 h-4 text-[#006e51]" />
            In my chair ({myActiveTickets.length})
          </h2>
        </div>

        {myActiveTickets.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
            No active queue ticket assigned to you right now.
          </div>
        ) : (
          <div className="space-y-3">
            {myActiveTickets.map((ticket) => {
              const waUrl = buildWhatsAppShareUrl(
                ticket.customerPhone,
                buildQueueWhatsAppMessage({
                  businessName: business.name,
                  branchName: ticket.branchName,
                  ticketCode: ticket.ticketCode,
                  serviceName: ticket.serviceName,
                  status: ticket.status,
                }),
              );
              const isBusy = busyId === ticket.id;
              return (
                <div
                  key={ticket.id}
                  className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-extrabold text-[#006e51] bg-emerald-50 px-2 py-0.5 rounded-md">
                          {ticket.ticketCode}
                        </span>
                        <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                          {ticket.status.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="font-display text-base font-extrabold text-[#0b1526] mt-1">
                        {ticket.customerName}
                      </p>
                      <p className="text-xs text-slate-600">
                        {ticket.serviceName} · {formatRwf(ticket.priceRwf)}
                      </p>
                    </div>
                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="p-2 rounded-xl border border-emerald-200 bg-emerald-50 text-[#006e51] hover:bg-emerald-100"
                        title="Open WhatsApp message"
                      >
                        <MessageCircle className="w-4 h-4" />
                      </a>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {ticket.status === 'called' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleQueueStatus(ticket, 'in_service')}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#19c35b] hover:bg-[#14a84d] text-[#0b1526] text-xs font-extrabold cursor-pointer disabled:opacity-50"
                      >
                        <Play className="w-3.5 h-3.5" />
                        Start service
                      </button>
                    )}
                    {(ticket.status === 'called' || ticket.status === 'in_service') && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleQueueStatus(ticket, 'completed')}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#0b1526] hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Complete
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleQueueStatus(ticket, 'no_show')}
                      className="inline-flex items-center justify-center gap-1 py-2.5 px-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      <UserX className="w-3.5 h-3.5" />
                      No-show
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Open Waiting Queue (Claim Next) */}
      <section className="space-y-3">
        <h2 className="font-display text-base font-extrabold text-[#0b1526] inline-flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#006e51]" />
          Ready to claim ({openWaitingTickets.length})
        </h2>
        {openWaitingTickets.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-5 text-center text-sm text-slate-500">
            No unassigned waiting tickets right now.
          </div>
        ) : (
          <div className="space-y-2.5">
            {openWaitingTickets.slice(0, 6).map((ticket) => (
              <div
                key={ticket.id}
                className="rounded-2xl bg-white border border-slate-200 p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#0b1526]">
                      {ticket.ticketCode}
                    </span>
                    <span className="text-xs text-slate-500 truncate">
                      {ticket.branchName}
                    </span>
                  </div>
                  <p className="text-sm font-extrabold text-[#0b1526] truncate mt-0.5">
                    {ticket.customerName}
                  </p>
                  <p className="text-xs text-slate-600 truncate">
                    {ticket.serviceName} · {formatRwf(ticket.priceRwf)}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyId === ticket.id}
                  onClick={() => void handleClaimTicket(ticket)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#19c35b] hover:bg-[#14a84d] text-[#0b1526] text-xs font-extrabold shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  Claim
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Today's Appointments */}
      <section className="space-y-3 pb-4">
        <h2 className="font-display text-base font-extrabold text-[#0b1526] inline-flex items-center gap-2">
          <CalendarClock className="w-4 h-4 text-[#006e51]" />
          My appointments today ({myTodayAppointments.length})
        </h2>
        {myTodayAppointments.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-5 text-center text-sm text-slate-500">
            No bookings or Quick-Blocks scheduled on your chair for today.
          </div>
        ) : (
          <div className="space-y-2.5">
            {myTodayAppointments.map((apt) => {
              const isBlock = apt.serviceId === 'quick_block';
              const waUrl =
                !isBlock && apt.customerPhone
                  ? buildWhatsAppShareUrl(
                      apt.customerPhone,
                      buildBookingWhatsAppMessage({
                        businessName: business.name,
                        branchName: apt.branchName,
                        bookingCode: apt.bookingCode,
                        serviceName: apt.serviceName,
                        scheduledDate: apt.scheduledDate,
                        scheduledTime: apt.scheduledTime,
                        staffName: apt.assignedStaffName,
                      }),
                    )
                  : null;
              const isBusy = busyId === apt.id;
              return (
                <div
                  key={apt.id}
                  className={`rounded-2xl border p-4 space-y-3 ${
                    isBlock
                      ? 'bg-slate-50 border-slate-300'
                      : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 font-mono text-xs font-extrabold text-[#0b1526] bg-slate-100 px-2 py-0.5 rounded-md">
                          <Clock className="w-3 h-3" />
                          {apt.scheduledTime}
                        </span>
                        <span className="text-[11px] font-bold uppercase text-slate-500">
                          {isBlock ? 'Blocked' : apt.status.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="text-sm font-extrabold text-[#0b1526] mt-1">
                        {isBlock ? apt.serviceName : apt.customerName}
                      </p>
                      <p className="text-xs text-slate-600">
                        {isBlock
                          ? `${apt.durationMinutes} min · ${apt.branchName}`
                          : `${apt.serviceName} · ${apt.durationMinutes} min · ${formatRwf(apt.priceRwf)}`}
                      </p>
                    </div>
                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="p-2 rounded-xl border border-emerald-200 bg-emerald-50 text-[#006e51] hover:bg-emerald-100"
                        title="Open WhatsApp reminder"
                      >
                        <MessageCircle className="w-4 h-4" />
                      </a>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {!isBlock && apt.status === 'pending' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleAptStatus(apt, 'confirmed')}
                        className="flex-1 py-2 px-3 rounded-xl bg-[#19c35b] text-[#0b1526] text-xs font-extrabold cursor-pointer disabled:opacity-50"
                      >
                        Confirm
                      </button>
                    )}
                    {!isBlock && (apt.status === 'pending' || apt.status === 'confirmed') && (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleAptStatus(apt, 'completed')}
                          className="flex-1 py-2 px-3 rounded-xl bg-[#0b1526] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                        >
                          Complete
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleAptStatus(apt, 'no_show')}
                          className="py-2 px-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer disabled:opacity-50"
                        >
                          No-show
                        </button>
                      </>
                    )}
                    {isBlock && apt.status !== 'cancelled' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleAptStatus(apt, 'cancelled')}
                        className="py-2 px-3 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        Release block
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
