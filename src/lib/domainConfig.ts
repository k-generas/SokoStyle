/**
 * Centralized SokoStyle Global Domain Configuration.
 * All hostnames, subdomain bases, and URL builders live here — never scatter
 * hardcoded domain strings across UI components or services.
 *
 * Compatible with:
 *   - Current Vercel deployment (sokostyle.vercel.app)
 *   - Future primary domain (e.g. www.sokostyle.com / sokostyle.com)
 *   - Dashboard subdomain (app.sokostyle.com)
 *   - Wildcard business storefronts (businessname.sokostyle.com)
 *   - Optional custom business domains (custombusinessdomain.com)
 *   - Localhost / AI Studio preview environments
 */

const env = (typeof import.meta !== 'undefined' && import.meta.env) ? import.meta.env : ({} as Record<string, string | undefined>);

export const DOMAIN_CONFIG = {
  /** Production primary domain when purchased/configured (e.g. "sokostyle.com"). */
  primaryDomain: (env.VITE_PRIMARY_DOMAIN || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, ''),
  /** Public marketplace origin (falls back to current Vercel deployment URL). */
  publicOrigin: (env.VITE_SITE_URL || 'https://sokostyle.vercel.app').trim().replace(/\/$/, ''),
  /** Business dashboard host (e.g. "app.sokostyle.com" once configured). */
  dashboardHost: (env.VITE_DASHBOARD_HOST || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, ''),
  /** Wildcard storefront base domain (e.g. "sokostyle.com" once wildcard DNS is live). */
  storefrontSubdomainBase: (env.VITE_STOREFRONT_BASE_DOMAIN || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, ''),
  /** Optional comma-separated additional allowed platform hosts. */
  extraPlatformHosts: String(env.VITE_PLATFORM_HOSTS || '')
    .split(',')
    .map((h: string) => h.trim().toLowerCase())
    .filter(Boolean),
};

export const RESERVED_SUBDOMAINS = new Set<string>([
  'www', 'app', 'admin', 'api', 'auth', 'account', 'accounts', 'billing',
  'blog', 'business', 'businesses', 'cdn', 'contact', 'dashboard', 'dev',
  'docs', 'explore', 'help', 'home', 'internal', 'ke', 'login', 'logout',
  'mail', 'marketplace', 'mx', 'ns1', 'ns2', 'offers', 'owner', 'payments',
  'portal', 'pricing', 'public', 'register', 'resources', 'rw', 'search',
  'seo', 'shop', 'shops', 'signup', 'sokostyle', 'staging', 'static',
  'status', 'store', 'storefront', 'support', 'test', 'ug', 'webhooks', 'za',
]);

export function sanitizeHostname(raw?: string | null): string {
  if (!raw) return '';
  return raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/:\d+$/, '')
    .replace(/^www\./, '')
    .replace(/[^a-z0-9.-]/g, '')
    .slice(0, 160);
}

export function isValidDomainName(raw?: string | null): boolean {
  const clean = sanitizeHostname(raw);
  if (!clean || clean.length < 4 || clean.length > 160) return false;
  if (clean.includes('..') || clean.startsWith('.') || clean.endsWith('.')) return false;
  if (clean === 'localhost' || clean.endsWith('.localhost')) return false;
  return /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/.test(clean);
}

export function validateStorefrontSlug(raw: string): {
  valid: boolean;
  slug: string;
  error?: string;
} {
  const slug = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);

  if (!slug || slug.length < 3) {
    return { valid: false, slug, error: 'Subdomain slug must be at least 3 letters or numbers.' };
  }
  if (!/^[a-z0-9][a-z0-9-]*[a-z0-9]$/.test(slug)) {
    return { valid: false, slug, error: 'Slug may only contain lowercase letters, numbers, and hyphens.' };
  }
  if (RESERVED_SUBDOMAINS.has(slug)) {
    return { valid: false, slug, error: `"${slug}" is a reserved SokoStyle name. Please choose another.` };
  }
  return { valid: true, slug };
}

