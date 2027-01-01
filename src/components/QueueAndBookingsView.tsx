import { useState } from 'react';
import { PhoneCall, Play, CheckCircle2, SkipForward, XCircle, Plus, QrCode, Printer, Zap, X, Clock, UserMinus, UserX, CalendarDays, List, Lock, MessageCircle, Image as ImageIcon, Copy, Check } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type { User } from 'firebase/auth';
import { formatRwf } from '../data/templates';
import { resolveEffectiveConfig } from '../lib/configEngine';
import { generateAvailableSlots, getKigaliTodayKey, getSlotBuckets } from '../lib/dateUtils';
import {
  createQuickBlock,
  createQueueTicket,
  toBusinessSlug,
  updateAppointmentStatus,
  updateQueueTicketStatus,
} from '../lib/platformService';
import {
  assignNextAvailableAtomic,
  AVAILABILITY_META,
  updateMemberAvailability,
} from '../lib/operationsService';
import {
  buildBookingWhatsAppMessage,
  buildQueueWhatsAppMessage,
  buildWhatsAppShareUrl,
} from '../lib/whatsappUtils';
import { buildBusinessReviewUrl, buildReviewWhatsAppUrl } from '../lib/reviewLinks';
import type {
  AppointmentRecord,
  BranchRecord,
  BusinessCustomerRecord,
  BusinessRecord,
  BusinessRole,
  EntryMethod,
  MemberRecord,
  QueueTicketRecord,
  ServiceRecord,
  StaffAvailabilityStatus,
} from '../types/sokostyle';

interface QueueAndBookingsViewProps {
  mode: 'queue' | 'bookings';
  user: User;
  activeRole?: BusinessRole;
  business: BusinessRecord;
  branches: BranchRecord[];
  services: ServiceRecord[];
  members: MemberRecord[];
  queueTickets: QueueTicketRecord[];
  appointments: AppointmentRecord[];
  customers?: BusinessCustomerRecord[];
  onRefresh: () => Promise<void>;
}

