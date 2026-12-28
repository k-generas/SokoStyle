import { findProvinceByDistrict, formatRwandaLocation } from '../data/rwandaGeo';
import { toBusinessSlug } from './platformService';
import type {
  BranchRecord,
  BusinessCategory,
  BusinessRecord,
  GalleryItemRecord,
  MemberRecord,
  ProductRecord,
  PublicBusinessRecord,
  PublicReviewRecord,
  RwandaLocationProfile,
  SeoAuditIssue,
  SeoAuditRunRecord,
  SeoLang,
  ServiceRecord,
  SeoSettingsRecord,
  WeeklyHours,
} from '../types/sokostyle';

export const DEFAULT_PLATFORM_ORIGIN = 'https://sokostyle.vercel.app';

export const CATEGORY_SEO_LABEL: Record<BusinessCategory, { en: string; rw: string; fr: string; schemaType: string }> = {
  barbershop: {
    en: 'Barbershop',
    rw: 'Salon y’abagabo (Inyogosho)',
    fr: 'Barbier',
    schemaType: 'BarberShop',
  },
  hair_salon: {
    en: 'Hair Salon',
    rw: 'Salon y’umusatsi',
    fr: 'Salon de coiffure',
    schemaType: 'HairSalon',
  },
  beauty_salon: {
    en: 'Beauty Salon',
    rw: 'Salon y’ubwiza',
    fr: 'Institut de beauté',
    schemaType: 'BeautySalon',
  },
  nail_studio: {
    en: 'Nail Studio',
    rw: 'Studio y’inzara',
    fr: 'Bar à ongles',
    schemaType: 'NailSalon',
  },
  spa: {
    en: 'Spa & Wellness',
    rw: 'Spa n’ubwiza',
    fr: 'Spa & Bien-être',
    schemaType: 'DaySpa',
  },
  other: {
    en: 'Beauty & Grooming Studio',
    rw: 'Salon y’ubwiza',
    fr: 'Studio beauté',
    schemaType: 'HealthAndBeautyBusiness',
  },
};

export function slugifySegment(raw: string, fallback = 'item'): string {
  const clean = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return clean || fallback;
}

export function normalizeDomain(raw?: string): string {
  if (!raw) return '';
  return raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\/.*$/, '')
    .replace(/:\d+$/, '')
    .slice(0, 160);
}

export function getCanonicalOrigin(
  business: { customDomain?: string },
  seo?: { canonicalDomain?: string } | null,
): string {
  const custom = normalizeDomain(seo?.canonicalDomain || business.customDomain);
  if (custom && custom.includes('.') && !custom.includes('localhost')) {
    return `https://${custom}`;
  }
  if (typeof window !== 'undefined' && window.location.origin.startsWith('https://')) {
    return window.location.origin;
  }
  return DEFAULT_PLATFORM_ORIGIN;
}

export function getStoreCanonicalUrl(
  slug: string,
  subpage: string,
  business: { customDomain?: string },
  seo?: { canonicalDomain?: string } | null,
  lang?: SeoLang,
): string {
  const custom = normalizeDomain(seo?.canonicalDomain || business.customDomain);
  const origin = custom && custom.includes('.') && !custom.includes('localhost')
    ? `https://${custom}`
    : DEFAULT_PLATFORM_ORIGIN;
  const sub = subpage && subpage !== 'home' ? `/${subpage}` : '';
  const base = custom && custom.includes('.') && !custom.includes('localhost')
    ? `${origin}${sub || '/'}`
    : `${origin}/shops/${slug}${sub}`;
  if (lang && lang !== 'en') {
    const sep = base.includes('?') ? '&' : '?';
    return `${base}${sep}lang=${lang}`;
  }
  return base;
}

