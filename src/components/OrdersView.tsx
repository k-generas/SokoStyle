import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  MessageCircle,
  Package,
  RefreshCw,
  ShoppingBag,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { formatCurrencyAmount } from '../lib/countriesConfig';
import { buildWhatsAppUrl } from '../lib/integrations';
import { loadBusinessBundle, loadProductOrders, updateProductOrderStatus } from '../lib/firestoreService';
import { syncPublicBusiness } from '../lib/platformService';
import type { BusinessRecord, OrderStatus, ProductOrderRecord } from '../types/sokostyle';

interface OrdersViewProps {
  user: User;
  business: BusinessRecord;
}

const ORDER_STATUS_META: Record<OrderStatus, { label: string; cls: string }> = {
  pending: { label: 'Pending', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  confirmed: { label: 'Confirmed', cls: 'bg-blue-50 text-blue-800 border-blue-200' },
  ready: { label: 'Ready', cls: 'bg-indigo-50 text-indigo-800 border-indigo-200' },
  completed: { label: 'Completed', cls: 'bg-[#ecfdf5] text-[#006e51] border-[#a7f3d0]' },
  cancelled: { label: 'Cancelled', cls: 'bg-slate-100 text-slate-600 border-slate-200' },
};

const NEXT_STATUSES: Record<OrderStatus, OrderStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['ready', 'completed', 'cancelled'],
  ready: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
};

