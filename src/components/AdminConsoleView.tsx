import { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Building2,
  Calculator,
  ChevronRight,
  Eye,
  Globe,
  History,
  LayoutDashboard,
  Layers,
  LifeBuoy,
  LogOut,
  Menu,
  RefreshCw,
  Search,
  ShieldCheck,
  Star,
  Store,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { BUSINESS_CATEGORIES, BUSINESS_TEMPLATES } from '../data/templates';
import {
  adminUpdateBusinessStatus,
  loadAllBusinessesForAdmin,
  loadSupportTickets,
  updateSupportTicketStatus,
} from '../lib/platformService';
import { loadPlatformAuditLogs } from '../lib/identityService';
import { loadAllReviewsForAdmin, moderatePublicReview } from '../lib/operationsService';
import type {
  BusinessRecord,
  BusinessStatus,
  PlatformAuditLogRecord,
  PublicReviewRecord,
  SupportTicketRecord,
} from '../types/sokostyle';
import { SokoLogo } from './SokoLogo';

interface AdminConsoleViewProps {
  adminUser: User;
  onNavigateHub: () => void;
  onNavigateCustomer: () => void;
  onNavigateBusiness?: () => void;
  onSignOut: () => void;
}

type AdminTab = 'overview' | 'businesses' | 'support' | 'reviews' | 'templates' | 'calculator' | 'seo' | 'audit';

export function AdminConsoleView({
  adminUser,
  onNavigateHub,
  onNavigateCustomer,
  onNavigateBusiness,
  onSignOut,
}: AdminConsoleViewProps) {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [showModeDetails, setShowModeDetails] = useState(false);
  const [businesses, setBusinesses] = useState<BusinessRecord[]>([]);
  const [tickets, setTickets] = useState<SupportTicketRecord[]>([]);
  const [reviews, setReviews] = useState<PublicReviewRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<PlatformAuditLogRecord[]>([]);
  const [inspectedBiz, setInspectedBiz] = useState<BusinessRecord | null>(null);
  const [calcStarter, setCalcStarter] = useState(20);
  const [calcGrowth, setCalcGrowth] = useState(10);
  const [calcMulti, setCalcMulti] = useState(2);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [reasonDraft, setReasonDraft] = useState<Record<string, string>>({});
  const [noteDraft, setNoteDraft] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [seoHealth, setSeoHealth] = useState<{
    status: string;
    geminiConfigured: boolean;
    gscConfigured: boolean;
    sitemapRoute: string;
    robotsRoute: string;
    note?: string;
  } | null>(null);
  const [seoHealthError, setSeoHealthError] = useState<string | null>(null);

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [bizList, supList, logList, revList] = await Promise.all([
        loadAllBusinessesForAdmin(),
        loadSupportTickets(adminUser, true),
        loadPlatformAuditLogs(),
        loadAllReviewsForAdmin().catch(() => [] as PublicReviewRecord[]),
      ]);
      setBusinesses(bizList);
      setTickets(supList);
      setAuditLogs(logList);
      setReviews(revList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load platform admin records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
    fetch('/api/seo/health')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((data) => {
        setSeoHealth(data);
        setSeoHealthError(null);
      })
      .catch(() => {
        setSeoHealthError('Live SEO server health endpoint is unreachable in this deployment (static hosting mode).');
      });
  }, []);

  const filteredBiz = businesses.filter(
    (b) => !search.trim() || b.name.toLowerCase().includes(search.toLowerCase()),
  );

  const activeCount = businesses.filter((b) => b.status === 'active').length;
  const suspendedCount = businesses.filter((b) => b.status === 'suspended').length;
  const closedCount = businesses.filter((b) => b.status === 'temporarily_closed').length;
  const setupCount = businesses.filter((b) => b.status === 'setup').length;
  const openTickets = tickets.filter((t) => t.status === 'open' || t.status === 'in_review').length;
  const flaggedReviews = reviews.filter((r) => r.flagged && r.moderationStatus !== 'hidden').length;

  const handleModerateReview = async (rev: PublicReviewRecord, next: 'visible' | 'hidden') => {
    try {
      await moderatePublicReview(adminUser, rev, next, `Moderation set to ${next}`);
      setNotice(`Review ${rev.ticketCode} marked ${next} (logged in audit log).`);
      window.setTimeout(() => setNotice(null), 3500);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to moderate review.');
    }
  };

  const handleStatusChange = async (biz: BusinessRecord, next: BusinessStatus) => {
    const reason = (reasonDraft[biz.id] ?? '').trim() || `Admin status update to ${next}`;
    try {
      await adminUpdateBusinessStatus(adminUser, biz, next, reason);
      setNotice(`Updated ${biz.name} to ${next.replace('_', ' ')} (recorded in audit log).`);
      window.setTimeout(() => setNotice(null), 3500);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to change business status.');
    }
  };

  const handleResolveTicket = async (
    ticket: SupportTicketRecord,
    status: SupportTicketRecord['status'],
  ) => {
    try {
      await updateSupportTicketStatus(
        adminUser,
        ticket,
        status,
        noteDraft[ticket.id] ?? ticket.resolutionNote,
      );
      setNotice(`Support case "${ticket.subject}" set to ${status} (logged centrally).`);
      window.setTimeout(() => setNotice(null), 3500);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update support case.');
    }
  };

  const tabTitle: Record<AdminTab, string> = {
    overview: 'Command Center',
    businesses: 'Businesses & Registrations',
    support: 'Support Cases',
    reviews: 'Review Moderation',
    templates: 'Category Templates',
    calculator: 'Revenue Model',
    seo: 'SEO Health',
    audit: 'Audit Logs',
  };

  const sidebarGroups: Array<{
    heading: string;
    items: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard; badge?: number }>;
  }> = [
    {
      heading: 'OPERATIONS & SUCCESS',
      items: [
        { id: 'overview', label: 'Command Center', icon: LayoutDashboard },
        { id: 'businesses', label: 'Businesses & Stores', icon: Store, badge: businesses.length },
        { id: 'support', label: 'Support Cases', icon: LifeBuoy, badge: openTickets > 0 ? openTickets : undefined },
        { id: 'reviews', label: 'Review Moderation', icon: Star, badge: flaggedReviews > 0 ? flaggedReviews : undefined },
      ],
    },
    {
      heading: 'PLATFORM CONTROLS',
      items: [
        { id: 'templates', label: 'Category Templates', icon: Layers },
        { id: 'calculator', label: 'Revenue Calculator', icon: Calculator },
        { id: 'seo', label: 'SEO Health', icon: Globe },
        { id: 'audit', label: 'Audit Logs', icon: History },
      ],
    },
  ];

  const adminInitials = (adminUser.displayName || adminUser.email || 'SA')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() ?? '')
    .join('') || 'SA';

  const renderSidebarContent = (isMobile = false) => (
    <>
      <div className="h-[68px] px-5 flex items-center justify-between border-b border-slate-100">
        <button type="button" onClick={onNavigateHub} className="cursor-pointer">
          <SokoLogo />
        </button>
        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="p-1.5 text-slate-500 hover:text-[#0b1526] cursor-pointer"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <div className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
        <button
          type="button"
          onClick={() => {
            setTab('overview');
            if (isMobile) setMobileNavOpen(false);
          }}
          className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13.5px] cursor-pointer transition-colors ${
            tab === 'overview'
              ? 'bg-[#ecfdf5] text-[#006e51] font-bold'
              : 'text-slate-600 font-medium hover:bg-slate-50'
          }`}
        >
          <Activity className="w-[18px] h-[18px]" />
          <span>Command Center</span>
        </button>

        {sidebarGroups.map((group) => (
          <div key={group.heading} className="space-y-1">
            <p className="px-3 pb-1 text-[11px] font-bold tracking-[0.06em] text-slate-400 uppercase">
              {group.heading}
            </p>
            {group.items
              .filter((item) => item.id !== 'overview')
              .map((item) => {
                const Icon = item.icon;
                const isActive = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setTab(item.id);
                      if (isMobile) setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13.5px] cursor-pointer transition-colors ${
                      isActive
                        ? 'bg-[#ecfdf5] text-[#006e51] font-bold'
                        : 'text-slate-600 font-medium hover:bg-slate-50 hover:text-[#0b1526]'
                    }`}
                  >
                    <Icon className={`w-[18px] h-[18px] shrink-0 ${isActive ? 'text-[#006e51]' : 'text-slate-400'}`} />
                    <span className="truncate">{item.label}</span>
                    {item.badge !== undefined && (
                      <span
                        className={`ml-auto font-mono text-[11px] font-bold tabular-nums px-1.5 py-0.5 rounded-md ${
                          item.id === 'support' && item.badge > 0
                            ? 'bg-[#fff1f2] text-[#e11d48]'
                            : isActive
                              ? 'bg-[#006e51] text-white'
                              : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
          </div>
        ))}
      </div>

      <div className="p-3.5 border-t border-slate-100 space-y-2">
        {onNavigateBusiness && (
          <button
            type="button"
            onClick={onNavigateBusiness}
            className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#0b1526] cursor-pointer"
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>Business Dashboard</span>
          </button>
        )}
        <button
          type="button"
          onClick={onNavigateCustomer}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
        >
          <Globe className="w-3.5 h-3.5" />
          <span>Customer App</span>
        </button>
        <button
          type="button"
          onClick={onSignOut}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:text-red-700 hover:bg-red-50 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign out</span>
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#0b1526] flex">
      {/* Desktop Command Center Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[260px] lg:shrink-0 bg-white border-r border-slate-200 sticky top-0 h-screen">
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/40" onClick={() => setMobileNavOpen(false)} />
          <div className="relative w-72 bg-white h-full flex flex-col border-r border-slate-200 shadow-xl">
            {renderSidebarContent(true)}
          </div>
        </div>
      )}

      {/* Main Command Center Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-[68px] bg-white border-b border-slate-200 px-4 sm:px-7 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-700 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="hidden xl:flex items-center gap-1.5 text-xs font-medium text-slate-500 whitespace-nowrap">
              <span className="text-[#006e51] font-bold">Admin</span>
              <ChevronRight className="w-3.5 h-3.5 text-slate-300" />
              <span>Operations</span>
              <ChevronRight className="w-3.5 h-3.5 text-slate-300" />
              <span className="font-bold text-[#0b1526]">{tabTitle[tab]}</span>
            </div>

            <div className="relative flex-1 max-w-sm ml-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  if (tab !== 'businesses' && e.target.value.trim()) {
                    setTab('businesses');
                  }
                }}
                placeholder="Search businesses..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#006e51]"
              />
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setTab('support')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0b1526] hover:bg-slate-800 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#fbbf24]" />
              <span>Support{openTickets > 0 ? ` (${openTickets})` : ''}</span>
            </button>
            <div
              className="w-9 h-9 rounded-full bg-[#006e51] text-white font-display font-extrabold text-xs flex items-center justify-center shrink-0"
              title={adminUser.email ?? 'Super Admin'}
            >
              {adminInitials}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-[1280px] w-full mx-auto space-y-6">
          {/* Honest Amber Architecture Mode Banner */}
          <div className="rounded-2xl bg-[#fffbeb] border border-[#fde68a] p-4 sm:p-5 space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-extrabold text-[#92400e]">
                    Running on Verified Client Firestore Mode
                  </p>
                  <p className="text-xs text-amber-900/85 mt-0.5 leading-relaxed">
                    Hardened Firestore Security Rules enforce role isolation and platform admin checks in real time. Server IAM webhooks and automated MoMo billing callbacks are not yet connected.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void loadAll()}
                  className="p-2 rounded-xl bg-white border border-amber-300 text-amber-900 hover:bg-amber-100 cursor-pointer"
                  title="Reload Firestore data"
                  aria-label="Reload Firestore data"
                >
                  <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => setShowModeDetails((s) => !s)}
                  className="px-3.5 py-2 rounded-xl bg-[#0b1526] text-white text-xs font-bold hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                >
                  {showModeDetails ? 'Hide Status' : 'Pending Server Items'}
                </button>
              </div>
            </div>
            {showModeDetails && (
              <div className="pt-3 border-t border-amber-200 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-amber-950">
                <div className="bg-white/70 rounded-xl p-3 border border-amber-200">
                  <p className="font-bold">1. Automated MoMo / Airtel Billing</p>
                  <p className="text-amber-900/80 mt-0.5">Requires server callback verification before marking plans paid.</p>
                </div>
                <div className="bg-white/70 rounded-xl p-3 border border-amber-200">
                  <p className="font-bold">2. SMS &amp; WhatsApp Reminders</p>
                  <p className="text-amber-900/80 mt-0.5">Requires provider API credentials &amp; opt-in message templates.</p>
                </div>
                <div className="bg-white/70 rounded-xl p-3 border border-amber-200">
                  <p className="font-bold">3. Scheduled Daily Email Reports</p>
                  <p className="text-amber-900/80 mt-0.5">Requires server cron runner; live closing reports work manually today.</p>
                </div>
              </div>
            )}
          </div>

          {/* Page Heading & Refresh Action */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h1 className="font-display text-3xl font-extrabold tracking-[-0.03em] text-[#0b1526]">
                Dashboard / {tabTitle[tab]}
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Prioritized operational overview and audited platform controls.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadAll()}
              disabled={loading}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0b1526] hover:bg-slate-800 text-white text-xs font-extrabold disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh Live Data</span>
            </button>
          </div>

          {error && (
            <div className="flex items-start gap-2.5 p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-900">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {notice && (
            <div className="p-4 rounded-xl bg-[#ecfdf5] border border-[#a7f3d0] text-sm font-medium text-[#006e51]">
              {notice}
            </div>
          )}

          {loading ? (
            <div className="py-16 text-center text-sm text-slate-500">Loading live Firestore records...</div>
          ) : tab === 'overview' ? (
            <div className="space-y-6">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Live platform totals from Firestore</span>
                <span className="font-semibold text-[#006e51]">Firestore synced</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-2xl p-6">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-bold text-slate-500">Registered Businesses</span>
                    <span className="px-2 py-0.5 rounded bg-[#ecfdf5] text-[10px] font-extrabold text-[#006e51]">
                      LIVE
                    </span>
                  </div>
                  <p className="font-display text-4xl font-extrabold text-[#0b1526] tabular-nums">
                    {businesses.length}
                  </p>
                  <p className="text-xs text-slate-500 mt-2">
                    {setupCount} in onboarding setup
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-6">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-bold text-slate-500">Active Businesses</span>
                    <Store className="w-4 h-4 text-[#006e51]" />
                  </div>
                  <p className="font-display text-4xl font-extrabold text-[#006e51] tabular-nums">
                    {activeCount}
                  </p>
                  <p className="text-xs text-slate-500 mt-2">
                    {closedCount + suspendedCount} closed or suspended
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setTab('support')}
                  className="bg-white border border-slate-200 hover:border-[#006e51]/50 rounded-2xl p-6 text-left cursor-pointer transition-colors"
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-bold text-slate-500">Open Support Cases</span>
                    <LifeBuoy className="w-4 h-4 text-amber-600" />
                  </div>
                  <p className="font-display text-4xl font-extrabold text-amber-700 tabular-nums">
                    {openTickets}
                  </p>
                  <p className="text-xs text-slate-500 mt-2">
                    {tickets.length} total recorded case(s)
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setTab('audit')}
                  className="bg-white border border-slate-200 hover:border-[#006e51]/50 rounded-2xl p-6 text-left cursor-pointer transition-colors"
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-bold text-slate-500">Audit Events</span>
                    <History className="w-4 h-4 text-slate-500" />
                  </div>
                  <p className="font-display text-4xl font-extrabold text-[#0b1526] tabular-nums">
                    {auditLogs.length}
                  </p>
                  <p className="text-xs text-slate-500 mt-2">
                    Immutable admin action log
                  </p>
                </button>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-6">
                <h2 className="font-display text-base font-extrabold text-[#0b1526] mb-4">
                  Category Distribution
                </h2>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  {BUSINESS_CATEGORIES.map((cat) => {
                    const count = businesses.filter((b) => b.category === cat.id).length;
                    return (
                      <div key={cat.id} className="p-4 rounded-xl bg-[#f8fafc] border border-slate-200">
                        <p className="text-xs font-semibold text-slate-500">{cat.label}</p>
                        <p className="font-display text-2xl font-extrabold tabular-nums text-[#0b1526] mt-1">
                          {count}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : tab === 'businesses' ? (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-[#f8fafc] border-b border-slate-200 text-xs text-slate-500">
                      <tr>
                        <th className="py-3.5 px-4 font-bold">Business</th>
                        <th className="py-3.5 px-4 font-bold">Category</th>
                        <th className="py-3.5 px-4 font-bold">Status</th>
                        <th className="py-3.5 px-4 font-bold">Authorized reason</th>
                        <th className="py-3.5 px-4 font-bold text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredBiz.map((b) => (
                        <tr key={b.id} className="border-b border-slate-100 hover:bg-slate-50/60">
                          <td className="py-3.5 px-4">
                            <p className="font-bold text-[#0b1526]">{b.name}</p>
                            <p className="text-xs text-slate-500 font-mono">
                              v{b.configVersion} · {b.phone}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 capitalize text-slate-600">
                            {b.category.replace('_', ' ')}
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`text-xs font-bold capitalize ${
                                b.status === 'active'
                                  ? 'text-[#006e51]'
                                  : b.status === 'suspended'
                                    ? 'text-red-700'
                                    : 'text-amber-700'
                              }`}
                            >
                              {b.status.replace('_', ' ')}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <input
                              type="text"
                              value={reasonDraft[b.id] ?? ''}
                              onChange={(e) => setReasonDraft((p) => ({ ...p, [b.id]: e.target.value }))}
                              placeholder="Reason for audit log"
                              className="w-48 px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                            />
                          </td>
                          <td className="py-3.5 px-4 text-right space-x-2 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setInspectedBiz(b)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              Inspect
                            </button>
                            {b.status === 'suspended' ? (
                              <button
                                type="button"
                                onClick={() => void handleStatusChange(b, 'active')}
                                className="px-3 py-1.5 text-xs font-bold text-white bg-[#006e51] hover:bg-[#005841] rounded-lg cursor-pointer"
                              >
                                Reinstate
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => void handleStatusChange(b, 'suspended')}
                                className="px-3 py-1.5 text-xs font-bold text-red-700 border border-red-200 rounded-lg hover:bg-red-50 cursor-pointer"
                              >
                                Suspend
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {inspectedBiz && (
                <div className="bg-white border-2 border-[#0b1526] rounded-2xl p-6 space-y-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs text-[#006e51] font-bold uppercase tracking-wide">
                        Read-only business inspector
                      </p>
                      <h3 className="font-display text-xl font-extrabold text-[#0b1526] mt-0.5">
                        {inspectedBiz.name}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5 capitalize">
                        {inspectedBiz.category.replace('_', ' ')} · {inspectedBiz.country} · {inspectedBiz.currency} · {inspectedBiz.timezone}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setInspectedBiz(null)}
                      className="p-1.5 text-slate-500 hover:text-[#0b1526] cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs pt-3 border-t border-slate-200">
                    <div>
                      <span className="text-slate-500 block">Status</span>
                      <span className="font-bold capitalize text-[#0b1526]">
                        {inspectedBiz.status.replace('_', ' ')}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Config version</span>
                      <span className="font-mono font-bold text-[#0b1526]">v{inspectedBiz.configVersion}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Appointments mode</span>
                      <span className="font-bold capitalize text-[#0b1526]">
                        {inspectedBiz.config.appointments.mode.replace('_', ' ')}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Queue enabled</span>
                      <span className="font-bold text-[#0b1526]">
                        {inspectedBiz.config.queue.enabled ? 'Yes' : 'No'}
                      </span>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600">
                    Locked policy keys: {inspectedBiz.config.lockedKeys.length > 0 ? inspectedBiz.config.lockedKeys.join(', ') : 'None'}
                  </p>
                </div>
              )}
            </div>
          ) : tab === 'support' ? (
            <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-200">
              {tickets.length === 0 ? (
                <p className="p-10 text-sm text-slate-500 text-center">
                  No support requests submitted yet.
                </p>
              ) : (
                tickets.map((t) => (
                  <div key={t.id} className="p-6 space-y-3">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="font-extrabold text-sm text-[#0b1526]">{t.subject}</p>
                        <p className="text-xs text-slate-500 mt-0.5 capitalize">
                          {t.requesterType} · {t.requesterName}
                        </p>
                      </div>
                      <span className="text-xs font-bold capitalize text-amber-700">
                        {t.status.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="text-sm text-slate-700">{t.message}</p>
                    <div className="flex flex-wrap gap-2 items-center">
                      <input
                        type="text"
                        value={noteDraft[t.id] ?? t.resolutionNote}
                        onChange={(e) => setNoteDraft((p) => ({ ...p, [t.id]: e.target.value }))}
                        placeholder="Resolution note"
                        className="flex-1 min-w-[200px] px-3 py-2 text-xs border border-slate-300 rounded-xl"
                      />
                      <button
                        type="button"
                        onClick={() => void handleResolveTicket(t, 'in_review')}
                        className="px-3.5 py-2 text-xs font-semibold border border-slate-300 rounded-xl hover:bg-slate-50 cursor-pointer"
                      >
                        Mark in review
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleResolveTicket(t, 'resolved')}
                        className="px-4 py-2 text-xs font-bold text-white bg-[#006e51] hover:bg-[#005841] rounded-xl cursor-pointer"
                      >
                        Resolve
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : tab === 'reviews' ? (
            <div className="space-y-4">
              {reviews.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
                  No verified customer reviews submitted yet.
                </div>
              ) : (
                reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className={`bg-white border rounded-2xl p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 ${
                      rev.flagged ? 'border-amber-300 bg-amber-50/40' : 'border-slate-200'
                    }`}
                  >
                    <div className="space-y-1 text-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-[#0b1526]">{rev.authorName}</span>
                        <span className="font-mono text-xs text-amber-600">{rev.rating}/5 ★</span>
                        <span className="font-mono text-xs text-slate-400">{rev.ticketCode}</span>
                        {rev.flagged && (
                          <span className="text-[11px] font-bold text-amber-900 bg-amber-200/80 px-2 py-0.5 rounded">
                            Flagged: {rev.flagReason || 'Pending review'}
                          </span>
                        )}
                        {rev.moderationStatus === 'hidden' && (
                          <span className="text-[11px] font-bold text-rose-800 bg-rose-100 px-2 py-0.5 rounded">
                            Hidden
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500">{rev.branchName} · {rev.serviceName}</p>
                      <p className="text-slate-800">{rev.comment || '(No comment text)'}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {rev.moderationStatus === 'hidden' ? (
                        <button
                          type="button"
                          onClick={() => void handleModerateReview(rev, 'visible')}
                          className="px-3.5 py-2 text-xs font-bold text-white bg-[#006e51] rounded-xl cursor-pointer"
                        >
                          Restore
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleModerateReview(rev, 'hidden')}
                          className="px-3.5 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl cursor-pointer"
                        >
                          Hide review
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : tab === 'templates' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {BUSINESS_TEMPLATES.map((tpl) => (
                <div key={tpl.id} className="bg-white border border-slate-200 rounded-2xl p-6">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display font-extrabold text-[#0b1526]">{tpl.name}</h3>
                    <span className="font-mono text-xs font-semibold text-[#006e51]">v{tpl.version}</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{tpl.summary}</p>
                  <p className="text-[11px] font-medium text-slate-500 mt-4 pt-3 border-t border-slate-100 capitalize">
                    Category: {tpl.category.replace('_', ' ')} · Queue: {tpl.defaults.queue.enabled ? 'Enabled' : 'Disabled'} · Appointments: {tpl.defaults.appointments.mode.replace('_', ' ')}
                  </p>
                </div>
              ))}
            </div>
          ) : tab === 'calculator' ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 max-w-2xl space-y-6">
              <div>
                <h2 className="font-display text-xl font-extrabold text-[#0b1526]">
                  SokoStyle Monthly Revenue Calculator (Illustrative)
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Scenario calculator using proposed subscription prices—not forecasts or live billing totals.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="block">
                  <span className="text-xs font-bold text-slate-700">Starter (5,000 RWF)</span>
                  <input
                    type="number"
                    min={0}
                    value={calcStarter}
                    onChange={(e) => setCalcStarter(Math.max(0, Number(e.target.value) || 0))}
                    className="mt-1.5 w-full px-3 py-2 text-sm font-mono font-bold border border-slate-300 rounded-xl"
                  />
                  <span className="block text-[11px] font-mono text-slate-500 mt-1">
                    {(calcStarter * 5000).toLocaleString()} RWF/mo
                  </span>
                </label>
                <label className="block">
                  <span className="text-xs font-bold text-slate-700">Growth (15,000 RWF)</span>
                  <input
                    type="number"
                    min={0}
                    value={calcGrowth}
                    onChange={(e) => setCalcGrowth(Math.max(0, Number(e.target.value) || 0))}
                    className="mt-1.5 w-full px-3 py-2 text-sm font-mono font-bold border border-slate-300 rounded-xl"
                  />
                  <span className="block text-[11px] font-mono text-slate-500 mt-1">
                    {(calcGrowth * 15000).toLocaleString()} RWF/mo
                  </span>
                </label>
                <label className="block">
                  <span className="text-xs font-bold text-slate-700">Multi-Branch (35,000 RWF)</span>
                  <input
                    type="number"
                    min={0}
                    value={calcMulti}
                    onChange={(e) => setCalcMulti(Math.max(0, Number(e.target.value) || 0))}
                    className="mt-1.5 w-full px-3 py-2 text-sm font-mono font-bold border border-slate-300 rounded-xl"
                  />
                  <span className="block text-[11px] font-mono text-slate-500 mt-1">
                    {(calcMulti * 35000).toLocaleString()} RWF/mo
                  </span>
                </label>
              </div>
              <div className="p-5 rounded-2xl bg-[#0b1526] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-slate-300">
                    Total paying businesses:{' '}
                    <strong className="font-mono text-white">{calcStarter + calcGrowth + calcMulti}</strong>
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Gross before taxes, hosting, payment charges, messaging, support, and operating costs.
                  </p>
                </div>
                <p className="font-display text-3xl font-extrabold text-[#19c35b] tabular-nums shrink-0">
                  {(calcStarter * 5000 + calcGrowth * 15000 + calcMulti * 35000).toLocaleString()} RWF
                </p>
              </div>
            </div>
          ) : tab === 'seo' ? (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-extrabold text-[#0b1526]">
                      Platform SEO Service Health
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Honest runtime checks for SokoStyle Search Intelligence. Shows no private customer data.
                    </p>
                  </div>
                  <a
                    href="/sitemap.xml"
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-bold text-[#006e51] hover:underline inline-flex items-center gap-1"
                  >
                    Open /sitemap.xml
                  </a>
                </div>

                {seoHealthError ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                    {seoHealthError}
                  </div>
                ) : null}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="rounded-xl border border-slate-200 p-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Content AI Drafts
                    </p>
                    <p className="text-sm font-extrabold text-[#0b1526] mt-1">
                      {seoHealth ? (seoHealth.geminiConfigured ? 'Configured' : 'Missing GEMINI_API_KEY') : 'Checking...'}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Google Search Console
                    </p>
                    <p className="text-sm font-extrabold text-amber-700 mt-1">
                      {seoHealth?.gscConfigured ? 'Connected' : 'Blocked — OAuth pending'}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Sitemap Endpoint
                    </p>
                    <p className="text-sm font-extrabold text-[#006e51] mt-1">
                      {seoHealth?.sitemapRoute || '/sitemap.xml'}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Robots Endpoint
                    </p>
                    <p className="text-sm font-extrabold text-[#006e51] mt-1">
                      {seoHealth?.robotsRoute || '/robots.txt'}
                    </p>
                  </div>
                </div>
                {seoHealth?.note && (
                  <p className="text-xs text-slate-500">{seoHealth.note}</p>
                )}
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="p-5 border-b border-slate-200">
                  <h3 className="font-display text-base font-extrabold text-[#0b1526]">
                    Business Domain & Visibility Directory ({businesses.length})
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Public status and custom domain setup across registered salons. Private customer records are never shown here.
                  </p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider text-[10px] font-bold">
                      <tr>
                        <th className="px-5 py-3">Business</th>
                        <th className="px-5 py-3">Status</th>
                        <th className="px-5 py-3">Custom Domain</th>
                        <th className="px-5 py-3">Storefront Published</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {businesses.map((biz) => (
                        <tr key={biz.id} className="hover:bg-slate-50/70">
                          <td className="px-5 py-3 font-bold text-[#0b1526]">{biz.name}</td>
                          <td className="px-5 py-3 capitalize text-slate-600">{biz.status.replace('_', ' ')}</td>
                          <td className="px-5 py-3 font-mono text-slate-700">
                            {biz.customDomain ? biz.customDomain : 'sokostyle.vercel.app'}
                          </td>
                          <td className="px-5 py-3">
                            {biz.storefrontSettings?.published === false ? (
                              <span className="font-semibold text-amber-700">Hidden (noindex)</span>
                            ) : (
                              <span className="font-semibold text-[#006e51]">Public</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="p-5 border-b border-slate-200">
                <h2 className="font-display text-base font-extrabold text-[#0b1526]">
                  Platform Administrator Audit Log
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Immutable append-only record of all superadmin actions across businesses and support cases.
                </p>
              </div>
              {auditLogs.length === 0 ? (
                <p className="p-10 text-sm text-slate-500 text-center">
                  No platform administrator actions logged yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {auditLogs.map((log) => (
                    <div key={log.id} className="p-5 text-xs flex items-start justify-between gap-4">
                      <div>
                        <p className="font-bold text-[#0b1526]">
                          {log.action.replace(/_/g, ' ')} — {log.targetName}
                        </p>
                        <p className="text-slate-600 mt-0.5">Reason: {log.reason}</p>
                        <p className="text-slate-400 mt-1">
                          By {log.actorName} ({log.actorEmail})
                        </p>
                      </div>
                      <span className="font-mono text-[11px] text-[#006e51] font-semibold capitalize shrink-0">
                        {log.targetType.replace('_', ' ')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