export function buildAutoMetadata(
  business: {
    name: string;
    category: BusinessCategory;
    description?: string;
    primaryDistrict?: string;
    services?: Array<{ name: string; priceRwf: number; status?: string }>;
  },
  seo?: {
    defaultLang?: SeoLang;
    location?: RwandaLocationProfile;
    metaTitle?: string;
    metaDescription?: string;
  } | null,
  lang: SeoLang = 'en',
): { title: string; description: string } {
  const cat = CATEGORY_SEO_LABEL[business.category] ?? CATEGORY_SEO_LABEL.other;
  const district = (seo?.location?.district || business.primaryDistrict || 'Kigali')
    .replace(/\(kigali\)/i, '')
    .trim();
  const sector = seo?.location?.sector?.trim();
  const place = sector && sector.toLowerCase() !== district.toLowerCase()
    ? `${sector}, ${district}`
    : district;

  const activeServices = (business.services ?? []).filter((s) => !s.status || s.status === 'active');
  const topServiceNames = activeServices.slice(0, 3).map((s) => s.name);
  const minPrice = activeServices.length > 0
    ? Math.min(...activeServices.map((s) => s.priceRwf).filter((p) => p > 0))
    : 0;
  const pricePhrase = Number.isFinite(minPrice) && minPrice > 0
    ? ` from ${minPrice.toLocaleString('en-US')} RWF`
    : '';

  if (lang === 'rw') {
    const title = `${business.name} — ${cat.rw} muri ${place}`.slice(0, 60);
    const desc =
      business.description?.trim() ||
      `${business.name} ni ${cat.rw.toLowerCase()} muri ${place}, Rwanda. ${
        topServiceNames.length > 0 ? `Serivisi: ${topServiceNames.join(', ')}${pricePhrase}. ` : ''
      }Fata gahunda cyangwa winjire mu murongo kuri SokoStyle.`;
    return { title, description: desc.slice(0, 160) };
  }

  if (lang === 'fr') {
    const title = `${business.name} — ${cat.fr} à ${place}`.slice(0, 60);
    const desc =
      business.description?.trim() ||
      `${business.name}, ${cat.fr.toLowerCase()} à ${place}, Rwanda. ${
        topServiceNames.length > 0 ? `Services : ${topServiceNames.join(', ')}${pricePhrase}. ` : ''
      }Réservez en ligne ou rejoignez la file d'attente.`;
    return { title, description: desc.slice(0, 160) };
  }

  const title = `${business.name} — ${cat.en} in ${place}`.slice(0, 60);
  const desc =
    business.description?.trim() ||
    `${business.name} is a ${cat.en.toLowerCase()} in ${place}, Rwanda. ${
      topServiceNames.length > 0 ? `Services include ${topServiceNames.join(', ')}${pricePhrase}. ` : ''
    }Book online or join the live queue.`;
  return { title, description: desc.slice(0, 160) };
}

export function buildImageSeoSuggestion(
  item: {
    title?: string;
    caption?: string;
    category?: string;
    serviceName?: string;
    staffName?: string;
    branchName?: string;
  },
  businessName: string,
  district = 'Kigali',
): { altText: string; suggestedFilename: string; caption: string } {
  const cleanDistrict = district.replace(/\(kigali\)/i, '').trim() || 'Kigali';
  const subject = item.title?.trim() || item.serviceName?.trim() || item.category?.trim() || 'Portfolio photo';
  const staffBit = item.staffName?.trim() ? ` by ${item.staffName.trim()}` : '';
  const altText = `${subject}${staffBit} at ${businessName} in ${cleanDistrict}, Rwanda`.slice(0, 160);
  const suggestedFilename = `${slugifySegment(businessName, 'salon')}-${slugifySegment(subject, 'work')}-${slugifySegment(cleanDistrict, 'rwanda')}.webp`.slice(0, 100);
  const caption = item.caption?.trim() || `${subject}${item.serviceName ? ` (${item.serviceName})` : ''} at ${businessName}${item.branchName ? ` · ${item.branchName}` : ''}.`.slice(0, 220);
  return { altText, suggestedFilename, caption };
}

const DAY_SCHEMA_MAP: Record<keyof WeeklyHours, string> = {
  mon: 'Monday',
  tue: 'Tuesday',
  wed: 'Wednesday',
  thu: 'Thursday',
  fri: 'Friday',
  sat: 'Saturday',
  sun: 'Sunday',
};

