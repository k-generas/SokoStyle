import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  ChevronRight,
  Clock,
  MapPin,
  Navigation,
  Scissors,
  Search,
  Store,
  Ticket,
} from 'lucide-react';
import {
  DISCOVERY_CATEGORIES,
  DISCOVERY_LOCATIONS,
  DISCOVERY_SERVICES,
  type DiscoveryCategoryDef,
  type DiscoveryLocationDef,
  type DiscoveryServiceDef,
} from '../data/seoKeywords';
import {
  SUPPORTED_COUNTRIES,
  formatCurrencyAmount,
  getCountryConfig,
  getCountryFromPath,
  type CountryCode,
} from '../lib/countriesConfig';
import { getPublicPlatformOrigin } from '../lib/domainConfig';
import { useLanguage } from '../lib/i18n';
import { getWeekdayKey } from '../lib/dateUtils';
import { loadPublicBusinesses } from '../lib/platformService';
import { applyHeadSeo } from '../lib/seoHead';
import type { PublicBusinessRecord, WeeklyHours } from '../types/sokostyle';
import { PublicHeader } from './PublicHeader';
import { PublicFooter } from './PublicFooter';

interface SearchDiscoveryViewProps {
  path: string;
  search?: string;
  countryCode?: CountryCode;
  onNavigate: (path: string) => void;
  onSignIn: () => void;
  onGetStarted: () => void;
}

function getOrigin(): string {
  return getPublicPlatformOrigin();
}

/**
 * Checks whether a business is genuinely open right now in Africa/Kigali (UTC+2)
 * strictly from its real configured weeklyHours. Returns null if hours are unavailable.
 */
