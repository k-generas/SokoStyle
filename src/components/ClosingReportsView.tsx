import { useState } from 'react';
import { AlertTriangle, BarChart3, CheckCircle2, DoorClosed, DoorOpen, Download, Flag, Star } from 'lucide-react';
import type { User } from 'firebase/auth';
import { formatRwf } from '../data/templates';
import { downloadCsv } from '../lib/exportUtils';
import { getKigaliTodayKey, shiftKigaliDateKey, toKigaliDateKey } from '../lib/dateUtils';
import { updateBranchTransactional } from '../lib/firestoreService';
import { flagPublicReview, replyToReview } from '../lib/operationsService';
import type {
  AppointmentRecord,
  BranchRecord,
  BusinessRecord,
  MemberRecord,
  PaymentRecord,
  PublicReviewRecord,
  QueueTicketRecord,
} from '../types/sokostyle';

interface ClosingReportsViewProps {
  user: User;
  business: BusinessRecord;
  branches: BranchRecord[];
  members: MemberRecord[];
  queueTickets: QueueTicketRecord[];
  appointments: AppointmentRecord[];
  payments: PaymentRecord[];
  reviews: PublicReviewRecord[];
  onRefresh: () => Promise<void>;
}

export function ClosingReportsView({
  user,
  business,
  branches,
  members,
  queueTickets,
  appointments,
  payments,
  reviews,
  onRefresh,
}: ClosingReportsViewProps) {
  const todayKey = getKigaliTodayKey();
  const [branchId, setBranchId] = useState<string>(branches.length > 1 ? 'all' : branches[0]?.id ?? '');
  const [dateScope, setDateScope] = useState<'today' | '7d' | 'range' | 'all'>('today');
  const [rangeFrom, setRangeFrom] = useState<string>(() => shiftKigaliDateKey(todayKey, -6));
  const [rangeTo, setRangeTo] = useState<string>(todayKey);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const sevenDaysAgo = shiftKigaliDateKey(todayKey, -6);
  const matchDateKey = (dateKey: string): boolean => {
    if (dateScope === 'all') return true;
    if (!dateKey) return false;
    if (dateScope === 'today') return dateKey === todayKey;
    if (dateScope === '7d') return dateKey >= sevenDaysAgo && dateKey <= todayKey;
    const from = rangeFrom <= rangeTo ? rangeFrom : rangeTo;
    const to = rangeFrom <= rangeTo ? rangeTo : rangeFrom;
    return dateKey >= from && dateKey <= to;
  };
  const inScopeDate = (ts?: { toDate: () => Date } | string | null) => {
    if (dateScope === 'all') return true;
    if (!ts) return false;
    return matchDateKey(toKigaliDateKey(ts as Parameters<typeof toKigaliDateKey>[0]));
  };

  const isAllBranches = branchId === 'all' || !branches.some((b) => b.id === branchId);
  const selectedBranch = isAllBranches ? null : branches.find((b) => b.id === branchId) ?? null;

  const dateFilteredQueue = queueTickets.filter((q) => inScopeDate(q.createdAt));
  const dateFilteredAppts = appointments.filter((a) => matchDateKey(a.scheduledDate));
  const dateFilteredPay = payments.filter((p) => p.status !== 'refunded' && inScopeDate(p.createdAt));

  const scopeQueue = selectedBranch
    ? dateFilteredQueue.filter((q) => q.branchId === selectedBranch.id)
    : dateFilteredQueue;
  const scopeAppts = selectedBranch
    ? dateFilteredAppts.filter((a) => a.branchId === selectedBranch.id)
    : dateFilteredAppts;
  const scopePay = selectedBranch
    ? dateFilteredPay.filter((p) => p.branchId === selectedBranch.id)
    : dateFilteredPay;

  const waiting = scopeQueue.filter((q) => q.status === 'waiting' || q.status === 'called');
  const inService = scopeQueue.filter((q) => q.status === 'in_service');
  const completed = scopeQueue.filter((q) => q.status === 'completed');
  const cancelled = scopeQueue.filter(
    (q) => q.status === 'cancelled' || q.status === 'skipped' || q.status === 'left' || q.status === 'no_show',
  );
  const openAppts = scopeAppts.filter((a) => a.status === 'pending' || a.status === 'confirmed' || a.status === 'checked_in');
  const unpaidDone = completed.filter((q) => !q.paymentId && !payments.some((p) => p.linkedId === q.id));
  const activeWorkingStaff = members.filter(
    (m) => m.status === 'active' && (m.availabilityStatus === 'available' || m.availabilityStatus === 'serving' || !m.availabilityStatus),
  );
  const recordedSales = scopePay.reduce((sum, p) => sum + p.amountReceivedRwf, 0);
  const recordedTips = scopePay.reduce((sum, p) => sum + (p.tipRwf ?? 0), 0);
  const recordedCommissions = scopePay.reduce((sum, p) => sum + (p.commissionRwf ?? 0), 0);

  // Service breakdown
  const svcMap = new Map<string, number>();
  completed.forEach((q) => {
    svcMap.set(q.serviceName, (svcMap.get(q.serviceName) ?? 0) + 1);
  });
  const serviceRows = Array.from(svcMap.entries()).sort((a, b) => b[1] - a[1]);

  // Staff workload + earnings
  const staffMap = new Map<string, { completed: number; active: number; sales: number; tips: number; commission: number }>();
  scopeQueue.forEach((q) => {
    const key = q.assignedStaffName || 'Unassigned';
    const curr = staffMap.get(key) ?? { completed: 0, active: 0, sales: 0, tips: 0, commission: 0 };
    if (q.status === 'completed') curr.completed += 1;
    if (q.status === 'called' || q.status === 'in_service') curr.active += 1;
    staffMap.set(key, curr);
  });
  scopePay.forEach((p) => {
    const key = p.staffName || 'Unassigned';
    const curr = staffMap.get(key) ?? { completed: 0, active: 0, sales: 0, tips: 0, commission: 0 };
    curr.sales += p.amountReceivedRwf;
    curr.tips += p.tipRwf ?? 0;
    curr.commission += p.commissionRwf ?? 0;
    staffMap.set(key, curr);
  });

  const branchRows = branches
    .filter((b) => b.status !== 'archived')
    .map((b) => {
      const bq = dateFilteredQueue.filter((q) => q.branchId === b.id);
      const ba = dateFilteredAppts.filter((a) => a.branchId === b.id);
      const bp = dateFilteredPay.filter((p) => p.branchId === b.id);
      const done = bq.filter((q) => q.status === 'completed').length;
      const missed = bq.filter((q) => q.status === 'cancelled' || q.status === 'skipped' || q.status === 'left' || q.status === 'no_show').length;
      const open = bq.filter((q) => q.status === 'waiting' || q.status === 'called' || q.status === 'in_service').length
        + ba.filter((a) => a.status === 'pending' || a.status === 'confirmed' || a.status === 'checked_in').length;
      const sales = bp.reduce((s, p) => s + p.amountReceivedRwf, 0);
      const tips = bp.reduce((s, p) => s + (p.tipRwf ?? 0), 0);
      const commission = bp.reduce((s, p) => s + (p.commissionRwf ?? 0), 0);
      return { branch: b, done, missed, open, sales, tips, commission };
    })
    .sort((a, b) => b.sales - a.sales || b.done - a.done);

  const maxBranchSales = Math.max(1, ...branchRows.map((r) => r.sales));

  const scopeLabel =
    dateScope === 'today'
      ? todayKey
      : dateScope === '7d'
        ? `${sevenDaysAgo}_to_${todayKey}`
        : dateScope === 'range'
          ? `${rangeFrom}_to_${rangeTo}`
          : 'recent';

  const handleExportSummary = () => {
    downloadCsv(
      `sokostyle-closing-${scopeLabel}.csv`,
      ['Staff', 'Completed Tickets', 'Active Tickets', 'Service Sales RWF', 'Commission RWF', 'Tips RWF'],
      Array.from(staffMap.entries()).map(([name, s]) => [name, s.completed, s.active, s.sales, s.commission, s.tips]),
    );
  };

  const handleExportBranches = () => {
    downloadCsv(
      `sokostyle-branches-${scopeLabel}.csv`,
      ['Branch', 'Status', 'Completed Tickets', 'Open Items', 'Missed/No-Show', 'Service Sales RWF', 'Commission RWF', 'Tips RWF'],
      branchRows.map((r) => [r.branch.name, r.branch.status, r.done, r.open, r.missed, r.sales, r.commission, r.tips]),
    );
  };

  const handleFlagReview = async (reviewId: string) => {
    setBusy(true);
    try {
      await flagPublicReview(reviewId, 'Flagged by business owner for platform moderation');
      await onRefresh();
      setNotice('Review flagged for SokoStyle platform moderation.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleBranchOpen = async () => {
    if (!selectedBranch) return;
    const nextStatus = selectedBranch.status === 'temporarily_closed' ? 'active' : 'temporarily_closed';
    setBusy(true);
    setNotice(null);
    try {
      await updateBranchTransactional(
        user,
        business.id,
        selectedBranch.id,
        selectedBranch.configVersion,
        { status: nextStatus },
        nextStatus === 'temporarily_closed'
          ? `Closed ${selectedBranch.name} after daily operational check.`
          : `Reopened ${selectedBranch.name} for business.`,
      );
      await onRefresh();
      setNotice(
        nextStatus === 'temporarily_closed'
          ? `${selectedBranch.name} is now closed to new walk-in/QR entries. Unfinished tickets were preserved (never auto-completed).`
          : `${selectedBranch.name} is now open.`,
      );
    } finally {
      setBusy(false);
    }
  };

  const handleReply = async (reviewId: string) => {
    const text = replyDrafts[reviewId]?.trim();
    if (!text) return;
    setBusy(true);
    try {
      await replyToReview(reviewId, text);
      setReplyDrafts((prev) => ({ ...prev, [reviewId]: '' }));
      await onRefresh();
      setNotice('Reply published to your public storefront.');
    } finally {
      setBusy(false);
    }
  };

  const avgRating =
    reviews.length > 0 ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs text-neutral-500">
              End-of-day closing &amp; multi-branch comparison · Africa/Kigali (computed from recent loaded records)
            </p>
            <h2 className="font-display text-2xl font-bold text-neutral-950 mt-0.5">
              Daily Summary &amp; Closing
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={isAllBranches ? 'all' : selectedBranch?.id ?? ''}
              onChange={(e) => setBranchId(e.target.value)}
              className="px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
            >
              {branches.length > 1 && (
                <option value="all">All branches ({branches.filter((b) => b.status !== 'archived').length})</option>
              )}
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.status.replace('_', ' ')})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleExportSummary}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-neutral-300 bg-white text-neutral-800 rounded-lg hover:bg-neutral-50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Staff CSV
            </button>
            {branches.length > 1 && (
              <button
                type="button"
                onClick={handleExportBranches}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-neutral-300 bg-white text-neutral-800 rounded-lg hover:bg-neutral-50 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Branch CSV
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-neutral-200/70 rounded-lg">
            {(
              [
                { id: 'today', label: `Today (${todayKey})` },
                { id: '7d', label: 'Last 7 days' },
                { id: 'range', label: 'Custom range' },
                { id: 'all', label: 'All recent' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDateScope(opt.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                  dateScope === opt.id ? 'bg-white text-neutral-950 shadow-sm' : 'text-neutral-600'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          {dateScope === 'range' && (
            <div className="flex items-center gap-2 text-xs">
              <input
                type="date"
                value={rangeFrom}
                onChange={(e) => setRangeFrom(e.target.value)}
                aria-label="Start date"
                className="px-2.5 py-1.5 border border-neutral-300 rounded-lg bg-white font-mono"
              />
              <span className="text-neutral-500">to</span>
              <input
                type="date"
                value={rangeTo}
                onChange={(e) => setRangeTo(e.target.value)}
                aria-label="End date"
                className="px-2.5 py-1.5 border border-neutral-300 rounded-lg bg-white font-mono"
              />
            </div>
          )}
        </div>
      </div>

      {notice && (
        <div className="p-3.5 rounded-lg bg-teal-50 border border-teal-200 text-sm text-teal-900">
          {notice}
        </div>
      )}

      {/* Daily Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <p className="text-xs text-neutral-500">Customers served</p>
          <p className="font-mono text-2xl font-semibold text-neutral-950 mt-1 tabular-nums">{completed.length}</p>
        </div>
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <p className="text-xs text-neutral-500">Recorded sales</p>
          <p className="font-mono text-2xl font-semibold text-[#0f766e] mt-1 tabular-nums">{formatRwf(recordedSales)}</p>
          <p className="text-[11px] text-neutral-500 mt-1">
            Tips {formatRwf(recordedTips)} · Comm {formatRwf(recordedCommissions)}
          </p>
        </div>
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <p className="text-xs text-neutral-500">Cancelled / left / no-show</p>
          <p className="font-mono text-2xl font-semibold text-neutral-950 mt-1 tabular-nums">{cancelled.length}</p>
        </div>
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <p className="text-xs text-neutral-500">Verified reviews</p>
          <p className="font-mono text-2xl font-semibold text-neutral-950 mt-1 tabular-nums">
            {avgRating ? `${avgRating} ★` : '—'}
          </p>
          <p className="text-[11px] text-neutral-500 mt-1">{reviews.length} review(s)</p>
        </div>
      </div>

      {/* Multi-Branch Comparison (when All branches selected) */}
      {isAllBranches && branchRows.length > 0 && (
        <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-neutral-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#006e51]" />
              <h3 className="font-display text-sm font-semibold text-neutral-950">
                Multi-Branch Comparison
              </h3>
            </div>
            <span className="text-[11px] text-neutral-500">
              Select a branch to open its closing checklist
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#f6f7f8] border-b border-neutral-200 text-xs text-neutral-500">
                <tr>
                  <th className="py-2.5 px-4 font-medium">Branch</th>
                  <th className="py-2.5 px-4 font-medium text-right">Done</th>
                  <th className="py-2.5 px-4 font-medium text-right">Open</th>
                  <th className="py-2.5 px-4 font-medium text-right">Missed</th>
                  <th className="py-2.5 px-4 font-medium w-48">Sales share</th>
                  <th className="py-2.5 px-4 font-medium text-right">Sales / Comm / Tips</th>
                </tr>
              </thead>
              <tbody>
                {branchRows.map((row) => {
                  const pct = row.sales > 0 ? Math.max(4, Math.round((row.sales / maxBranchSales) * 100)) : 0;
                  return (
                    <tr key={row.branch.id} className="border-b border-neutral-100 hover:bg-neutral-50/70">
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => setBranchId(row.branch.id)}
                          className="font-semibold text-[#0b1526] hover:text-[#006e51] hover:underline cursor-pointer text-left"
                        >
                          {row.branch.name}
                        </button>
                        <p className="text-[11px] text-neutral-500 capitalize">
                          {row.branch.district} · {row.branch.status.replace('_', ' ')}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">{row.done}</td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">{row.open}</td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">{row.missed}</td>
                      <td className="py-3 px-4">
                        <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#19c35b]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-[11px] tabular-nums">
                        <span className="font-semibold text-neutral-950">{formatRwf(row.sales)}</span>
                        <span className="block text-neutral-500">
                          {formatRwf(row.commission)} · {formatRwf(row.tips)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Branch Closing Checklist */}
      {selectedBranch && (
        <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-base font-bold text-neutral-950">
                {selectedBranch.name} — {selectedBranch.status === 'temporarily_closed' ? 'Currently Closed' : 'Open for Business'}
              </h3>
              <p className="text-xs text-neutral-600 mt-0.5">
                Closing a branch pauses new customer entries. It never automatically marks unfinished services as completed.
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleToggleBranchOpen()}
              className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer shrink-0 ${
                selectedBranch.status === 'temporarily_closed'
                  ? 'bg-[#0f766e] text-white'
                  : 'bg-neutral-950 text-white'
              }`}
            >
              {selectedBranch.status === 'temporarily_closed' ? (
                <>
                  <DoorOpen className="w-4 h-4" /> Open branch
                </>
              ) : (
                <>
                  <DoorClosed className="w-4 h-4" /> Close branch
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-2">
            {[
              { label: 'Still waiting', count: waiting.length },
              { label: 'In service', count: inService.length },
              { label: 'Open bookings', count: openAppts.length },
              { label: 'Unpaid completed', count: unpaidDone.length },
              { label: 'Staff on duty', count: activeWorkingStaff.length },
            ].map((item) => (
              <div
                key={item.label}
                className={`p-3 rounded-lg border text-xs flex items-center justify-between ${
                  item.count > 0 ? 'bg-amber-50/70 border-amber-200 text-amber-950' : 'bg-[#f6f7f8] border-neutral-200 text-neutral-700'
                }`}
              >
                <span>{item.label}</span>
                <span className="font-mono font-bold tabular-nums inline-flex items-center gap-1">
                  {item.count > 0 ? <AlertTriangle className="w-3 h-3 text-amber-600" /> : <CheckCircle2 className="w-3 h-3 text-[#0f766e]" />}
                  {item.count}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Breakdown tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-neutral-200">
            <h3 className="font-display text-sm font-semibold text-neutral-950">Service breakdown</h3>
          </div>
          {serviceRows.length === 0 ? (
            <p className="p-6 text-xs text-neutral-500">No completed services yet.</p>
          ) : (
            <table className="w-full text-sm text-left">
              <tbody>
                {serviceRows.map(([name, count]) => (
                  <tr key={name} className="border-b border-neutral-100">
                    <td className="py-2.5 px-4 text-neutral-800">{name}</td>
                    <td className="py-2.5 px-4 font-mono text-xs text-right tabular-nums">{count} completed</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-neutral-200">
            <h3 className="font-display text-sm font-semibold text-neutral-950">Staff workload, commissions &amp; tips</h3>
          </div>
          {staffMap.size === 0 ? (
            <p className="p-6 text-xs text-neutral-500">No staff queue or payment activity yet.</p>
          ) : (
            <table className="w-full text-sm text-left">
              <tbody>
                {Array.from(staffMap.entries()).map(([name, stats]) => (
                  <tr key={name} className="border-b border-neutral-100">
                    <td className="py-2.5 px-4 text-neutral-800">
                      <span className="font-medium">{name}</span>
                      <span className="block text-[11px] text-neutral-500">
                        {stats.completed} done · {stats.active} active
                      </span>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[11px] text-right tabular-nums">
                      <span className="text-neutral-900 font-semibold">{formatRwf(stats.sales)}</span>
                      <span className="block text-neutral-500">
                        Comm {formatRwf(stats.commission)} · Tip {formatRwf(stats.tips)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Verified Reviews Management */}
      <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-neutral-200">
          <h3 className="font-display text-sm font-semibold text-neutral-950">Verified customer reviews</h3>
          <p className="text-xs text-neutral-500">Only customers with a completed queue ticket code can submit a review.</p>
        </div>
        {reviews.length === 0 ? (
          <p className="p-6 text-xs text-neutral-500">No verified reviews yet.</p>
        ) : (
          <div className="divide-y divide-neutral-100">
            {reviews.map((rev) => (
              <div key={rev.id} className="p-4 space-y-2 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-neutral-950">{rev.authorName}</span>
                    <span className="inline-flex items-center gap-0.5 text-amber-600 font-mono text-xs">
                      <Star className="w-3.5 h-3.5 fill-current" /> {rev.rating}/5
                    </span>
                    <span className="font-mono text-[11px] text-neutral-400">{rev.ticketCode}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-neutral-500">{rev.serviceName}</span>
                    {rev.flagged ? (
                      <span className="text-[10px] font-semibold text-amber-800 bg-amber-100 px-2 py-0.5 rounded">Flagged</span>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleFlagReview(rev.id)}
                        className="inline-flex items-center gap-1 text-[11px] text-neutral-500 hover:text-red-700 cursor-pointer"
                        title="Flag for platform moderation"
                      >
                        <Flag className="w-3 h-3" /> Flag
                      </button>
                    )}
                  </div>
                </div>
                {rev.comment && <p className="text-neutral-700 text-xs">{rev.comment}</p>}
                {rev.businessReply ? (
                  <p className="text-xs text-[#0f766e] bg-teal-50/70 rounded-lg p-2.5">
                    <strong>Your reply:</strong> {rev.businessReply}
                  </p>
                ) : (
                  <div className="flex gap-2 pt-1">
                    <input
                      type="text"
                      value={replyDrafts[rev.id] ?? ''}
                      onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [rev.id]: e.target.value }))}
                      placeholder="Write a polite public reply..."
                      className="flex-1 px-3 py-1.5 text-xs border border-neutral-300 rounded-lg"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleReply(rev.id)}
                      className="px-3 py-1.5 text-xs font-medium bg-neutral-950 text-white rounded-lg cursor-pointer"
                    >
                      Reply
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
