/**
 * Post-build SEO static prerenderer for SokoStyle (works on Vercel static hosting
 * even on sokostyle.vercel.app before connecting a custom .com / .rw domain).
 *
 * Reads dist/index.html and writes real route-specific HTML files with unique:
 *   - <title>, <meta name="description">, <meta name="robots">
 *   - <link rel="canonical">
 *   - Open Graph & Twitter Card tags
 *   - Schema.org JSON-LD (@graph)
 *   - Semantic <noscript> fallback HTML (H1, intro, FAQs, crawlable internal links)
 * Also regenerates dist/sitemap.xml and dist/robots.txt excluding private routes.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const INDEX_HTML = path.join(DIST, 'index.html');

const rawEnvUrl = (process.env.VITE_SITE_URL || process.env.PUBLIC_SITE_URL || process.env.APP_URL || '').trim();
const ORIGIN = (
  rawEnvUrl && !rawEnvUrl.includes('.run.app') && !rawEnvUrl.includes('localhost')
    ? rawEnvUrl
    : 'https://sokostyle.vercel.app'
).replace(/\/$/, '');
const TODAY = new Date().toISOString().slice(0, 10);

const CATEGORIES = [
  { slug: 'barbershops', label: 'Barbershops', title: 'Best Barbershops in Kigali & Rwanda — Prices & Live Queues | SokoStyle', desc: 'Find real barbershops in Kigali and across Rwanda. Compare haircut and beard trim prices in RWF, check walk-in queues, or book a barber online.', h1: 'Barbershops in Kigali & Rwanda', priority: '0.9' },
  { slug: 'hair-salons', label: 'Hair Salons', title: 'Best Hair Salons in Kigali & Rwanda — Braids, Styling & Prices | SokoStyle', desc: 'Discover hair salons and professional hairstylists in Kigali and Rwanda. Browse real RWF prices, braiding portfolios, and book online.', h1: 'Hair Salons in Kigali & Rwanda', priority: '0.9' },
  { slug: 'beauty-salons', label: 'Beauty Salons', title: 'Beauty Salons in Kigali & Rwanda — Makeup, Skincare & Prices | SokoStyle', desc: 'Compare beauty salons in Kigali and Rwanda for makeup, brows, lashes, skincare, and grooming. Real RWF prices and direct booking.', h1: 'Beauty Salons in Kigali & Rwanda', priority: '0.9' },
  { slug: 'nail-studios', label: 'Nail Studios', title: 'Nail Salons in Kigali & Rwanda — Manicure, Pedicure & Gel Prices | SokoStyle', desc: 'Discover nail studios in Kigali and Rwanda offering manicures, pedicures, gel nails, and acrylics with real RWF prices and online booking.', h1: 'Nail Salons & Studios in Kigali & Rwanda', priority: '0.8' },
  { slug: 'spas', label: 'Spas & Wellness', title: 'Massage & Spa Services in Kigali & Rwanda — Prices & Booking | SokoStyle', desc: 'Find spas and wellness studios in Kigali and Rwanda for facials, massages, and relaxation treatments. Real RWF prices and direct booking.', h1: 'Massage & Spa Services in Kigali & Rwanda', priority: '0.8' },
];

const SERVICES = [
  ['hair-braiding', 'Hair Braiding in Kigali'],
  ['box-braids', 'Box Braids in Kigali'],
  ['knotless-braids', 'Knotless Braids in Kigali'],
  ['hair-extensions', 'Hair Extensions in Kigali'],
  ['hair-treatment', 'Hair Treatment in Kigali'],
  ['hair-coloring', 'Hair Coloring Salons in Kigali'],
  ['mens-haircut', "Men's Haircuts in Kigali"],
  ['skin-fade', 'Skin Fade Barbers in Kigali'],
  ['beard-trimming', 'Beard Trimming in Kigali'],
  ['childrens-haircut', "Children's Haircuts in Kigali"],
  ['manicure-pedicure', 'Manicure & Pedicure in Kigali'],
  ['gel-nails', 'Gel Nails in Kigali'],
  ['acrylic-nails', 'Acrylic Nails in Kigali'],
  ['makeup', 'Makeup Artists & Services in Kigali'],
  ['eyebrow-shaping', 'Eyebrow Shaping in Kigali'],
  ['eyelash-extensions', 'Eyelash Extensions in Kigali'],
  ['facial-treatment', 'Facial Treatments in Kigali'],
];

const BUSINESS_FEATURES = [
  ['salon-management-software', 'Salon Management Software in Rwanda', 'Manage your Rwanda salon in one place: bookings, walk-in queues, RWF payments, staff roles, online shop, and SEO-ready website.'],
  ['barbershop-management-software', 'Barbershop Management Software in Rwanda', 'Run faster walk-in queues, assign available barbers, record RWF cash & MoMo payments, and launch a barbershop website with SokoStyle.'],
  ['beauty-salon-management', 'Beauty Salon Management Software', 'Organize makeup, lashes, brows, skincare bookings, specialist roles, customer history, and portfolio galleries with SokoStyle.'],
  ['spa-management', 'Spa & Wellness Management Software', 'Schedule massages, facials, rooms, and therapists with real RWF menus, daily closing reports, and multi-branch support.'],
  ['appointment-booking', 'Salon Appointment Booking Software', 'Let customers book salon, barber, nail, and spa appointments online with real slot locking, durations, and WhatsApp follow-up.'],
  ['queue-management', 'Barbershop & Salon Queue Management System', 'Replace paper waiting lists with live QR check-in, fair FIFO queues, ticket tracking codes, and atomic barber assignment.'],
  ['staff-management', 'Salon Staff Management Software', 'Organize stylists, barbers, receptionists, branch managers, and accountants with role permissions and mobile My Chair availability.'],
  ['customer-management', 'Salon Customer Management & CRM Software', 'Build a real salon customer database, track visit counts and RWF spend, and encourage repeat bookings with SokoStyle.'],
  ['commission-management', 'Barber & Salon Commission Tracking Software', 'Track recorded sales per staff member, calculate payouts in RWF inside Finance & Expenses, and export CSV summaries.'],
  ['pos', 'Salon POS System in Rwanda', 'Fast point-of-sale checkout for Rwanda salons and barbershops. Record MTN MoMo, Airtel Money, Cash, and Card in RWF.'],
  ['inventory-management', 'Beauty Salon Inventory Management Software', 'Track hair products, retail stock quantities, low-stock alerts, suppliers, and stock movements inside SokoStyle.'],
  ['online-store', 'Salon Online Store Builder in Rwanda', 'Launch a mobile-friendly online shop for hair products, wigs, braids, and skincare right inside your salon website.'],
  ['website-builder', 'Website Builder for Salons in Rwanda', 'Create a mobile-app-style salon website with services, RWF prices, photo gallery, team, reviews, shop, and custom domain support.'],
  ['seo', 'SEO for Beauty Salons in Rwanda', 'Help customers find your Rwanda salon on Google with auto-generated titles, Schema.org data, Rwanda local SEO, and image alt text.'],
  ['business-growth', 'How to Grow a Beauty Salon Business in Rwanda', 'Turn first-time walk-ins into repeat regulars with public discovery, promotions, verified reviews, and analytics on SokoStyle.'],
];

const EXISTING_SOLUTIONS = [
  ['walk-in-queue', 'Walk-In Queue Management — SokoStyle', 'Live QR walk-in queue management for barbershops and salons in Rwanda.'],
  ['appointments', 'Online Appointments — SokoStyle', 'Timed appointment scheduling with slot locking and RWF service menus.'],
  ['staff-management', 'Staff Management & Roles — SokoStyle', 'Manage barbers, stylists, receptionists, branch managers, and accountants.'],
  ['pos-and-payments', 'POS & RWF Payments — SokoStyle', 'Record MTN MoMo, Airtel Money, cash, and card sales with daily closing reports.'],
];

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const ROUTES = [
  {
    route: '/',
    title: 'SokoStyle — Salon, Barbershop & Beauty Studio Operating System for Rwanda',
    description: 'Find real salons & barbershops in Kigali and Rwanda, compare RWF prices, or run your beauty business with live queues, bookings, POS, inventory, websites, and SEO.',
    h1: 'SokoStyle — Rwanda’s Beauty & Grooming Platform',
    intro: 'Discover verified salons and barbershops across Rwanda or run your business from one mobile-first workspace.',
    priority: '1.0',
    schemaType: 'WebSite',
  },
  {
    route: '/explore',
    title: 'Explore Salons, Barbershops & Beauty Studios in Rwanda | SokoStyle',
    description: 'Find real hair salons, barbershops, nail studios, and spas in Kigali and across Rwanda. Compare real RWF prices, walk-in queues, and online booking.',
    h1: 'Discover Salons & Barbershops in Rwanda',
    intro: 'Browse registered beauty and grooming businesses with real RWF prices, opening hours, walk-in queues, and online booking.',
    priority: '0.95',
    schemaType: 'CollectionPage',
  },
  {
    route: '/app',
    title: 'Discover Salons & Barbershops in Rwanda — SokoStyle',
    description: 'Browse verified barbershops, hair salons, beauty studios, nail studios, and spas across Kigali and Rwanda. Book online or join live queues.',
    h1: 'Discover Salons & Barbershops in Rwanda',
    intro: 'Open the interactive SokoStyle salon discovery portal.',
    priority: '0.9',
    schemaType: 'CollectionPage',
  },
  {
    route: '/categories',
    title: 'Salon & Beauty Categories in Rwanda | SokoStyle',
    description: 'Browse barbershops, hair salons, beauty salons, nail studios, and spas across Kigali and Rwanda.',
    h1: 'Browse Beauty & Grooming Categories',
    intro: 'Choose a category to see real registered businesses and published RWF prices.',
    priority: '0.9',
    schemaType: 'CollectionPage',
  },
  ...CATEGORIES.map((c) => ({
    route: `/categories/${c.slug}`,
    title: c.title,
    description: c.desc,
    h1: c.h1,
    intro: c.desc,
    priority: c.priority,
    schemaType: 'CollectionPage',
  })),
  {
    route: '/services',
    title: 'Salon Services & Real RWF Prices in Kigali | SokoStyle',
    description: 'Explore hair braiding, box braids, skin fades, manicures, gel nails, makeup, and facials with real RWF prices published by Rwanda salons.',
    h1: 'Salon Services & Prices in Kigali & Rwanda',
    intro: 'Compare real published RWF prices directly from registered salons and barbershops. SokoStyle never manufactures average prices.',
    priority: '0.9',
    schemaType: 'CollectionPage',
  },
  ...SERVICES.map(([slug, label]) => ({
    route: `/services/${slug}`,
    title: `${label} — Real RWF Prices & Booking | SokoStyle`,
    description: `Compare real published RWF prices for ${label.toLowerCase()} from active businesses listed on SokoStyle.`,
    h1: `${label} & Rwanda`,
    intro: `Browse real businesses listing ${label.toLowerCase()} with transparent RWF pricing and booking options.`,
    priority: '0.8',
    schemaType: 'CollectionPage',
  })),
  {
    route: '/locations',
    title: 'Salons & Barbershops by Location in Rwanda | SokoStyle',
    description: 'Browse salons and barbershops by city, district, and neighborhood across Kigali (Gasabo, Nyarugenge, Kicukiro) and Rwanda.',
    h1: 'Find Salons & Barbershops by Location in Rwanda',
    intro: 'Empty location pages are automatically marked noindex until genuine businesses are registered.',
    priority: '0.85',
    schemaType: 'CollectionPage',
  },
  {
    route: '/for-businesses',
    title: 'Salon & Barbershop Management Platform for Rwanda | SokoStyle',
    description: 'All-in-one software for Rwanda barbershops, hair salons, beauty studios, nail salons, and spas: queues, bookings, POS, inventory, staff roles, websites, and SEO.',
    h1: 'All-in-One Salon & Barbershop Management Platform for Rwanda',
    intro: 'Start managing your beauty business with zero commission on haircuts and flat RWF pricing.',
    priority: '0.95',
    schemaType: 'SoftwareApplication',
  },
  ...BUSINESS_FEATURES.map(([slug, label, desc]) => ({
    route: `/for-businesses/${slug}`,
    title: `${label} | SokoStyle`,
    description: desc,
    h1: label,
    intro: desc,
    priority: '0.85',
    schemaType: 'SoftwareApplication',
  })),
  ...EXISTING_SOLUTIONS.map(([slug, title, desc]) => ({
    route: `/solutions/${slug}`,
    title,
    description: desc,
    h1: title.replace(' — SokoStyle', ''),
    intro: desc,
    priority: '0.7',
    schemaType: 'WebPage',
  })),
  {
    route: '/pricing',
    title: 'Pricing in RWF — SokoStyle for Rwanda Salons & Barbershops',
    description: 'Transparent monthly pricing in RWF starting at 0 RWF/month Free. Zero haircut commission.',
    h1: 'Transparent Pricing in RWF',
    intro: 'Free (0 RWF/mo), Starter (5,000 RWF/mo), Growth (15,000 RWF/mo), and Multi-Branch (from 35,000 RWF/mo).',
    priority: '0.8',
    schemaType: 'WebPage',
  },
  {
    route: '/offers',
    title: 'Promotions & Offers — SokoStyle Rwanda',
    description: 'Discover real salon, barbershop, and beauty studio promotions across Kigali and Rwanda.',
    h1: 'Salon Offers & Promotions in Rwanda',
    intro: 'Live promotions published directly by registered businesses on SokoStyle.',
    priority: '0.75',
    schemaType: 'CollectionPage',
  },
];

function injectSeoIntoHtml(baseHtml, item) {
  const canonical = `${ORIGIN}${item.route === '/' ? '/' : item.route}`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': item.schemaType,
        name: item.h1,
        description: item.description,
        url: canonical,
        ...(item.schemaType === 'SoftwareApplication'
          ? {
              applicationCategory: 'BusinessApplication',
              operatingSystem: 'Web',
              offers: { '@type': 'Offer', price: 0, priceCurrency: 'RWF' },
            }
          : {}),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${ORIGIN}/` },
          ...(item.route !== '/'
            ? [{ '@type': 'ListItem', position: 2, name: item.h1, item: canonical }]
            : []),
        ],
      },
    ],
  };

  const navLinks = [
    '<a href="/explore">Explore Salons</a>',
    '<a href="/categories">Categories</a>',
    '<a href="/services">Services &amp; Prices</a>',
    '<a href="/locations">Locations</a>',
    '<a href="/for-businesses">For Businesses</a>',
    '<a href="/pricing">Pricing</a>',
  ].join(' · ');

  let html = baseHtml;
  // Strip any previously injected tags so repeated runs stay strictly idempotent
  html = html.replace(/<link\s+rel="canonical"[^>]*\/?>\s*/gi, '');
  html = html.replace(/<meta\s+property="og:url"[^>]*\/?>\s*/gi, '');
  html = html.replace(/<script\s+id="sokostyle-prerender-ld-json"[^>]*>[\s\S]*?<\/script>\s*/gi, '');
  html = html.replace(/<noscript>[\s\S]*?<\/noscript>\s*/gi, '');

  html = html.replace(/<title>[^<]*<\/title>/i, `<title>${escapeHtml(item.title)}</title>`);
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${escapeHtml(item.description)}" />`,
  );
  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:title" content="${escapeHtml(item.title)}" />`,
  );
  html = html.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${escapeHtml(item.description)}" />`,
  );
  html = html.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:title" content="${escapeHtml(item.title)}" />`,
  );
  html = html.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:description" content="${escapeHtml(item.description)}" />`,
  );

  const headInject = [
    `<link rel="canonical" href="${escapeHtml(canonical)}" />`,
    `<meta property="og:url" content="${escapeHtml(canonical)}" />`,
    `<script id="sokostyle-prerender-ld-json" type="application/ld+json">${JSON.stringify(jsonLd)}</script>`,
  ].join('\n    ');

  html = html.replace('</head>', `    ${headInject}\n  </head>`);

  const noscriptBlock = `<noscript><main><h1>${escapeHtml(item.h1)}</h1><p>${escapeHtml(item.intro)}</p><nav>${navLinks}</nav></main></noscript>`;
  html = html.replace('</body>', `    ${noscriptBlock}\n  </body>`);
  return html;
}