export function QueueAndBookingsView({
  mode,
  user,
  activeRole,
  business,
  branches,
  services,
  members,
  queueTickets,
  appointments,
  customers = [],
  onRefresh,
}: QueueAndBookingsViewProps) {
  const [branchFilter, setBranchFilter] = useState('all');
  const [onlyMine, setOnlyMine] = useState(activeRole === 'staff');
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('+250 788 ');
  const [entryMethod, setEntryMethod] = useState<EntryMethod>('walk_in');
  const [svcId, setSvcId] = useState(services[0]?.id ?? '');
  const [targetBranchId, setTargetBranchId] = useState(branches[0]?.id ?? '');
  const [staffName, setStaffName] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [showQrModal, setShowQrModal] = useState(false);
  const [bookingView, setBookingView] = useState<'list' | 'timeline'>('list');
  const [timelineDate, setTimelineDate] = useState(getKigaliTodayKey());
  const [showQuickBlock, setShowQuickBlock] = useState(false);
  const [qbBranchId, setQbBranchId] = useState(branches[0]?.id ?? '');
  const [qbStaffName, setQbStaffName] = useState('');
  const [previewPhoto, setPreviewPhoto] = useState<{ url: string; label: string } | null>(null);
  const [qbDate, setQbDate] = useState(getKigaliTodayKey());
  const [qbTime, setQbTime] = useState('14:00');
  const [qbDuration, setQbDuration] = useState('60');
  const [qbReason, setQbReason] = useState('Phone booking');
  const [qbError, setQbError] = useState<string | null>(null);
  const [copiedReviewCode, setCopiedReviewCode] = useState<string | null>(null);
  const bizReviewTarget = {
    slug: toBusinessSlug(business.name, business.id),
    customDomain: business.customDomain,
    customDomainStatus: business.customDomainStatus,
  };
  const copyReviewInvite = async (code: string) => {
    const url = buildBusinessReviewUrl(bizReviewTarget, code);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedReviewCode(code);
      window.setTimeout(
        () => setCopiedReviewCode((curr) => (curr === code ? null : curr)),
        2000,
      );
    } catch {
      setCopiedReviewCode(null);
    }
  };
  const [issuedTicket, setIssuedTicket] = useState<{
    ticketCode: string;
    customerName: string;
    customerPhone: string;
    serviceName: string;
    branchName: string;
    status: string;
    position: number;
    entryMethod: string;
  } | null>(null);

  const myMember = members.find((m) => m.linkedUid === user.uid);
  const actorLabel = (user.displayName || '').trim().toLowerCase();
  const visibleQueue = queueTickets.filter((q) => {
    const matchBranch = branchFilter === 'all' || q.branchId === branchFilter;
    if (!onlyMine) return matchBranch;
    const matchId = Boolean(
      q.assignedStaffId && (q.assignedStaffId === user.uid || q.assignedStaffId === myMember?.id),
    );
    const matchLegacyName =
      !q.assignedStaffId &&
      Boolean(actorLabel) &&
      q.assignedStaffName.trim().toLowerCase() === actorLabel;
    return matchBranch && (matchId || matchLegacyName);
  });

  const visibleAppointments =
    branchFilter === 'all'
      ? appointments
      : appointments.filter((a) => a.branchId === branchFilter);

  const anyBranchAcceptsAppointments =
    business.config.appointments.mode !== 'disabled' ||
    branches.some((b) => resolveEffectiveConfig(business, b).effective.appointments.mode !== 'disabled');

  const staffOptions = members.filter(
    (m) => m.status === 'active' && (m.role === 'staff' || m.role === 'branch_manager' || m.role === 'owner'),
  );

  const showToast = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 3500);
  };

  const handleRegisterWalkIn = async () => {
    const branch = branches.find((b) => b.id === (targetBranchId || branches[0]?.id));
    const svc = services.find((s) => s.id === (svcId || services[0]?.id));
    if (!branch || !svc || !custName.trim()) return;
    setSaving(true);
    try {
      const localPrice = branch.serviceOverrides[svc.id]?.priceRwfOverride ?? svc.priceRwf;
      const res = await createQueueTicket(
        {
          businessId: business.id,
          businessName: business.name,
          branchId: branch.id,
          branchName: branch.name,
          customerName: custName,
          customerPhone: custPhone,
          serviceId: svc.id,
          serviceName: svc.name,
          assignedStaffName: staffName || 'Next available',
          entryMethod,
          priceRwf: localPrice,
        },
        null,
      );
      const waitingBefore = queueTickets.filter(
        (q) => q.branchId === branch.id && (q.status === 'waiting' || q.status === 'called'),
      ).length;
      setIssuedTicket({
        ticketCode: res.ticketCode,
        customerName: custName.trim(),
        customerPhone: custPhone.trim(),
        serviceName: svc.name,
        branchName: branch.name,
        status: 'waiting',
        position: waitingBefore + 1,
        entryMethod: entryMethod.replace('_', ' '),
      });
      setCustName('');
      await onRefresh();
      showToast(`Issued queue ticket ${res.ticketCode} for ${branch.name}.`);
    } finally {
      setSaving(false);
    }
  };

  const handleAtomicAssignNext = async () => {
    const waitingTickets = [...queueTickets]
      .filter((q) => q.status === 'waiting' && (branchFilter === 'all' || q.branchId === branchFilter))
      .reverse();
    if (waitingTickets.length === 0) {
      showToast('No waiting tickets to assign right now.');
      return;
    }
    const availableStaff = staffOptions.filter(
      (m) => (m.availabilityStatus ?? 'available') === 'available',
    );
    if (availableStaff.length === 0) {
      showToast('No staff members are currently marked Available.');
      return;
    }

    let matchedTicket: QueueTicketRecord | null = null;
    let matchedMember: MemberRecord | null = null;
    for (const t of waitingTickets) {
      const candidate = availableStaff.find(
        (m) =>
          (m.branchIds.length === 0 || m.branchIds.includes(t.branchId)) &&
          (m.serviceIds.length === 0 || m.serviceIds.includes(t.serviceId)) &&
          (!t.assignedStaffName || t.assignedStaffName === 'Next available' || t.assignedStaffName === m.name),
      );
      if (candidate) {
        matchedTicket = t;
        matchedMember = candidate;
        break;
      }
    }

    if (!matchedTicket || !matchedMember) {
      showToast('No eligible available staff member matches the waiting service requirements.');
      return;
    }

    setSaving(true);
    try {
      const res = await assignNextAvailableAtomic(user, business.id, matchedTicket, matchedMember);
      await onRefresh();
      showToast(`Assigned ${res.ticketCode} to ${res.staffName} (atomic transaction).`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to assign next ticket.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateQuickBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const branch = branches.find((b) => b.id === (qbBranchId || branches[0]?.id));
    const chosenStaff = qbStaffName || staffOptions[0]?.name || '';
    if (!branch || !chosenStaff) {
      setQbError('Select a branch and staff member to block.');
      return;
    }
    setSaving(true);
    setQbError(null);
    try {
      const res = await createQuickBlock(user, {
        businessId: business.id,
        branchId: branch.id,
        branchName: branch.name,
        staffName: chosenStaff,
        scheduledDate: qbDate,
        scheduledTime: qbTime,
        durationMinutes: Number(qbDuration) || 60,
        reason: qbReason,
      });
      setShowQuickBlock(false);
      await onRefresh();
      showToast(`Quick-Block ${res.bookingCode} saved for ${chosenStaff} on ${qbDate} at ${qbTime}. Online booking locked.`);
    } catch (err) {
      setQbError(err instanceof Error ? err.message : 'Unable to create Quick-Block.');
    } finally {
      setSaving(false);
    }
  };

  const timelineSlots = generateAvailableSlots('08:00', '20:00', 30, 30);
  const timelineStaff = staffOptions.length > 0 ? staffOptions : [];
  const dayAppointments = visibleAppointments.filter(
    (a) => a.scheduledDate === timelineDate && a.status !== 'cancelled' && a.status !== 'no_show',
  );

  const publicSlug = toBusinessSlug(business.name, business.id);
  const publicJoinUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/b/${publicSlug}` : `/b/${publicSlug}`;

  if (mode === 'bookings' && !anyBranchAcceptsAppointments) {
    return (
      <div className="bg-white border border-neutral-200 rounded-xl p-10 text-center max-w-xl mx-auto">
        <h2 className="font-display text-xl font-bold text-neutral-950">
          Appointments are currently disabled
        </h2>
        <p className="text-sm text-neutral-600 mt-2">
          No branch currently accepts scheduled bookings. Enable hybrid or appointments-only mode inside <strong>Operations → Appointments</strong> or as a branch override whenever ready.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-neutral-500">
            {mode === 'queue'
              ? `Policy: ${business.config.queue.organization.replace('_', ' ')} · ${business.config.queue.allocation.replace('_', ' ')}`
              : `Mode: ${business.config.appointments.mode.replace('_', ' ')} · ${business.config.appointments.slotIntervalMinutes}m slots`}
          </p>
          <h2 className="font-display text-2xl font-bold text-neutral-950 mt-0.5">
            {mode === 'queue' ? 'Live Walk-In Queue' : 'Appointments'}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mode === 'queue' ? (
            <>
              <button
                type="button"
                onClick={() => void handleAtomicAssignNext()}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#0f766e] text-white hover:bg-[#115e59] disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <Zap className="w-3.5 h-3.5" />
                Assign next available
              </button>
              <button
                type="button"
                onClick={() => setShowQrModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-50 cursor-pointer whitespace-nowrap"
              >
                <QrCode className="w-3.5 h-3.5" />
                QR entry
              </button>
              <button
                type="button"
                onClick={() => setOnlyMine((v) => !v)}
                className={`px-3 py-2 text-xs font-medium rounded-lg border cursor-pointer whitespace-nowrap ${
                  onlyMine
                    ? 'border-[#0f766e] bg-teal-50 text-teal-900'
                    : 'border-neutral-300 bg-white text-neutral-700'
                }`}
              >
                {onlyMine ? 'Showing my queue' : 'All staff queue'}
              </button>
            </>
          ) : (
            <>
              <div className="inline-flex p-0.5 rounded-lg border border-neutral-300 bg-white">
                <button
                  type="button"
                  onClick={() => setBookingView('list')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                    bookingView === 'list' ? 'bg-neutral-950 text-white' : 'text-neutral-600'
                  }`}
                >
                  <List className="w-3.5 h-3.5" /> List
                </button>
                <button
                  type="button"
                  onClick={() => setBookingView('timeline')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                    bookingView === 'timeline' ? 'bg-neutral-950 text-white' : 'text-neutral-600'
                  }`}
                >
                  <CalendarDays className="w-3.5 h-3.5" /> Daily timeline
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setQbStaffName(myMember?.name || staffOptions[0]?.name || '');
                  setQbError(null);
                  setShowQuickBlock(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#0b1526] text-white hover:bg-neutral-800 cursor-pointer whitespace-nowrap"
              >
                <Lock className="w-3.5 h-3.5" />
                Quick-Block
              </button>
            </>
          )}
          <select
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
          >
            <option value="all">All branches</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>{b.name} ({b.code})</option>
            ))}
          </select>
        </div>
      </div>

      {notice && (
        <div className="p-3.5 rounded-lg bg-teal-50 border border-teal-200 text-sm text-teal-900">
          {notice}
        </div>
      )}

      {mode === 'queue' ? (
        <>
          {/* Live Staff Availability Panel */}
          {staffOptions.length > 0 && (
            <div className="bg-white border border-neutral-200 rounded-xl p-4">
              <p className="text-xs font-semibold text-neutral-700 mb-3">Staff availability</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {staffOptions.map((m) => {
                  const status: StaffAvailabilityStatus = m.availabilityStatus ?? 'available';
                  const meta = AVAILABILITY_META[status];
                  return (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-neutral-200 bg-[#f6f7f8]"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-neutral-900 truncate">{m.name}</p>
                        <p className={`text-[11px] flex items-center gap-1.5 ${meta.textClass}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} />
                          {meta.label}
                        </p>
                      </div>
                      <select
                        value={status}
                        onChange={async (e) => {
                          await updateMemberAvailability(
                            user,
                            business.id,
                            m,
                            e.target.value as StaffAvailabilityStatus,
                          );
                          await onRefresh();
                        }}
                        className="text-[11px] px-1.5 py-1 border border-neutral-300 rounded bg-white text-neutral-700"
                        aria-label={`Availability for ${m.name}`}
                      >
                        <option value="available">Available</option>
                        <option value="serving">Serving</option>
                        <option value="on_break">On break</option>
                        <option value="unavailable">Unavailable</option>
                        <option value="off_duty">Off duty</option>
                      </select>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quick receptionist registration bar */}
          <div className="bg-white border border-neutral-200 rounded-xl p-5 space-y-3">
            <h3 className="font-display text-sm font-semibold text-neutral-950">
              Register walk-in, phone, or WhatsApp customer
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-6 gap-3">
              <div className="space-y-1">
                <input
                  type="text"
                  list="sokostyle-returning-customers"
                  value={custName}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCustName(val);
                    const match = customers.find(
                      (c) => c.name.toLowerCase() === val.trim().toLowerCase(),
                    );
                    if (match) {
                      if (match.phone) setCustPhone(match.phone);
                      if (match.preferredStaffName) setStaffName(match.preferredStaffName);
                    }
                  }}
                  placeholder="Customer name *"
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                />
                {customers.length > 0 && (
                  <datalist id="sokostyle-returning-customers">
                    {customers.map((c) => (
                      <option key={c.id} value={c.name} />
                    ))}
                  </datalist>
                )}
              </div>
              <select
                value={targetBranchId || branches[0]?.id || ''}
                onChange={(e) => setTargetBranchId(e.target.value)}
                className="px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
              <select
                value={svcId || services[0]?.id || ''}
                onChange={(e) => setSvcId(e.target.value)}
                className="px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
              >
                {services.filter((s) => s.status === 'active').map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
              <select
                value={entryMethod}
                onChange={(e) => setEntryMethod(e.target.value as EntryMethod)}
                className="px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
              >
                <option value="walk_in">Walk-in</option>
                <option value="staff_registration">Staff desk</option>
                <option value="phone_registration">Phone request</option>
                <option value="whatsapp_assisted">WhatsApp request</option>
                <option value="qr_code">QR check-in</option>
              </select>
              <select
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
                className="px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
              >
                <option value="">Next available</option>
                {staffOptions.map((m) => (
                  <option key={m.id} value={m.name}>{m.name}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => void handleRegisterWalkIn()}
                disabled={saving || !custName.trim() || branches.length === 0 || services.length === 0}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#0f766e] rounded-lg hover:bg-[#115e59] disabled:opacity-50 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add ticket
              </button>
            </div>
          </div>

          <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
            {visibleQueue.length === 0 ? (
              <p className="p-10 text-sm text-neutral-500 text-center">No queue tickets yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#f6f7f8] border-b border-neutral-200 text-xs text-neutral-500">
                    <tr>
                      <th className="py-3 px-4 font-medium">Ticket</th>
                      <th className="py-3 px-4 font-medium">Customer</th>
                      <th className="py-3 px-4 font-medium">Branch &amp; Service</th>
                      <th className="py-3 px-4 font-medium">Staff</th>
                      <th className="py-3 px-4 font-medium">Status</th>
                      <th className="py-3 px-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleQueue.map((q) => (
                      <tr key={q.id} className="border-b border-neutral-100">
                        <td className="py-3 px-4 font-mono text-xs font-semibold text-neutral-950">
                          {q.ticketCode}
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-medium text-neutral-900">{q.customerName}</p>
                          <p className="text-[11px] text-neutral-500 capitalize">
                            {q.entryMethod.replace('_', ' ')}
                          </p>
                        </td>
                        <td className="py-3 px-4">
                          <p className="text-neutral-800">{q.serviceName}</p>
                          <p className="text-[11px] text-neutral-500 tabular-nums">
                            {q.branchName} · {formatRwf(q.priceRwf)}
                          </p>
                        </td>
                        <td className="py-3 px-4 text-xs text-neutral-700">{q.assignedStaffName}</td>
                        <td className="py-3 px-4 text-xs font-medium capitalize text-neutral-800">
                          {q.status.replace('_', ' ')}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {(() => {
                              const waUrl = buildWhatsAppShareUrl(
                                q.customerPhone,
                                buildQueueWhatsAppMessage({
                                  businessName: business.name,
                                  branchName: q.branchName,
                                  ticketCode: q.ticketCode,
                                  serviceName: q.serviceName,
                                  status: q.status,
                                  trackUrl: `${typeof window !== 'undefined' ? window.location.origin : ''}/app`,
                                }),
                              );
                              return waUrl ? (
                                <a
                                  href={waUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="p-1 text-[#006e51] hover:bg-[#ecfdf5] rounded cursor-pointer"
                                  title="Open WhatsApp message (manual send)"
                                  aria-label={`Send WhatsApp update for ${q.ticketCode}`}
                                >
                                  <MessageCircle className="w-3.5 h-3.5" />
                                </a>
                              ) : null;
                            })()}
                            {q.status === 'waiting' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await updateQueueTicketStatus(user, business.id, q, 'called');
                                  await onRefresh();
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-neutral-950 text-white rounded cursor-pointer"
                              >
                                <PhoneCall className="w-3 h-3" /> Call
                              </button>
                            )}
                            {(q.status === 'waiting' || q.status === 'called') && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await updateQueueTicketStatus(user, business.id, q, 'in_service');
                                  await onRefresh();
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-[#0f766e] text-white rounded cursor-pointer"
                              >
                                <Play className="w-3 h-3" /> Start
                              </button>
                            )}
                            {q.status === 'in_service' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await updateQueueTicketStatus(user, business.id, q, 'completed');
                                  await onRefresh();
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-[#0f766e] text-white rounded cursor-pointer"
                              >
                                <CheckCircle2 className="w-3 h-3" /> Done
                              </button>
                            )}
                            {(q.status === 'waiting' || q.status === 'called') && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await updateQueueTicketStatus(user, business.id, q, 'skipped');
                                  await onRefresh();
                                }}
                                className="p-1 text-amber-700 hover:bg-amber-50 rounded cursor-pointer"
                                title="Skip"
                              >
                                <SkipForward className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {q.status !== 'completed' && q.status !== 'cancelled' && q.status !== 'left' && q.status !== 'no_show' && (
                              <>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await updateQueueTicketStatus(user, business.id, q, 'left');
                                    await onRefresh();
                                  }}
                                  className="p-1 text-neutral-600 hover:bg-neutral-100 rounded cursor-pointer"
                                  title="Mark left queue"
                                >
                                  <UserMinus className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await updateQueueTicketStatus(user, business.id, q, 'no_show');
                                    await onRefresh();
                                  }}
                                  className="p-1 text-orange-700 hover:bg-orange-50 rounded cursor-pointer"
                                  title="Mark no-show"
                                >
                                  <UserX className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await updateQueueTicketStatus(user, business.id, q, 'cancelled');
                                    await onRefresh();
                                  }}
                                  className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                                  title="Cancel"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                            {q.status === 'completed' && (() => {
                              const reviewUrl = buildBusinessReviewUrl(bizReviewTarget, q.ticketCode);
                              const waReviewUrl = buildReviewWhatsAppUrl(q.customerPhone, {
                                businessName: business.name,
                                reviewUrl,
                                customerName: q.customerName,
                                serviceName: q.serviceName,
                                code: q.ticketCode,
                              });
                              return (
                                <>
                                  {waReviewUrl && (
                                    <a
                                      href={waReviewUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-[#006e51] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded"
                                      title="Send verified review invite on WhatsApp"
                                    >
                                      <MessageCircle className="w-3 h-3" /> Review
                                    </a>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => void copyReviewInvite(q.ticketCode)}
                                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded cursor-pointer"
                                    title="Copy verified review link"
                                  >
                                    {copiedReviewCode === q.ticketCode ? (
                                      <Check className="w-3 h-3 text-[#006e51]" />
                                    ) : (
                                      <Copy className="w-3 h-3" />
                                    )}
                                    {copiedReviewCode === q.ticketCode ? 'Copied' : 'Link'}
                                  </button>
                                </>
                              );
                            })()}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : bookingView === 'timeline' ? (
        <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-sm font-semibold text-neutral-950">Daily Staff Timeline</h3>
              <p className="text-xs text-neutral-500">Tap any open slot to create an instant offline Quick-Block.</p>
            </div>
            <input
              type="date"
              value={timelineDate}
              onChange={(e) => setTimelineDate(e.target.value)}
              className="px-3 py-1.5 text-xs font-mono border border-neutral-300 rounded-lg bg-white"
            />
          </div>
          {timelineStaff.length === 0 ? (
            <p className="p-10 text-sm text-neutral-500 text-center">Add active staff members to view the daily timeline.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-[#f6f7f8] border-b border-neutral-200 text-neutral-600">
                  <tr>
                    <th className="py-2.5 px-3 font-mono font-semibold w-20 sticky left-0 bg-[#f6f7f8]">Time</th>
                    {timelineStaff.map((m) => (
                      <th key={m.id} className="py-2.5 px-3 font-semibold min-w-[150px] border-l border-neutral-200">
                        {m.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {timelineSlots.map((slot) => (
                    <tr key={slot} className="border-b border-neutral-100">
                      <td className="py-2 px-3 font-mono text-neutral-500 sticky left-0 bg-white">
                        {slot}
                      </td>
                      {timelineStaff.map((m) => {
                        const match = dayAppointments.find((a) => {
                          if (a.assignedStaffName.toLowerCase() !== m.name.toLowerCase()) return false;
                          return getSlotBuckets(a.scheduledTime, a.durationMinutes || 30).includes(slot);
                        });
                        if (match) {
                          const isBlock = match.serviceId === 'quick_block';
                          return (
                            <td
                              key={m.id}
                              className={`py-1.5 px-2.5 border-l border-neutral-100 ${
                                isBlock
                                  ? 'bg-neutral-900 text-white'
                                  : 'bg-[#ecfdf5] text-[#006e51]'
                              }`}
                            >
                              <p className="font-semibold truncate flex items-center gap-1">
                                {isBlock && <Lock className="w-3 h-3 shrink-0" />}
                                {match.customerName}
                              </p>
                              <p className="text-[10px] opacity-80 truncate">
                                {match.serviceName} · {match.durationMinutes}m
                              </p>
                            </td>
                          );
                        }
                        return (
                          <td key={m.id} className="py-1.5 px-2.5 border-l border-neutral-100">
                            <button
                              type="button"
                              onClick={() => {
                                setQbBranchId(branchFilter !== 'all' ? branchFilter : branches[0]?.id ?? '');
                                setQbStaffName(m.name);
                                setQbDate(timelineDate);
                                setQbTime(slot);
                                setQbDuration('30');
                                setQbReason('Phone booking');
                                setQbError(null);
                                setShowQuickBlock(true);
                              }}
                              className="w-full text-left py-1 px-1.5 rounded text-[10px] text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 cursor-pointer"
                            >
                              + Block
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
          {visibleAppointments.length === 0 ? (
            <p className="p-10 text-sm text-neutral-500 text-center">No scheduled appointments yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#f6f7f8] border-b border-neutral-200 text-xs text-neutral-500">
                  <tr>
                    <th className="py-3 px-4 font-medium">Code</th>
                    <th className="py-3 px-4 font-medium">Customer</th>
                    <th className="py-3 px-4 font-medium">Branch &amp; Service</th>
                    <th className="py-3 px-4 font-medium">Schedule</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleAppointments.map((a) => (
                    <tr key={a.id} className="border-b border-neutral-100">
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-neutral-950">
                        {a.bookingCode}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-neutral-900 flex items-center gap-1.5">
                          {a.serviceId === 'quick_block' && <Lock className="w-3 h-3 text-neutral-500" />}
                          {a.customerName}
                        </p>
                        <p className="font-mono text-[11px] text-neutral-500">{a.customerPhone || a.assignedStaffName}</p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="text-neutral-800">{a.serviceName}</p>
                        <p className="text-[11px] text-neutral-500 tabular-nums">
                          {a.branchName} · {a.assignedStaffName}{a.priceRwf > 0 ? ` · ${formatRwf(a.priceRwf)}` : ''}
                        </p>
                        {a.notes && (
                          <p className="text-[11px] text-slate-600 italic mt-1 line-clamp-2">
                            “{a.notes}”
                          </p>
                        )}
                        {a.referencePhotos && a.referencePhotos.length > 0 && (
                          <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#006e51]">
                              <ImageIcon className="w-3 h-3" />
                              {a.referencePhotos.length} ref{a.referencePhotos.length === 1 ? '' : 's'}:
                            </span>
                            {a.referencePhotos.map((photoUrl, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => setPreviewPhoto({ url: photoUrl, label: `${a.customerName} · ${a.bookingCode} (Photo ${idx + 1})` })}
                                className="w-8 h-8 rounded-md overflow-hidden border border-neutral-200 hover:border-[#006e51] shrink-0 cursor-pointer"
                                title="View reference photo"
                              >
                                <img src={photoUrl} alt={`Reference ${idx + 1}`} className="w-full h-full object-cover" />
                              </button>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs tabular-nums text-neutral-700">
                        {a.scheduledDate} · {a.scheduledTime} ({a.durationMinutes}m)
                      </td>
                      <td className="py-3 px-4 text-xs font-medium capitalize text-neutral-800">
                        {a.status.replace('_', ' ')}
                      </td>
                      <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                        {a.serviceId !== 'quick_block' && (() => {
                          const waUrl = buildWhatsAppShareUrl(
                            a.customerPhone,
                            buildBookingWhatsAppMessage({
                              businessName: business.name,
                              branchName: a.branchName,
                              bookingCode: a.bookingCode,
                              serviceName: a.serviceName,
                              scheduledDate: a.scheduledDate,
                              scheduledTime: a.scheduledTime,
                              staffName: a.assignedStaffName,
                              trackUrl: `${typeof window !== 'undefined' ? window.location.origin : ''}/app`,
                            }),
                          );
                          return waUrl ? (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center p-1 text-[#006e51] hover:bg-[#ecfdf5] rounded align-middle"
                              title="Open WhatsApp reminder (manual send)"
                              aria-label={`Open WhatsApp reminder for ${a.bookingCode}`}
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                            </a>
                          ) : null;
                        })()}
                        {a.status === 'pending' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await updateAppointmentStatus(user, business.id, a, 'confirmed');
                              await onRefresh();
                            }}
                            className="px-2.5 py-1 text-xs font-medium bg-[#0f766e] text-white rounded cursor-pointer"
                          >
                            Confirm
                          </button>
                        )}
                        {a.serviceId !== 'quick_block' && (a.status === 'confirmed' || a.status === 'pending') && (
                          <button
                            type="button"
                            onClick={async () => {
                              await updateAppointmentStatus(user, business.id, a, 'checked_in');
                              await onRefresh();
                            }}
                            className="px-2.5 py-1 text-xs font-medium bg-neutral-950 text-white rounded cursor-pointer"
                          >
                            Check in
                          </button>
                        )}
                        {a.status === 'checked_in' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await updateAppointmentStatus(user, business.id, a, 'completed');
                              await onRefresh();
                            }}
                            className="px-2.5 py-1 text-xs font-medium bg-[#0f766e] text-white rounded cursor-pointer"
                          >
                            Complete
                          </button>
                        )}
                        {a.serviceId !== 'quick_block' && (a.status === 'pending' || a.status === 'confirmed') && (
                          <button
                            type="button"
                            onClick={async () => {
                              await updateAppointmentStatus(user, business.id, a, 'no_show');
                              await onRefresh();
                            }}
                            className="px-2 py-1 text-xs text-orange-700 hover:bg-orange-50 rounded cursor-pointer"
                          >
                            No-show
                          </button>
                        )}
                        {a.status !== 'completed' && a.status !== 'cancelled' && a.status !== 'no_show' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await updateAppointmentStatus(user, business.id, a, 'cancelled');
                              await onRefresh();
                            }}
                            className="px-2 py-1 text-xs text-red-700 hover:bg-red-50 rounded cursor-pointer"
                          >
                            {a.serviceId === 'quick_block' ? 'Release' : 'Cancel'}
                          </button>
                        )}
                        {a.status === 'completed' && a.serviceId !== 'quick_block' && (() => {
                          const reviewUrl = buildBusinessReviewUrl(bizReviewTarget, a.bookingCode);
                          const waReviewUrl = buildReviewWhatsAppUrl(a.customerPhone, {
                            businessName: business.name,
                            reviewUrl,
                            customerName: a.customerName,
                            serviceName: a.serviceName,
                            code: a.bookingCode,
                          });
                          return (
                            <span className="inline-flex items-center gap-1 ml-1">
                              {waReviewUrl && (
                                <a
                                  href={waReviewUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-[#006e51] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded"
                                  title="Send verified review invite on WhatsApp"
                                >
                                  <MessageCircle className="w-3 h-3" /> Review
                                </a>
                              )}
                              <button
                                type="button"
                                onClick={() => void copyReviewInvite(a.bookingCode)}
                                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded cursor-pointer"
                                title="Copy verified review link"
                              >
                                {copiedReviewCode === a.bookingCode ? (
                                  <Check className="w-3 h-3 text-[#006e51]" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                                {copiedReviewCode === a.bookingCode ? 'Copied' : 'Link'}
                              </button>
                            </span>
                          );
                        })()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Reference Photo Preview Modal */}
      {previewPhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setPreviewPhoto(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-2xl w-full p-4 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold text-neutral-900 truncate">{previewPhoto.label}</p>
              <button
                type="button"
                onClick={() => setPreviewPhoto(null)}
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
                aria-label="Close photo preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={previewPhoto.url}
              alt={previewPhoto.label}
              className="w-full max-h-[72vh] object-contain rounded-xl bg-neutral-100"
            />
          </div>
        </div>
      )}

      {/* Quick-Block Offline Reservation Modal */}
      {showQuickBlock && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl border border-neutral-200 max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#006e51]" />
                <h3 className="font-display text-lg font-bold text-neutral-950">Quick-Block Time Slot</h3>
              </div>
              <button type="button" onClick={() => setShowQuickBlock(false)} className="p-1 text-neutral-500 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-neutral-600">
              Lock a slot immediately for an offline phone booking or break so online guests cannot double-book it.
            </p>
            {qbError && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">{qbError}</div>
            )}
            <form onSubmit={(e) => void handleCreateQuickBlock(e)} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-medium text-neutral-700">Branch</span>
                  <select
                    value={qbBranchId || branches[0]?.id || ''}
                    onChange={(e) => setQbBranchId(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white"
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-neutral-700">Staff member *</span>
                  <select
                    value={qbStaffName}
                    onChange={(e) => setQbStaffName(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white"
                  >
                    {staffOptions.map((m) => (
                      <option key={m.id} value={m.name}>{m.name}</option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <label className="block">
                  <span className="text-xs font-medium text-neutral-700">Date</span>
                  <input
                    type="date"
                    required
                    value={qbDate}
                    onChange={(e) => setQbDate(e.target.value)}
                    className="mt-1 w-full px-2.5 py-2 text-xs font-mono border border-neutral-300 rounded-lg"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-neutral-700">Start</span>
                  <input
                    type="time"
                    required
                    value={qbTime}
                    onChange={(e) => setQbTime(e.target.value)}
                    className="mt-1 w-full px-2.5 py-2 text-xs font-mono border border-neutral-300 rounded-lg"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-neutral-700">Duration</span>
                  <select
                    value={qbDuration}
                    onChange={(e) => setQbDuration(e.target.value)}
                    className="mt-1 w-full px-2 py-2 text-xs border border-neutral-300 rounded-lg bg-white"
                  >
                    <option value="30">30 min</option>
                    <option value="60">60 min</option>
                    <option value="90">90 min</option>
                    <option value="120">2 hours</option>
                    <option value="240">4 hours</option>
                  </select>
                </label>
              </div>
              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Reason</span>
                <input
                  type="text"
                  value={qbReason}
                  onChange={(e) => setQbReason(e.target.value)}
                  placeholder="e.g. Phone booking — Eric, lunch break"
                  className="mt-1 w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg"
                />
              </label>
              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 text-sm font-semibold text-white bg-[#0b1526] rounded-lg hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Locking slot...' : 'Block slot now'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* QR Entrance Poster Modal */}
      {showQrModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 print-overlay">
          <div className="print-area bg-white rounded-2xl border border-neutral-200 max-w-sm w-full p-6 text-center space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#0f766e]">Entrance QR Check-in</span>
              <button type="button" onClick={() => setShowQrModal(false)} className="p-1 text-neutral-500 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <h3 className="font-display text-xl font-bold text-neutral-950">{business.name}</h3>
            <div className="inline-flex p-4 rounded-xl bg-white border border-neutral-200">
              <QRCodeSVG value={publicJoinUrl} size={184} />
            </div>
            <p className="text-xs text-neutral-600">
              Scan to view services, prices, and join the queue. Customers without smartphones can always register at reception.
            </p>
            <p className="font-mono text-[11px] text-neutral-500 break-all bg-neutral-100 rounded-lg p-2">
              {publicJoinUrl}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void navigator.clipboard?.writeText(publicJoinUrl)}
                className="flex-1 py-2 text-xs font-medium border border-neutral-300 rounded-lg cursor-pointer"
              >
                Copy link
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-white bg-neutral-950 rounded-lg cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Print poster
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Printable Walk-In Ticket Card */}
      {issuedTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 print-overlay">
          <div className="print-area bg-white rounded-2xl border border-neutral-200 max-w-xs w-full p-6 text-center space-y-3">
            <p className="text-xs text-[#0f766e] font-semibold">{business.name}</p>
            <p className="text-xs text-neutral-500">{issuedTicket.branchName} · Queue Ticket</p>
            <p className="font-mono text-3xl font-bold text-neutral-950 tracking-wider py-2">
              {issuedTicket.ticketCode}
            </p>
            <div className="text-xs text-left border-y border-dashed border-neutral-300 py-3 space-y-1">
              <div className="flex justify-between"><span className="text-neutral-500">Customer</span><span className="font-medium">{issuedTicket.customerName}</span></div>
              <div className="flex justify-between"><span className="text-neutral-500">Service</span><span>{issuedTicket.serviceName}</span></div>
              <div className="flex justify-between"><span className="text-neutral-500">Entry</span><span className="capitalize">{issuedTicket.entryMethod}</span></div>
              <div className="flex justify-between"><span className="text-neutral-500">Est. position</span><span className="font-mono font-semibold">#{issuedTicket.position}</span></div>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              {(() => {
                const waUrl = buildWhatsAppShareUrl(
                  issuedTicket.customerPhone,
                  buildQueueWhatsAppMessage({
                    businessName: business.name,
                    branchName: issuedTicket.branchName,
                    ticketCode: issuedTicket.ticketCode,
                    serviceName: issuedTicket.serviceName,
                    status: issuedTicket.status,
                    trackUrl: `${typeof window !== 'undefined' ? window.location.origin : ''}/app`,
                  }),
                );
                return waUrl ? (
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-bold text-[#006e51] bg-[#ecfdf5] border border-[#a7f3d0] rounded-lg hover:bg-emerald-100"
                    title="Opens WhatsApp on your device (manual send)"
                  >
                    <MessageCircle className="w-3.5 h-3.5" /> Open WhatsApp ticket
                  </a>
                ) : null;
              })()}
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 inline-flex items-center justify-center gap-1 py-2 text-xs font-medium border border-neutral-300 rounded-lg cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" /> Print
              </button>
              <button
                type="button"
                onClick={() => setIssuedTicket(null)}
                className="flex-1 py-2 text-xs font-semibold text-white bg-neutral-950 rounded-lg cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
