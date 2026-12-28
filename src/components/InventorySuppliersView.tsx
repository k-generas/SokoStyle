import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Package,
  Plus,
  Truck,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { formatRwf } from '../data/templates';
import {
  createSupplier,
  loadStockMovements,
  loadSuppliers,
  recordStockAdjustment,
  updateSupplierStatus,
} from '../lib/commerceService';
import { loadProducts } from '../lib/firestoreService';
import type {
  BusinessRecord,
  ProductRecord,
  StockMovementRecord,
  StockMovementType,
  SupplierRecord,
} from '../types/sokostyle';

interface InventorySuppliersViewProps {
  user: User;
  business: BusinessRecord;
  onRefresh: () => Promise<void>;
}

export function InventorySuppliersView({
  user,
  business,
  onRefresh,
}: InventorySuppliersViewProps) {
  const [subTab, setSubTab] = useState<'stock' | 'movements' | 'suppliers'>('stock');
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [movements, setMovements] = useState<StockMovementRecord[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Adjustment state
  const [adjProductId, setAdjProductId] = useState('');
  const [adjType, setAdjType] = useState<StockMovementType>('in');
  const [adjQty, setAdjQty] = useState(1);
  const [adjSupplier, setAdjSupplier] = useState('');
  const [adjNote, setAdjNote] = useState('');

  // Supplier form state
  const [supName, setSupName] = useState('');
  const [supContact, setSupContact] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supEmail, setSupEmail] = useState('');
  const [supCategory, setSupCategory] = useState('Hair care');
  const [supNotes, setSupNotes] = useState('');

  const reload = async () => {
    setLoading(true);
    try {
      const [prods, movs, sups] = await Promise.all([
        loadProducts(business.id).catch(() => []),
        loadStockMovements(business.id).catch(() => []),
        loadSuppliers(business.id).catch(() => []),
      ]);
      const active = prods.filter((p) => p.status === 'active');
      setProducts(active);
      setMovements(movs);
      setSuppliers(sups);
      if (!adjProductId && active[0]) setAdjProductId(active[0].id);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void reload();
  }, [business.id]);

  const metrics = useMemo(() => {
    const totalUnits = products.reduce((sum, p) => sum + p.stockQty, 0);
    const totalValueRwf = products.reduce((sum, p) => sum + p.priceRwf * p.stockQty, 0);
    const lowStock = products.filter((p) => p.stockQty <= 3);
    return { totalUnits, totalValueRwf, lowStock };
  }, [products]);

  const handleAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    const product = products.find((p) => p.id === adjProductId);
    if (!product) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const nextQty = await recordStockAdjustment(user, business.id, product, {
        type: adjType,
        qtyChange: adjQty,
        supplierName: adjSupplier,
        note: adjNote,
      });
      setNotice(`Updated "${product.name}" stock → ${nextQty} units (synced with online shop & POS).`);
      setAdjQty(1);
      setAdjNote('');
      await reload();
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to adjust stock.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supName.trim() || !supPhone.trim()) {
      setError('Supplier name and phone number are required.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await createSupplier(business.id, {
        name: supName,
        contactName: supContact,
        phone: supPhone,
        email: supEmail,
        category: supCategory,
        notes: supNotes,
      });
      setSupName('');
      setSupContact('');
      setSupPhone('');
      setSupEmail('');
      setSupNotes('');
      setNotice('Supplier added.');
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add supplier.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0b1526]">
          Inventory &amp; Suppliers
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Shared real-time stock used by both your physical shop POS and your public online storefront.
        </p>
      </div>

      {error && <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800">{error}</div>}
      {notice && (
        <div className="p-3.5 rounded-xl bg-[#ecfdf5] border border-[#a7f3d0] text-xs font-semibold text-[#006e51] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Total Units in Stock</p>
          <p className="font-display text-3xl font-extrabold text-[#0b1526] mt-2 tabular-nums">{metrics.totalUnits}</p>
          <p className="text-xs text-slate-500 mt-1">Across {products.length} active products</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#006e51]">Retail Inventory Value</p>
          <p className="font-display text-2xl font-extrabold text-[#006e51] mt-2 tabular-nums">{formatRwf(metrics.totalValueRwf)}</p>
          <p className="text-xs text-slate-500 mt-1">Based on current selling prices</p>
        </div>
        <div className={`border rounded-2xl p-5 ${metrics.lowStock.length > 0 ? 'bg-rose-50/60 border-rose-200' : 'bg-white border-slate-200'}`}>
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 inline-flex items-center gap-1.5">
            <AlertTriangle className={`w-3.5 h-3.5 ${metrics.lowStock.length > 0 ? 'text-rose-600' : 'text-slate-400'}`} />
            Low-Stock Alerts
          </p>
          <p className="font-display text-3xl font-extrabold text-[#0b1526] mt-2 tabular-nums">{metrics.lowStock.length}</p>
          <p className="text-xs text-slate-600 mt-1">Items with ≤ 3 units left</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="inline-flex rounded-xl bg-slate-100 p-1">
        {(
          [
            { id: 'stock', label: 'Stock Levels' },
            { id: 'movements', label: `History (${movements.length})` },
            { id: 'suppliers', label: `Suppliers (${suppliers.filter((s) => s.status === 'active').length})` },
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

      {subTab === 'stock' && (
        <div className="space-y-5">
          {/* Quick Stock Adjustment Form */}
          <form onSubmit={(e) => void handleAdjust(e)} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h2 className="font-display text-sm font-extrabold text-[#0b1526]">Record Stock Adjustment</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <select
                value={adjProductId}
                onChange={(e) => setAdjProductId(e.target.value)}
                className="px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white"
              >
                {products.length === 0 && <option value="">No products yet</option>}
                {products.map((p) => (
                  <option key={p.id} value={p.id}>{p.name} ({p.stockQty})</option>
                ))}
              </select>
              <select
                value={adjType}
                onChange={(e) => setAdjType(e.target.value as StockMovementType)}
                className="px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white"
              >
                <option value="in">Restock (IN +)</option>
                <option value="damaged">Damaged / Lost (-)</option>
                <option value="adjustment">Manual Adjustment (+/-)</option>
              </select>
              <input
                type="number"
                value={adjQty}
                onChange={(e) => setAdjQty(Number(e.target.value) || 0)}
                placeholder="Quantity"
                className="px-3 py-2 text-xs font-mono border border-slate-300 rounded-xl"
              />
              <input
                type="text"
                value={adjSupplier}
                onChange={(e) => setAdjSupplier(e.target.value)}
                placeholder="Supplier (optional)"
                list="sup-list"
                className="px-3 py-2 text-xs border border-slate-300 rounded-xl"
              />
              <datalist id="sup-list">
                {suppliers.filter((s) => s.status === 'active').map((s) => (
                  <option key={s.id} value={s.name} />
                ))}
              </datalist>
              <button
                type="submit"
                disabled={saving || products.length === 0}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#006e51] text-white text-xs font-extrabold hover:bg-[#005a42] disabled:opacity-45 cursor-pointer"
              >
                <Package className="w-3.5 h-3.5" />
                Save Stock
              </button>
            </div>
            <input
              type="text"
              value={adjNote}
              onChange={(e) => setAdjNote(e.target.value)}
              placeholder="Note (e.g. Delivery invoice #, damaged bottle...)"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
            />
          </form>

          {/* Product Stock Table */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            {loading ? (
              <p className="p-6 text-xs text-slate-500 text-center">Loading stock…</p>
            ) : products.length === 0 ? (
              <p className="p-6 text-xs text-slate-500 text-center">Add retail products first under Products &amp; Stock.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-3 px-4 font-semibold">Product</th>
                      <th className="py-3 px-4 font-semibold">Category</th>
                      <th className="py-3 px-4 font-semibold">Unit Price</th>
                      <th className="py-3 px-4 font-semibold">Stock Qty</th>
                      <th className="py-3 px-4 font-semibold">Value</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((p) => (
                      <tr key={p.id} className="border-b border-slate-100 last:border-b-0">
                        <td className="py-3 px-4 font-bold text-[#0b1526]">{p.name}</td>
                        <td className="py-3 px-4 text-slate-600">{p.category}</td>
                        <td className="py-3 px-4 font-mono tabular-nums">{formatRwf(p.priceRwf)}</td>
                        <td className="py-3 px-4 font-mono font-bold tabular-nums">{p.stockQty}</td>
                        <td className="py-3 px-4 font-mono tabular-nums text-[#006e51]">{formatRwf(p.priceRwf * p.stockQty)}</td>
                        <td className="py-3 px-4">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${p.stockQty === 0 ? 'bg-rose-100 text-rose-800' : p.stockQty <= 3 ? 'bg-amber-50 text-amber-800' : 'bg-[#ecfdf5] text-[#006e51]'}`}>
                            {p.stockQty === 0 ? 'Out of stock' : p.stockQty <= 3 ? 'Low stock' : 'In stock'}
                          </span>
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

      {subTab === 'movements' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          {movements.length === 0 ? (
            <p className="p-6 text-xs text-slate-500 text-center">No stock movements recorded yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {movements.map((m) => (
                <li key={m.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${m.qtyDelta >= 0 ? 'bg-[#ecfdf5] text-[#006e51]' : 'bg-rose-50 text-rose-600'}`}>
                      {m.qtyDelta >= 0 ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#0b1526] truncate">
                        {m.productName} <span className="uppercase text-[10px] text-slate-400">· {m.type}</span>
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {m.recordedByName}{m.supplierName ? ` · ${m.supplierName}` : ''}{m.note ? ` · ${m.note}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className={`font-mono text-xs font-extrabold tabular-nums ${m.qtyDelta >= 0 ? 'text-[#006e51]' : 'text-rose-600'}`}>
                      {m.qtyDelta >= 0 ? `+${m.qtyDelta}` : m.qtyDelta}
                    </p>
                    <p className="text-[10px] text-slate-400 tabular-nums">Bal: {m.resultingQty}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {subTab === 'suppliers' && (
        <div className="space-y-5">
          <form onSubmit={(e) => void handleAddSupplier(e)} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h2 className="font-display text-sm font-extrabold text-[#0b1526] inline-flex items-center gap-2">
              <Truck className="w-4 h-4 text-[#006e51]" />
              Add Supplier
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <input type="text" required value={supName} onChange={(e) => setSupName(e.target.value)} placeholder="Company name *" className="px-3 py-2 text-xs border border-slate-300 rounded-xl" />
              <input type="text" value={supContact} onChange={(e) => setSupContact(e.target.value)} placeholder="Contact person" className="px-3 py-2 text-xs border border-slate-300 rounded-xl" />
              <input type="tel" required value={supPhone} onChange={(e) => setSupPhone(e.target.value)} placeholder="Phone / WhatsApp *" className="px-3 py-2 text-xs font-mono border border-slate-300 rounded-xl" />
              <input type="email" value={supEmail} onChange={(e) => setSupEmail(e.target.value)} placeholder="Email (optional)" className="px-3 py-2 text-xs border border-slate-300 rounded-xl" />
              <input type="text" value={supCategory} onChange={(e) => setSupCategory(e.target.value)} placeholder="Category (e.g. Hair care)" className="px-3 py-2 text-xs border border-slate-300 rounded-xl" />
              <button type="submit" disabled={saving} className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#0b1526] text-white text-xs font-extrabold hover:bg-slate-800 cursor-pointer">
                <Plus className="w-3.5 h-3.5" />
                Save Supplier
              </button>
            </div>
            <input type="text" value={supNotes} onChange={(e) => setSupNotes(e.target.value)} placeholder="Notes (delivery days, terms...)" className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl" />
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {suppliers.filter((s) => s.status === 'active').length === 0 ? (
              <p className="text-xs text-slate-500 col-span-full py-6 text-center">No active suppliers yet.</p>
            ) : (
              suppliers.filter((s) => s.status === 'active').map((sup) => (
                <div key={sup.id} className="bg-white border border-slate-200 rounded-2xl p-4 flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <p className="text-sm font-extrabold text-[#0b1526] truncate">{sup.name}</p>
                    <p className="text-xs text-slate-600">{sup.category}{sup.contactName ? ` · ${sup.contactName}` : ''}</p>
                    <p className="text-xs font-mono text-[#006e51]">{sup.phone}</p>
                    {sup.notes && <p className="text-[11px] text-slate-500">{sup.notes}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => void updateSupplierStatus(business.id, sup.id, 'archived').then(() => reload())}
                    className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-rose-600 cursor-pointer"
                    title="Archive supplier"
                  >
                    <Archive className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
