import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';
import type { SeoEventType, SeoLang, SeoReferrerType } from '../types/sokostyle';

export interface HeadSeoInput {
  title: string;
  description: string;
  canonicalUrl?: string;
  robots?: string;
  lang?: SeoLang;
  ogType?: 'website' | 'article';
  ogImage?: string;
  ogImageAlt?: string;
  hreflangs?: Array<{ lang: string; href: string }>;
  jsonLd?: Record<string, unknown> | null;
  faviconUrl?: string;
}

const DEFAULT_ICONS = [
  { rel: 'icon', href: '/favicon.ico?v=2', sizes: 'any' },
  { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/favicon-32x32.png?v=2' },
  { rel: 'icon', type: 'image/png', sizes: '192x192', href: '/favicon-192x192.png?v=2' },
  { rel: 'apple-touch-icon', sizes: '180x180', href: '/apple-touch-icon.png?v=2' },
];

function applyFavicon(faviconUrl?: string): void {
  if (typeof document === 'undefined') return;
  const cleanUrl = (faviconUrl ?? '').trim();
  const isSafe =
    cleanUrl.length > 0 &&
    (/^https?:\/\//i.test(cleanUrl) ||
      /^data:image\/(png|jpeg|jpg|webp|svg\+xml|x-icon|vnd\.microsoft\.icon);base64,/i.test(cleanUrl));

  document.head
    .querySelectorAll('link[rel="icon"], link[rel="shortcut icon"], link[rel="apple-touch-icon"]')
    .forEach((n) => n.remove());

  if (isSafe) {
    const mimeMatch = cleanUrl.match(/^data:(image\/[a-z0-9.+-]+);/i);
    const mimeType = mimeMatch?.[1];
    const icon = document.createElement('link');
    icon.setAttribute('rel', 'icon');
    if (mimeType) icon.setAttribute('type', mimeType);
    icon.setAttribute('href', cleanUrl);
    document.head.appendChild(icon);

    const shortcut = document.createElement('link');
    shortcut.setAttribute('rel', 'shortcut icon');
    if (mimeType) shortcut.setAttribute('type', mimeType);
    shortcut.setAttribute('href', cleanUrl);
    document.head.appendChild(shortcut);

    const apple = document.createElement('link');
    apple.setAttribute('rel', 'apple-touch-icon');
    apple.setAttribute('href', cleanUrl);
    document.head.appendChild(apple);
  } else {
    for (const def of DEFAULT_ICONS) {
      const link = document.createElement('link');
      link.setAttribute('rel', def.rel);
      if (def.type) link.setAttribute('type', def.type);
      if (def.sizes) link.setAttribute('sizes', def.sizes);
      link.setAttribute('href', def.href);
      document.head.appendChild(link);
    }
  }
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertLink(rel: string, href: string, hreflang?: string): void {
  if (typeof document === 'undefined') return;
  const selector = hreflang
    ? `link[rel="${rel}"][hreflang="${hreflang}"]`
    : `link[rel="${rel}"]:not([hreflang])`;
  let el = document.head.querySelector(selector) as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    if (hreflang) el.setAttribute('hreflang', hreflang);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export function applyHeadSeo(input: HeadSeoInput): void {
  if (typeof document === 'undefined') return;

  document.title = input.title;
  document.documentElement.lang = input.lang || 'en';
  applyFavicon(input.faviconUrl);

  upsertMeta('name', 'description', input.description);
  upsertMeta('name', 'robots', input.robots || 'index, follow');

  upsertMeta('property', 'og:type', input.ogType || 'website');
  upsertMeta('property', 'og:title', input.title);
  upsertMeta('property', 'og:description', input.description);
  if (input.canonicalUrl) {
    upsertMeta('property', 'og:url', input.canonicalUrl);
    upsertLink('canonical', input.canonicalUrl);
  }
  if (input.ogImage && /^https?:\/\//i.test(input.ogImage)) {
    upsertMeta('property', 'og:image', input.ogImage);
    upsertMeta('name', 'twitter:image', input.ogImage);
  }
  if (input.ogImageAlt) {
    upsertMeta('property', 'og:image:alt', input.ogImageAlt);
  }
  upsertMeta('name', 'twitter:card', 'summary_large_image');
  upsertMeta('name', 'twitter:title', input.title);
  upsertMeta('name', 'twitter:description', input.description);

  // Clean previous dynamic hreflang tags before setting new ones
  document.head.querySelectorAll('link[rel="alternate"][data-soko-hreflang="1"]').forEach((n) => n.remove());
  if (input.hreflangs && input.hreflangs.length > 0) {
    for (const alt of input.hreflangs) {
      const link = document.createElement('link');
      link.setAttribute('rel', 'alternate');
      link.setAttribute('hreflang', alt.lang);
      link.setAttribute('href', alt.href);
      link.setAttribute('data-soko-hreflang', '1');
      document.head.appendChild(link);
    }
  }

  // Inject or remove JSON-LD
  const scriptId = 'sokostyle-dynamic-ld-json';
  const existing = document.getElementById(scriptId);
  if (input.jsonLd) {
    const script = existing ?? document.createElement('script');
    script.id = scriptId;
    script.setAttribute('type', 'application/ld+json');
    script.textContent = JSON.stringify(input.jsonLd);
    if (!existing) document.head.appendChild(script);
  } else if (existing) {
    existing.remove();
  }
}

const SESSION_ATTR_KEY = 'sokostyle_session_attribution_v1';

interface SessionAttribution {
  sessionId: string;
  referrerType: SeoReferrerType;
  referrerHost: string;
}

const SEARCH_HOSTS = [
  'google.', 'bing.', 'yahoo.', 'duckduckgo.', 'yandex.', 'baidu.', 'ecosia.', 'brave.',
];
const SOCIAL_HOSTS = [
  'instagram.', 'facebook.', 'fb.', 't.co', 'twitter.', 'x.com', 'tiktok.', 'whatsapp.', 'linkedin.',
];

function classifyReferrer(ref: string): { referrerType: SeoReferrerType; referrerHost: string } {
  if (!ref) return { referrerType: 'direct', referrerHost: '' };
  try {
    const host = new URL(ref).hostname.toLowerCase();
    if (typeof window !== 'undefined' && host === window.location.hostname.toLowerCase()) {
      return { referrerType: 'marketplace', referrerHost: host };
    }
    if (SEARCH_HOSTS.some((h) => host.includes(h))) {
      return { referrerType: 'organic_search', referrerHost: host };
    }
    if (SOCIAL_HOSTS.some((h) => host.includes(h))) {
      return { referrerType: 'social', referrerHost: host };
    }
    return { referrerType: 'other', referrerHost: host };
  } catch {
    return { referrerType: 'other', referrerHost: '' };
  }
}

export function getSessionAttribution(): SessionAttribution {
  if (typeof window === 'undefined') {
    return { sessionId: 'ssr-session', referrerType: 'direct', referrerHost: '' };
  }
  try {
    const saved = window.sessionStorage.getItem(SESSION_ATTR_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as SessionAttribution;
      if (parsed?.sessionId) return parsed;
    }
    const { referrerType, referrerHost } = classifyReferrer(document.referrer || '');
    const next: SessionAttribution = {
      sessionId: `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      referrerType,
      referrerHost: referrerHost.slice(0, 120),
    };
    window.sessionStorage.setItem(SESSION_ATTR_KEY, JSON.stringify(next));
    return next;
  } catch {
    return {
      sessionId: `s_${Date.now().toString(36)}`,
      referrerType: 'direct',
      referrerHost: '',
    };
  }
}

/**
 * Privacy-safe, non-blocking, session-scoped SEO event tracker.
 * Stores ZERO PII (no name, phone, email, or IP). Never slows down bookings or orders.
 */
export function trackSeoEvent(
  businessId: string,
  eventType: SeoEventType,
  extra: {
    pagePath?: string;
    branchId?: string;
    itemId?: string;
    itemName?: string;
    revenueRwf?: number;
  } = {},
): void {
  if (typeof window === 'undefined' || !businessId) return;
  try {
    const attr = getSessionAttribution();
    const pagePath = (extra.pagePath || window.location.pathname || '/').slice(0, 200);
    const payload: Record<string, unknown> = {
      businessId,
      eventType,
      pagePath,
      referrerType: attr.referrerType,
      ...(attr.referrerHost ? { referrerHost: attr.referrerHost.slice(0, 120) } : {}),
      ...(extra.branchId ? { branchId: extra.branchId.slice(0, 128) } : {}),
      ...(extra.itemId ? { itemId: extra.itemId.slice(0, 128) } : {}),
      ...(extra.itemName ? { itemName: extra.itemName.slice(0, 120) } : {}),
      ...(typeof extra.revenueRwf === 'number' && extra.revenueRwf >= 0
        ? { revenueRwf: Math.round(extra.revenueRwf) }
        : {}),
      sessionId: attr.sessionId.slice(0, 64),
      createdAt: serverTimestamp(),
    };
    void addDoc(collection(db, 'businesses', businessId, 'seoEvents'), payload).catch(() => {
      // Non-fatal: analytics must never interrupt browsing, booking, or checkout.
    });
  } catch {
    // Non-fatal
  }
}
