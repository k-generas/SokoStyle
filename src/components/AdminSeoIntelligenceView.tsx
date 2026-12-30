import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Globe,
  MapPin,
  Plug,
  Plus,
  Save,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  DISCOVERY_CATEGORIES,
  DISCOVERY_LOCATIONS,
  DISCOVERY_SERVICES,
  KEYWORD_GROUP_LABELS,
  SEO_KEYWORDS_100,
  detectKeywordCannibalization,
  type KeywordAudience,
  type KeywordGroupId,
} from '../data/seoKeywords';
import { BUSINESS_ACQUISITION_PAGES } from '../data/businessAcquisitionPages';
import {
  loadPlatformGlobalConfig,
  loadPublicBusinesses,
  savePlatformGlobalConfig,
} from '../lib/platformService';
import { SUPPORTED_COUNTRIES } from '../lib/countriesConfig';
import { DOMAIN_CONFIG, RESERVED_SUBDOMAINS } from '../lib/domainConfig';
import { EXTERNAL_INTEGRATION_SLOTS } from '../lib/integrations';
import { getProvidersForCountry } from '../lib/paymentProviders';
import type { BusinessRecord, PublicBusinessRecord } from '../types/sokostyle';
import { useEffect } from 'react';

interface AdminSeoIntelligenceViewProps {
  adminUser?: User;
  businesses: BusinessRecord[];
  seoHealth: {
    status?: string;
    ok?: boolean;
    geminiConfigured: boolean;
    gscConfigured?: boolean;
    searchConsoleOAuthConfigured?: boolean;
    sitemapRoute?: string;
    robotsRoute?: string;
    note?: string;
  } | null;
  seoHealthError: string | null;
}

type SubTab = 'overview' | 'keywords' | 'pages' | 'local' | 'domains' | 'global';

const ALL_PLATFORM_LANGS = [
  { code: 'en', label: 'English' },
  { code: 'fr', label: 'Français' },
  { code: 'rw', label: 'Kinyarwanda' },
  { code: 'sw', label: 'Kiswahili' },
];

