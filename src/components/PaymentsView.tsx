import { useState } from 'react';
import { Banknote, Download, Printer, Plus, RotateCcw, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import { formatRwf } from '../data/templates';
import { downloadCsv } from '../lib/exportUtils';
import { markPaymentRefunded, recordServicePayment } from '../lib/operationsService';
import type {
  AppointmentRecord,
  BranchRecord,
  BusinessRecord,
  MemberRecord,
  PaymentMethod,
  PaymentRecord,
  QueueTicketRecord,
  ServiceRecord,
} from '../types/sokostyle';

interface PaymentsViewProps {
  user: User;
  business: BusinessRecord;
  branches: BranchRecord[];
  services: ServiceRecord[];
  members: MemberRecord[];
  queueTickets: QueueTicketRecord[];
  appointments: AppointmentRecord[];
  payments: PaymentRecord[];
  onRefresh: () => Promise<void>;
}

const METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: 'Cash',
  mtn_momo: 'MTN MoMo (manual)',
  airtel_money: 'Airtel Money (manual)',
  card: 'Card',
  bank_transfer: 'Bank transfer',
};

export function PaymentsView({
  user,
  business,
  branches,
  services,
  members,
  queueTickets,
  appointments,
  payments,
  onRefresh,
}: PaymentsViewProps) {
  const [showNew, setShowNew] = useState(false);
  const [branchId, setBranchId] = useState(branches[0]?.id ?? '');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('+250 788 ');
  const [serviceName, setServiceName] = useState(services[0]?.name ?? 'Haircut');
  const [staffName, setStaffName] = useState('');
  const [charged, setCharged] = useState(String(services[0]?.priceRwf ?? 3000));
  const [discount, setDiscount] = useState('0');
  const [received, setReceived] = useState(String(services[0]?.priceRwf ?? 3000));
  const [tip, setTip] = useState('0');
  const [commissionRate, setCommissionRate] = useState('0');
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [notes, setNotes] = useState('');
  const [linkedKind, setLinkedKind] = useState<'queue' | 'appointment' | 'direct'>('direct');
  const [linkedId, setLinkedId] = useState('');
  const [linkedCode, setLinkedCode] = useState('');
  const [saving, setSaving] = useState(false);
  const [receipt, setReceipt] = useState<PaymentRecord | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const unpaidCompletedTickets = queueTickets.filter(
    (q) => q.status === 'completed' && !q.paymentId && !payments.some((p) => p.linkedId === q.id),
  );
  const unpaidCompletedAppointments = appointments.filter(
    (a) => a.status === 'completed' && !payments.some((p) => p.linkedId === a.id),
  );

  const totalCollected = payments
    .filter((p) => p.status !== 'refunded')
    .reduce((acc, p) => acc + p.amountReceivedRwf, 0);
  const totalTips = payments
    .filter((p) => p.status !== 'refunded')
    .reduce((acc, p) => acc + (p.tipRwf ?? 0), 0);
  const totalCommissions = payments
    .filter((p) => p.status !== 'refunded')
    .reduce((acc, p) => acc + (p.commissionRwf ?? 0), 0);
  const totalBalance = payments
    .filter((p) => p.status !== 'refunded')
    .reduce((acc, p) => acc + p.balanceRwf, 0);
  const refundedCount = payments.filter((p) => p.status === 'refunded').length;

  const pickStaffCommission = (name: string) => {
    setStaffName(name);
    const match = members.find((m) => m.name === name);
    setCommissionRate(String(match?.commissionRatePercent ?? 0));
  };

  const handleExportCsv = () => {
    downloadCsv(
      `sokostyle-payments-${business.id.slice(-6)}.csv`,
      ['Reference', 'Branch', 'Customer', 'Phone', 'Service', 'Staff', 'Method', 'Status', 'Charged RWF', 'Discount RWF', 'Received RWF', 'Balance RWF', 'Tip RWF', 'Commission %', 'Commission RWF', 'Notes'],
      payments.map((p) => [
        p.linkedCode || 'DIRECT',
        p.branchName,
        p.customerName,
        p.customerPhone,
        p.serviceName,
        p.staffName,
        METHOD_LABELS[p.paymentMethod] ?? p.paymentMethod,
        p.status,
        p.amountChargedRwf,
        p.discountRwf,
        p.amountReceivedRwf,
        p.balanceRwf,
        p.tipRwf ?? 0,
        p.commissionRatePercent ?? 0,
        p.commissionRwf ?? 0,
        p.notes ?? '',
      ]),
    );
  };

  const openFromTicket = (q: QueueTicketRecord) => {
    setLinkedKind('queue');
    setLinkedId(q.id);
    setLinkedCode(q.ticketCode);
    setBranchId(q.branchId);
    setCustomerName(q.customerName);
    setCustomerPhone(q.customerPhone);
    setServiceName(q.serviceName);
    pickStaffCommission(q.assignedStaffName);
    setCharged(String(q.priceRwf));
    setDiscount('0');
    setReceived(String(q.priceRwf));
    setTip('0');
    setMethod('cash');
    setNotes('');
    setShowNew(true);
  };

  const openFromAppointment = (a: AppointmentRecord) => {
    setLinkedKind('appointment');
    setLinkedId(a.id);
    setLinkedCode(a.bookingCode);
    setBranchId(a.branchId);
    setCustomerName(a.customerName);
    setCustomerPhone(a.customerPhone);
    setServiceName(a.serviceName);
    pickStaffCommission(a.assignedStaffName);
    setCharged(String(a.priceRwf));
    setDiscount('0');
    setReceived(String(a.priceRwf));
    setTip('0');
    setMethod('cash');
    setNotes('');
    setShowNew(true);
  };

  const handleRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    const branch = branches.find((b) => b.id === (branchId || branches[0]?.id));
    if (!branch || !customerName.trim()) {
      setError('Select a branch and enter the customer name.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const created = await recordServicePayment(user, business.id, {
        branchId: branch.id,
        branchName: branch.name,
        linkedKind,
        linkedId,
        linkedCode,
        customerName,
        customerPhone,
        serviceName,
        staffName: staffName || 'Unassigned',
        amountChargedRwf: Number(charged) || 0,
        discountRwf: Number(discount) || 0,
        amountReceivedRwf: Number(received) || 0,
        tipRwf: Number(tip) || 0,
        commissionRatePercent: Number(commissionRate) || 0,
        paymentMethod: method,
        notes,
      });
      setShowNew(false);
      setTip('0');
      setLinkedKind('direct');
      setLinkedId('');
      setLinkedCode('');
      setReceipt(created);
      await onRefresh();
      setNotice(`Recorded ${formatRwf(created.amountReceivedRwf)} (${METHOD_LABELS[method]}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to record payment.');
    } finally {
      setSaving(false);
    }
  };

  const handleRefund = async (p: PaymentRecord) => {
    setSaving(true);
    setError(null);
    try {
      await markPaymentRefunded(user, business.id, p, 'Manual adjustment recorded at desk');
      await onRefresh();
      setNotice(`Marked ${p.linkedCode || p.serviceName} as refunded.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to mark refund.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-neutral-500">Financial ledger · Separate from queue tickets</p>
          <h2 className="font-display text-2xl font-bold text-neutral-950 mt-0.5">
            Payments &amp; Receipts
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={payments.length === 0}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-neutral-800 bg-white border border-neutral-300 rounded-lg hover:bg-neutral-50 disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => {
              setLinkedKind('direct');
              setLinkedId('');
              setLinkedCode('');
              setCustomerName('');
              setTip('0');
              setShowNew(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#0f766e] rounded-lg hover:bg-[#115e59] whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Record payment
          </button>
        </div>
      </div>

      <div className="p-3.5 rounded-lg bg-neutral-100 border border-neutral-200 text-xs text-neutral-700">
        Service payments go directly to your business—not SokoStyle. Mobile Money (MTN MoMo / Airtel Money) entries here are <strong>manual bookkeeping records</strong> until a verified live payment-provider callback is connected.
      </div>

      {notice && (
        <div className="p-3.5 rounded-lg bg-teal-50 border border-teal-200 text-sm text-teal-900">
          {notice}
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-900">
          {error}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <p className="text-xs text-neutral-500">Service sales received</p>
          <p className="font-mono text-2xl font-semibold text-[#0f766e] mt-1 tabular-nums">
            {formatRwf(totalCollected)}
          </p>
        </div>
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <p className="text-xs text-neutral-500">Staff tips (separate)</p>
          <p className="font-mono text-2xl font-semibold text-neutral-950 mt-1 tabular-nums">
            {formatRwf(totalTips)}
          </p>
        </div>
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <p className="text-xs text-neutral-500">Staff commission earned</p>
          <p className="font-mono text-2xl font-semibold text-neutral-950 mt-1 tabular-nums">
            {formatRwf(totalCommissions)}
          </p>
        </div>
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <p className="text-xs text-neutral-500">Outstanding / awaiting</p>
          <p className="font-mono text-2xl font-semibold text-amber-700 mt-1 tabular-nums">
            {formatRwf(totalBalance)}
          </p>
          <p className="text-[11px] text-neutral-500 mt-1">
            {unpaidCompletedTickets.length + unpaidCompletedAppointments.length} unpaid · {refundedCount} refunded
          </p>
        </div>
      </div>

      {/* Completed services waiting for payment recording */}
      {(unpaidCompletedTickets.length > 0 || unpaidCompletedAppointments.length > 0) && (
        <div className="bg-white border border-amber-200 rounded-xl overflow-hidden">
          <div className="p-4 bg-amber-50/70 border-b border-amber-200">
            <h3 className="font-display text-sm font-semibold text-amber-950">
              Completed services with no payment recorded yet
            </h3>
            <p className="text-xs text-amber-800 mt-0.5">
              Completing a queue ticket never automatically counts as collected cash. Record the actual amount received below.
            </p>
          </div>
          <div className="divide-y divide-neutral-100">
            {unpaidCompletedTickets.map((q) => (
              <div key={q.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
                <div>
                  <p className="font-medium text-neutral-950">
                    <span className="font-mono text-xs mr-2">{q.ticketCode}</span>
                    {q.customerName} · {q.serviceName}
                  </p>
                  <p className="text-xs text-neutral-500">
                    {q.branchName} · Staff: {q.assignedStaffName} · Charged: {formatRwf(q.priceRwf)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openFromTicket(q)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-neutral-950 rounded-lg cursor-pointer shrink-0"
                >
                  <Banknote className="w-3.5 h-3.5" />
                  Record payment
                </button>
              </div>
            ))}
            {unpaidCompletedAppointments.map((a) => (
              <div key={a.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
                <div>
                  <p className="font-medium text-neutral-950">
                    <span className="font-mono text-xs mr-2">{a.bookingCode}</span>
                    {a.customerName} · {a.serviceName}
                  </p>
                  <p className="text-xs text-neutral-500">
                    {a.branchName} · {a.scheduledDate} · Charged: {formatRwf(a.priceRwf)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openFromAppointment(a)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-neutral-950 rounded-lg cursor-pointer shrink-0"
                >
                  <Banknote className="w-3.5 h-3.5" />
                  Record payment
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Payment History Table */}
      <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-neutral-200">
          <h3 className="font-display text-sm font-semibold text-neutral-950">Recorded payment ledger</h3>
        </div>
        {payments.length === 0 ? (
          <p className="p-10 text-sm text-neutral-500 text-center">No payments recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#f6f7f8] border-b border-neutral-200 text-xs text-neutral-500">
                <tr>
                  <th className="py-3 px-4 font-medium">Reference</th>
                  <th className="py-3 px-4 font-medium">Customer &amp; Service</th>
                  <th className="py-3 px-4 font-medium">Method</th>
                  <th className="py-3 px-4 font-medium text-right">Charged</th>
                  <th className="py-3 px-4 font-medium text-right">Received</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id} className="border-b border-neutral-100">
                    <td className="py-3 px-4 font-mono text-xs text-neutral-700">
                      {p.linkedCode || 'DIRECT'}
                      <span className="block text-[10px] text-neutral-400">{p.branchName}</span>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-neutral-900">{p.customerName}</p>
                      <p className="text-xs text-neutral-500">{p.serviceName} · {p.staffName}</p>
                    </td>
                    <td className="py-3 px-4 text-xs text-neutral-700">
                      {METHOD_LABELS[p.paymentMethod] ?? p.paymentMethod}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-right tabular-nums text-neutral-700">
                      {formatRwf(p.amountChargedRwf - p.discountRwf)}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-right tabular-nums font-semibold text-neutral-950">
                      {formatRwf(p.amountReceivedRwf)}
                      {p.balanceRwf > 0 && (
                        <span className="block text-[10px] text-amber-700">Bal {formatRwf(p.balanceRwf)}</span>
                      )}
                      {(p.tipRwf ?? 0) > 0 && (
                        <span className="block text-[10px] text-[#006e51]">+ Tip {formatRwf(p.tipRwf ?? 0)}</span>
                      )}
                      {(p.commissionRwf ?? 0) > 0 && (
                        <span className="block text-[10px] text-neutral-500">Comm {formatRwf(p.commissionRwf ?? 0)} ({p.commissionRatePercent}%)</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs capitalize font-medium">
                      <span
                        className={
                          p.status === 'paid'
                            ? 'text-[#0f766e]'
                            : p.status === 'refunded'
                              ? 'text-red-700'
                              : 'text-amber-700'
                        }
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => setReceipt(p)}
                        className="text-xs font-medium text-neutral-700 hover:underline cursor-pointer"
                      >
                        Receipt
                      </button>
                      {p.status !== 'refunded' && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void handleRefund(p)}
                          className="inline-flex items-center gap-1 text-xs text-red-700 hover:underline cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" /> Refund
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Record Payment Modal */}
      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl border border-neutral-200 max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-neutral-950">
                Record payment {linkedCode ? `(${linkedCode})` : ''}
              </h3>
              <button type="button" onClick={() => setShowNew(false)} className="p-1 text-neutral-500 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={(e) => void handleRecord(e)} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-medium text-neutral-700">Branch</span>
                  <select
                    value={branchId || branches[0]?.id || ''}
                    onChange={(e) => setBranchId(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-neutral-700">Method</span>
                  <select
                    value={method}
                    onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                    className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
                  >
                    {(Object.keys(METHOD_LABELS) as PaymentMethod[]).map((m) => (
                      <option key={m} value={m}>{METHOD_LABELS[m]}</option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-medium text-neutral-700">Customer name *</span>
                  <input
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-neutral-700">Phone</span>
                  <input
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm font-mono border border-neutral-300 rounded-lg"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-medium text-neutral-700">Service</span>
                  <input
                    value={serviceName}
                    onChange={(e) => setServiceName(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-neutral-700">Staff member</span>
                  <select
                    value={staffName}
                    onChange={(e) => pickStaffCommission(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
                  >
                    <option value="">Unassigned</option>
                    {members.filter((m) => m.status === 'active').map((m) => (
                      <option key={m.id} value={m.name}>{m.name}</option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <label className="block">
                  <span className="text-xs font-medium text-neutral-700">Charged (RWF)</span>
                  <input
                    type="number"
                    min={0}
                    value={charged}
                    onChange={(e) => setCharged(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm font-mono border border-neutral-300 rounded-lg"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-neutral-700">Discount</span>
                  <input
                    type="number"
                    min={0}
                    value={discount}
                    onChange={(e) => setDiscount(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm font-mono border border-neutral-300 rounded-lg"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-neutral-700">Received</span>
                  <input
                    type="number"
                    min={0}
                    value={received}
                    onChange={(e) => setReceived(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm font-mono border border-neutral-300 rounded-lg"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-medium text-neutral-700">Staff tip (RWF, separate)</span>
                  <input
                    type="number"
                    min={0}
                    value={tip}
                    onChange={(e) => setTip(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm font-mono border border-neutral-300 rounded-lg"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-neutral-700">Commission rate (%)</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={commissionRate}
                    onChange={(e) => setCommissionRate(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm font-mono border border-neutral-300 rounded-lg"
                  />
                </label>
              </div>
              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Notes (optional)</span>
                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. MoMo transaction ref #..."
                  className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                />
              </label>
              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 text-sm font-semibold text-white bg-[#0f766e] rounded-lg hover:bg-[#115e59] disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Recording...' : 'Save payment record'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Printable Receipt Modal */}
      {receipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 print-overlay">
          <div className="print-area bg-white rounded-2xl border border-neutral-200 max-w-sm w-full p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display text-lg font-bold text-neutral-950">{business.name}</h3>
                <p className="text-xs text-neutral-500">{receipt.branchName} · Service Receipt</p>
              </div>
              <button type="button" onClick={() => setReceipt(null)} className="p-1 text-neutral-500 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="border-y border-dashed border-neutral-300 py-3 space-y-1.5 text-xs">
              <div className="flex justify-between"><span className="text-neutral-500">Ref</span><span className="font-mono">{receipt.linkedCode || receipt.id.slice(0, 10)}</span></div>
              <div className="flex justify-between"><span className="text-neutral-500">Customer</span><span className="font-medium">{receipt.customerName}</span></div>
              <div className="flex justify-between"><span className="text-neutral-500">Service</span><span>{receipt.serviceName}</span></div>
              <div className="flex justify-between"><span className="text-neutral-500">Staff</span><span>{receipt.staffName}</span></div>
              <div className="flex justify-between"><span className="text-neutral-500">Method</span><span>{METHOD_LABELS[receipt.paymentMethod]}</span></div>
              <div className="flex justify-between pt-2 border-t border-neutral-100"><span className="text-neutral-500">Charged</span><span className="font-mono">{formatRwf(receipt.amountChargedRwf)}</span></div>
              {receipt.discountRwf > 0 && (
                <div className="flex justify-between"><span className="text-neutral-500">Discount</span><span className="font-mono">-{formatRwf(receipt.discountRwf)}</span></div>
              )}
              <div className="flex justify-between font-semibold text-neutral-950 text-sm"><span>Paid</span><span className="font-mono">{formatRwf(receipt.amountReceivedRwf)}</span></div>
              {(receipt.tipRwf ?? 0) > 0 && (
                <div className="flex justify-between text-[#006e51]"><span>Staff tip</span><span className="font-mono">{formatRwf(receipt.tipRwf ?? 0)}</span></div>
              )}
              {receipt.balanceRwf > 0 && (
                <div className="flex justify-between text-amber-700 font-medium"><span>Balance</span><span className="font-mono">{formatRwf(receipt.balanceRwf)}</span></div>
              )}
            </div>
            <p className="text-[11px] text-center text-neutral-500">
              {business.config.operations.receiptFooter || 'Thank you for visiting.'}
            </p>
            <button
              type="button"
              onClick={() => window.print()}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-white bg-neutral-950 rounded-lg cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print receipt
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