export function OrdersView({ user, business }: OrdersViewProps) {
  const [orders, setOrders] = useState<ProductOrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | OrderStatus>('all');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const refresh = async () => {
    setLoading(true);
    setError(null);
    try {
      setOrders(await loadProductOrders(business.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load orders.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, [business.id]);

  const handleStatusChange = async (order: ProductOrderRecord, nextStatus: OrderStatus) => {
    setBusyId(order.id);
    setError(null);
    try {
      const res = await updateProductOrderStatus(user, business.id, order, nextStatus);
      if (res.deductedItems > 0 && business.status === 'active') {
        void loadBusinessBundle(business.id)
          .then((b) => syncPublicBusiness(business, b.branches, b.services, b.members))
          .catch(() => {});
      }
      const stockNote =
        res.deductedItems > 0
          ? ` Automatically deducted ${res.deductedItems} unit${res.deductedItems === 1 ? '' : 's'} from product stock.`
          : '';
      setNotice(`Order ${order.orderCode} updated to ${ORDER_STATUS_META[nextStatus].label}.${stockNote}`);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update order.');
    } finally {
      setBusyId(null);
    }
  };

  const filtered = filter === 'all' ? orders : orders.filter((o) => o.status === filter);
  const pendingCount = orders.filter((o) => o.status === 'pending').length;
  const completedRevenue = orders
    .filter((o) => o.status === 'completed' || o.status === 'confirmed' || o.status === 'ready')
    .reduce((sum, o) => sum + (o.subtotalRwf || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#006e51]">
            Retail Shop → Customer Orders
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0b1526] mt-0.5">
            Product Orders
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Orders placed from your public <span className="font-mono text-xs">/products</span> shop appear here in real time so you can confirm stock, payment, and pickup or delivery.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refresh()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-[#0b1526] hover:bg-slate-50 cursor-pointer self-start"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-[11px] font-bold uppercase text-slate-500">Total orders</p>
          <p className="font-display text-2xl font-extrabold text-[#0b1526] mt-1 tabular-nums">{orders.length}</p>
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4">
          <p className="text-[11px] font-bold uppercase text-amber-800">Needs confirmation</p>
          <p className="font-display text-2xl font-extrabold text-amber-900 mt-1 tabular-nums">{pendingCount}</p>
        </div>
        <div className="bg-[#ecfdf5] border border-[#a7f3d0] rounded-2xl p-4 col-span-2 sm:col-span-1">
          <p className="text-[11px] font-bold uppercase text-[#006e51]">Active order value</p>
          <p className="font-display text-2xl font-extrabold text-[#006e51] mt-1 tabular-nums">{formatCurrencyAmount(completedRevenue, business.currency)}</p>
        </div>
      </div>

      {error && <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900">{error}</div>}
      {notice && (
        <div className="p-3.5 rounded-xl bg-[#ecfdf5] border border-[#a7f3d0] text-xs text-[#006e51] flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <CheckCircle2 className="w-4 h-4" />
            {notice}
          </span>
          <button type="button" onClick={() => setNotice(null)} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-1.5">
        {(['all', 'pending', 'confirmed', 'ready', 'completed', 'cancelled'] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setFilter(s)}
            className={`px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer ${
              filter === s
                ? 'bg-[#0b1526] text-white border-[#0b1526]'
                : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'
            }`}
          >
            {s === 'all' ? 'All orders' : ORDER_STATUS_META[s].label}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-sm text-slate-500 py-10 text-center">Loading orders...</p>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-10 text-center space-y-2">
          <ShoppingBag className="w-7 h-7 text-slate-400 mx-auto" />
          <p className="text-sm font-bold text-slate-800">No product orders yet</p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Add retail products in Services &amp; Products, then share your <span className="font-mono">/products</span> link so customers can place orders directly into this dashboard.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((ord) => {
            const meta = ORDER_STATUS_META[ord.status];
            const waUrl = buildWhatsAppUrl(
              ord.customerPhone,
              `Hello ${ord.customerName}, regarding your ${business.name} order ${ord.orderCode} (${formatCurrencyAmount(ord.subtotalRwf, business.currency)}): status is now ${meta.label}.`,
            );
            return (
              <div key={ord.id} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-extrabold text-[#0b1526]">
                        {ord.orderCode}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${meta.cls}`}>
                        {meta.label}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-semibold text-slate-700 capitalize">
                        <Package className="w-3 h-3" /> {ord.fulfillmentType}
                      </span>
                    </div>
                    <p className="text-sm font-extrabold text-[#0b1526] mt-1">
                      {ord.customerName}
                      {ord.customerPhone && (
                        <span className="text-xs font-mono font-normal text-slate-500 ml-2">
                          {ord.customerPhone}
                        </span>
                      )}
                    </p>
                    {ord.deliveryAddress && (
                      <p className="text-xs text-slate-600 mt-0.5">Delivery: {ord.deliveryAddress}</p>
                    )}
                    {ord.notes && (
                      <p className="text-xs text-slate-500 mt-0.5 italic">Note: {ord.notes}</p>
                    )}
                  </div>
                  <div className="sm:text-right shrink-0">
                    <p className="font-display text-lg font-extrabold text-[#006e51] tabular-nums">
                      {formatCurrencyAmount(ord.subtotalRwf, business.currency)}
                    </p>
                    <p className="text-[11px] text-slate-500 capitalize">
                      {ord.paymentMethod.replace('_', ' ')}
                    </p>
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-3 space-y-1">
                  {ord.items.map((it, i) => (
                    <div key={`${it.productId}-${i}`} className="flex items-center justify-between text-xs text-slate-700">
                      <span>{it.qty}× {it.name}</span>
                      <span className="font-mono font-semibold tabular-nums">{formatCurrencyAmount(it.lineTotalRwf, business.currency)}</span>
                    </div>
                  ))}
                </div>

                <div className="border-t border-slate-100 pt-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {NEXT_STATUSES[ord.status].map((next) => (
                      <button
                        key={next}
                        type="button"
                        disabled={busyId === ord.id}
                        onClick={() => void handleStatusChange(ord, next)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-45 ${
                          next === 'cancelled'
                            ? 'bg-slate-100 text-slate-700 hover:bg-red-50 hover:text-red-700'
                            : 'bg-[#006e51] text-white hover:bg-[#005a42]'
                        }`}
                      >
                        Mark {ORDER_STATUS_META[next].label}
                      </button>
                    ))}
                  </div>
                  {waUrl && (
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#ecfdf5] border border-[#a7f3d0] text-xs font-bold text-[#006e51]"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Message on WhatsApp
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
