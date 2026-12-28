import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Minus,
  Plus,
  Printer,
  Receipt,
  RotateCcw,
  Scissors,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { formatRwf, PAYMENT_METHOD_META } from '../data/templates';
import { createPosSale, loadPosSales, refundPosSale } from '../lib/commerceService';
import { loadProducts } from '../lib/firestoreService';
import type {
  BranchRecord,
  BusinessRecord,
  BusinessRole,
  MemberRecord,
  PaymentMethod,
  PosSaleItem,
  PosSaleRecord,
  ProductRecord,
  ServiceRecord,
} from '../types/sokostyle';

interface PosSalesViewProps {
  user: User;
  business: BusinessRecord;
  activeRole: BusinessRole;
  branches: BranchRecord[];
  services: ServiceRecord[];
  members: MemberRecord[];
  onRefresh: () => Promise<void>;
}

const PAYMENT_OPTIONS: PaymentMethod[] = [
  'cash',
  'mtn_momo',
  'airtel_money',
  'card',
  'bank_transfer',
];

function getPaymentMethodLabel(method: PaymentMethod): string {
  return PAYMENT_METHOD_META.find((m) => m.id === method)?.label ?? method;
}

export function PosSalesView({
  user,
  business,
  activeRole,
  branches,
  services,
  members,
  onRefresh,
}: PosSalesViewProps) {
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [sales, setSales] = useState<PosSaleRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [catalogTab, setCatalogTab] = useState<'services' | 'products'>('services');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<PosSaleItem[]>([]);
  const [branchId, setBranchId] = useState(branches[0]?.id ?? '');
  const [staffName, setStaffName] = useState(members[0]?.name ?? user.displayName ?? 'Owner');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [discountRwf, setDiscountRwf] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [notes, setNotes] = useState('');
  const [receiptSale, setReceiptSale] = useState<PosSaleRecord | null>(null);

  const canRefund =
    activeRole === 'owner' ||
    activeRole === 'business_manager' ||
    activeRole === 'branch_manager' ||
    activeRole === 'accountant';

  const reload = async () => {
    setLoading(true);
    try {
      const [prods, saleRows] = await Promise.all([
        loadProducts(business.id).catch(() => []),
        loadPosSales(business.id).catch(() => []),
      ]);
      setProducts(prods.filter((p) => p.status === 'active'));
      setSales(saleRows);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void reload();
  }, [business.id]);

  const activeServices = useMemo(
    () => services.filter((s) => s.status === 'active'),
    [services],
  );

  const filteredServices = useMemo(
    () =>
      activeServices.filter((s) =>
        s.name.toLowerCase().includes(search.trim().toLowerCase()),
      ),
    [activeServices, search],
  );

  const filteredProducts = useMemo(
    () =>
      products.filter((p) =>
        p.name.toLowerCase().includes(search.trim().toLowerCase()),
      ),
    [products, search],
  );

  const addItem = (item: Omit<PosSaleItem, 'qty'>) => {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.kind === item.kind && i.refId === item.refId);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + 1 };
        return next;
      }
      return [...prev, { ...item, qty: 1 }];
    });
  };

  const updateQty = (idx: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((it, i) => (i === idx ? { ...it, qty: it.qty + delta } : it))
        .filter((it) => it.qty > 0),
    );
  };

  const subtotalRwf = cart.reduce((sum, i) => sum + i.unitPriceRwf * i.qty, 0);
  const safeDiscount = Math.max(0, Math.min(subtotalRwf, Math.round(discountRwf || 0)));
  const totalRwf = Math.max(0, subtotalRwf - safeDiscount);

  const handleCheckout = async () => {
    if (cart.length === 0) {
      setError('Add at least one service or product to the sale.');
      return;
    }
    const branch = branches.find((b) => b.id === branchId) ?? branches[0];
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await createPosSale(user, business.id, {
        branchId: branch?.id ?? 'main',
        branchName: branch?.name ?? business.name,
        customerName: customerName.trim() || 'Walk-in Client',
        customerPhone: customerPhone.trim(),
        staffName: staffName.trim() || user.displayName || 'Staff',
        items: cart,
        discountRwf: safeDiscount,
        paymentMethod,
        notes,
        productsSnapshot: products,
      });
      setNotice(`Sale ${res.receiptCode} recorded (${formatRwf(res.totalRwf)}). Inventory & ledger updated.`);
      setCart([]);
      setDiscountRwf(0);
      setCustomerName('');
      setCustomerPhone('');
      setNotes('');
      await reload();
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete sale.');
    } finally {
      setSaving(false);
    }
  };

  const handleRefund = async (sale: PosSaleRecord) => {
    setSaving(true);
    setError(null);
    try {
      await refundPosSale(business.id, sale);
      setNotice(`Receipt ${sale.receiptCode} marked refunded in POS & ledger.`);
      await reload();
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to refund sale.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0b1526]">
            POS &amp; In-Person Sales
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Combine services &amp; retail products in one receipt. Completed sales automatically update your ledger and shared product stock.
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800">
          {error}
        </div>
      )}
      {notice && (
        <div className="p-3.5 rounded-xl bg-[#ecfdf5] border border-[#a7f3d0] text-xs font-semibold text-[#006e51] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* POS Register */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Catalog */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setCatalogTab('services')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  catalogTab === 'services' ? 'bg-white text-[#0b1526] shadow-xs' : 'text-slate-600'
                }`}
              >
                <Scissors className="w-3.5 h-3.5" />
                Services ({activeServices.length})
              </button>
              <button
                type="button"
                onClick={() => setCatalogTab('products')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  catalogTab === 'products' ? 'bg-white text-[#0b1526] shadow-xs' : 'text-slate-600'
                }`}
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                Products ({products.length})
              </button>
            </div>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search items…"
              className="px-3 py-1.5 text-xs border border-slate-300 rounded-xl w-full sm:w-52"
            />
          </div>

          {loading ? (
            <p className="text-xs text-slate-500 py-8 text-center">Loading catalogue…</p>
          ) : catalogTab === 'services' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[420px] overflow-y-auto pr-1">
              {filteredServices.length === 0 ? (
                <p className="text-xs text-slate-500 col-span-full py-6 text-center">No matching services.</p>
              ) : (
                filteredServices.map((svc) => (
                  <button
                    key={svc.id}
                    type="button"
                    onClick={() =>
                      addItem({
                        kind: 'service',
                        refId: svc.id,
                        name: svc.name,
                        unitPriceRwf: svc.priceRwf,
                      })
                    }
                    className="p-3 rounded-xl border border-slate-200 hover:border-[#006e51] hover:bg-[#ecfdf5]/30 text-left flex items-center justify-between gap-2 cursor-pointer transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#0b1526] truncate">{svc.name}</p>
                      <p className="text-[11px] text-slate-500">{svc.durationMinutes} min · {svc.category}</p>
                    </div>
                    <span className="text-xs font-extrabold text-[#006e51] tabular-nums shrink-0">
                      {formatRwf(svc.priceRwf)}
                    </span>
                  </button>
                ))
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[420px] overflow-y-auto pr-1">
              {filteredProducts.length === 0 ? (
                <p className="text-xs text-slate-500 col-span-full py-6 text-center">
                  No active retail products. Add them under Products &amp; Stock.
                </p>
              ) : (
                filteredProducts.map((prod) => (
                  <button
                    key={prod.id}
                    type="button"
                    disabled={prod.stockQty <= 0}
                    onClick={() =>
                      addItem({
                        kind: 'product',
                        refId: prod.id,
                        name: prod.name,
                        unitPriceRwf: prod.priceRwf,
                      })
                    }
                    className="p-3 rounded-xl border border-slate-200 hover:border-[#006e51] hover:bg-[#ecfdf5]/30 text-left flex items-center justify-between gap-2 disabled:opacity-45 cursor-pointer transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#0b1526] truncate">{prod.name}</p>
                      <p className={`text-[11px] ${prod.stockQty <= 3 ? 'text-rose-600 font-bold' : 'text-slate-500'}`}>
                        {prod.stockQty} in stock
                      </p>
                    </div>
                    <span className="text-xs font-extrabold text-[#006e51] tabular-nums shrink-0">
                      {formatRwf(prod.priceRwf)}
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        {/* Cart & Checkout */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-extrabold text-[#0b1526]">
                Current Sale ({cart.reduce((s, i) => s + i.qty, 0)})
              </h2>
              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCart([])}
                  className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>

            {cart.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-400">
                Tap any service or product on the left to build a receipt.
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 max-h-52 overflow-y-auto">
                {cart.map((item, idx) => (
                  <li key={`${item.kind}-${item.refId}`} className="py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#0b1526] truncate">{item.name}</p>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        {formatRwf(item.unitPriceRwf)} · {item.kind}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => updateQty(idx, -1)}
                        className="w-6 h-6 rounded-lg bg-slate-100 flex items-center justify-center cursor-pointer"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="font-mono text-xs font-bold w-5 text-center">{item.qty}</span>
                      <button
                        type="button"
                        onClick={() => updateQty(idx, 1)}
                        className="w-6 h-6 rounded-lg bg-slate-100 flex items-center justify-center cursor-pointer"
                        aria-label="Increase quantity"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setCart((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                        aria-label="Remove item"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100">
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Client name (optional)"
                className="px-3 py-2 text-xs border border-slate-300 rounded-xl"
              />
              <input
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="Phone (optional)"
                className="px-3 py-2 text-xs font-mono border border-slate-300 rounded-xl"
              />
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
              <select
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
                className="px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white"
              >
                {members.filter((m) => m.status === 'active').map((m) => (
                  <option key={m.id} value={m.name}>{m.name}</option>
                ))}
                {members.length === 0 && <option value={user.displayName ?? 'Owner'}>{user.displayName ?? 'Owner'}</option>}
              </select>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white"
              >
                {PAYMENT_OPTIONS.map((m) => (
                  <option key={m} value={m}>{getPaymentMethodLabel(m)}</option>
                ))}
              </select>
              <input
                type="number"
                min={0}
                value={discountRwf || ''}
                onChange={(e) => setDiscountRwf(Math.max(0, Number(e.target.value) || 0))}
                placeholder="Discount (RWF)"
                className="px-3 py-2 text-xs font-mono border border-slate-300 rounded-xl"
              />
            </div>
            <input
              type="text"
              maxLength={200}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Receipt note (optional)"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
            />
          </div>

          <div className="pt-3 border-t border-slate-200 space-y-2.5">
            <div className="flex justify-between text-xs text-slate-500">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums">{formatRwf(subtotalRwf)}</span>
            </div>
            {safeDiscount > 0 && (
              <div className="flex justify-between text-xs text-amber-700">
                <span>Discount</span>
                <span className="font-mono tabular-nums">-{formatRwf(safeDiscount)}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-extrabold text-[#0b1526]">
              <span>Total</span>
              <span className="font-display text-[#006e51] tabular-nums">{formatRwf(totalRwf)}</span>
            </div>
            <button
              type="button"
              disabled={saving || cart.length === 0}
              onClick={() => void handleCheckout()}
              className="w-full py-3 rounded-xl bg-[#006e51] hover:bg-[#005a42] disabled:opacity-45 text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Receipt className="w-4 h-4" />
              {saving ? 'Recording…' : `Complete Sale · ${formatRwf(totalRwf)}`}
            </button>
          </div>
        </div>
      </div>

      {/* Sales History */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex items-center justify-between">
          <h2 className="font-display text-base font-extrabold text-[#0b1526]">
            Recent POS Receipts ({sales.length})
          </h2>
        </div>
        {sales.length === 0 ? (
          <p className="p-6 text-xs text-slate-500 text-center">No POS sales recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-3 px-4 font-semibold">Receipt</th>
                  <th className="py-3 px-4 font-semibold">Client</th>
                  <th className="py-3 px-4 font-semibold">Items</th>
                  <th className="py-3 px-4 font-semibold">Method</th>
                  <th className="py-3 px-4 font-semibold">Total</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {sales.map((sale) => (
                  <tr key={sale.id} className="border-b border-slate-100 last:border-b-0">
                    <td className="py-3 px-4 font-mono font-bold text-[#0b1526]">{sale.receiptCode}</td>
                    <td className="py-3 px-4 text-slate-700">
                      <p className="font-semibold">{sale.customerName}</p>
                      <p className="text-[11px] text-slate-400">{sale.staffName}</p>
                    </td>
                    <td className="py-3 px-4 text-slate-600 max-w-[200px] truncate">
                      {sale.items.map((i) => (i.qty > 1 ? `${i.name} ×${i.qty}` : i.name)).join(', ')}
                    </td>
                    <td className="py-3 px-4 text-slate-600">{getPaymentMethodLabel(sale.paymentMethod)}</td>
                    <td className="py-3 px-4 font-mono font-bold text-[#006e51] tabular-nums">
                      {formatRwf(sale.totalRwf)}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          sale.status === 'refunded'
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-[#ecfdf5] text-[#006e51]'
                        }`}
                      >
                        {sale.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                      <button
                        type="button"
                        onClick={() => setReceiptSale(sale)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold hover:bg-slate-200 cursor-pointer"
                      >
                        <Printer className="w-3 h-3" />
                        Receipt
                      </button>
                      {canRefund && sale.status === 'completed' && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void handleRefund(sale)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-bold hover:bg-rose-100 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Refund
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

      {/* Printable Receipt Modal */}
      {receiptSale && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-display text-lg font-extrabold text-[#0b1526]">{business.name}</p>
                <p className="text-xs text-slate-500">{receiptSale.branchName}</p>
              </div>
              <button type="button" onClick={() => setReceiptSale(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="border-y border-dashed border-slate-300 py-3 text-xs space-y-1">
              <div className="flex justify-between"><span className="text-slate-500">Receipt</span><span className="font-mono font-bold">{receiptSale.receiptCode}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Client</span><span>{receiptSale.customerName}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Served by</span><span>{receiptSale.staffName}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Payment</span><span>{getPaymentMethodLabel(receiptSale.paymentMethod)}</span></div>
            </div>
            <ul className="space-y-1.5 text-xs">
              {receiptSale.items.map((item, idx) => (
                <li key={idx} className="flex justify-between gap-2">
                  <span>{item.name} ×{item.qty}</span>
                  <span className="font-mono tabular-nums">{formatRwf(item.unitPriceRwf * item.qty)}</span>
                </li>
              ))}
            </ul>
            <div className="border-t border-slate-200 pt-3 space-y-1 text-xs">
              <div className="flex justify-between text-slate-500"><span>Subtotal</span><span className="font-mono">{formatRwf(receiptSale.subtotalRwf)}</span></div>
              {receiptSale.discountRwf > 0 && (
                <div className="flex justify-between text-amber-700"><span>Discount</span><span className="font-mono">-{formatRwf(receiptSale.discountRwf)}</span></div>
              )}
              <div className="flex justify-between text-sm font-extrabold text-[#0b1526]">
                <span>Total Paid</span>
                <span className="font-display text-[#006e51]">{formatRwf(receiptSale.totalRwf)}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="w-full py-2.5 rounded-xl bg-[#0b1526] text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Print Receipt
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
