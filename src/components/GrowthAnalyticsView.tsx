import { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Crown,
  Megaphone,
  MessageCircle,
  Plus,
  Trash2,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { formatRwf } from '../data/templates';
import {
  createCampaign,
  deleteCampaign,
  loadCampaigns,
  updateCampaignStatus,
} from '../lib/commerceService';
import { loadSeoEvents } from '../lib/seoService';
import type { BusinessBundle } from '../lib/firestoreService';
import type {
  BusinessRecord,
  BusinessRole,
  MarketingCampaignRecord,
  SeoEventRecord,
} from '../types/sokostyle';

interface GrowthAnalyticsViewProps {
  user: User;
  business: BusinessRecord;
  bundle: BusinessBundle;
  activeRole: BusinessRole;
}

export function GrowthAnalyticsView({
  user,
  business,
  bundle,
  activeRole,
}: GrowthAnalyticsViewProps) {
  const [subTab, setSubTab] = useState<'analytics' | 'loyalty' | 'campaigns'>('analytics');
  const [campaigns, setCampaigns] = useState<MarketingCampaignRecord[]>([]);
  const [seoEvents, setSeoEvents] = useState<SeoEventRecord[]>([]);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [channel, setChannel] = useState<'whatsapp' | 'announcement' | 'qr'>('whatsapp');
  const [audience, setAudience] = useState<'all' | 'returning' | 'inactive'>('returning');
  const [message, setMessage] = useState('');
  const [discountCode, setDiscountCode] = useState('');

  const canEditCampaigns = activeRole === 'owner' || activeRole === 'business_manager';

  const reloadCampaigns = async () => {
    try {
      setCampaigns(await loadCampaigns(business.id));
    } catch {
      setCampaigns([]);
    }
  };

  useEffect(() => {
    let active = true;
    void loadSeoEvents(business.id).then((rows) => {
      if (active) setSeoEvents(rows);
    });
    if (canEditCampaigns || activeRole === 'branch_manager') {
      void reloadCampaigns();
    }
    return () => {
      active = false;
    };
  }, [business.id, canEditCampaigns, activeRole]);

  // Real Analytics derived straight from Firestore bundle
  const analytics = useMemo(() => {
    const paid = bundle.payments.filter((p) => p.status === 'paid' || p.status === 'partial');
    const totalRevenue = paid.reduce((s, p) => s + (p.amountReceivedRwf || 0), 0);

    const byService = new Map<string, { count: number; revenue: number }>();
    for (const p of paid) {
      const k = p.serviceName || 'Service';
      const cur = byService.get(k) ?? { count: 0, revenue: 0 };
      cur.count += 1;
      cur.revenue += p.amountReceivedRwf || 0;
      byService.set(k, cur);
    }

    const byStaff = new Map<string, { count: number; revenue: number }>();
    for (const p of paid) {
      const k = p.staffName || 'Unassigned';
      const cur = byStaff.get(k) ?? { count: 0, revenue: 0 };
      cur.count += 1;
      cur.revenue += p.amountReceivedRwf || 0;
      byStaff.set(k, cur);
    }

    const byBranch = new Map<string, number>();
    for (const p of paid) {
      const k = p.branchName || business.name;
      byBranch.set(k, (byBranch.get(k) ?? 0) + (p.amountReceivedRwf || 0));
    }

    const peakHours = new Map<string, number>();
    for (const a of bundle.appointments) {
      const hour = (a.scheduledTime || '09:00').slice(0, 2) + ':00';
      peakHours.set(hour, (peakHours.get(hour) ?? 0) + 1);
    }

    const totalAppts = bundle.appointments.length;
    const cancelled = bundle.appointments.filter((a) => a.status === 'cancelled').length;
    const noShows = bundle.appointments.filter((a) => a.status === 'no_show').length;
    const cancelRate = totalAppts > 0 ? Math.round((cancelled / totalAppts) * 100) : 0;
    const noShowRate = totalAppts > 0 ? Math.round((noShows / totalAppts) * 100) : 0;

    const repeatCustomers = bundle.customers.filter((c) => c.visitsCount >= 2).length;
    const retentionPct =
      bundle.customers.length > 0 ? Math.round((repeatCustomers / bundle.customers.length) * 100) : 0;

    const storefrontVisits = seoEvents.filter((e) => e.eventType === 'landing_view').length;
    const productViews = seoEvents.filter((e) => e.eventType === 'product_view').length;
    const whatsappInquiries = seoEvents.filter((e) => e.eventType === 'enquiry_click');
    const inquiryByProduct = new Map<string, number>();
    for (const ev of whatsappInquiries) {
      if (!ev.itemName) continue;
      inquiryByProduct.set(ev.itemName, (inquiryByProduct.get(ev.itemName) ?? 0) + 1);
    }

    return {
      totalRevenue,
      topServices: Array.from(byService.entries()).sort((a, b) => b[1].revenue - a[1].revenue).slice(0, 6),
      topStaff: Array.from(byStaff.entries()).sort((a, b) => b[1].revenue - a[1].revenue).slice(0, 6),
      byBranch: Array.from(byBranch.entries()).sort((a, b) => b[1] - a[1]),
      peakHours: Array.from(peakHours.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5),
      totalAppts,
      cancelRate,
      noShowRate,
      retentionPct,
      repeatCustomers,
      storefrontVisits,
      productViews,
      whatsappInquiriesCount: whatsappInquiries.length,
      topInquiredProducts: Array.from(inquiryByProduct.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6),
    };
  }, [bundle, business.name, seoEvents]);

  // Real Loyalty Tiers from actual customer visit & spend history
  const loyalty = useMemo(() => {
    const vip = bundle.customers.filter((c) => c.visitsCount >= 5 || c.totalSpentRwf >= 50000);
    const regulars = bundle.customers.filter(
      (c) => !vip.includes(c) && c.visitsCount >= 2,
    );
    const newcomers = bundle.customers.filter((c) => c.visitsCount <= 1);
    return { vip, regulars, newcomers };
  }, [bundle.customers]);

  const audienceCount =
    audience === 'all'
      ? bundle.customers.length
      : audience === 'returning'
        ? loyalty.vip.length + loyalty.regulars.length
        : loyalty.newcomers.length;

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) {
      setError('Enter a campaign title and message.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await createCampaign(user, business.id, {
        title,
        channel,
        audience,
        message,
        discountCode,
        recipientCount: audienceCount,
      });
      setTitle('');
      setMessage('');
      setDiscountCode('');
      setNotice('Campaign saved. Use WhatsApp share buttons below to reach your customers directly.');
      await reloadCampaigns();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save campaign.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0b1526]">
          Growth, Loyalty &amp; Analytics
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Real insights from your recorded visits, bookings, and sales — plus customer loyalty tiers and shareable campaigns.
        </p>
      </div>

      {error && <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800">{error}</div>}
      {notice && (
        <div className="p-3.5 rounded-xl bg-[#ecfdf5] border border-[#a7f3d0] text-xs font-semibold text-[#006e51] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <div className="inline-flex rounded-xl bg-slate-100 p-1">
        {(
          [
            { id: 'analytics', label: 'Analytics' },
            { id: 'loyalty', label: 'Loyalty Tiers' },
            { id: 'campaigns', label: `Campaigns (${campaigns.length})` },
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

      {subTab === 'analytics' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Retention Rate</p>
              <p className="font-display text-3xl font-extrabold text-[#006e51] mt-1 tabular-nums">{analytics.retentionPct}%</p>
              <p className="text-[11px] text-slate-500">{analytics.repeatCustomers} returning clients</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Cancellation Rate</p>
              <p className="font-display text-3xl font-extrabold text-[#0b1526] mt-1 tabular-nums">{analytics.cancelRate}%</p>
              <p className="text-[11px] text-slate-500">of {analytics.totalAppts} bookings</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">No-Show Rate</p>
              <p className="font-display text-3xl font-extrabold text-[#0b1526] mt-1 tabular-nums">{analytics.noShowRate}%</p>
              <p className="text-[11px] text-slate-500">across recorded bookings</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Total Revenue</p>
              <p className="font-display text-2xl font-extrabold text-[#006e51] mt-1 tabular-nums">{formatRwf(analytics.totalRevenue)}</p>
              <p className="text-[11px] text-slate-500">recorded paid ledger</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Storefront Visits</p>
              <p className="font-display text-2xl font-extrabold text-[#0b1526] mt-1 tabular-nums">{analytics.storefrontVisits}</p>
              <p className="text-[11px] text-slate-500">recent public views</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Product Views</p>
              <p className="font-display text-2xl font-extrabold text-[#0b1526] mt-1 tabular-nums">{analytics.productViews}</p>
              <p className="text-[11px] text-slate-500">quick-view opens</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">WhatsApp Inquiries</p>
              <p className="font-display text-2xl font-extrabold text-[#006e51] mt-1 tabular-nums">{analytics.whatsappInquiriesCount}</p>
              <p className="text-[11px] text-slate-500">price &amp; order messages started</p>
            </div>
          </div>

          {analytics.topInquiredProducts.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2.5">
              <h2 className="font-display text-sm font-extrabold text-[#0b1526] inline-flex items-center gap-2">
                <MessageCircle className="w-4 h-4 text-[#006e51]" /> Top Inquired Products (WhatsApp)
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {analytics.topInquiredProducts.map(([prodName, count]) => (
                  <div key={prodName} className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 text-xs font-semibold">
                    <span className="truncate pr-2 text-[#0b1526]">{prodName}</span>
                    <span className="font-mono text-[#006e51] tabular-nums">{count} {count === 1 ? 'inquiry' : 'inquiries'}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <h2 className="font-display text-sm font-extrabold text-[#0b1526] inline-flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#006e51]" /> Top Services by Revenue
              </h2>
              {analytics.topServices.length === 0 ? (
                <p className="text-xs text-slate-500 py-4">No paid sales yet.</p>
              ) : (
                analytics.topServices.map(([name, d]) => {
                  const pct = analytics.totalRevenue > 0 ? Math.round((d.revenue / analytics.totalRevenue) * 100) : 0;
                  return (
                    <div key={name} className="space-y-1">
                      <div className="flex justify-between text-xs font-semibold">
                        <span className="truncate pr-2">{name} ({d.count})</span>
                        <span className="font-mono tabular-nums shrink-0">{formatRwf(d.revenue)}</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full bg-[#006e51] rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <h2 className="font-display text-sm font-extrabold text-[#0b1526]">Staff Performance</h2>
              {analytics.topStaff.length === 0 ? (
                <p className="text-xs text-slate-500 py-4">No paid sales yet.</p>
              ) : (
                analytics.topStaff.map(([name, d]) => {
                  const pct = analytics.totalRevenue > 0 ? Math.round((d.revenue / analytics.totalRevenue) * 100) : 0;
                  return (
                    <div key={name} className="space-y-1">
                      <div className="flex justify-between text-xs font-semibold">
                        <span>{name} ({d.count} tickets)</span>
                        <span className="font-mono tabular-nums">{formatRwf(d.revenue)}</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full bg-[#0b1526] rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <h2 className="font-display text-sm font-extrabold text-[#0b1526]">Peak Booking Hours</h2>
              {analytics.peakHours.length === 0 ? (
                <p className="text-xs text-slate-500 py-4">No appointments booked yet.</p>
              ) : (
                analytics.peakHours.map(([hr, count]) => (
                  <div key={hr} className="flex items-center justify-between text-xs py-1 border-b border-slate-100 last:border-b-0">
                    <span className="font-mono font-bold text-[#0b1526]">{hr}</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#ecfdf5] text-[#006e51] font-bold">{count} booking(s)</span>
                  </div>
                ))
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <h2 className="font-display text-sm font-extrabold text-[#0b1526]">Branch Revenue</h2>
              {analytics.byBranch.length === 0 ? (
                <p className="text-xs text-slate-500 py-4">No branch revenue recorded yet.</p>
              ) : (
                analytics.byBranch.map(([br, amt]) => (
                  <div key={br} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 last:border-b-0">
                    <span className="font-semibold text-[#0b1526]">{br}</span>
                    <span className="font-mono font-bold text-[#006e51] tabular-nums">{formatRwf(amt)}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {subTab === 'loyalty' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {[
            { title: 'VIP Members (5+ visits or 50k+ RWF)', list: loyalty.vip, badge: 'bg-amber-50 text-amber-800 border-amber-200' },
            { title: 'Regulars (2–4 visits)', list: loyalty.regulars, badge: 'bg-[#ecfdf5] text-[#006e51] border-[#a7f3d0]' },
            { title: 'Newcomers (1 visit)', list: loyalty.newcomers, badge: 'bg-slate-100 text-slate-700 border-slate-200' },
          ].map((tier) => (
            <div key={tier.title} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-extrabold text-[#0b1526] inline-flex items-center gap-1.5">
                  <Crown className="w-3.5 h-3.5 text-amber-500" />
                  {tier.title}
                </p>
                <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${tier.badge}`}>
                  {tier.list.length}
                </span>
              </div>
              {tier.list.length === 0 ? (
                <p className="text-xs text-slate-400">No customers in this tier yet.</p>
              ) : (
                <ul className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
                  {tier.list.slice(0, 20).map((c) => (
                    <li key={c.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-bold text-[#0b1526] truncate">{c.name}</p>
                        <p className="text-[11px] text-slate-500">{c.visitsCount} visits · {formatRwf(c.totalSpentRwf)}</p>
                      </div>
                      {c.phone && (
                        <a
                          href={`https://wa.me/${c.phone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(`Hello ${c.name}, thank you for visiting ${business.name}!`)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1.5 rounded-lg bg-[#ecfdf5] text-[#006e51] hover:bg-emerald-100 shrink-0"
                          title="Send WhatsApp thank you"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}

      {subTab === 'campaigns' && (
        <div className="space-y-5">
          {canEditCampaigns && (
            <form onSubmit={(e) => void handleCreateCampaign(e)} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <h2 className="font-display text-sm font-extrabold text-[#0b1526] inline-flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-[#006e51]" /> Create Marketing Campaign
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input type="text" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Campaign title *" className="px-3 py-2 text-xs border border-slate-300 rounded-xl" />
                <select value={channel} onChange={(e) => setChannel(e.target.value as 'whatsapp' | 'announcement' | 'qr')} className="px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white">
                  <option value="whatsapp">WhatsApp Message</option>
                  <option value="announcement">Website Announcement</option>
                  <option value="qr">QR Promo</option>
                </select>
                <select value={audience} onChange={(e) => setAudience(e.target.value as 'all' | 'returning' | 'inactive')} className="px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white">
                  <option value="all">All Customers ({bundle.customers.length})</option>
                  <option value="returning">Returning ({loyalty.vip.length + loyalty.regulars.length})</option>
                  <option value="inactive">New / Win-back ({loyalty.newcomers.length})</option>
                </select>
                <input type="text" value={discountCode} onChange={(e) => setDiscountCode(e.target.value)} placeholder="Promo code (optional)" className="px-3 py-2 text-xs font-mono border border-slate-300 rounded-xl uppercase" />
              </div>
              <textarea rows={2} required value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Write the message you'll share with customers…" className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl" />
              <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#006e51] text-white text-xs font-extrabold cursor-pointer">
                <Plus className="w-3.5 h-3.5" /> Save Campaign ({audienceCount} recipients)
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {campaigns.length === 0 ? (
              <p className="text-xs text-slate-500 col-span-full py-6 text-center">No campaigns created yet.</p>
            ) : (
              campaigns.map((c) => (
                <div key={c.id} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-extrabold text-[#0b1526]">{c.title}</p>
                      <p className="text-[11px] text-slate-500 capitalize">{c.channel} · {c.audience} · {c.recipientCount} clients</p>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-[#ecfdf5] text-[#006e51] text-[10px] font-bold uppercase">{c.status}</span>
                  </div>
                  <p className="text-xs text-slate-700">{c.message}</p>
                  {c.discountCode && <p className="text-[11px] font-mono font-bold text-[#006e51]">Code: {c.discountCode}</p>}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(`${c.message}${c.discountCode ? ` Use code: ${c.discountCode}` : ''}`)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#ecfdf5] text-[#006e51] text-[11px] font-bold hover:bg-emerald-100"
                    >
                      <MessageCircle className="w-3 h-3" /> Share on WhatsApp
                    </a>
                    {canEditCampaigns && c.status !== 'sent' && (
                      <button
                        type="button"
                        onClick={() => void updateCampaignStatus(business.id, c.id, 'sent').then(() => reloadCampaigns())}
                        className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-bold hover:bg-slate-200 cursor-pointer"
                      >
                        Mark Sent
                      </button>
                    )}
                    {canEditCampaigns && (
                      <button
                        type="button"
                        onClick={() => void deleteCampaign(business.id, c.id).then(() => reloadCampaigns())}
                        className="ml-auto p-1.5 rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
