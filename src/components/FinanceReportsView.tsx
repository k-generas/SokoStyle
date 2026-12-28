import { useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  CheckCircle2,
  Download,
  Plus,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { formatRwf, PAYMENT_METHOD_META } from '../data/templates';
import {
  createExpense,
  deleteExpense,
  exportRowsToCsv,
  loadCommissionRules,
  loadExpenses,
  saveCommissionRule,
} from '../lib/commerceService';
import { getKigaliTodayKey, toKigaliDateKey } from '../lib/dateUtils';
import type { BusinessBundle } from '../lib/firestoreService';
import type {
  BusinessRecord,
  BusinessRole,
  CommissionRuleRecord,
  ExpenseCategory,
  ExpenseRecord,
  PaymentMethod,
} from '../types/sokostyle';

interface FinanceReportsViewProps {
  user: User;
  business: BusinessRecord;
  bundle: BusinessBundle;
  activeRole: BusinessRole;
}

const EXPENSE_CATEGORIES: Array<{ id: ExpenseCategory; label: string }> = [
  { id: 'rent', label: 'Rent' },
  { id: 'utilities', label: 'Utilities (Water/Power/WiFi)' },
  { id: 'supplies', label: 'Salon Supplies' },
  { id: 'salaries', label: 'Salaries & Wages' },
  { id: 'marketing', label: 'Marketing' },
  { id: 'maintenance', label: 'Maintenance' },
  { id: 'transport', label: 'Transport' },
  { id: 'other', label: 'Other' },
];

function getPaymentMethodLabel(method: PaymentMethod): string {
  return PAYMENT_METHOD_META.find((m) => m.id === method)?.label ?? method;
}

export function FinanceReportsView({
  user,
  business,
  bundle,
  activeRole,
}: FinanceReportsViewProps) {
  const [subTab, setSubTab] = useState<'pnl' | 'expenses' | 'commissions' | 'exports'>('pnl');
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [rules, setRules] = useState<CommissionRuleRecord[]>([]);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Date filter
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  // Expense form
  const [expCategory, setExpCategory] = useState<ExpenseCategory>('supplies');
  const [expDesc, setExpDesc] = useState('');
  const [expAmount, setExpAmount] = useState<number>(0);
  const [expMethod, setExpMethod] = useState<PaymentMethod>('mtn_momo');
  const [expDate, setExpDate] = useState(getKigaliTodayKey());

  // Commission edit drafts
  const [rateDrafts, setRateDrafts] = useState<Record<string, { svc: number; prod: number }>>({});

  const canDeleteExpense =
    activeRole === 'owner' || activeRole === 'business_manager' || activeRole === 'accountant';

  const reload = async () => {
    const [exps, coms] = await Promise.all([
      loadExpenses(business.id).catch(() => []),
      loadCommissionRules(business.id).catch(() => []),
    ]);
    setExpenses(exps);
    setRules(coms);
    const nextDrafts: Record<string, { svc: number; prod: number }> = {};
    for (const r of coms) {
      nextDrafts[r.memberId] = { svc: r.serviceRatePercent, prod: r.productRatePercent };
    }
    setRateDrafts(nextDrafts);
  };

  useEffect(() => {
    void reload();
  }, [business.id]);

  const inRange = (dateKey: string) => {
    if (fromDate && dateKey < fromDate) return false;
    if (toDate && dateKey > toDate) return false;
    return true;
  };

  const summary = useMemo(() => {
    const paidPayments = bundle.payments.filter(
      (p) => (p.status === 'paid' || p.status === 'partial') && inRange(toKigaliDateKey(p.createdAt)),
    );
    const refundedPayments = bundle.payments.filter(
      (p) => p.status === 'refunded' && inRange(toKigaliDateKey(p.createdAt)),
    );
    const filteredExpenses = expenses.filter((e) => inRange(e.incurredDate));

    const grossRevenueRwf = paidPayments.reduce((s, p) => s + (p.amountReceivedRwf || 0), 0);
    const refundedRwf = refundedPayments.reduce((s, p) => s + (p.amountReceivedRwf || 0), 0);
    const totalExpensesRwf = filteredExpenses.reduce((s, e) => s + (e.amountRwf || 0), 0);
    const estimatedProfitRwf = grossRevenueRwf - totalExpensesRwf;

    const byMethod = new Map<PaymentMethod, number>();
    for (const p of paidPayments) {
      byMethod.set(p.paymentMethod, (byMethod.get(p.paymentMethod) ?? 0) + (p.amountReceivedRwf || 0));
    }

    const byExpenseCat = new Map<ExpenseCategory, number>();
    for (const e of filteredExpenses) {
      byExpenseCat.set(e.category, (byExpenseCat.get(e.category) ?? 0) + (e.amountRwf || 0));
    }

    // Staff earnings & commission calculation from real paid ledger records
    const ruleMap = new Map(rules.map((r) => [r.memberName.toLowerCase(), r]));
    const staffStats = new Map<string, { revenue: number; count: number; rate: number; commission: number }>();
    for (const p of paidPayments) {
      const name = p.staffName || 'Unassigned';
      const cur = staffStats.get(name) ?? { revenue: 0, count: 0, rate: 0, commission: 0 };
      const rule = ruleMap.get(name.toLowerCase());
      const rate = rule?.serviceRatePercent ?? p.commissionRatePercent ?? 0;
      const amt = p.amountReceivedRwf || 0;
      cur.revenue += amt;
      cur.count += 1;
      cur.rate = rate;
      cur.commission += Math.round((amt * rate) / 100);
      staffStats.set(name, cur);
    }

    const totalCommissionsRwf = Array.from(staffStats.values()).reduce((s, v) => s + v.commission, 0);

    return {
      paidPayments,
      filteredExpenses,
      grossRevenueRwf,
      refundedRwf,
      totalExpensesRwf,
      estimatedProfitRwf,
      totalCommissionsRwf,
      byMethod: Array.from(byMethod.entries()).sort((a, b) => b[1] - a[1]),
      byExpenseCat: Array.from(byExpenseCat.entries()).sort((a, b) => b[1] - a[1]),
      staffStats: Array.from(staffStats.entries()).sort((a, b) => b[1].revenue - a[1].revenue),
    };
  }, [bundle.payments, expenses, rules, fromDate, toDate]);

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expDesc.trim() || expAmount <= 0) {
      setError('Enter a description and positive expense amount.');
      return;
    }
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await createExpense(user, business.id, {
        category: expCategory,
        description: expDesc,
        amountRwf: expAmount,
        paymentMethod: expMethod,
        incurredDate: expDate,
      });
      setExpDesc('');
      setExpAmount(0);
      setNotice('Expense recorded.');
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save expense.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRule = async (memberId: string, memberName: string) => {
    const draft = rateDrafts[memberId] ?? { svc: 0, prod: 0 };
    setSaving(true);
    setError(null);
    try {
      await saveCommissionRule(business.id, memberId, memberName, draft.svc, draft.prod);
      setNotice(`Saved commission rate for ${memberName}.`);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save commission rule.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0b1526]">
            Finance, Expenses &amp; Commissions
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Revenue is not profit — track recorded operating expenses, commissions, and exportable reports.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="px-2.5 py-1.5 border border-slate-300 rounded-xl bg-white" />
          <span className="text-slate-400">to</span>
          <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="px-2.5 py-1.5 border border-slate-300 rounded-xl bg-white" />
          {(fromDate || toDate) && (
            <button type="button" onClick={() => { setFromDate(''); setToDate(''); }} className="text-[#006e51] font-bold hover:underline cursor-pointer">
              Reset
            </button>
          )}
        </div>
      </div>

      {error && <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800">{error}</div>}
      {notice && (
        <div className="p-3.5 rounded-xl bg-[#ecfdf5] border border-[#a7f3d0] text-xs font-semibold text-[#006e51] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* P&L KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#006e51] inline-flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5" /> Recorded Revenue
          </p>
          <p className="font-display text-2xl font-extrabold text-[#0b1526] mt-2 tabular-nums">
            {formatRwf(summary.grossRevenueRwf)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">{summary.paidPayments.length} paid record(s)</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-rose-600 inline-flex items-center gap-1.5">
            <TrendingDown className="w-3.5 h-3.5" /> Recorded Expenses
          </p>
          <p className="font-display text-2xl font-extrabold text-[#0b1526] mt-2 tabular-nums">
            {formatRwf(summary.totalExpensesRwf)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">{summary.filteredExpenses.length} expense item(s)</p>
        </div>
        <div className="bg-[#ecfdf5] border border-[#a7f3d0] rounded-2xl p-5">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#006e51]">
            Estimated Net Profit
          </p>
          <p className={`font-display text-2xl font-extrabold mt-2 tabular-nums ${summary.estimatedProfitRwf >= 0 ? 'text-[#006e51]' : 'text-rose-700'}`}>
            {formatRwf(summary.estimatedProfitRwf)}
          </p>
          <p className="text-[11px] text-[#006e51]/80 mt-1">Estimate (revenue minus expenses)</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 inline-flex items-center gap-1.5">
            <Banknote className="w-3.5 h-3.5" /> Staff Commissions
          </p>
          <p className="font-display text-2xl font-extrabold text-[#0b1526] mt-2 tabular-nums">
            {formatRwf(summary.totalCommissionsRwf)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Calculated from saved rules</p>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="inline-flex flex-wrap rounded-xl bg-slate-100 p-1 gap-1">
        {(
          [
            { id: 'pnl', label: 'P&L Summary' },
            { id: 'expenses', label: 'Expenses' },
            { id: 'commissions', label: 'Commissions' },
            { id: 'exports', label: 'CSV Exports' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer ${
              subTab === t.id ? 'bg-white text-[#0b1526] shadow-xs' : 'text-slate-600'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {subTab === 'pnl' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h2 className="font-display text-base font-extrabold text-[#0b1526]">Revenue by Payment Method</h2>
            {summary.byMethod.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">No paid transactions in this range.</p>
            ) : (
              <div className="space-y-2.5">
                {summary.byMethod.map(([method, amt]) => {
                  const pct = summary.grossRevenueRwf > 0 ? Math.round((amt / summary.grossRevenueRwf) * 100) : 0;
                  return (
                    <div key={method} className="space-y-1">
                      <div className="flex justify-between text-xs font-semibold">
                        <span>{getPaymentMethodLabel(method)}</span>
                        <span className="font-mono tabular-nums">{formatRwf(amt)} ({pct}%)</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full bg-[#006e51] rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h2 className="font-display text-base font-extrabold text-[#0b1526]">Expenses by Category</h2>
            {summary.byExpenseCat.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">No expenses recorded in this range.</p>
            ) : (
              <div className="space-y-2.5">
                {summary.byExpenseCat.map(([cat, amt]) => {
                  const pct = summary.totalExpensesRwf > 0 ? Math.round((amt / summary.totalExpensesRwf) * 100) : 0;
                  return (
                    <div key={cat} className="space-y-1">
                      <div className="flex justify-between text-xs font-semibold capitalize">
                        <span>{cat}</span>
                        <span className="font-mono tabular-nums">{formatRwf(amt)} ({pct}%)</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full bg-rose-500 rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === 'expenses' && (
        <div className="space-y-5">
          <form onSubmit={(e) => void handleAddExpense(e)} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h2 className="font-display text-sm font-extrabold text-[#0b1526]">Record Operating Expense</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <select value={expCategory} onChange={(e) => setExpCategory(e.target.value as ExpenseCategory)} className="px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white">
                {EXPENSE_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
              <input type="text" required value={expDesc} onChange={(e) => setExpDesc(e.target.value)} placeholder="Description *" className="px-3 py-2 text-xs border border-slate-300 rounded-xl" />
              <input type="number" required min={1} value={expAmount || ''} onChange={(e) => setExpAmount(Number(e.target.value) || 0)} placeholder="Amount (RWF) *" className="px-3 py-2 text-xs font-mono border border-slate-300 rounded-xl" />
              <input type="date" value={expDate} onChange={(e) => setExpDate(e.target.value)} className="px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white" />
              <select value={expMethod} onChange={(e) => setExpMethod(e.target.value as PaymentMethod)} className="px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white">
                {PAYMENT_METHOD_META.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
              </select>
            </div>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0b1526] text-white text-xs font-extrabold hover:bg-slate-800 cursor-pointer">
              <Plus className="w-3.5 h-3.5" /> Save Expense
            </button>
          </form>

          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            {summary.filteredExpenses.length === 0 ? (
              <p className="p-6 text-xs text-slate-500 text-center">No expenses recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-3 px-4 font-semibold">Date</th>
                      <th className="py-3 px-4 font-semibold">Category</th>
                      <th className="py-3 px-4 font-semibold">Description</th>
                      <th className="py-3 px-4 font-semibold">Method</th>
                      <th className="py-3 px-4 font-semibold">Amount</th>
                      <th className="py-3 px-4 text-right font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.filteredExpenses.map((exp) => (
                      <tr key={exp.id} className="border-b border-slate-100 last:border-b-0">
                        <td className="py-3 px-4 font-mono">{exp.incurredDate}</td>
                        <td className="py-3 px-4 capitalize">{exp.category}</td>
                        <td className="py-3 px-4 font-semibold text-[#0b1526]">{exp.description}</td>
                        <td className="py-3 px-4 text-slate-600">{getPaymentMethodLabel(exp.paymentMethod)}</td>
                        <td className="py-3 px-4 font-mono font-bold text-rose-600 tabular-nums">{formatRwf(exp.amountRwf)}</td>
                        <td className="py-3 px-4 text-right">
                          {canDeleteExpense && (
                            <button type="button" onClick={() => void deleteExpense(business.id, exp.id).then(() => reload())} className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer">
                              <Trash2 className="w-3.5 h-3.5" />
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
        </div>
      )}

      {subTab === 'commissions' && (
        <div className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h2 className="font-display text-sm font-extrabold text-[#0b1526]">Staff Commission Rules (%)</h2>
            <div className="space-y-2.5">
              {bundle.members.filter((m) => m.status === 'active').map((m) => {
                const d = rateDrafts[m.id] ?? { svc: 0, prod: 0 };
                return (
                  <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl border border-slate-200">
                    <div className="min-w-[140px]">
                      <p className="text-xs font-bold text-[#0b1526]">{m.name}</p>
                      <p className="text-[11px] text-slate-500 capitalize">{m.role.replace('_', ' ')}</p>
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <label className="inline-flex items-center gap-1">
                        <span className="text-slate-500">Service %</span>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={d.svc}
                          onChange={(e) => setRateDrafts((p) => ({ ...p, [m.id]: { ...d, svc: Number(e.target.value) || 0 } }))}
                          className="w-16 px-2 py-1 font-mono border border-slate-300 rounded-lg"
                        />
                      </label>
                      <label className="inline-flex items-center gap-1">
                        <span className="text-slate-500">Product %</span>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={d.prod}
                          onChange={(e) => setRateDrafts((p) => ({ ...p, [m.id]: { ...d, prod: Number(e.target.value) || 0 } }))}
                          className="w-16 px-2 py-1 font-mono border border-slate-300 rounded-lg"
                        />
                      </label>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleSaveRule(m.id, m.name)}
                        className="px-3 py-1.5 rounded-lg bg-[#006e51] text-white font-bold cursor-pointer"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="p-4 border-b border-slate-200">
              <h2 className="font-display text-sm font-extrabold text-[#0b1526]">Calculated Staff Earnings</h2>
            </div>
            {summary.staffStats.length === 0 ? (
              <p className="p-6 text-xs text-slate-500 text-center">No paid records in this range.</p>
            ) : (
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Professional</th>
                    <th className="py-3 px-4 font-semibold">Tickets</th>
                    <th className="py-3 px-4 font-semibold">Revenue</th>
                    <th className="py-3 px-4 font-semibold">Rate</th>
                    <th className="py-3 px-4 font-semibold">Commission</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.staffStats.map(([name, st]) => (
                    <tr key={name} className="border-b border-slate-100 last:border-b-0">
                      <td className="py-3 px-4 font-bold text-[#0b1526]">{name}</td>
                      <td className="py-3 px-4 font-mono tabular-nums">{st.count}</td>
                      <td className="py-3 px-4 font-mono tabular-nums">{formatRwf(st.revenue)}</td>
                      <td className="py-3 px-4 font-mono tabular-nums">{st.rate}%</td>
                      <td className="py-3 px-4 font-mono font-bold text-[#006e51] tabular-nums">{formatRwf(st.commission)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {subTab === 'exports' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            {
              title: 'Payments & Sales Ledger',
              desc: `${summary.paidPayments.length} paid records`,
              run: () =>
                exportRowsToCsv(
                  `${business.name.replace(/\s+/g, '_')}_payments.csv`,
                  ['Date', 'Code', 'Client', 'Service/Item', 'Staff', 'Method', 'Received RWF', 'Status'],
                  summary.paidPayments.map((p) => [
                    toKigaliDateKey(p.createdAt),
                    p.linkedCode,
                    p.customerName,
                    p.serviceName,
                    p.staffName,
                    p.paymentMethod,
                    p.amountReceivedRwf,
                    p.status,
                  ]),
                ),
            },
            {
              title: 'Operating Expenses',
              desc: `${summary.filteredExpenses.length} expense items`,
              run: () =>
                exportRowsToCsv(
                  `${business.name.replace(/\s+/g, '_')}_expenses.csv`,
                  ['Date', 'Category', 'Description', 'Method', 'Amount RWF', 'Recorded By'],
                  summary.filteredExpenses.map((e) => [
                    e.incurredDate,
                    e.category,
                    e.description,
                    e.paymentMethod,
                    e.amountRwf,
                    e.recordedByName,
                  ]),
                ),
            },
            {
              title: 'Staff Commissions',
              desc: `${summary.staffStats.length} professionals`,
              run: () =>
                exportRowsToCsv(
                  `${business.name.replace(/\s+/g, '_')}_commissions.csv`,
                  ['Professional', 'Tickets', 'Revenue RWF', 'Rate %', 'Commission RWF'],
                  summary.staffStats.map(([name, st]) => [name, st.count, st.revenue, st.rate, st.commission]),
                ),
            },
            {
              title: 'Appointments Report',
              desc: `${bundle.appointments.length} total bookings`,
              run: () =>
                exportRowsToCsv(
                  `${business.name.replace(/\s+/g, '_')}_appointments.csv`,
                  ['Date', 'Time', 'Code', 'Client', 'Phone', 'Service', 'Staff', 'Price RWF', 'Status'],
                  bundle.appointments.map((a) => [
                    a.scheduledDate,
                    a.scheduledTime,
                    a.bookingCode,
                    a.customerName,
                    a.customerPhone,
                    a.serviceName,
                    a.assignedStaffName,
                    a.priceRwf,
                    a.status,
                  ]),
                ),
            },
            {
              title: 'Customer Directory',
              desc: `${bundle.customers.length} customers`,
              run: () =>
                exportRowsToCsv(
                  `${business.name.replace(/\s+/g, '_')}_customers.csv`,
                  ['Name', 'Phone', 'Preferred Staff', 'Visits', 'Total Spent RWF', 'Last Visit'],
                  bundle.customers.map((c) => [
                    c.name,
                    c.phone,
                    c.preferredStaffName,
                    c.visitsCount,
                    c.totalSpentRwf,
                    c.lastVisitLabel,
                  ]),
                ),
            },
          ].map((item) => (
            <div key={item.title} className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4">
              <div>
                <p className="font-display text-sm font-extrabold text-[#0b1526]">{item.title}</p>
                <p className="text-xs text-slate-500 mt-1">{item.desc}</p>
              </div>
              <button
                type="button"
                onClick={item.run}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#ecfdf5] border border-[#a7f3d0] text-[#006e51] text-xs font-extrabold hover:bg-emerald-100 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Download CSV
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