export function AdminSeoIntelligenceView({
  adminUser,
  businesses,
  seoHealth,
  seoHealthError,
}: AdminSeoIntelligenceViewProps) {
  const [subTab, setSubTab] = useState<SubTab>('overview');
  const [kwSearch, setKwSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState<'all' | KeywordGroupId>('all');
  const [audienceFilter, setAudienceFilter] = useState<'all' | KeywordAudience>('all');
  const [publicBusinesses, setPublicBusinesses] = useState<PublicBusinessRecord[]>([]);

  // Editable global platform config (platformConfig/global)
  const [countryAvail, setCountryAvail] = useState<Record<string, 'live' | 'beta' | 'coming_soon'>>(() => {
    const init: Record<string, 'live' | 'beta' | 'coming_soon'> = {};
    SUPPORTED_COUNTRIES.forEach((c) => {
      init[c.code] = c.availability === 'live' ? 'live' : 'coming_soon';
    });
    return init;
  });
  const [enabledLangs, setEnabledLangs] = useState<string[]>(['en', 'fr', 'rw', 'sw']);
  const [extraReserved, setExtraReserved] = useState<string[]>([]);
  const [newReserved, setNewReserved] = useState('');
  const [savingGlobal, setSavingGlobal] = useState(false);
  const [globalNotice, setGlobalNotice] = useState<string | null>(null);
  const [globalError, setGlobalError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void loadPublicBusinesses()
      .then((list) => {
        if (active) setPublicBusinesses(list.filter((b) => b.storefrontSettings?.published !== false));
      })
      .catch(() => {
        if (active) setPublicBusinesses([]);
      });
    void loadPlatformGlobalConfig().then((cfg) => {
      if (!active || !cfg) return;
      if (cfg.countryAvailability) {
        setCountryAvail((prev) => ({ ...prev, ...cfg.countryAvailability }));
      }
      if (cfg.enabledLanguages?.length) setEnabledLangs(cfg.enabledLanguages);
      if (cfg.extraReservedSubdomains) setExtraReserved(cfg.extraReservedSubdomains);
    });
    return () => {
      active = false;
    };
  }, []);

  const countForLocation = (matchTerms: string[]): number => {
    return publicBusinesses.filter((b) => {
      const hay = [
        b.primaryDistrict,
        b.seoMeta?.location?.province,
        b.seoMeta?.location?.district,
        b.seoMeta?.location?.sector,
        b.seoMeta?.location?.neighborhood,
        b.seoMeta?.location?.landmark,
        ...b.branches.map((br) => `${br.district} ${br.address}`),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return matchTerms.some((t) => hay.includes(t.toLowerCase()));
    }).length;
  };

  const cannibalizationWarnings = useMemo(() => detectKeywordCannibalization(SEO_KEYWORDS_100), []);

  const landingPages = useMemo(() => {
    const pages: Array<{ path: string; type: string; audience: string; status: 'published' | 'data_gated' }> = [
      { path: '/', type: 'Homepage', audience: 'Both', status: 'published' },
      { path: '/explore', type: 'Marketplace', audience: 'Customer', status: 'published' },
      { path: '/categories', type: 'Category Index', audience: 'Customer', status: 'published' },
      ...DISCOVERY_CATEGORIES.map((c) => ({
        path: `/categories/${c.slug}`,
        type: 'Category Page',
        audience: 'Customer',
        status: 'published' as const,
      })),
      { path: '/services', type: 'Services & Prices', audience: 'Customer', status: 'published' },
      ...DISCOVERY_SERVICES.map((s) => ({
        path: `/services/${s.slug}`,
        type: 'Service Discovery',
        audience: 'Customer',
        status: 'published' as const,
      })),
      { path: '/locations', type: 'Location Index', audience: 'Customer', status: 'published' },
      ...DISCOVERY_LOCATIONS.map((l) => {
        const hasBiz = countForLocation(l.matchTerms) > 0;
        return {
          path: `/locations/${l.slug}`,
          type: 'Location Page',
          audience: 'Customer',
          status: hasBiz ? ('published' as const) : ('data_gated' as const),
        };
      }),
      { path: '/for-businesses', type: 'Business Hub', audience: 'Business Owner', status: 'published' },
      ...BUSINESS_ACQUISITION_PAGES.map((p) => ({
        path: `/for-businesses/${p.slug}`,
        type: 'Software Feature',
        audience: 'Business Owner',
        status: 'published' as const,
      })),
      { path: '/pricing', type: 'Pricing', audience: 'Business Owner', status: 'published' },
      { path: '/offers', type: 'Promotions', audience: 'Customer', status: 'published' },
    ];
    return pages;
  }, [publicBusinesses]);

  const filteredKeywords = useMemo(() => {
    return SEO_KEYWORDS_100.filter((kw) => {
      if (groupFilter !== 'all' && kw.groupId !== groupFilter) return false;
      if (audienceFilter !== 'all' && kw.audience !== audienceFilter) return false;
      if (kwSearch.trim()) {
        const q = kwSearch.trim().toLowerCase();
        return (
          kw.keyword.toLowerCase().includes(q) ||
          kw.id.toLowerCase().includes(q) ||
          kw.destinationUrl.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [kwSearch, groupFilter, audienceFilter]);

  const gscReady = Boolean(seoHealth?.gscConfigured || seoHealth?.searchConsoleOAuthConfigured);
  const publishedPagesCount = landingPages.filter((p) => p.status === 'published').length;
  const dataGatedCount = landingPages.filter((p) => p.status === 'data_gated').length;

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {(
          [
            { id: 'overview', label: 'Overview & Health' },
            { id: 'keywords', label: '100 Keywords' },
            { id: 'pages', label: `Landing Pages (${landingPages.length})` },
            { id: 'local', label: 'Local Coverage' },
            { id: 'domains', label: `Domains (${businesses.length})` },
            { id: 'global', label: `Countries & Global (${SUPPORTED_COUNTRIES.length})` },
          ] as Array<{ id: SubTab; label: string }>
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
              subTab === t.id
                ? 'bg-[#0b1526] text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:text-[#0b1526]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {subTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Mapped Keywords</p>
              <p className="font-display text-2xl font-extrabold text-[#0b1526] mt-1">{SEO_KEYWORDS_100.length}</p>
              <p className="text-[11px] text-slate-500 mt-0.5">60 customer · 40 business owner</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Indexable Pages</p>
              <p className="font-display text-2xl font-extrabold text-[#006e51] mt-1">{publishedPagesCount}</p>
              <p className="text-[11px] text-slate-500 mt-0.5">{dataGatedCount} empty locations auto-noindex</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Cannibalization</p>
              <p className="font-display text-2xl font-extrabold text-[#0b1526] mt-1">{cannibalizationWarnings.length}</p>
              <p className="text-[11px] text-slate-500 mt-0.5">Primary keyword conflicts</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Search Console</p>
              <p className={`text-sm font-extrabold mt-2 ${gscReady ? 'text-[#006e51]' : 'text-amber-700'}`}>
                {gscReady ? 'OAuth configured' : 'Not connected'}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">No fabricated clicks/impressions</p>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-extrabold text-[#0b1526]">
                  Platform SEO Service Health
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Honest runtime checks for SokoStyle Search Acquisition. Contains zero private customer data.
                </p>
              </div>
              <a
                href="/sitemap.xml"
                target="_blank"
                rel="noreferrer"
                className="text-xs font-bold text-[#006e51] hover:underline inline-flex items-center gap-1"
              >
                Open /sitemap.xml <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>

            {seoHealthError && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                {seoHealthError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="font-bold text-slate-400 uppercase text-[10px]">Content AI Drafts</p>
                <p className="font-extrabold text-[#0b1526] mt-1">
                  {seoHealth ? (seoHealth.geminiConfigured ? 'Configured' : 'Missing GEMINI_API_KEY') : 'Static / Unknown'}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="font-bold text-slate-400 uppercase text-[10px]">Robots &amp; Sitemap</p>
                <p className="font-extrabold text-[#006e51] mt-1">
                  /robots.txt · /sitemap.xml
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="font-bold text-slate-400 uppercase text-[10px]">Hosting Strategy</p>
                <p className="font-extrabold text-[#0b1526] mt-1">
                  Works on sokostyle.vercel.app
                </p>
              </div>
            </div>
          </div>

          {cannibalizationWarnings.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 space-y-2">
              <div className="flex items-center gap-2 text-amber-900 font-extrabold text-sm">
                <AlertTriangle className="w-4 h-4" /> Cannibalization Alerts
              </div>
              {cannibalizationWarnings.map((w) => (
                <p key={w.intentKey} className="text-xs text-amber-800">
                  <strong>{w.keyword}</strong> → {w.competingUrls.join(' vs ')}
                </p>
              ))}
            </div>
          )}
        </div>
      )}

      {subTab === 'keywords' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-slate-200 space-y-3">
            <div>
              <h2 className="font-display text-base font-extrabold text-[#0b1526]">
                Complete 100-Keyword Intelligence Database
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Search demand, impressions, clicks, CTR, and rankings stay blank (<code className="font-mono">—</code>) until real Google Search Console data is connected.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={kwSearch}
                  onChange={(e) => setKwSearch(e.target.value)}
                  placeholder="Filter keyword, ID, or target URL..."
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-xs"
                />
              </div>
              <select
                value={audienceFilter}
                onChange={(e) => setAudienceFilter(e.target.value as 'all' | KeywordAudience)}
                className="px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold"
              >
                <option value="all">All Audiences</option>
                <option value="customer">Customer</option>
                <option value="business_owner">Business Owner</option>
              </select>
              <select
                value={groupFilter}
                onChange={(e) => setGroupFilter(e.target.value as 'all' | KeywordGroupId)}
                className="px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold"
              >
                <option value="all">All 10 Groups</option>
                {(Object.keys(KEYWORD_GROUP_LABELS) as KeywordGroupId[]).map((g) => (
                  <option key={g} value={g}>{KEYWORD_GROUP_LABELS[g]}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">ID</th>
                  <th className="px-4 py-3">Keyword</th>
                  <th className="px-4 py-3">Intent</th>
                  <th className="px-4 py-3">Target URL</th>
                  <th className="px-4 py-3">Tier</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">GSC Data</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredKeywords.map((kw) => (
                  <tr key={kw.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 font-mono text-slate-500">{kw.id}</td>
                    <td className="px-4 py-2.5 font-bold text-[#0b1526]">{kw.keyword}</td>
                    <td className="px-4 py-2.5 capitalize text-slate-600">{kw.intent.replace(/_/g, ' ')}</td>
                    <td className="px-4 py-2.5 font-mono text-[#006e51]">{kw.destinationUrl}</td>
                    <td className="px-4 py-2.5 capitalize text-slate-600">{kw.tier}</td>
                    <td className="px-4 py-2.5">
                      {kw.pageStatus === 'published' ? (
                        <span className="font-bold text-[#006e51]">Published</span>
                      ) : (
                        <span className="font-bold text-amber-700">Data-gated</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-slate-400">
                      {kw.impressions !== null ? `${kw.clicks ?? 0}/${kw.impressions}` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'pages' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-slate-200">
            <h2 className="font-display text-base font-extrabold text-[#0b1526]">
              Public Acquisition Landing Page Inventory
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Every canonical public route pre-rendered for crawlers on Vercel and included in sitemap generation.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3">Route</th>
                  <th className="px-5 py-3">Page Type</th>
                  <th className="px-5 py-3">Audience</th>
                  <th className="px-5 py-3">Index Policy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {landingPages.map((p) => (
                  <tr key={p.path} className="hover:bg-slate-50/70">
                    <td className="px-5 py-2.5 font-mono font-bold text-[#006e51]">
                      <a href={p.path} target="_blank" rel="noreferrer" className="hover:underline inline-flex items-center gap-1">
                        {p.path} <ExternalLink className="w-3 h-3" />
                      </a>
                    </td>
                    <td className="px-5 py-2.5 text-slate-700">{p.type}</td>
                    <td className="px-5 py-2.5 text-slate-600">{p.audience}</td>
                    <td className="px-5 py-2.5">
                      {p.status === 'published' ? (
                        <span className="inline-flex items-center gap-1 font-bold text-[#006e51]">
                          <CheckCircle2 className="w-3.5 h-3.5" /> index, follow
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-bold text-amber-700">
                          <ShieldCheck className="w-3.5 h-3.5" /> noindex (0 listings)
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'local' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-slate-200">
            <h2 className="font-display text-base font-extrabold text-[#0b1526]">
              Rwanda Local SEO Coverage &amp; Empty Page Guard
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Locations without active registered businesses are automatically set to <code className="font-mono">noindex</code> to prevent doorway pages.
            </p>
          </div>
          <div className="divide-y divide-slate-100">
            {DISCOVERY_LOCATIONS.map((loc) => {
              const count = countForLocation(loc.matchTerms);
              return (
                <div key={loc.slug} className="px-5 py-3.5 flex items-center justify-between gap-4 text-xs">
                  <div className="flex items-center gap-2.5">
                    <MapPin className="w-4 h-4 text-[#006e51]" />
                    <div>
                      <p className="font-bold text-[#0b1526]">{loc.label}</p>
                      <p className="text-slate-500">{loc.level} · {loc.parent}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className={`font-extrabold ${count > 0 ? 'text-[#006e51]' : 'text-amber-700'}`}>
                      {count} business{count === 1 ? '' : 'es'}
                    </p>
                    <p className="text-[11px] text-slate-400">{count > 0 ? 'Indexable' : 'Auto noindex'}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {subTab === 'domains' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#006e51]" />
            <div>
              <h2 className="font-display text-base font-extrabold text-[#0b1526]">
                Business Domain &amp; Visibility Directory ({businesses.length})
              </h2>
              <p className="text-xs text-slate-500">
                Shows public storefront publish state and custom domain mapping. Zero customer PII.
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3">Business</th>
                  <th className="px-5 py-3">Country / Currency</th>
                  <th className="px-5 py-3">Slug / Mode</th>
                  <th className="px-5 py-3">Custom Domain Status</th>
                  <th className="px-5 py-3">Visibility</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {businesses.map((biz) => (
                  <tr key={biz.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-bold text-[#0b1526]">{biz.name}</td>
                    <td className="px-5 py-3 text-slate-600">
                      {(biz.country || 'RW').toUpperCase()} · {biz.currency || 'RWF'}
                    </td>
                    <td className="px-5 py-3 font-mono text-slate-700">
                      <div>{biz.storefrontSlug || '(default)'}</div>
                      <div className="text-[10px] text-slate-400">
                        mode: {biz.preferredDomainMode || 'platform'}
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <div className="font-mono text-slate-700">
                        {biz.customDomain || DOMAIN_CONFIG.publicOrigin.replace(/^https?:\/\//, '')}
                      </div>
                      <div className="text-[10px] text-slate-500 capitalize">
                        {(biz.customDomainStatus || 'not_connected').replace(/_/g, ' ')}
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      {biz.storefrontSettings?.published === false ? (
                        <span className="font-bold text-amber-700">Hidden (noindex)</span>
                      ) : (
                        <span className="font-bold text-[#006e51]">Public</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'global' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-extrabold text-[#0b1526]">
                  Global Domain &amp; Routing Configuration
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Environment-driven hosts. Keeps current Vercel URL active until a custom domain is purchased and wired.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="rounded-xl border border-slate-200 p-3.5">
                <p className="font-bold text-slate-400 uppercase text-[10px]">Public Origin</p>
                <p className="font-mono font-bold text-[#0b1526] mt-1 break-all">{DOMAIN_CONFIG.publicOrigin}</p>
              </div>
              <div className="rounded-xl border border-slate-200 p-3.5">
                <p className="font-bold text-slate-400 uppercase text-[10px]">Primary Domain</p>
                <p className="font-mono font-bold text-[#0b1526] mt-1">
                  {DOMAIN_CONFIG.primaryDomain || 'Not set (using Vercel)'}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-3.5">
                <p className="font-bold text-slate-400 uppercase text-[10px]">Dashboard Host</p>
                <p className="font-mono font-bold text-[#0b1526] mt-1">
                  {DOMAIN_CONFIG.dashboardHost || 'Not configured'}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-3.5">
                <p className="font-bold text-slate-400 uppercase text-[10px]">Subdomain Base</p>
                <p className="font-mono font-bold text-[#0b1526] mt-1">
                  {DOMAIN_CONFIG.storefrontSubdomainBase || 'Pending wildcard DNS'}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-extrabold text-[#0b1526]">
                  Global Languages &amp; Country Availability (Persisted in Firestore)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Changes save to <span className="font-mono">platformConfig/global</span> and are recorded in the immutable admin audit log.
                </p>
              </div>
              {adminUser && (
                <button
                  type="button"
                  disabled={savingGlobal}
                  onClick={async () => {
                    setSavingGlobal(true);
                    setGlobalError(null);
                    setGlobalNotice(null);
                    try {
                      await savePlatformGlobalConfig(adminUser, {
                        countryAvailability: countryAvail,
                        enabledLanguages: enabledLangs.length ? enabledLangs : ['en'],
                        extraReservedSubdomains: extraReserved,
                      });
                      setGlobalNotice('Saved global configuration to platformConfig/global.');
                    } catch (err) {
                      setGlobalError(err instanceof Error ? err.message : 'Unable to save global config.');
                    } finally {
                      setSavingGlobal(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#006e51] hover:bg-[#005841] text-white text-xs font-bold cursor-pointer disabled:opacity-50 shrink-0"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingGlobal ? 'Saving...' : 'Save global config'}
                </button>
              )}
            </div>

            {globalError && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                {globalError}
              </p>
            )}
            {globalNotice && (
              <p className="text-xs text-[#006e51] bg-[#ecfdf5] border border-[#a7f3d0] rounded-xl px-3 py-2 font-semibold">
                {globalNotice}
              </p>
            )}

            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Enabled Platform Languages
              </p>
              <div className="flex flex-wrap gap-2">
                {ALL_PLATFORM_LANGS.map((lang) => {
                  const active = enabledLangs.includes(lang.code);
                  return (
                    <button
                      key={lang.code}
                      type="button"
                      disabled={!adminUser}
                      onClick={() =>
                        setEnabledLangs((prev) =>
                          prev.includes(lang.code)
                            ? prev.length > 1
                              ? prev.filter((l) => l !== lang.code)
                              : prev
                            : [...prev, lang.code],
                        )
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer disabled:opacity-60 ${
                        active
                          ? 'bg-[#0b1526] text-white border-[#0b1526]'
                          : 'bg-white text-slate-600 border-slate-300'
                      }`}
                    >
                      {lang.label} ({lang.code.toUpperCase()})
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {SUPPORTED_COUNTRIES.map((c) => {
              const providers = getProvidersForCountry(c.code);
              const count = businesses.filter((b) => (b.country || 'RW').toUpperCase() === c.code).length;
              const currentAvail = countryAvail[c.code] ?? (c.availability === 'live' ? 'live' : 'coming_soon');
              return (
                <div key={c.code} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-base font-extrabold text-[#0b1526]">
                        {c.flag} {c.name} <span className="font-mono text-xs text-slate-400">/{c.urlPrefix}</span>
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {c.defaultCurrency} · {c.timezone} · {c.supportedLanguages.join(', ').toUpperCase()}
                      </p>
                    </div>
                    {adminUser ? (
                      <select
                        value={currentAvail}
                        onChange={(e) =>
                          setCountryAvail((prev) => ({
                            ...prev,
                            [c.code]: e.target.value as 'live' | 'beta' | 'coming_soon',
                          }))
                        }
                        className="px-2 py-1 rounded-md text-[11px] font-bold border border-slate-300 bg-white"
                      >
                        <option value="live">Live</option>
                        <option value="beta">Beta</option>
                        <option value="coming_soon">Coming soon</option>
                      </select>
                    ) : (
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase ${
                          currentAvail === 'live'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {currentAvail.replace('_', ' ')}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-600 space-y-1">
                    <p>
                      <strong>Registered businesses:</strong> {count}
                    </p>
                    <p>
                      <strong>Location hierarchy:</strong> {c.geoLevels.join(' → ')}
                    </p>
                  </div>
                  <div className="space-y-1.5 pt-2 border-t border-slate-100">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Payment Providers ({providers.length})
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {providers.map((p) => (
                        <span
                          key={p.id}
                          className={`px-2 py-1 rounded-md text-[10px] font-semibold ${
                            p.status === 'manual_recording_live'
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-slate-50 text-slate-600 border border-slate-200'
                          }`}
                        >
                          {p.label} ({p.status === 'manual_recording_live' ? 'Manual live' : 'Credentials required'})
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
            <h3 className="font-display text-sm font-extrabold text-[#0b1526]">
              Reserved Subdomains ({RESERVED_SUBDOMAINS.size + extraReserved.length})
            </h3>
            <p className="text-xs text-slate-500">
              Protected platform prefixes blocked from business storefront slugs and wildcard routing. Add custom reserved labels below and click Save global config.
            </p>
            {adminUser && (
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={newReserved}
                  onChange={(e) => setNewReserved(e.target.value)}
                  placeholder="Add subdomain (e.g. billing-v2)"
                  className="px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                />
                <button
                  type="button"
                  onClick={() => {
                    const clean = newReserved.trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
                    if (!clean || RESERVED_SUBDOMAINS.has(clean) || extraReserved.includes(clean)) return;
                    setExtraReserved((prev) => [...prev, clean]);
                    setNewReserved('');
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0b1526] text-white text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              </div>
            )}
            <div className="flex flex-wrap gap-1.5">
              {Array.from(RESERVED_SUBDOMAINS).sort().map((sub) => (
                <span
                  key={sub}
                  className="px-2 py-1 rounded-md bg-slate-100 text-slate-700 font-mono text-[11px]"
                >
                  {sub}
                </span>
              ))}
              {extraReserved.map((sub) => (
                <span
                  key={sub}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-[#006e51] font-mono text-[11px]"
                >
                  {sub}
                  {adminUser && (
                    <button
                      type="button"
                      onClick={() => setExtraReserved((prev) => prev.filter((x) => x !== sub))}
                      aria-label={`Remove ${sub}`}
                      className="cursor-pointer hover:text-red-700"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </span>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
            <div className="flex items-center gap-2">
              <Plug className="w-4 h-4 text-[#006e51]" />
              <h3 className="font-display text-sm font-extrabold text-[#0b1526]">
                External Integration Slots (Ready for Future API Keys)
              </h3>
            </div>
            <p className="text-xs text-slate-500">
              All third-party payment, email, SMS, and automated WhatsApp Cloud APIs remain honestly marked as not connected until credentials are supplied in server environment variables.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {EXTERNAL_INTEGRATION_SLOTS.map((slot) => (
                <div key={slot.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#0b1526]">{slot.name}</span>
                    <span className="px-1.5 py-0.5 rounded bg-slate-200 text-[10px] font-bold uppercase text-slate-700">
                      Not connected
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-snug">{slot.currentFallback}</p>
                  <p className="text-[10px] font-mono text-slate-400 break-all">
                    Env: {slot.requiredEnvKeys.join(', ')}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
