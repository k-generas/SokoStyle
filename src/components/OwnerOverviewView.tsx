import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  LayoutTemplate,
  LifeBuoy,
  Package,
  Plus,
  QrCode,
  Scissors,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Store,
  Tag,
  Ticket,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { formatRwf, getTemplateById } from '../data/templates';
import { resolveEffectiveConfig } from '../lib/configEngine';
import { getKigaliTodayKey, toKigaliDateKey } from '../lib/dateUtils';
import { loadProductOrders, loadProducts } from '../lib/firestoreService';
import { toBusinessSlug } from '../lib/platformService';
import type { BusinessBundle } from '../lib/firestoreService';
import type {
  BusinessCategory,
  BusinessRecord,
  BusinessRole,
  ProductOrderRecord,
  ProductRecord,
} from '../types/sokostyle';

export type OverviewTargetTab =
  | 'my_chair'
  | 'queue'
  | 'bookings'
  | 'pos'
  | 'inventory'
  | 'payments'
  | 'finance'
  | 'customers'
  | 'closing'
  | 'services'
  | 'products'
  | 'orders'
  | 'gallery'
  | 'website'
  | 'storefront_settings'
  | 'branches'
  | 'offers'
  | 'analytics'
  | 'seo'
  | 'team'
  | 'operations'
  | 'onboarding'
  | 'audit'
  | 'billing'
  | 'support';

type WidgetKey =
  | 'kpis'
  | 'quick_actions'
  | 'reminders'
  | 'recent_activity'
  | 'branch_matrix';

const DEFAULT_WIDGETS: Record<WidgetKey, boolean> = {
  kpis: true,
  quick_actions: true,
  reminders: true,
  recent_activity: true,
  branch_matrix: true,
};

const WIDGET_LABELS: Array<{ key: WidgetKey; label: string }> = [
  { key: 'kpis', label: 'Live KPI cards' },
  { key: 'quick_actions', label: 'Quick actions' },
  { key: 'reminders', label: 'Alerts & reminders' },
  { key: 'recent_activity', label: 'Recent activity' },
  { key: 'branch_matrix', label: 'Branch matrix' },
];

const CATEGORY_FOCUS: Record<
  BusinessCategory,
  { label: string; summary: string; primaryTabs: Array<{ tab: OverviewTargetTab; label: string }> }
> = {
  barbershop: {
    label: 'Barbershop focus',
    summary: 'Prioritizing live walk-in queue, barbers, fast services, and payments.',
    primaryTabs: [
      { tab: 'queue', label: 'Walk-in Queue' },
      { tab: 'team', label: 'Barbers' },
      { tab: 'services', label: 'Services' },
      { tab: 'payments', label: 'Payments' },
    ],
  },
  hair_salon: {
    label: 'Hair salon focus',
    summary: 'Prioritizing appointments, portfolio gallery, service pricing, and team.',
    primaryTabs: [
      { tab: 'bookings', label: 'Appointments' },
      { tab: 'gallery', label: 'Gallery' },
      { tab: 'services', label: 'Services' },
      { tab: 'team', label: 'Stylists' },
    ],
  },
  beauty_salon: {
    label: 'Beauty salon focus',
    summary: 'Prioritizing appointments, customer profiles, treatments, and storefront.',
    primaryTabs: [
      { tab: 'bookings', label: 'Appointments' },
      { tab: 'customers', label: 'Customers' },
      { tab: 'services', label: 'Treatments' },
      { tab: 'website', label: 'Website' },
    ],
  },
  nail_studio: {
    label: 'Nail studio focus',
    summary: 'Prioritizing bookings, design gallery, packages, and repeat customers.',
    primaryTabs: [
      { tab: 'bookings', label: 'Appointments' },
      { tab: 'gallery', label: 'Nail Gallery' },
      { tab: 'services', label: 'Packages' },
      { tab: 'customers', label: 'Customers' },
    ],
  },
  spa: {
    label: 'Spa focus',
    summary: 'Prioritizing treatment rooms, schedules, therapists, and bookings.',
    primaryTabs: [
      { tab: 'bookings', label: 'Schedules' },
      { tab: 'services', label: 'Rooms & Treatments' },
      { tab: 'team', label: 'Therapists' },
      { tab: 'customers', label: 'Clients' },
    ],
  },
  other: {
    label: 'Service studio focus',
    summary: 'Balanced workspace for bookings, walk-ins, storefront, and customer records.',
    primaryTabs: [
      { tab: 'bookings', label: 'Appointments' },
      { tab: 'queue', label: 'Queue' },
      { tab: 'services', label: 'Services' },
      { tab: 'website', label: 'Website' },
    ],
  },
};