export function isPlatformHost(hostname: string): boolean {
  const h = sanitizeHostname(hostname);
  if (!h) return true;
  if (
    h === 'localhost' ||
    h === '127.0.0.1' ||
    h === 'sokostyle.vercel.app' ||
    h.endsWith('.run.app') ||
    h.endsWith('.vercel.app') ||
    h.endsWith('.web.app') ||
    h.endsWith('.firebaseapp.com')
  ) {
    return true;
  }
  if (DOMAIN_CONFIG.primaryDomain && h === DOMAIN_CONFIG.primaryDomain) return true;
  if (DOMAIN_CONFIG.dashboardHost && h === DOMAIN_CONFIG.dashboardHost) return true;
  if (DOMAIN_CONFIG.extraPlatformHosts.includes(h)) return true;
  return false;
}

export function isDashboardHost(hostname: string): boolean {
  const h = sanitizeHostname(hostname);
  return Boolean(DOMAIN_CONFIG.dashboardHost && h === DOMAIN_CONFIG.dashboardHost);
}

/**
 * Safely extracts a business storefront subdomain from an incoming hostname.
 * Example: "kigali-cuts.sokostyle.com" -> "kigali-cuts"
 * Returns null for platform hosts, reserved subdomains, or custom domains.
 */
export function extractBusinessSubdomain(hostname: string): string | null {
  const h = sanitizeHostname(hostname);
  const base = sanitizeHostname(DOMAIN_CONFIG.storefrontSubdomainBase || DOMAIN_CONFIG.primaryDomain);
  if (!h || !base) return null;
  if (h === base || !h.endsWith(`.${base}`)) return null;
  const sub = h.slice(0, -(base.length + 1));
  // Only allow single-level subdomains to prevent host-header spoofing
  if (!sub || sub.includes('.') || RESERVED_SUBDOMAINS.has(sub)) return null;
  if (!/^[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$/.test(sub)) return null;
  return sub;
}

/**
 * Resolves the canonical public origin for platform links (skips ephemeral preview hosts).
 */
export function getPublicPlatformOrigin(): string {
  if (DOMAIN_CONFIG.primaryDomain) {
    return `https://${DOMAIN_CONFIG.primaryDomain}`;
  }
  if (
    typeof window !== 'undefined' &&
    window.location.origin.startsWith('https://') &&
    !window.location.hostname.includes('.run.app')
  ) {
    return window.location.origin;
  }
  return DOMAIN_CONFIG.publicOrigin;
}

export function buildStorefrontUrl(slug: string, options?: { customDomain?: string; customDomainActive?: boolean }): string {
  const cleanDomain = sanitizeHostname(options?.customDomain);
  if (cleanDomain && options?.customDomainActive && isValidDomainName(cleanDomain)) {
    return `https://${cleanDomain}`;
  }
  if (DOMAIN_CONFIG.storefrontSubdomainBase && !RESERVED_SUBDOMAINS.has(slug)) {
    return `https://${slug}.${DOMAIN_CONFIG.storefrontSubdomainBase}`;
  }
  return `${getPublicPlatformOrigin()}/shops/${slug}`;
}

export function buildCountryMarketplaceUrl(countryCode: string, subPath = ''): string {
  const code = countryCode.trim().toLowerCase();
  const cleanSub = subPath.startsWith('/') ? subPath : subPath ? `/${subPath}` : '';
  return `${getPublicPlatformOrigin()}/${code}${cleanSub}`;
}

export function getRequiredDnsRecords(customDomain: string): Array<{
  type: 'A' | 'CNAME' | 'TXT';
  host: string;
  value: string;
  purpose: string;
}> {
  const clean = sanitizeHostname(customDomain);
  const parts = clean.split('.');
  const isApex = parts.length === 2;
  const targetHost = DOMAIN_CONFIG.primaryDomain || 'cname.vercel-dns.com';
  return [
    isApex
      ? {
          type: 'A',
          host: '@',
          value: '76.76.21.21',
          purpose: 'Points your root domain to SokoStyle hosting (Vercel).',
        }
      : {
          type: 'CNAME',
          host: parts[0],
          value: targetHost.includes('sokostyle') ? `shops.${targetHost}` : 'cname.vercel-dns.com',
          purpose: 'Points your subdomain to SokoStyle hosting.',
        },
    {
      type: 'TXT',
      host: '_sokostyle-verify',
      value: '(generated per business verification token)',
      purpose: 'Confirms you own this domain before activating tenant routing.',
    },
  ];
}