export function buildStructuredData(
  business: PublicBusinessRecord,
  options: {
    subpage?: string;
    reviews?: PublicReviewRecord[];
    origin?: string;
    seoMeta?: PublicBusinessRecord['seoMeta'];
  } = {},
): Record<string, unknown> {
  const seo = options.seoMeta ?? business.seoMeta;
  const origin = options.origin || getCanonicalOrigin(business, seo);
  const custom = normalizeDomain(seo?.canonicalDomain || business.customDomain);
  const homeUrl = custom && custom.includes('.') && !custom.includes('localhost')
    ? `https://${custom}/`
    : `${origin}/shops/${business.slug}`;
  const cat = CATEGORY_SEO_LABEL[business.category] ?? CATEGORY_SEO_LABEL.other;
  const primaryBranch = business.branches[0];
  const loc = seo?.location;

  const prices = business.services.map((s) => s.priceRwf).filter((p) => p > 0);
  const priceRange = prices.length > 0
    ? `RWF ${Math.min(...prices).toLocaleString('en-US')} - ${Math.max(...prices).toLocaleString('en-US')}`
    : undefined;

  const openingHoursSpecification = primaryBranch?.hours
    ? (Object.keys(DAY_SCHEMA_MAP) as Array<keyof WeeklyHours>)
        .filter((d) => !primaryBranch.hours?.[d]?.closed)
        .map((d) => ({
          '@type': 'OpeningHoursSpecification',
          dayOfWeek: DAY_SCHEMA_MAP[d],
          opens: primaryBranch.hours?.[d]?.open || '08:00',
          closes: primaryBranch.hours?.[d]?.close || '20:00',
        }))
    : undefined;

  const sameAs = [business.instagramUrl, business.facebookUrl, business.tiktokUrl, business.website]
    .filter((u): u is string => Boolean(u && /^https?:\/\//i.test(u.trim())));

  // Only include AggregateRating when real verified visible reviews exist!
  const visibleReviews = (options.reviews ?? []).filter((r) => r.moderationStatus !== 'hidden' && r.rating >= 1 && r.rating <= 5);
  const aggregateRating = visibleReviews.length > 0
    ? {
        '@type': 'AggregateRating',
        ratingValue: Number(
          (visibleReviews.reduce((s, r) => s + r.rating, 0) / visibleReviews.length).toFixed(1),
        ),
        reviewCount: visibleReviews.length,
      }
    : undefined;

  const localBusiness: Record<string, unknown> = {
    '@type': cat.schemaType,
    '@id': `${homeUrl}#business`,
    name: business.name,
    url: homeUrl,
    ...(seo?.description || business.description ? { description: seo?.description || business.description } : {}),
    ...(business.phone ? { telephone: business.phone } : {}),
    ...(business.logoUrl && /^https?:\/\//i.test(business.logoUrl) ? { logo: business.logoUrl } : {}),
    ...(business.coverImageUrl && /^https?:\/\//i.test(business.coverImageUrl) ? { image: business.coverImageUrl } : {}),
    ...(priceRange ? { priceRange } : {}),
    currenciesAccepted: business.currency || 'RWF',
    address: {
      '@type': 'PostalAddress',
      streetAddress: [loc?.landmark, loc?.neighborhood, primaryBranch?.address].filter(Boolean).join(', ') || business.primaryDistrict,
      addressLocality: loc?.sector || business.primaryDistrict.replace(/\(kigali\)/i, '').trim(),
      addressRegion: loc?.province || findProvinceByDistrict(loc?.district || business.primaryDistrict),
      addressCountry: 'RW',
    },
    ...(openingHoursSpecification && openingHoursSpecification.length > 0 ? { openingHoursSpecification } : {}),
    ...(sameAs.length > 0 ? { sameAs } : {}),
    ...(aggregateRating ? { aggregateRating } : {}),
  };

  const graph: Array<Record<string, unknown>> = [localBusiness];

  const subpage = options.subpage || 'home';
  if (subpage === 'home' || subpage === 'services') {
    for (const s of business.services.slice(0, 20)) {
      graph.push({
        '@type': 'Service',
        name: s.name,
        serviceType: s.category,
        provider: { '@id': `${homeUrl}#business` },
        ...(s.description ? { description: s.description } : {}),
        offers: {
          '@type': 'Offer',
          price: s.priceRwf,
          priceCurrency: business.currency || 'RWF',
          availability: 'https://schema.org/InStock',
          url: `${homeUrl}${custom ? 'services' : '/services'}#${slugifySegment(s.name, s.id)}`,
        },
      });
    }
  }

  if (subpage === 'products' && business.products && business.products.length > 0) {
    for (const p of business.products.slice(0, 20)) {
      graph.push({
        '@type': 'Product',
        name: p.name,
        category: p.category,
        ...(p.description ? { description: p.description } : {}),
        ...(p.imageUrl && /^https?:\/\//i.test(p.imageUrl) ? { image: p.imageUrl } : {}),
        offers: {
          '@type': 'Offer',
          price: p.priceRwf,
          priceCurrency: business.currency || 'RWF',
          availability: p.stockQty > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
        },
      });
    }
  }

  if (subpage === 'team' && business.staffNames.length > 0 && business.storefrontSettings?.showStaffPublicly !== false) {
    for (const name of business.staffNames.slice(0, 15)) {
      graph.push({
        '@type': 'Person',
        name,
        worksFor: { '@id': `${homeUrl}#business` },
      });
    }
  }

  if (seo?.faqItems && seo.faqItems.length > 0) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: seo.faqItems.slice(0, 12).map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: { '@type': 'Answer', text: item.a },
      })),
    });
  }

  const crumbItems: Array<Record<string, unknown>> = [
    { '@type': 'ListItem', position: 1, name: business.name, item: homeUrl },
  ];
  if (subpage !== 'home') {
    const labelMap: Record<string, string> = {
      services: 'Services',
      products: 'Products',
      gallery: 'Gallery',
      team: 'Team',
      offers: 'Offers',
      reviews: 'Reviews',
      contact: 'Contact',
    };
    crumbItems.push({
      '@type': 'ListItem',
      position: 2,
      name: labelMap[subpage] ?? subpage,
      item: custom ? `https://${custom}/${subpage}` : `${origin}/shops/${business.slug}/${subpage}`,
    });
  }
  graph.push({ '@type': 'BreadcrumbList', itemListElement: crumbItems });

  return { '@context': 'https://schema.org', '@graph': graph };
}