function getKigaliGreeting(): string {
  try {
    const hourStr = new Intl.DateTimeFormat('en-GB', {
      hour: 'numeric',
      hour12: false,
      timeZone: 'Africa/Kigali',
    }).format(new Date());
    const hour = Number(hourStr);
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  } catch {
    return 'Welcome back';
  }
}

interface OwnerOverviewViewProps {
  business: BusinessRecord;
  bundle: BusinessBundle;
  activeRole: BusinessRole;
  displayName: string;
  publishing: boolean;
  onNavigate: (tab: OverviewTargetTab) => void;
  onPublishToDirectory: (business: BusinessRecord) => void;
}

export function OwnerOverviewView({
  business,
  bundle,
  activeRole,
  displayName,
  publishing,
  onNavigate,
  onPublishToDirectory,
}: OwnerOverviewViewProps) {
  const storageKey = `sokostyle_overview_widgets_${business.id}`;
  const [widgets, setWidgets] = useState<Record<WidgetKey, boolean>>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return DEFAULT_WIDGETS;
      return { ...DEFAULT_WIDGETS, ...(JSON.parse(raw) as Partial<Record<WidgetKey, boolean>>) };
    } catch {
      return DEFAULT_WIDGETS;
    }
  });
  const [customizeOpen, setCustomizeOpen] = useState(false);

  const [orders, setOrders] = useState<ProductOrderRecord[]>([]);
  const [products, setProducts] = useState<ProductRecord[]>([]);

  const canViewCommerce = activeRole !== 'staff';
  const canViewSales = activeRole !== 'staff';
  const canManageStorefront = activeRole === 'owner' || activeRole === 'business_manager';
  const canManageOps =
    activeRole === 'owner' ||
    activeRole === 'business_manager' ||
    activeRole === 'branch_manager' ||
    activeRole === 'receptionist';

  useEffect(() => {
    let active = true;
    if (!canViewCommerce) {
      setOrders([]);
      setProducts([]);
      return;
    }
    void Promise.all([
      loadProductOrders(business.id).catch(() => []),
      loadProducts(business.id).catch(() => []),
    ]).then(([orderRows, productRows]) => {
      if (!active) return;
      setOrders(orderRows);
      setProducts(productRows);
    });
    return () => {
      active = false;
    };
  }, [business.id, canViewCommerce]);

  const toggleWidget = (key: WidgetKey) => {
    setWidgets((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  const todayKey = getKigaliTodayKey();

  const stats = useMemo(() => {
    const waitingCount = bundle.queueTickets.filter(
      (q) => q.status === 'waiting' || q.status === 'called',
    ).length;
    const inServiceCount = bundle.queueTickets.filter((q) => q.status === 'in_service').length;
    const completedQueueCount = bundle.queueTickets.filter((q) => q.status === 'completed').length;

    const todayAppointments = bundle.appointments.filter((a) => a.scheduledDate === todayKey);
    const pendingAppointments = bundle.appointments.filter((a) => a.status === 'pending').length;
    const completedTodayAppts = todayAppointments.filter((a) => a.status === 'completed').length;
    const upcomingAppointments = bundle.appointments.filter(
      (a) => a.status === 'pending' || a.status === 'confirmed' || a.status === 'checked_in',
    ).length;
    const cancelledCount = bundle.appointments.filter((a) => a.status === 'cancelled').length;
    const noShowCount = bundle.appointments.filter((a) => a.status === 'no_show').length;

    const validPayments = bundle.payments.filter(
      (p) => p.status === 'paid' || p.status === 'partial',
    );
    const todaySalesRwf = validPayments
      .filter((p) => toKigaliDateKey(p.createdAt) === todayKey)
      .reduce((sum, p) => sum + (p.amountReceivedRwf || 0), 0);
    const totalSalesRwf = validPayments.reduce((sum, p) => sum + (p.amountReceivedRwf || 0), 0);

    const activeProducts = products.filter((p) => p.status === 'active');
    const lowStockProducts = activeProducts.filter((p) => p.stockQty <= 3);
    const pendingOrdersCount = orders.filter((o) => o.status === 'pending').length;
    const activeOrdersCount = orders.filter(
      (o) => o.status === 'pending' || o.status === 'confirmed' || o.status === 'ready',
    ).length;

    const repeatingCustomersCount = bundle.customers.filter((c) => c.visitsCount >= 2).length;
    const newCustomersCount = bundle.customers.filter((c) => c.visitsCount <= 1).length;
    const returningPct =
      bundle.customers.length > 0
        ? Math.round((repeatingCustomersCount / bundle.customers.length) * 100)
        : 0;

    const activeMembers = bundle.members.filter((m) => m.status === 'active');
    const availableStaffCount = activeMembers.filter(
      (m) => (m.availabilityStatus ?? 'available') === 'available',
    ).length;

    const activeBranchesCount = bundle.branches.filter((b) => b.status === 'active').length;
    const activeServicesCount = bundle.services.filter((s) => s.status === 'active').length;

    return {
      waitingCount,
      inServiceCount,
      completedQueueCount,
      todayAppointmentsCount: todayAppointments.length,
      pendingAppointments,
      completedTodayAppts,
      upcomingAppointments,
      cancelledCount,
      noShowCount,
      todaySalesRwf,
      totalSalesRwf,
      activeProductsCount: activeProducts.length,
      lowStockProducts,
      pendingOrdersCount,
      activeOrdersCount,
      repeatingCustomersCount,
      newCustomersCount,
      returningPct,
      activeMembersCount: activeMembers.length,
      availableStaffCount,
      activeBranchesCount,
      activeServicesCount,
    };
  }, [bundle, orders, products, todayKey]);

  const categoryFocus = CATEGORY_FOCUS[business.category] ?? CATEGORY_FOCUS.other;
  const appointmentsEnabled = business.config.appointments.mode !== 'disabled';
  const publicSlug = toBusinessSlug(business.name, business.id);

  const reminders = useMemo(() => {
    const list: Array<{
      id: string;
      title: string;
      detail: string;
      tone: 'amber' | 'rose' | 'emerald' | 'slate';
      actionLabel: string;
      target: OverviewTargetTab;
    }> = [];
    if (!business.onboardingCompleted && canManageStorefront) {
      list.push({
        id: 'rem-onboarding',
        title: `Finish studio setup (Step ${Math.min(12, business.onboardingStep || 1)}/12)`,
        detail: 'Complete your profile, catalog, template, and publish checklist to go live.',
        tone: 'amber',
        actionLabel: 'Resume',
        target: 'onboarding',
      });
    }
    if (stats.pendingAppointments > 0 && activeRole !== 'accountant' && business.offeringsMode !== 'products') {
      list.push({
        id: 'rem-appts',
        title: `${stats.pendingAppointments} pending booking${stats.pendingAppointments > 1 ? 's' : ''} awaiting confirmation`,
        detail: 'Confirm or reschedule incoming website bookings.',
        tone: 'amber',
        actionLabel: 'Review',
        target: 'bookings',
      });
    }
    if (stats.pendingOrdersCount > 0 && canViewCommerce) {
      list.push({
        id: 'rem-orders',
        title: `${stats.pendingOrdersCount} new product order${stats.pendingOrdersCount > 1 ? 's' : ''}`,
        detail: 'Confirm stock, pickup/delivery details, and payment status.',
        tone: 'emerald',
        actionLabel: 'Open orders',
        target: 'orders',
      });
    }
    if (stats.lowStockProducts.length > 0 && canViewCommerce) {
      list.push({
        id: 'rem-stock',
        title: `${stats.lowStockProducts.length} low-stock product${stats.lowStockProducts.length > 1 ? 's' : ''}`,
        detail: stats.lowStockProducts
          .slice(0, 2)
          .map((p) => `${p.name} (${p.stockQty} left)`)
          .join(', '),
        tone: 'rose',
        actionLabel: 'Restock',
        target: 'inventory',
      });
    }
    if (stats.activeServicesCount === 0 && canManageOps && business.offeringsMode !== 'products') {
      list.push({
        id: 'rem-services',
        title: 'Add your first bookable service',
        detail: 'Your storefront needs at least one active service with price & duration.',
        tone: 'slate',
        actionLabel: 'Add service',
        target: 'services',
      });
    }
    if (stats.activeProductsCount === 0 && canViewCommerce && (business.offeringsMode === 'products' || business.offeringsMode === 'both')) {
      list.push({
        id: 'rem-products',
        title: 'Add your first shop product',
        detail: 'List products so customers can browse and ask prices directly on WhatsApp.',
        tone: 'slate',
        actionLabel: 'Add product',
        target: 'products',
      });
    }
    return list;
  }, [business, stats, canManageStorefront, canViewCommerce, canManageOps, activeRole]);

  const quickActions = useMemo(() => {
    const items: Array<{
      id: string;
      label: string;
      hint: string;
      icon: typeof Plus;
      target: OverviewTargetTab;
      primary?: boolean;
    }> = [];
    if (activeRole !== 'accountant') {
      if (appointmentsEnabled) {
        items.push({
          id: 'qa-appt',
          label: 'New Appointment',
          hint: 'Schedule a client',
          icon: CalendarClock,
          target: 'bookings',
          primary: true,
        });
      }
      items.push({
        id: 'qa-walkin',
        label: 'Add Walk-in',
        hint: 'Live queue ticket',
        icon: Ticket,
        target: 'queue',
      });
    }
    if (canManageOps) {
      items.push({
        id: 'qa-service',
        label: 'Add Service',
        hint: 'Pricing & duration',
        icon: Scissors,
        target: 'services',
      });
      items.push({
        id: 'qa-product',
        label: 'Add Product',
        hint: 'Retail shop item',
        icon: ShoppingBag,
        target: 'products',
      });
    }
    if (activeRole !== 'accountant') {
      items.push({
        id: 'qa-customer',
        label: 'Customers',
        hint: 'Directory & history',
        icon: UserPlus,
        target: 'customers',
      });
    }
    if (canViewSales) {
      items.push({
        id: 'qa-pos',
        label: 'POS Checkout',
        hint: 'Services & retail',
        icon: Banknote,
        target: 'pos',
      });
    }
    if (
      activeRole === 'owner' ||
      activeRole === 'business_manager' ||
      activeRole === 'branch_manager' ||
      activeRole === 'accountant'
    ) {
      items.push({
        id: 'qa-finance',
        label: 'Finance & P&L',
        hint: 'Expenses & exports',
        icon: Package,
        target: 'finance',
      });
    }
    if (activeRole !== 'accountant') {
      items.push({
        id: 'qa-gallery',
        label: 'Upload Photo',
        hint: 'Gallery portfolio',
        icon: ImageIcon,
        target: 'gallery',
      });
    }
    if (activeRole === 'owner') {
      items.push({
        id: 'qa-offer',
        label: 'Create Promo',
        hint: 'Offers & discounts',
        icon: Tag,
        target: 'offers',
      });
    }
    return items.slice(0, 8);
  }, [activeRole, appointmentsEnabled, canManageOps, canViewSales]);

  const recentLogs = bundle.auditLogs.slice(0, 6);

  return (
    <div className="space-y-6">
      {/* Command Centre Header */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#ecfdf5] border border-[#a7f3d0] text-[11px] font-bold text-[#006e51] capitalize">
              {activeRole.replace('_', ' ')} workspace
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[11px] font-bold text-slate-700 capitalize">
              {(business.planId || 'free').replace('_', ' ')} Plan
            </span>
            <span className="text-xs font-medium text-slate-500 capitalize">
              {business.category.replace('_', ' ')} · {business.currency} · {business.timezone}
            </span>
          </div>
          <h1 className="font-display text-3xl sm:text-[36px] font-extrabold tracking-[-0.03em] text-[#0b1526] leading-tight">
            {getKigaliGreeting()}, {displayName.split(' ')[0]}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Control centre for <strong className="text-[#0b1526]">{business.name}</strong> —{' '}
            {stats.activeBranchesCount} active branch{stats.activeBranchesCount === 1 ? '' : 'es'},{' '}
            {stats.activeServicesCount} active service{stats.activeServicesCount === 1 ? '' : 's'}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <button
              type="button"
              onClick={() => setCustomizeOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold hover:border-[#0b1526] cursor-pointer whitespace-nowrap"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Customize
            </button>
            {customizeOpen && (
              <div className="absolute right-0 mt-2 w-56 bg-white border border-slate-200 rounded-2xl shadow-xl p-3 z-20 space-y-2">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 px-1">
                  Overview widgets
                </p>
                {WIDGET_LABELS.map((item) => (
                  <label
                    key={item.key}
                    className="flex items-center justify-between gap-2 px-1.5 py-1 rounded-lg hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    <span>{item.label}</span>
                    <input
                      type="checkbox"
                      checked={widgets[item.key]}
                      onChange={() => toggleWidget(item.key)}
                      className="accent-[#006e51]"
                    />
                  </label>
                ))}
              </div>
            )}
          </div>

          {canManageStorefront && (
            <>
              <button
                type="button"
                onClick={() => onNavigate('storefront_settings')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold hover:border-[#0b1526] cursor-pointer whitespace-nowrap"
              >
                <Store className="w-3.5 h-3.5" />
                Storefront Settings
              </button>
              <button
                type="button"
                onClick={() => onNavigate('website')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold hover:border-[#0b1526] cursor-pointer whitespace-nowrap"
              >
                <LayoutTemplate className="w-3.5 h-3.5" />
                Website Editor
              </button>
            </>
          )}

          <a
            href={`/shops/${publicSlug}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold hover:border-[#006e51] hover:text-[#006e51] whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Live Site
          </a>

          {activeRole === 'owner' && (
            <button
              type="button"
              onClick={() => onPublishToDirectory(business)}
              disabled={publishing}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#ecfdf5] border border-[#a7f3d0] text-[#006e51] text-xs font-bold hover:bg-emerald-100 disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5" />
              {publishing ? 'Syncing…' : 'Sync'}
            </button>
          )}

          <button
            type="button"
            onClick={() => onNavigate('queue')}
            className="inline-flex items-center justify-center p-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:border-[#0b1526] cursor-pointer"
            title="Live Queue & Entrance QR"
            aria-label="Open Live Queue & Entrance QR"
          >
            <QrCode className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('support')}
            className="inline-flex items-center justify-center p-2 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 hover:bg-indigo-100 cursor-pointer"
            title="Help & Support"
            aria-label="Help & Support"
          >
            <LifeBuoy className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Guided Onboarding Status Banner */}
      {canManageStorefront && (() => {
        const done = Boolean(business.onboardingCompleted);
        const step = Math.max(1, Math.min(12, business.onboardingStep || 1));
        const pct = done ? 100 : Math.round((step / 12) * 100);
        return (
          <div
            className={`rounded-2xl border px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              done
                ? 'bg-[#ecfdf5] border-[#a7f3d0]'
                : 'bg-amber-50/70 border-amber-200'
            }`}
          >
            <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  done ? 'bg-[#006e51] text-white' : 'bg-amber-500 text-white'
                }`}
              >
                {done ? <CheckCircle2 className="w-5 h-5" /> : <Sparkles className="w-5 h-5" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className={`text-xs sm:text-sm font-extrabold ${done ? 'text-[#004d38]' : 'text-amber-950'}`}>
                  {done
                    ? 'Business Setup Complete (12/12)'
                    : `Finish Your Setup (Step ${step} of 12 · ${pct}%)`}
                </p>
                <p className={`text-[11px] mt-0.5 ${done ? 'text-[#006e51]' : 'text-amber-900/80'}`}>
                  {done
                    ? 'Your public storefront, booking slots, and walk-in queue are live and synced.'
                    : 'Complete your profile, services, team, and publish settings so customers can book easily.'}
                </p>
                {!done && (
                  <div className="mt-2 h-1.5 w-full max-w-xs rounded-full bg-amber-200/70 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-amber-500 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {done ? (
                <button
                  type="button"
                  onClick={() => onNavigate('storefront_settings')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#a7f3d0] text-xs font-bold text-[#006e51] hover:bg-emerald-50 cursor-pointer"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  Share &amp; QR
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigate('onboarding')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0b1526] text-white text-xs font-extrabold hover:bg-slate-800 cursor-pointer"
                >
                  Resume Setup
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate('support')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold text-slate-600 hover:text-[#0b1526] hover:bg-white/70 cursor-pointer"
              >
                <LifeBuoy className="w-3.5 h-3.5" />
                Need Help?
              </button>
            </div>
          </div>
        );
      })()}

      {/* Top Priority Next Action Alert Card (100% live data) */}
      {(() => {
        const priority: {
          badge: string;
          countLabel: string;
          title: string;
          description: string;
          cta: string;
          target: OverviewTargetTab;
          icon: typeof AlertTriangle;
        } | null =
          stats.pendingAppointments > 0 && appointmentsEnabled
            ? {
                badge: 'Action Needed',
                countLabel: `${stats.pendingAppointments} Pending Booking${stats.pendingAppointments === 1 ? '' : 's'}`,
                title: `You have ${stats.pendingAppointments} booking${stats.pendingAppointments === 1 ? '' : 's'} waiting for confirmation.`,
                description: 'Confirm or reply on WhatsApp promptly so customers keep their time slots.',
                cta: 'Confirm Bookings',
                target: 'bookings',
                icon: CalendarClock,
              }
            : stats.waitingCount > 0 && canManageOps
              ? {
                  badge: 'Live Floor',
                  countLabel: `${stats.waitingCount} Waiting`,
                  title: `${stats.waitingCount} walk-in customer${stats.waitingCount === 1 ? '' : 's'} currently in your queue.`,
                  description: 'Call the next ticket or assign an available stylist to keep wait times low.',
                  cta: 'Open Queue',
                  target: 'queue',
                  icon: Ticket,
                }
              : stats.pendingOrdersCount > 0 && canViewCommerce
                ? {
                    badge: 'Retail Shop',
                    countLabel: `${stats.pendingOrdersCount} Pending Order${stats.pendingOrdersCount === 1 ? '' : 's'}`,
                    title: `${stats.pendingOrdersCount} product order${stats.pendingOrdersCount === 1 ? '' : 's'} waiting to be confirmed.`,
                    description: 'Check stock and coordinate pickup or delivery directly with the customer.',
                    cta: 'Review Orders',
                    target: 'orders',
                    icon: Package,
                  }
                : stats.activeServicesCount === 0 && canManageOps
                  ? {
                      badge: 'Next Step',
                      countLabel: 'No Services Yet',
                      title: 'Add your first service so customers can see prices and book.',
                      description: 'Services appear immediately on your public storefront and booking calendar.',
                      cta: 'Add First Service',
                      target: 'services',
                      icon: Scissors,
                    }
                  : null;

        if (!priority) return null;
        const PIcon = priority.icon;
        return (
          <div className="rounded-2xl bg-[#fff7ed] border border-orange-200 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-white border border-orange-200 text-orange-600 flex items-center justify-center shrink-0">
                <PIcon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className="px-2 py-0.5 rounded-md bg-white border border-orange-200 text-[10px] font-extrabold uppercase tracking-wider text-orange-700">
                    {priority.badge}
                  </span>
                  <span className="text-[11px] font-bold text-orange-900/80">
                    {priority.countLabel}
                  </span>
                </div>
                <p className="text-sm sm:text-base font-extrabold text-[#0b1526]">
                  {priority.title}
                </p>
                <p className="text-xs text-slate-600 mt-0.5">{priority.description}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate(priority.target)}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0b1526] hover:bg-slate-800 text-white text-xs font-extrabold shrink-0 cursor-pointer"
            >
              {priority.cta}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })()}

      {/* Business-Type Adaptive Focus Strip */}
      <div className="bg-[#f8fafc] border border-slate-200 rounded-2xl px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-extrabold text-[#0b1526]">{categoryFocus.label}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">{categoryFocus.summary}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {categoryFocus.primaryTabs.map((item) => (
            <button
              key={item.tab}
              type="button"
              onClick={() => onNavigate(item.tab)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-[#006e51] hover:text-[#006e51] text-xs font-bold text-slate-700 cursor-pointer"
            >
              {item.label}
              <ArrowRight className="w-3 h-3" />
            </button>
          ))}
        </div>
      </div>

      {/* Real Live KPI Cards */}
      {widgets.kpis && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {appointmentsEnabled && (
            <button
              type="button"
              onClick={() => onNavigate('bookings')}
              className="bg-white border border-slate-200 hover:border-[#006e51]/50 rounded-2xl p-5 text-left transition-colors cursor-pointer flex flex-col justify-between"
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  Today&apos;s Appointments
                </span>
                <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center">
                  <CalendarClock className="w-4 h-4 text-indigo-700" />
                </div>
              </div>
              <div>
                <div className="flex items-baseline gap-2">
                  <span className="font-display text-3xl font-extrabold text-[#0b1526] tabular-nums">
                    {stats.todayAppointmentsCount}
                  </span>
                  <span className="text-xs font-semibold text-slate-500">today</span>
                </div>
                <p className="text-[11px] font-semibold text-slate-600 mt-1.5 tabular-nums">
                  {stats.completedTodayAppts} done · {stats.pendingAppointments} pending · {stats.upcomingAppointments} upcoming
                </p>
                {(stats.cancelledCount > 0 || stats.noShowCount > 0) && (
                  <p className="text-[11px] text-rose-600 mt-0.5 tabular-nums">
                    {stats.cancelledCount} cancelled · {stats.noShowCount} no-show
                  </p>
                )}
              </div>
            </button>
          )}

          <button
            type="button"
            onClick={() => onNavigate('queue')}
            className="bg-white border border-slate-200 hover:border-[#006e51]/50 rounded-2xl p-5 text-left transition-colors cursor-pointer flex flex-col justify-between"
          >
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                Walk-in Queue
              </span>
              <div className="w-8 h-8 rounded-lg bg-[#ecfdf5] flex items-center justify-center">
                <Ticket className="w-4 h-4 text-[#006e51]" />
              </div>
            </div>
            <div>
              <div className="flex items-baseline gap-2">
                <span className="font-display text-3xl font-extrabold text-[#0b1526] tabular-nums">
                  {stats.waitingCount}
                </span>
                <span className="text-xs font-bold text-[#006e51]">waiting</span>
              </div>
              <p className="text-[11px] font-semibold text-slate-600 mt-1.5 tabular-nums">
                {stats.inServiceCount} in chair · {stats.completedQueueCount} served
              </p>
            </div>
          </button>

          {canViewSales ? (
            <button
              type="button"
              onClick={() => onNavigate('payments')}
              className="bg-white border border-slate-200 hover:border-[#006e51]/50 rounded-2xl p-5 text-left transition-colors cursor-pointer flex flex-col justify-between"
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#006e51]">
                  Today&apos;s Revenue
                </span>
                <div className="w-8 h-8 rounded-lg bg-[#ecfdf5] flex items-center justify-center">
                  <Banknote className="w-4 h-4 text-[#006e51]" />
                </div>
              </div>
              <div>
                <p className="font-display text-2xl font-extrabold text-[#0b1526] tabular-nums">
                  {formatRwf(stats.todaySalesRwf)}
                </p>
                <p className="text-[11px] text-slate-500 mt-1.5 tabular-nums">
                  Total recorded: <strong className="text-[#006e51]">{formatRwf(stats.totalSalesRwf)}</strong>
                </p>
              </div>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('my_chair')}
              className="bg-white border border-slate-200 hover:border-[#006e51]/50 rounded-2xl p-5 text-left transition-colors cursor-pointer flex flex-col justify-between"
            >
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                My Completed Visits
              </span>
              <p className="font-display text-3xl font-extrabold text-[#0b1526] mt-3 tabular-nums">
                {stats.completedQueueCount}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">Open My Chair →</p>
            </button>
          )}

          {canViewCommerce && (
            <button
              type="button"
              onClick={() => onNavigate('orders')}
              className="bg-white border border-slate-200 hover:border-[#006e51]/50 rounded-2xl p-5 text-left transition-colors cursor-pointer flex flex-col justify-between"
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  Product Orders
                </span>
                <div className="w-8 h-8 rounded-lg bg-amber-50 flex items-center justify-center">
                  <Package className="w-4 h-4 text-amber-700" />
                </div>
              </div>
              <div>
                <div className="flex items-baseline gap-2">
                  <span className="font-display text-3xl font-extrabold text-[#0b1526] tabular-nums">
                    {stats.pendingOrdersCount}
                  </span>
                  <span className="text-xs font-bold text-amber-700">pending</span>
                </div>
                <p className="text-[11px] text-slate-500 mt-1.5 tabular-nums">
                  {stats.activeOrdersCount} active · {stats.activeProductsCount} retail products
                </p>
              </div>
            </button>
          )}

          <button
            type="button"
            onClick={() => onNavigate('customers')}
            className="bg-white border border-slate-200 hover:border-[#006e51]/50 rounded-2xl p-5 text-left transition-colors cursor-pointer flex flex-col justify-between"
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                Customers
              </span>
              <UserCheck className="w-4 h-4 text-slate-500" />
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-display text-2xl font-extrabold text-[#0b1526] tabular-nums">
                {bundle.customers.length}
              </span>
              {bundle.customers.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-[#ecfdf5] text-[10px] font-bold text-[#006e51]">
                  {stats.returningPct}% returning
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
              {stats.newCustomersCount} new · {stats.repeatingCustomersCount} repeat
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate(activeRole === 'owner' || activeRole === 'business_manager' || activeRole === 'branch_manager' ? 'team' : 'queue')}
            className="bg-white border border-slate-200 hover:border-[#006e51]/50 rounded-2xl p-5 text-left transition-colors cursor-pointer flex flex-col justify-between"
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                Staff Available
              </span>
              <Users className="w-4 h-4 text-slate-500" />
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-display text-2xl font-extrabold text-[#0b1526] tabular-nums">
                {stats.availableStaffCount}
              </span>
              <span className="text-xs font-semibold text-slate-500">
                / {stats.activeMembersCount} active
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1 truncate">
              {getTemplateById(business.templateId).name} · v{business.configVersion}
            </p>
          </button>

          {canViewCommerce && stats.activeProductsCount > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className={`border rounded-2xl p-5 text-left transition-colors cursor-pointer flex flex-col justify-between ${
                stats.lowStockProducts.length > 0
                  ? 'bg-rose-50/60 border-rose-200 hover:border-rose-300'
                  : 'bg-white border-slate-200 hover:border-[#006e51]/50'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  Inventory Alerts
                </span>
                <AlertTriangle
                  className={`w-4 h-4 ${stats.lowStockProducts.length > 0 ? 'text-rose-600' : 'text-slate-400'}`}
                />
              </div>
              <p className="font-display text-2xl font-extrabold text-[#0b1526] tabular-nums">
                {stats.lowStockProducts.length}
              </p>
              <p className="text-[11px] text-slate-600 mt-1">
                {stats.lowStockProducts.length > 0
                  ? 'Products with ≤ 3 units left'
                  : 'All active products stocked'}
              </p>
            </button>
          )}
        </div>
      )}

      {/* Quick Actions Grid */}
      {widgets.quick_actions && quickActions.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-slate-500">
            Quick actions
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {quickActions.map((qa) => {
              const Icon = qa.icon;
              return (
                <button
                  key={qa.id}
                  type="button"
                  onClick={() => onNavigate(qa.target)}
                  className={`rounded-2xl p-4 text-left border transition-all cursor-pointer flex items-center gap-3 active:scale-[0.98] ${
                    qa.primary
                      ? 'bg-[#0b1526] text-white border-[#0b1526] hover:bg-slate-800'
                      : 'bg-white text-[#0b1526] border-slate-200 hover:border-[#006e51]/50'
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      qa.primary ? 'bg-white/15 text-white' : 'bg-[#ecfdf5] text-[#006e51]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold truncate">{qa.label}</p>
                    <p className={`text-[11px] truncate ${qa.primary ? 'text-slate-300' : 'text-slate-500'}`}>
                      {qa.hint}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Reminders & Recent Activity Two-Column Section */}
      {(widgets.reminders || widgets.recent_activity) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {widgets.reminders && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-extrabold text-[#0b1526]">
                  Alerts &amp; Reminders
                </h2>
                <span className="text-[11px] font-bold text-slate-400">
                  {reminders.length} open
                </span>
              </div>
              {reminders.length === 0 ? (
                <div className="flex items-center gap-3 p-3.5 rounded-xl bg-[#ecfdf5] border border-[#a7f3d0] text-xs font-semibold text-[#006e51]">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>All caught up — no pending bookings, orders, or stock warnings.</span>
                </div>
              ) : (
                <div className="space-y-2">
                  {reminders.map((rem) => {
                    const cls =
                      rem.tone === 'rose'
                        ? 'bg-rose-50 border-rose-200 text-rose-900'
                        : rem.tone === 'amber'
                          ? 'bg-amber-50 border-amber-200 text-amber-950'
                          : rem.tone === 'emerald'
                            ? 'bg-[#ecfdf5] border-[#a7f3d0] text-[#006e51]'
                            : 'bg-slate-50 border-slate-200 text-slate-800';
                    return (
                      <div
                        key={rem.id}
                        className={`rounded-xl border p-3.5 flex items-center justify-between gap-3 ${cls}`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold">{rem.title}</p>
                          <p className="text-[11px] opacity-80 mt-0.5 truncate">{rem.detail}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onNavigate(rem.target)}
                          className="px-3 py-1.5 rounded-lg bg-white border border-black/10 text-[11px] font-extrabold text-[#0b1526] hover:bg-slate-50 shrink-0 cursor-pointer"
                        >
                          {rem.actionLabel}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {widgets.recent_activity && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-extrabold text-[#0b1526]">
                  Recent Activity
                </h2>
                {(activeRole === 'owner' ||
                  activeRole === 'business_manager' ||
                  activeRole === 'branch_manager' ||
                  activeRole === 'accountant') && (
                  <button
                    type="button"
                    onClick={() => onNavigate('audit')}
                    className="text-xs font-bold text-[#006e51] hover:underline cursor-pointer"
                  >
                    Full log →
                  </button>
                )}
              </div>
              {recentLogs.length === 0 ? (
                <p className="text-xs text-slate-500 py-4">No activity recorded yet.</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {recentLogs.map((log) => (
                    <li key={log.id} className="py-2.5 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#0b1526] leading-snug">
                          {log.summary}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {log.changedByName} · {log.effectiveAt}
                        </p>
                      </div>
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-slate-100 text-slate-600 shrink-0">
                        {log.scope}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}

      {/* Branch Operational Matrix */}
      {widgets.branch_matrix && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-extrabold text-[#0b1526]">
                Branch Operational Matrix
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Effective settings resolved across platform defaults, template, business, and local branch overrides.
              </p>
            </div>
            {(activeRole === 'owner' || activeRole === 'business_manager') && (
              <button
                type="button"
                onClick={() => onNavigate('branches')}
                className="text-xs font-bold text-[#006e51] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Manage branches
              </button>
            )}
          </div>

          {bundle.branches.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">No branches configured yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Branch</th>
                    <th className="py-3 px-4 font-semibold">District</th>
                    <th className="py-3 px-4 font-semibold">Booking Mode</th>
                    <th className="py-3 px-4 font-semibold">Queue Policy</th>
                    <th className="py-3 px-4 font-semibold">Assignment</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {bundle.branches.map((br) => {
                    const eff = resolveEffectiveConfig(business, br);
                    return (
                      <tr key={br.id} className="border-b border-slate-100 last:border-b-0">
                        <td className="py-3 px-4">
                          <p className="font-semibold text-[#0b1526]">{br.name}</p>
                          <p className="font-mono text-[11px] text-slate-400">{br.code}</p>
                        </td>
                        <td className="py-3 px-4 text-slate-600">{br.district}</td>
                        <td className="py-3 px-4 text-slate-800">
                          {eff.effective.appointments.mode === 'disabled'
                            ? 'Walk-ins only'
                            : eff.effective.appointments.mode === 'appointments_only'
                              ? 'Appointments only'
                              : 'Walk-ins + Appointments'}
                          <span className="block text-[11px] text-slate-400">
                            via {eff.origins['appointments.mode']}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-800 capitalize">
                          {eff.effective.queue.organization.replace('_', ' ')} ·{' '}
                          {eff.effective.queue.allocation.replace('_', ' ')}
                        </td>
                        <td className="py-3 px-4 text-slate-700 capitalize">
                          {eff.effective.queue.assignmentControl.replace('_', ' ')}
                        </td>
                        <td className="py-3 px-4 text-xs capitalize text-slate-700">
                          {br.status.replace('_', ' ')}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