function checkOpenNowKigali(weeklyHours?: WeeklyHours | null): boolean | null {
  if (!weeklyHours) return null;
  const now = new Date();
  const kigaliStr = now.toLocaleString('en-CA', {
    timeZone: 'Africa/Kigali',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const [datePart, timePart] = kigaliStr.split(', ');
  if (!datePart || !timePart) return null;
  const dayKey = getWeekdayKey(datePart);
  const slot = weeklyHours[dayKey];
  if (!slot) return null;
  if (slot.closed) return false;
  const [hh, mm] = timePart.split(':').map(Number);
  const nowMins = hh * 60 + mm;
  const [oh, om] = (slot.open || '00:00').split(':').map(Number);
  const [ch, cm] = (slot.close || '23:59').split(':').map(Number);
  return nowMins >= oh * 60 + om && nowMins <= ch * 60 + cm;
}

function businessMatchesLocation(biz: PublicBusinessRecord, loc: DiscoveryLocationDef): boolean {
  const haystack = [
    biz.primaryDistrict,
    biz.seoMeta?.location?.province,
    biz.seoMeta?.location?.district,
    biz.seoMeta?.location?.sector,
    biz.seoMeta?.location?.neighborhood,
    biz.seoMeta?.location?.landmark,
    ...biz.branches.map((b) => `${b.name} ${b.district} ${b.address}`),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return loc.matchTerms.some((term) => haystack.includes(term.toLowerCase()));
}

function serviceMatchesDef(name: string, category: string, def: DiscoveryServiceDef): boolean {
  const hay = `${name} ${category}`.toLowerCase();
  return def.matchTerms.some((t) => hay.includes(t.toLowerCase()));
}

function formatPriceRangeText(biz: PublicBusinessRecord): string {
  const prices = biz.services.map((s) => s.priceRwf).filter((p) => p > 0);
  if (prices.length === 0) return 'Prices on salon page';
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  if (min === max) return formatCurrencyAmount(min, biz.currency);
  return `${formatCurrencyAmount(min, biz.currency)} – ${formatCurrencyAmount(max, biz.currency)}`;
}

export function SearchDiscoveryView({
  path,
  search = '',
  countryCode: countryProp,
  onNavigate,
  onSignIn,
  onGetStarted,
}: SearchDiscoveryViewProps) {
  const { countryCode: preferredCountry, countryAvailability } = useLanguage();
  const pathCountry = getCountryFromPath(path);
  const activeCountry: CountryCode = countryProp ?? pathCountry ?? (preferredCountry as CountryCode) ?? 'RW';
  const baseCountryCfg = getCountryConfig(activeCountry);
  const liveAvail = countryAvailability[activeCountry];
  const countryCfg = liveAvail
    ? {
        ...baseCountryCfg,
        availability: liveAvail === 'live' ? 'live' : baseCountryCfg.availability === 'coming_soon' ? 'coming_soon' : liveAvail,
      }
    : baseCountryCfg;
  const [businesses, setBusinesses] = useState<PublicBusinessRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [nearbyNotice, setNearbyNotice] = useState<string | null>(null);
  const [districtFilter, setDistrictFilter] = useState('');

  const params = useMemo(() => new URLSearchParams(search), [search]);
  const modeFilter = params.get('mode'); // 'book' | 'walkin' | null
  const openFilter = params.get('open'); // 'now' | null

  // Route parsing (supports optional /rw, /ke, /ug, /za country prefix)
  const routeInfo = useMemo(() => {
    const clean = path.replace(/\/+$/, '') || '/explore';
    const rawParts = clean.split('/').filter(Boolean);
    const parts = pathCountry ? rawParts.slice(1) : rawParts;
    if (parts[0] === 'categories') {
      if (!parts[1]) return { view: 'categories_index' as const };
      const cat = DISCOVERY_CATEGORIES.find((c) => c.slug === parts[1]);
      return { view: 'category' as const, category: cat };
    }
    if (parts[0] === 'services') {
      if (!parts[1]) return { view: 'services_index' as const };
      const svc = DISCOVERY_SERVICES.find((s) => s.slug === parts[1]);
      return { view: 'service' as const, service: svc };
    }
    if (parts[0] === 'locations') {
      if (!parts[1]) return { view: 'locations_index' as const };
      const loc = DISCOVERY_LOCATIONS.find((l) => l.slug === parts[1]);
      const cat = parts[2] ? DISCOVERY_CATEGORIES.find((c) => c.slug === parts[2]) : undefined;
      return { view: 'location' as const, location: loc, category: cat };
    }
    return { view: 'explore' as const };
  }, [path, pathCountry]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void loadPublicBusinesses()
      .then((list) => {
        if (active) setBusinesses(list.filter((b) => b.storefrontSettings?.published !== false));
      })
      .catch(() => {
        if (active) setBusinesses([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredBusinesses = useMemo(() => {
    let list = businesses.filter(
      (b) => (b.countryCode || 'RW').toUpperCase() === activeCountry,
    );
    if (routeInfo.view === 'category' && routeInfo.category) {
      list = list.filter((b) => b.category === routeInfo.category!.businessCategory);
    }
    if (routeInfo.view === 'location' && routeInfo.location) {
      list = list.filter((b) => businessMatchesLocation(b, routeInfo.location!));
      if (routeInfo.category) {
        list = list.filter((b) => b.category === routeInfo.category!.businessCategory);
      }
    }
    if (routeInfo.view === 'service' && routeInfo.service) {
      list = list.filter((b) =>
        b.services.some((s) => serviceMatchesDef(s.name, s.category, routeInfo.service!)),
      );
    }
    if (modeFilter === 'book') {
      list = list.filter((b) => b.acceptsAppointments);
    } else if (modeFilter === 'walkin') {
      list = list.filter((b) => b.acceptsWalkIns);
    }
    if (openFilter === 'now') {
      list = list.filter((b) => {
        const br = b.branches.find((x) => x.status === 'active') ?? b.branches[0];
        return checkOpenNowKigali(br?.hours) === true;
      });
    }
    if (districtFilter.trim()) {
      const df = districtFilter.trim().toLowerCase();
      list = list.filter((b) =>
        `${b.primaryDistrict} ${b.branches.map((br) => `${br.district} ${br.address}`).join(' ')}`
          .toLowerCase()
          .includes(df),
      );
    }
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      list = list.filter((b) =>
        `${b.name} ${b.category} ${b.primaryDistrict} ${b.description ?? ''} ${b.services.map((s) => s.name).join(' ')}`
          .toLowerCase()
          .includes(q),
      );
    }
    return list;
  }, [businesses, routeInfo, modeFilter, openFilter, districtFilter, query]);

  const matchedServiceRows = useMemo(() => {
    if (routeInfo.view !== 'service' || !routeInfo.service) return [];
    const rows: Array<{ biz: PublicBusinessRecord; service: PublicBusinessRecord['services'][number] }> = [];
    for (const biz of filteredBusinesses) {
      for (const s of biz.services) {
        if (serviceMatchesDef(s.name, s.category, routeInfo.service)) {
          rows.push({ biz, service: s });
        }
      }
    }
    return rows.sort((a, b) => a.service.priceRwf - b.service.priceRwf);
  }, [filteredBusinesses, routeInfo]);

  const locationCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const loc of DISCOVERY_LOCATIONS) {
      map.set(loc.slug, businesses.filter((b) => businessMatchesLocation(b, loc)).length);
    }
    return map;
  }, [businesses]);

  // Page copy & breadcrumbs
  const pageMeta = useMemo(() => {
    const origin = getOrigin();
    const crumbs: Array<{ label: string; href: string }> = [
      { label: 'Home', href: '/' },
      { label: 'Explore', href: '/explore' },
    ];
    let title = countryCfg.seoTitle;
    let description = countryCfg.seoDescription;
    let h1 = `Discover Salons & Barbershops in ${countryCfg.name}`;
    let intro =
      countryCfg.availability === 'live'
        ? `Browse registered beauty and grooming businesses on SokoStyle with real ${countryCfg.defaultCurrency} service menus, genuine operating hours, walk-in queues, and online booking where enabled.`
        : `SokoStyle is expanding to ${countryCfg.name}. We never list fake salons or invented prices — local businesses can register early to prepare ${countryCfg.defaultCurrency} profiles ahead of launch.`;
    let faqs: Array<{ q: string; a: string }> = [
      { q: 'Do I need an account to book or join a queue?', a: 'No. Customers can browse listings, check prices, and submit booking or walk-in queue requests with their name and phone number.' },
      { q: 'Are all prices and ratings genuine?', a: `Yes. Prices come directly from each business owner’s published service menu in ${countryCfg.defaultCurrency}. Reviews are linked to verified visits.` },
    ];
    let canonicalPath = path.replace(/\/+$/, '') || '/explore';
    let shouldIndex = countryCfg.availability === 'live';

    if (routeInfo.view === 'categories_index') {
      crumbs.push({ label: 'Categories', href: '/categories' });
      title = 'Salon & Beauty Categories in Rwanda | SokoStyle';
      description = 'Browse barbershops, hair salons, beauty salons, nail studios, and spas across Kigali and Rwanda.';
      h1 = 'Browse Beauty & Grooming Categories';
      intro = 'Pick a category to compare active businesses, published RWF prices, opening hours, and booking options.';
      canonicalPath = '/categories';
    } else if (routeInfo.view === 'category' && routeInfo.category) {
      const c: DiscoveryCategoryDef = routeInfo.category;
      crumbs.push({ label: 'Categories', href: '/categories' }, { label: c.shortLabel, href: `/categories/${c.slug}` });
      title = c.metaTitle;
      description = c.metaDescription;
      h1 = c.h1;
      intro = c.intro;
      faqs = c.faq;
      canonicalPath = `/categories/${c.slug}`;
    } else if (routeInfo.view === 'services_index') {
      crumbs.push({ label: 'Services & Prices', href: '/services' });
      title = 'Salon Services & Real RWF Prices in Kigali | SokoStyle';
      description = 'Explore hair braiding, box braids, skin fades, manicures, gel nails, makeup, and facials with real RWF prices published by Rwanda salons.';
      h1 = 'Salon Services & Prices in Kigali & Rwanda';
      intro = 'Search specific treatments and compare real published RWF prices directly from registered businesses. SokoStyle never manufactures average prices.';
      canonicalPath = '/services';
    } else if (routeInfo.view === 'service' && routeInfo.service) {
      const s: DiscoveryServiceDef = routeInfo.service;
      crumbs.push({ label: 'Services', href: '/services' }, { label: s.label, href: `/services/${s.slug}` });
      title = s.metaTitle;
      description = s.metaDescription;
      h1 = s.h1;
      intro = s.intro;
      canonicalPath = `/services/${s.slug}`;
    } else if (routeInfo.view === 'locations_index') {
      crumbs.push({ label: 'Locations', href: '/locations' });
      title = 'Salons & Barbershops by Location in Rwanda | SokoStyle';
      description = 'Browse salons and barbershops by city, district, and neighborhood across Kigali (Gasabo, Nyarugenge, Kicukiro) and Rwanda.';
      h1 = 'Find Salons & Barbershops by Location in Rwanda';
      intro = 'Explore registered businesses by real Rwandan city, district, sector, and neighborhood. Empty location pages are automatically excluded from search indexing until real businesses are listed.';
      canonicalPath = '/locations';
    } else if (routeInfo.view === 'location' && routeInfo.location) {
      const l: DiscoveryLocationDef = routeInfo.location;
      crumbs.push({ label: 'Locations', href: '/locations' }, { label: l.label, href: `/locations/${l.slug}` });
      if (routeInfo.category) {
        const c = routeInfo.category;
        crumbs.push({ label: c.shortLabel, href: `/locations/${l.slug}/${c.slug}` });
        title = `${c.shortLabel} in ${l.label}, Rwanda — Real Prices & Booking | SokoStyle`;
        description = `Find registered ${c.shortLabel.toLowerCase()} in ${l.label} (${l.parent}) on SokoStyle. Compare real RWF prices and book online.`;
        h1 = `${c.shortLabel} in ${l.label}`;
        intro = `${c.intro} Filtered to real businesses serving ${l.label} (${l.parent}).`;
        canonicalPath = `/locations/${l.slug}/${c.slug}`;
      } else {
        title = `Salons & Barbershops in ${l.label}, Rwanda | SokoStyle`;
        description = l.description;
        h1 = `Salons & Barbershops in ${l.label}`;
        intro = l.description;
        canonicalPath = `/locations/${l.slug}`;
      }
      // Strict anti-doorway rule: never index empty location pages!
      if (!loading && filteredBusinesses.length === 0) {
        shouldIndex = false;
      }
    } else if (modeFilter === 'book') {
      title = 'Book a Haircut or Salon Appointment Online in Kigali | SokoStyle';
      description = 'Browse Rwanda salons and barbershops with real online appointment booking enabled. Pick a time slot without creating an account.';
      h1 = 'Book a Salon or Barber Appointment Online';
      intro = 'Businesses shown below have online appointment booking enabled on SokoStyle.';
      canonicalPath = '/explore';
    } else if (modeFilter === 'walkin') {
      title = 'Salons & Barbershops Accepting Walk-Ins in Kigali | SokoStyle';
      description = 'Join a live walk-in queue at Kigali barbershops and salons on SokoStyle. See real RWF prices before you arrive.';
      h1 = 'Salons & Barbershops Accepting Walk-Ins';
      intro = 'Businesses shown below accept walk-in customers with live queue support.';
      canonicalPath = '/explore';
    } else if (openFilter === 'now') {
      title = 'Salons & Barbershops Open Today in Kigali | SokoStyle';
      description = 'Find registered salons and barbershops currently open based on their real configured operating hours in Africa/Kigali time.';
      h1 = 'Salons & Barbershops Open Right Now';
      intro = 'Only businesses whose configured Africa/Kigali operating hours indicate they are currently open are shown here.';
      canonicalPath = '/explore';
    }

    // Auto-noindex empty non-Rwanda country pages to avoid doorway/thin-content penalties
    if (activeCountry !== 'RW' && !loading && filteredBusinesses.length === 0) {
      shouldIndex = false;
    }

    return {
      origin,
      crumbs,
      title,
      description,
      h1,
      intro,
      faqs,
      canonicalUrl: `${origin}${canonicalPath}`,
      shouldIndex,
    };
  }, [path, routeInfo, modeFilter, openFilter, loading, filteredBusinesses.length, activeCountry, countryCfg]);

  useEffect(() => {
    const graph: Array<Record<string, unknown>> = [
      {
        '@type': 'CollectionPage',
        name: pageMeta.h1,
        description: pageMeta.description,
        url: pageMeta.canonicalUrl,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: pageMeta.crumbs.map((c, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: c.label,
          item: `${pageMeta.origin}${c.href}`,
        })),
      },
    ];

    if (filteredBusinesses.length > 0) {
      graph.push({
        '@type': 'ItemList',
        name: pageMeta.h1,
        itemListElement: filteredBusinesses.slice(0, 20).map((b, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: b.name,
          url: `${pageMeta.origin}/shops/${b.slug}`,
        })),
      });
    }

    if (pageMeta.faqs.length > 0) {
      graph.push({
        '@type': 'FAQPage',
        mainEntity: pageMeta.faqs.map((f) => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a },
        })),
      });
    }

    const hreflangs = [
      ...SUPPORTED_COUNTRIES.map((c) => ({
        lang: `en-${c.code}`,
        href: `${pageMeta.origin}/${c.urlPrefix}`,
      })),
      { lang: 'x-default', href: `${pageMeta.origin}/explore` },
    ];

    applyHeadSeo({
      title: pageMeta.title,
      description: pageMeta.description,
      canonicalUrl: pageMeta.canonicalUrl,
      robots: pageMeta.shouldIndex ? 'index, follow' : 'noindex, follow',
      hreflangs,
      jsonLd: { '@context': 'https://schema.org', '@graph': graph },
    });
  }, [pageMeta, filteredBusinesses]);

  const handleRequestNearby = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setNearbyNotice('Your browser does not support location detection. Please choose a district or neighborhood below.');
      return;
    }
    setNearbyNotice('Checking permission...');
    navigator.geolocation.getCurrentPosition(
      () => {
        setNearbyNotice(
          'Location access granted. Your private coordinates are never stored in URLs or sent to search engines. Select a Kigali district or neighborhood below to browse listings.',
        );
      },
      () => {
        setNearbyNotice('Location permission declined. You can browse manually by district or neighborhood below.');
      },
      { timeout: 8000 },
    );
  };

  const linkNav = (e: React.MouseEvent<HTMLAnchorElement>, target: string) => {
    e.preventDefault();
    onNavigate(target);
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#0b1526] flex flex-col">
      <PublicHeader
        activePath={path}
        onNavigate={onNavigate}
        onSignIn={onSignIn}
        onGetStarted={onGetStarted}
      />

      <main className="flex-1 max-w-[1200px] w-full mx-auto px-5 sm:px-6 pt-8 pb-24 space-y-10">
        {/* Breadcrumbs */}
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-slate-500">
          {pageMeta.crumbs.map((c, idx) => (
            <span key={c.href} className="inline-flex items-center gap-1.5">
              {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-slate-400" />}
              {idx === pageMeta.crumbs.length - 1 ? (
                <span className="text-[#0b1526]">{c.label}</span>
              ) : (
                <a href={c.href} onClick={(e) => linkNav(e, c.href)} className="hover:text-[#006e51] hover:underline">
                  {c.label}
                </a>
              )}
            </span>
          ))}
        </nav>

        {/* Hero / Header */}
        <header className="space-y-4">
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-[#0b1526] max-w-3xl leading-[1.08]">
            {pageMeta.h1}
          </h1>
          <p className="text-base sm:text-lg text-slate-600 max-w-2xl leading-relaxed">
            {pageMeta.intro}
          </p>

          {!pageMeta.shouldIndex && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900 max-w-2xl">
              No active businesses are currently registered in this specific location. This page is automatically marked <code className="font-mono">noindex</code> so search engines never see an empty doorway page.
            </div>
          )}

          {/* Quick Filters & Search */}
          <div className="flex flex-col md:flex-row gap-3 pt-2">
            <div className="relative flex-1 max-w-xl">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search salon name, service (braids, skin fade, nails), or area..."
                className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#006e51]/25 focus:border-[#006e51]"
              />
            </div>
            <input
              type="text"
              value={districtFilter}
              onChange={(e) => setDistrictFilter(e.target.value)}
              placeholder="District / neighborhood (e.g. Remera)"
              className="px-4 py-3 rounded-xl border border-slate-200 bg-white text-sm md:w-64 focus:outline-none focus:ring-2 focus:ring-[#006e51]/25 focus:border-[#006e51]"
            />
            <button
              type="button"
              onClick={handleRequestNearby}
              className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sm font-bold text-[#0b1526] cursor-pointer"
            >
              <Navigation className="w-4 h-4 text-[#006e51]" />
              <span>Near me</span>
            </button>
          </div>
          {nearbyNotice && (
            <p className="text-xs text-slate-600">{nearbyNotice}</p>
          )}

          {/* Mode Quick Tabs */}
          <div className="flex flex-wrap gap-2 pt-1 text-xs font-bold">
            <a
              href="/explore"
              onClick={(e) => linkNav(e, '/explore')}
              className={`px-3.5 py-2 rounded-lg border ${
                routeInfo.view === 'explore' && !modeFilter && !openFilter
                  ? 'bg-[#0b1526] text-white border-[#0b1526]'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
              }`}
            >
              All Businesses
            </a>
            <a
              href="/explore?mode=book"
              onClick={(e) => linkNav(e, '/explore?mode=book')}
              className={`px-3.5 py-2 rounded-lg border ${
                modeFilter === 'book'
                  ? 'bg-[#006e51] text-white border-[#006e51]'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
              }`}
            >
              Online Booking
            </a>
            <a
              href="/explore?mode=walkin"
              onClick={(e) => linkNav(e, '/explore?mode=walkin')}
              className={`px-3.5 py-2 rounded-lg border ${
                modeFilter === 'walkin'
                  ? 'bg-[#006e51] text-white border-[#006e51]'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
              }`}
            >
              Walk-Ins Welcome
            </a>
            <a
              href="/explore?open=now"
              onClick={(e) => linkNav(e, '/explore?open=now')}
              className={`px-3.5 py-2 rounded-lg border ${
                openFilter === 'now'
                  ? 'bg-[#006e51] text-white border-[#006e51]'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
              }`}
            >
              Open Now (CAT)
            </a>
          </div>
        </header>

        {/* Categories Index */}
        {routeInfo.view === 'categories_index' && (
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {DISCOVERY_CATEGORIES.map((c) => {
              const count = businesses.filter((b) => b.category === c.businessCategory).length;
              return (
                <a
                  key={c.slug}
                  href={`/categories/${c.slug}`}
                  onClick={(e) => linkNav(e, `/categories/${c.slug}`)}
                  className="bg-white border border-slate-200 rounded-2xl p-6 hover:border-[#006e51] transition-colors flex flex-col justify-between gap-4"
                >
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-wider text-[#006e51]">
                      {loading ? 'Loading...' : `${count} listed`}
                    </p>
                    <h2 className="font-display text-xl font-extrabold text-[#0b1526] mt-1">{c.shortLabel}</h2>
                    <p className="text-sm text-slate-600 mt-2 leading-relaxed">{c.intro}</p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#006e51]">
                    Browse {c.shortLabel} <ArrowRight className="w-4 h-4" />
                  </span>
                </a>
              );
            })}
          </section>
        )}

        {/* Services Index */}
        {routeInfo.view === 'services_index' && (
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {DISCOVERY_SERVICES.map((s) => {
              const matchingCount = businesses.filter((b) =>
                b.services.some((svc) => serviceMatchesDef(svc.name, svc.category, s)),
              ).length;
              return (
                <a
                  key={s.slug}
                  href={`/services/${s.slug}`}
                  onClick={(e) => linkNav(e, `/services/${s.slug}`)}
                  className="bg-white border border-slate-200 rounded-2xl p-5 hover:border-[#006e51] transition-colors flex flex-col justify-between gap-3"
                >
                  <div>
                    <h2 className="font-display text-lg font-extrabold text-[#0b1526]">{s.label}</h2>
                    <p className="text-xs text-slate-600 mt-1 line-clamp-2">{s.intro}</p>
                  </div>
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-slate-500">{loading ? '...' : `${matchingCount} business${matchingCount === 1 ? '' : 'es'}`}</span>
                    <span className="text-[#006e51] inline-flex items-center gap-1">See prices <ArrowRight className="w-3.5 h-3.5" /></span>
                  </div>
                </a>
              );
            })}
          </section>
        )}

        {/* Locations Index */}
        {routeInfo.view === 'locations_index' && (
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {DISCOVERY_LOCATIONS.map((l) => {
              const count = locationCounts.get(l.slug) ?? 0;
              return (
                <a
                  key={l.slug}
                  href={`/locations/${l.slug}`}
                  onClick={(e) => linkNav(e, `/locations/${l.slug}`)}
                  className="bg-white border border-slate-200 rounded-2xl p-5 hover:border-[#006e51] transition-colors flex flex-col justify-between gap-3"
                >
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      {l.level} · {l.parent}
                    </p>
                    <h2 className="font-display text-lg font-extrabold text-[#0b1526] mt-0.5">{l.label}</h2>
                    <p className="text-xs text-slate-600 mt-1">{l.description}</p>
                  </div>
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className={count > 0 ? 'text-[#006e51]' : 'text-slate-400'}>
                      {loading ? '...' : count > 0 ? `${count} active listing${count === 1 ? '' : 's'}` : 'Awaiting first salon'}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#006e51]" />
                  </div>
                </a>
              );
            })}
          </section>
        )}

        {/* Real Service Price Comparison Table on Service Detail Pages */}
        {routeInfo.view === 'service' && routeInfo.service && matchedServiceRows.length > 0 && (
          <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-200">
              <h2 className="font-display text-lg font-extrabold text-[#0b1526]">
                Real Published {routeInfo.service.label} Prices (RWF)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Listed directly from active businesses on SokoStyle. No estimated or fabricated average prices.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 font-bold">
                  <tr>
                    <th className="px-5 py-3">Service</th>
                    <th className="px-5 py-3">Business</th>
                    <th className="px-5 py-3">Area</th>
                    <th className="px-5 py-3">Duration</th>
                    <th className="px-5 py-3 text-right">Real Price</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {matchedServiceRows.map(({ biz, service }) => (
                    <tr key={`${biz.businessId}-${service.id}`} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 font-bold text-[#0b1526]">{service.name}</td>
                      <td className="px-5 py-3.5">
                        <a
                          href={`/shops/${biz.slug}/services`}
                          onClick={(e) => linkNav(e, `/shops/${biz.slug}/services`)}
                          className="font-semibold text-[#006e51] hover:underline"
                        >
                          {biz.name}
                        </a>
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">{biz.primaryDistrict}</td>
                      <td className="px-5 py-3.5 text-slate-600">{service.durationMinutes} min</td>
                      <td className="px-5 py-3.5 text-right font-extrabold text-[#0b1526] tabular-nums">
                        {formatCurrencyAmount(service.priceRwf, biz.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Real Business Listings Grid */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-xl font-extrabold text-[#0b1526]">
              {loading ? 'Loading real businesses...' : `${filteredBusinesses.length} Registered Business${filteredBusinesses.length === 1 ? '' : 'es'}`}
            </h2>
            <a
              href="/for-businesses"
              onClick={(e) => linkNav(e, '/for-businesses')}
              className="text-xs font-bold text-[#006e51] hover:underline"
            >
              Own a salon or barbershop? List free on SokoStyle →
            </a>
          </div>

          {!loading && filteredBusinesses.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-4">
              <Store className="w-8 h-8 text-slate-400 mx-auto" />
              <div className="space-y-1">
                <p className="font-display text-lg font-extrabold text-[#0b1526]">
                  {countryCfg.availability !== 'live'
                    ? `${countryCfg.flag} SokoStyle ${countryCfg.name} is coming soon`
                    : 'No matching salons published here yet'}
                </p>
                <p className="text-sm text-slate-600 max-w-md mx-auto">
                  {countryCfg.availability !== 'live'
                    ? `We never display fake businesses or invented ${countryCfg.defaultCurrency} prices. Businesses in ${countryCfg.name} can register now to prepare profiles ahead of commercial launch.`
                    : 'We never display fake businesses or invented prices. Try exploring all registered salons or list your own business free.'}
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-3">
                <a
                  href="/explore"
                  onClick={(e) => linkNav(e, '/explore')}
                  className="px-5 py-2.5 rounded-xl bg-[#0b1526] text-white text-sm font-bold"
                >
                  View all salons
                </a>
                <button
                  type="button"
                  onClick={onGetStarted}
                  className="px-5 py-2.5 rounded-xl bg-[#19c35b] text-[#0b1526] text-sm font-extrabold cursor-pointer"
                >
                  List Your Business Free
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredBusinesses.map((biz) => {
                const branch = biz.branches.find((b) => b.status === 'active') ?? biz.branches[0];
                const isOpen = checkOpenNowKigali(branch?.hours);
                return (
                  <article
                    key={biz.businessId}
                    className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col justify-between hover:border-[#006e51] transition-colors"
                  >
                    <div>
                      <div className="aspect-[16/9] bg-slate-100 overflow-hidden relative">
                        {biz.coverImageUrl ? (
                          <img
                            src={biz.coverImageUrl}
                            alt={`${biz.name} in ${biz.primaryDistrict}`}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-slate-400">
                            <Scissors className="w-8 h-8" />
                          </div>
                        )}
                        {isOpen !== null && (
                          <span
                            className={`absolute top-3 left-3 px-2.5 py-1 rounded-md text-[11px] font-extrabold ${
                              isOpen ? 'bg-[#19c35b] text-[#0b1526]' : 'bg-[#0b1526]/85 text-white'
                            }`}
                          >
                            {isOpen ? 'Open now' : 'Closed now'}
                          </span>
                        )}
                      </div>

                      <div className="p-5 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-display text-lg font-extrabold text-[#0b1526] leading-snug">
                            <a
                              href={`/shops/${biz.slug}`}
                              onClick={(e) => linkNav(e, `/shops/${biz.slug}`)}
                              className="hover:text-[#006e51]"
                            >
                              {biz.name}
                            </a>
                          </h3>
                        </div>

                        <p className="text-xs font-semibold text-slate-500 inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-[#006e51]" />
                          {biz.primaryDistrict}
                        </p>

                        <p className="text-xs font-bold text-[#0b1526]">
                          {formatPriceRangeText(biz)}
                        </p>

                        <div className="flex flex-wrap gap-2 pt-1 text-[11px] font-bold text-slate-600">
                          {biz.acceptsWalkIns && (
                            <span className="inline-flex items-center gap-1">
                              <Ticket className="w-3 h-3 text-[#006e51]" /> Walk-in Queue
                            </span>
                          )}
                          {biz.acceptsAppointments && (
                            <span className="inline-flex items-center gap-1">
                              <CalendarClock className="w-3 h-3 text-[#006e51]" /> Online Booking
                            </span>
                          )}
                          {branch?.hours && (
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3 h-3 text-slate-400" /> Hours posted
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="px-5 pb-5 pt-2 flex items-center gap-2">
                      <a
                        href={`/shops/${biz.slug}`}
                        onClick={(e) => linkNav(e, `/shops/${biz.slug}`)}
                        className="flex-1 text-center px-4 py-2.5 rounded-xl bg-[#006e51] hover:bg-[#005841] text-white text-xs font-extrabold"
                      >
                        View &amp; Book
                      </a>
                      <a
                        href={`/shops/${biz.slug}/services`}
                        onClick={(e) => linkNav(e, `/shops/${biz.slug}/services`)}
                        className="px-3.5 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-[#0b1526]"
                      >
                        Prices
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Cross-Linking Navigation Matrix (Helps Googlebot crawl every discovery page) */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-6 border-t border-slate-200">
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 mb-3">
              Categories
            </h3>
            <ul className="space-y-2 text-sm font-semibold">
              {DISCOVERY_CATEGORIES.map((c) => (
                <li key={c.slug}>
                  <a href={`/categories/${c.slug}`} onClick={(e) => linkNav(e, `/categories/${c.slug}`)} className="text-slate-700 hover:text-[#006e51] hover:underline">
                    {c.shortLabel}
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 mb-3">
              Popular Services
            </h3>
            <ul className="grid grid-cols-2 gap-y-2 gap-x-3 text-sm font-semibold">
              {DISCOVERY_SERVICES.slice(0, 10).map((s) => (
                <li key={s.slug}>
                  <a href={`/services/${s.slug}`} onClick={(e) => linkNav(e, `/services/${s.slug}`)} className="text-slate-700 hover:text-[#006e51] hover:underline">
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 mb-3">
              Rwanda Locations
            </h3>
            <ul className="grid grid-cols-2 gap-y-2 gap-x-3 text-sm font-semibold">
              {DISCOVERY_LOCATIONS.slice(0, 10).map((l) => (
                <li key={l.slug}>
                  <a href={`/locations/${l.slug}`} onClick={(e) => linkNav(e, `/locations/${l.slug}`)} className="text-slate-700 hover:text-[#006e51] hover:underline">
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* FAQs */}
        {pageMeta.faqs.length > 0 && (
          <section className="space-y-3 pt-4 border-t border-slate-200 max-w-3xl">
            <h2 className="font-display text-xl font-extrabold text-[#0b1526]">
              Frequently Asked Questions
            </h2>
            <div className="space-y-3">
              {pageMeta.faqs.map((faq) => (
                <details key={faq.q} className="bg-white border border-slate-200 rounded-xl p-4">
                  <summary className="text-sm font-extrabold text-[#0b1526] cursor-pointer">
                    {faq.q}
                  </summary>
                  <p className="text-sm text-slate-600 mt-2 leading-relaxed">{faq.a}</p>
                </details>
              ))}
            </div>
          </section>
        )}
      </main>

      <PublicFooter onNavigate={onNavigate} onSignIn={onSignIn} onGetStarted={onGetStarted} />
    </div>
  );
}