export function validateStructuredData(jsonLd: Record<string, unknown>): {
  valid: boolean;
  warnings: string[];
} {
  const warnings: string[] = [];
  const graph = Array.isArray(jsonLd['@graph']) ? (jsonLd['@graph'] as Array<Record<string, unknown>>) : [];
  if (graph.length === 0) {
    return { valid: false, warnings: ['Structured data graph is empty.'] };
  }
  const biz = graph.find((n) => typeof n['@type'] === 'string' && n['@id']?.toString().endsWith('#business'));
  if (!biz) {
    warnings.push('Missing primary LocalBusiness entity.');
  } else {
    if (!biz.name) warnings.push('Business name is missing from structured data.');
    if (!biz.telephone) warnings.push('Add a phone number so LocalBusiness includes contact details.');
    if (!biz.openingHoursSpecification) warnings.push('Add branch opening hours for complete local structured data.');
    if (!biz.priceRange) warnings.push('Add active services with RWF prices so priceRange can be populated.');
  }
  return { valid: warnings.length === 0 || Boolean(biz && biz.name), warnings };
}

export function generateSitemapXml(
  business: {
    name: string;
    id: string;
    customDomain?: string;
    storefrontSettings?: {
      published?: boolean;
      showGalleryPublicly?: boolean;
      showProductsPublicly?: boolean;
      showStaffPublicly?: boolean;
      showReviewsPublicly?: boolean;
      showOffersPublicly?: boolean;
    };
  },
  seo?: SeoSettingsRecord | null,
  hasProducts = false,
): { xml: string; urls: string[] } {
  if (business.storefrontSettings?.published === false || seo?.indexingEnabled === false) {
    return {
      xml: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n</urlset>`,
      urls: [],
    };
  }
  const slug = toBusinessSlug(business.name, business.id);
  const pages: string[] = ['home', 'services', 'contact'];
  if (business.storefrontSettings?.showGalleryPublicly !== false) pages.push('gallery');
  if (hasProducts && business.storefrontSettings?.showProductsPublicly !== false) pages.push('products');
  if (business.storefrontSettings?.showStaffPublicly !== false) pages.push('team');
  if (business.storefrontSettings?.showOffersPublicly !== false) pages.push('offers');
  if (business.storefrontSettings?.showReviewsPublicly !== false) pages.push('reviews');

  const urls: string[] = [];
  const enabledLangs: SeoLang[] = seo?.enabledLangs && seo.enabledLangs.length > 0 ? seo.enabledLangs : ['en'];
  const today = new Date().toISOString().slice(0, 10);

  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
  ];

  for (const page of pages) {
    const primaryUrl = getStoreCanonicalUrl(slug, page, business, seo, 'en');
    urls.push(primaryUrl);
    lines.push('  <url>');
    lines.push(`    <loc>${escapeXml(primaryUrl)}</loc>`);
    lines.push(`    <lastmod>${today}</lastmod>`);
    if (enabledLangs.length > 1) {
      for (const l of enabledLangs) {
        lines.push(`    <xhtml:link rel="alternate" hreflang="${l}" href="${escapeXml(getStoreCanonicalUrl(slug, page, business, seo, l))}" />`);
      }
    }
    lines.push(`    <priority>${page === 'home' ? '1.0' : page === 'services' ? '0.9' : '0.7'}</priority>`);
    lines.push('  </url>');
  }

  lines.push('</urlset>');
  return { xml: lines.join('\n'), urls };
}

export function generateRobotsTxt(origin: string, allowIndexing = true): string {
  if (!allowIndexing) {
    return ['User-agent: *', 'Disallow: /'].join('\n');
  }
  return [
    'User-agent: *',
    'Allow: /',
    'Allow: /shops/',
    'Allow: /app',
    'Allow: /pricing',
    'Allow: /offers',
    'Allow: /solutions/',
    'Allow: /resources',
    'Disallow: /admin',
    'Disallow: /dashboard',
    'Disallow: /business',
    'Disallow: /account',
    'Disallow: /login',
    'Disallow: /api/',
    `Sitemap: ${origin.replace(/\/$/, '')}/sitemap.xml`,
  ].join('\n');
}

function escapeXml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function runRealSeoAudit(
  business: BusinessRecord,
  branches: BranchRecord[],
  services: ServiceRecord[],
  members: MemberRecord[],
  products: ProductRecord[],
  gallery: GalleryItemRecord[],
  reviews: PublicReviewRecord[],
  seo: SeoSettingsRecord,
): Omit<SeoAuditRunRecord, 'id' | 'businessId' | 'runByUid' | 'runByName' | 'createdAt'> {
  const issues: SeoAuditIssue[] = [];
  let passedCount = 0;

  const activeBranches = branches.filter((b) => b.status === 'active');
  const activeServices = services.filter((s) => s.status === 'active');
  const activeProducts = products.filter((p) => p.status === 'active');
  const publishedGallery = gallery.filter((g) => g.status === 'published' && g.customerConsentConfirmed);
  const activeStaff = members.filter((m) => m.status === 'active');

  const slug = toBusinessSlug(business.name, business.id);
  const homePath = `/shops/${slug}`;

  // 1. Indexing & Public Storefront status
  if (business.storefrontSettings?.published === false) {
    issues.push({
      id: 'storefront-unpublished',
      severity: 'critical',
      category: 'technical',
      detected: 'Your public salon website is currently unpublished.',
      affectedPage: homePath,
      whyItMatters: 'Customers and search engines cannot find or open your website while it is set to unpublished.',
      recommendation: 'Publish your storefront in Domain & Sharing settings.',
      canAutomate: true,
      requiresApproval: true,
      autoFixAction: 'enable_indexing',
      verified: false,
    });
  } else {
    passedCount += 1;
  }

  if (!seo.indexingEnabled) {
    issues.push({
      id: 'indexing-disabled',
      severity: 'critical',
      category: 'technical',
      detected: 'Search engine indexing is turned off (noindex).',
      affectedPage: homePath,
      whyItMatters: 'Google and other search engines will skip your pages while noindex is enabled.',
      recommendation: 'Turn on search indexing once your prices and contact info are ready.',
      canAutomate: true,
      requiresApproval: true,
      autoFixAction: 'enable_indexing',
      verified: false,
    });
  } else {
    passedCount += 1;
  }

  // 2. Meta Title & Description
  const titleLen = (seo.metaTitle ?? '').trim().length;
  if (titleLen < 20 || titleLen > 65) {
    issues.push({
      id: 'meta-title-length',
      severity: 'warning',
      category: 'metadata',
      detected: titleLen === 0 ? 'Custom homepage title is missing.' : `Homepage title is ${titleLen} characters (ideal: 30–60).`,
      affectedPage: homePath,
      whyItMatters: 'Clear titles including your salon name, type, and location help customers click your result.',
      recommendation: 'Generate or write a clear title with your salon name and Rwanda location.',
      canAutomate: true,
      requiresApproval: false,
      autoFixAction: 'generate_metadata',
      verified: false,
    });
  } else {
    passedCount += 1;
  }

  const descLen = (seo.metaDescription ?? '').trim().length;
  if (descLen < 70 || descLen > 165) {
    issues.push({
      id: 'meta-desc-length',
      severity: 'warning',
      category: 'metadata',
      detected: descLen === 0 ? 'Homepage meta description is missing.' : `Homepage description is ${descLen} characters (ideal: 100–160).`,
      affectedPage: homePath,
      whyItMatters: 'Search snippets use this summary to explain your real services, prices, and booking options.',
      recommendation: 'Generate a factual description using your actual services and district.',
      canAutomate: true,
      requiresApproval: false,
      autoFixAction: 'generate_metadata',
      verified: false,
    });
  } else {
    passedCount += 1;
  }

  // 3. Rwanda Local SEO Hierarchy
  if (!seo.location?.district || !seo.location?.sector) {
    issues.push({
      id: 'rwanda-location-incomplete',
      severity: 'warning',
      category: 'local',
      detected: 'Rwanda location hierarchy is missing sector or neighborhood details.',
      affectedPage: `${homePath}/contact`,
      whyItMatters: 'Local customers search by district, sector, and neighborhood (e.g., Kimironko, Remera, Kiyovu).',
      recommendation: 'Fill in your real Province, District, Sector, and nearby landmark in Local SEO.',
      canAutomate: true,
      requiresApproval: false,
      autoFixAction: 'sync_location',
      verified: false,
    });
  } else {
    passedCount += 1;
  }

  if (activeBranches.length === 0) {
    issues.push({
      id: 'no-active-branch',
      severity: 'critical',
      category: 'local',
      detected: 'No active physical branch address found.',
      affectedPage: `${homePath}/contact`,
      whyItMatters: 'LocalBusiness structured data and customer directions require at least one real branch.',
      recommendation: 'Add your real salon branch address and opening hours.',
      canAutomate: false,
      requiresApproval: false,
      verified: false,
    });
  } else {
    passedCount += 1;
  }

  // 4. Service Content Quality
  if (activeServices.length === 0) {
    issues.push({
      id: 'no-active-services',
      severity: 'critical',
      category: 'content',
      detected: 'No published services in your catalogue.',
      affectedPage: `${homePath}/services`,
      whyItMatters: 'Visitors and search engines need real services with prices to understand what your salon offers.',
      recommendation: 'Add at least 3 services with clear RWF prices and durations.',
      canAutomate: false,
      requiresApproval: false,
      verified: false,
    });
  } else {
    const missingDesc = activeServices.filter((s) => !(s.description ?? '').trim());
    if (missingDesc.length > 0) {
      issues.push({
        id: 'services-missing-desc',
        severity: 'warning',
        category: 'content',
        detected: `${missingDesc.length} published service${missingDesc.length > 1 ? 's' : ''} have no description.`,
        affectedPage: `${homePath}/services`,
        whyItMatters: 'Short factual descriptions help customers understand what is included and improve relevance.',
        recommendation: 'Use Content Assistant (AI) to draft concise descriptions for owner review.',
        canAutomate: false,
        requiresApproval: true,
        verified: false,
      });
    } else {
      passedCount += 1;
    }

    // Duplicate service names check
    const seenNames = new Set<string>();
    const dupNames: string[] = [];
    for (const s of activeServices) {
      const k = s.name.trim().toLowerCase();
      if (seenNames.has(k)) dupNames.push(s.name);
      seenNames.add(k);
    }
    if (dupNames.length > 0) {
      issues.push({
        id: 'duplicate-service-titles',
        severity: 'info',
        category: 'metadata',
        detected: `Duplicate service names detected: ${dupNames.slice(0, 3).join(', ')}.`,
        affectedPage: `${homePath}/services`,
        whyItMatters: 'Unique service names prevent confusing search titles and duplicate anchor links.',
        recommendation: 'Give each service variant a distinct name or group options inside one service.',
        canAutomate: false,
        requiresApproval: false,
        verified: false,
      });
    } else {
      passedCount += 1;
    }
  }

  // 5. Image & Visual SEO
  const galleryMissingAlt = publishedGallery.filter((g) => !(g.altText ?? '').trim());
  const servicesMissingImg = activeServices.filter((s) => !(s.imageUrl ?? '').trim());
  const imageAltMissingCount = galleryMissingAlt.length + (!business.coverImageUrl || !seo.ogImageAlt ? 1 : 0);

  if (galleryMissingAlt.length > 0) {
    issues.push({
      id: 'gallery-missing-alt',
      severity: 'warning',
      category: 'image',
      detected: `${galleryMissingAlt.length} published gallery photo${galleryMissingAlt.length > 1 ? 's are' : ' is'} missing alt text.`,
      affectedPage: `${homePath}/gallery`,
      whyItMatters: 'Alt text makes your portfolio accessible to screen readers and helps image search understand the photo.',
      recommendation: 'Auto-suggest descriptive alt text and filenames from linked services and staff.',
      canAutomate: true,
      requiresApproval: false,
      autoFixAction: 'suggest_gallery_alt',
      verified: false,
    });
  } else if (publishedGallery.length > 0) {
    passedCount += 1;
  }

  if (!business.coverImageUrl) {
    issues.push({
      id: 'missing-cover-image',
      severity: 'info',
      category: 'image',
      detected: 'No cover/banner photo uploaded for social previews.',
      affectedPage: homePath,
      whyItMatters: 'Shared links on WhatsApp and social media look more trustworthy with a clear salon cover image.',
      recommendation: 'Upload a real photo of your salon or work from your phone in Website Editor.',
      canAutomate: false,
      requiresApproval: false,
      verified: false,
    });
  } else {
    passedCount += 1;
  }

  // 6. Internal Linking & Orphan Check
  let orphanPageCount = 0;
  if (publishedGallery.length > 0 && publishedGallery.filter((g) => !g.serviceId).length > 0) {
    orphanPageCount += 1;
    issues.push({
      id: 'gallery-unlinked-services',
      severity: 'info',
      category: 'links',
      detected: `${publishedGallery.filter((g) => !g.serviceId).length} gallery photo(s) are not linked to a service.`,
      affectedPage: `${homePath}/gallery`,
      whyItMatters: 'Linking photos to real services helps visitors go directly from inspiration to booking.',
      recommendation: 'Link each published gallery photo to its matching service in Gallery Manager.',
      canAutomate: false,
      requiresApproval: false,
      verified: false,
    });
  } else if (publishedGallery.length > 0) {
    passedCount += 1;
  }

  if (servicesMissingImg.length > 0 && activeServices.length > 0) {
    issues.push({
      id: 'services-missing-images',
      severity: 'info',
      category: 'image',
      detected: `${servicesMissingImg.length} active service(s) do not have a photo yet.`,
      affectedPage: `${homePath}/services`,
      whyItMatters: 'Service photos help customers trust what they are booking and increase conversion.',
      recommendation: 'Upload real photos from your phone in Services & Products.',
      canAutomate: false,
      requiresApproval: false,
      verified: false,
    });
  }

  // 7. Multilingual & Structured Data
  if (!seo.enabledLangs || seo.enabledLangs.length < 2) {
    issues.push({
      id: 'multilingual-opportunity',
      severity: 'info',
      category: 'multilingual',
      detected: `Only ${(seo.enabledLangs?.[0] ?? 'en').toUpperCase()} language metadata is enabled.`,
      affectedPage: homePath,
      whyItMatters: 'In Rwanda, customers search in English, Kinyarwanda, and French.',
      recommendation: 'Enable EN / RW / FR metadata and review translations before publishing.',
      canAutomate: false,
      requiresApproval: true,
      verified: false,
    });
  } else {
    passedCount += 1;
  }

  const fakePublicProxy: PublicBusinessRecord = {
    businessId: business.id,
    ownerId: business.ownerId,
    slug,
    name: business.name,
    category: business.category,
    status: business.status,
    description: business.description,
    primaryDistrict: seo.location?.district || activeBranches[0]?.district || 'Gasabo (Kigali)',
    currency: business.currency || 'RWF',
    acceptsWalkIns: business.config.queue.enabled,
    acceptsAppointments: business.config.appointments.mode !== 'disabled',
    phone: business.phone,
    logoUrl: business.logoUrl,
    coverImageUrl: business.coverImageUrl,
    customDomain: seo.canonicalDomain || business.customDomain,
    branches: activeBranches.map((b) => ({
      id: b.id,
      name: b.name,
      code: b.code,
      district: b.district,
      address: b.address,
      phone: b.phone,
      status: b.status,
      acceptsWalkIns: business.config.queue.enabled,
      acceptsAppointments: business.config.appointments.mode !== 'disabled',
      hours: b.hours,
    })),
    services: activeServices.map((s) => ({
      id: s.id,
      name: s.name,
      category: s.category,
      description: s.description,
      durationMinutes: s.durationMinutes,
      priceRwf: s.priceRwf,
    })),
    products: activeProducts.map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      description: p.description,
      priceRwf: p.priceRwf,
      stockQty: p.stockQty,
    })),
    staffNames: activeStaff.map((m) => m.name),
    storefrontSettings: business.storefrontSettings,
    seoMeta: {
      title: seo.metaTitle,
      description: seo.metaDescription,
      canonicalDomain: seo.canonicalDomain,
      indexingEnabled: seo.indexingEnabled,
      location: seo.location,
      faqItems: seo.faqItems,
    },
  };

  const jsonLd = buildStructuredData(fakePublicProxy, { reviews });
  const schemaCheck = validateStructuredData(jsonLd);
  if (!schemaCheck.valid || schemaCheck.warnings.length > 0) {
    issues.push({
      id: 'schema-warnings',
      severity: schemaCheck.valid ? 'info' : 'warning',
      category: 'schema',
      detected: schemaCheck.warnings[0] || 'Structured data is incomplete.',
      affectedPage: homePath,
      whyItMatters: 'Complete Schema.org markup helps search engines understand your location, hours, and real prices.',
      recommendation: schemaCheck.warnings.join(' '),
      canAutomate: false,
      requiresApproval: false,
      verified: false,
    });
  } else {
    passedCount += 1;
  }

  // 8. Redirect / Broken link check
  const brokenLinkCount = seo.redirects.filter((r) => r.active && (!r.fromPath.startsWith('/') || !r.toPath.startsWith('/'))).length;
  if (brokenLinkCount > 0) {
    issues.push({
      id: 'invalid-redirects',
      severity: 'warning',
      category: 'technical',
      detected: `${brokenLinkCount} redirect rule(s) do not start with "/".`,
      affectedPage: homePath,
      whyItMatters: 'Invalid redirect paths can cause broken links or loops for visitors.',
      recommendation: 'Ensure every redirect rule uses relative paths starting with "/".',
      canAutomate: false,
      requiresApproval: false,
      verified: false,
    });
  } else {
    passedCount += 1;
  }

  // 9. Google Search Console connection status (honest!)
  if (!seo.searchConsoleConnected) {
    issues.push({
      id: 'gsc-not-connected',
      severity: 'info',
      category: 'technical',
      detected: 'Google Search Console is not connected yet.',
      affectedPage: homePath,
      whyItMatters: 'Connecting Search Console lets you view verified impressions, clicks, and search queries from Google.',
      recommendation: 'Verify your domain or property in Google Search Console and follow the setup guide.',
      canAutomate: false,
      requiresApproval: false,
      verified: false,
    });
  } else {
    passedCount += 1;
  }

  const { urls } = generateSitemapXml(business, seo, activeProducts.length > 0);
  const criticalCount = issues.filter((i) => i.severity === 'critical').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;
  const totalChecks = passedCount + criticalCount + warningCount;
  const readinessPercent = totalChecks > 0 ? Math.max(0, Math.min(100, Math.round((passedCount / totalChecks) * 100))) : 0;

  return {
    status: 'completed',
    readinessPercent,
    criticalCount,
    warningCount,
    passedCount,
    sitemapUrlCount: urls.length,
    brokenLinkCount,
    orphanPageCount,
    imageAltMissingCount,
    schemaValid: schemaCheck.valid,
    issues: issues.slice(0, 40),
  };
}

export interface SearchOpportunity {
  key: string;
  queryIdea: string;
  sourceLabel: 'Observed Business Data' | 'Content Gap';
  targetPage: string;
  reason: string;
  suggestedAction: string;
}

export function discoverSearchOpportunities(
  business: BusinessRecord,
  branches: BranchRecord[],
  services: ServiceRecord[],
  products: ProductRecord[],
  seo: SeoSettingsRecord,
): SearchOpportunity[] {
  const list: SearchOpportunity[] = [];
  const cat = CATEGORY_SEO_LABEL[business.category] ?? CATEGORY_SEO_LABEL.other;
  const district = (seo.location?.district || branches[0]?.district || 'Kigali')
    .replace(/\(kigali\)/i, '')
    .trim();
  const sector = seo.location?.sector?.trim();
  const neighborhood = seo.location?.neighborhood?.trim();
  const slug = toBusinessSlug(business.name, business.id);
  const locText = formatRwandaLocation(seo.location || { country: 'Rwanda', district });

  list.push({
    key: `local-primary-${slugifySegment(district)}`,
    queryIdea: `${cat.en.toLowerCase()} in ${district}`,
    sourceLabel: 'Observed Business Data',
    targetPage: `/shops/${slug}`,
    reason: `Based on your real business category (${cat.en}) and active district (${district}).`,
    suggestedAction: `Mention "${cat.en} in ${district}" naturally in your homepage title and intro.`,
  });

  if (sector) {
    list.push({
      key: `local-sector-${slugifySegment(sector)}`,
      queryIdea: `${cat.en.toLowerCase()} in ${sector}${neighborhood ? ` (${neighborhood})` : ''}`,
      sourceLabel: 'Observed Business Data',
      targetPage: `/shops/${slug}/contact`,
      reason: `Based on your real sector (${locText}).`,
      suggestedAction: 'Include your sector and nearest landmark inside your Contact & Directions section.',
    });
  }

  const activeServices = services.filter((s) => s.status === 'active');
  for (const s of activeServices.slice(0, 4)) {
    list.push({
      key: `svc-${s.id}`,
      queryIdea: `${s.name.toLowerCase()} in ${sector || district}`,
      sourceLabel: 'Observed Business Data',
      targetPage: `/shops/${slug}/services#${slugifySegment(s.name, s.id)}`,
      reason: `Active service priced at ${s.priceRwf.toLocaleString('en-US')} RWF.`,
      suggestedAction: s.description
        ? 'Ensure a consented gallery photo links to this service.'
        : 'Add a short description explaining what is included and duration.',
    });
  }

  if (!seo.faqItems || seo.faqItems.length === 0) {
    list.push({
      key: 'content-gap-faq',
      queryIdea: `How much does ${cat.en.toLowerCase()} cost in ${district} & how to book?`,
      sourceLabel: 'Content Gap',
      targetPage: `/shops/${slug}`,
      reason: 'Your website does not have an FAQ section answering common customer booking and pricing questions.',
      suggestedAction: 'Use the Content Assistant to draft 3–5 honest FAQs from your real prices and hours.',
    });
  }

  if (products.filter((p) => p.status === 'active').length > 0) {
    list.push({
      key: 'content-gap-products',
      queryIdea: `${cat.en.toLowerCase()} care products in ${district}`,
      sourceLabel: 'Observed Business Data',
      targetPage: `/shops/${slug}/products`,
      reason: `You have ${products.filter((p) => p.status === 'active').length} active retail product(s) listed.`,
      suggestedAction: 'Add clear product descriptions and confirm pickup/delivery availability.',
    });
  }

  return list;
}