if (!fs.existsSync(INDEX_HTML)) {
  console.error('[prerender-seo] dist/index.html not found. Run vite build first.');
  process.exit(1);
}

const baseHtml = fs.readFileSync(INDEX_HTML, 'utf8');

for (const item of ROUTES) {
  const html = injectSeoIntoHtml(baseHtml, item);
  if (item.route === '/') {
    fs.writeFileSync(INDEX_HTML, html, 'utf8');
  } else {
    const outDir = path.join(DIST, item.route.replace(/^\/+/, ''));
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf8');
  }
}

const sitemapXml = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...ROUTES.map(
    (r) =>
      `  <url>\n    <loc>${ORIGIN}${r.route}</loc>\n    <lastmod>${TODAY}</lastmod>\n    <priority>${r.priority}</priority>\n  </url>`,
  ),
  '</urlset>',
].join('\n');

const robotsTxt = [
  'User-agent: *',
  'Allow: /',
  'Allow: /explore',
  'Allow: /categories/',
  'Allow: /services/',
  'Allow: /locations',
  'Allow: /for-businesses/',
  'Allow: /shops/',
  'Allow: /businesses/',
  'Allow: /app',
  'Allow: /pricing',
  'Allow: /offers',
  'Allow: /solutions/',
  'Allow: /resources/',
  'Disallow: /admin',
  'Disallow: /dashboard',
  'Disallow: /business/',
  'Disallow: /account',
  'Disallow: /login',
  'Disallow: /api/',
  `Sitemap: ${ORIGIN}/sitemap.xml`,
].join('\n') + '\n';

fs.writeFileSync(path.join(DIST, 'sitemap.xml'), sitemapXml, 'utf8');
fs.writeFileSync(path.join(DIST, 'robots.txt'), robotsTxt, 'utf8');
// Also keep public/ copies aligned for dev & git visibility
fs.writeFileSync(path.join(ROOT, 'public', 'sitemap.xml'), sitemapXml, 'utf8');
fs.writeFileSync(path.join(ROOT, 'public', 'robots.txt'), robotsTxt, 'utf8');

console.log(`[prerender-seo] Generated ${ROUTES.length} static SEO HTML pages + sitemap.xml + robots.txt for ${ORIGIN}`);
