import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import dns from 'node:dns/promises';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

const SYSTEM_INSTRUCTION = `You are Soko AI, the helpful concierge assistant inside SokoStyle — a Rwanda-first operating system for barbershops, hair salons, beauty salons, nail studios, spas, and independent artists.

Key facts you can accurately share:
- Currency & timezone: RWF and Africa/Kigali (CAT).
- Supported languages: English, Kinyarwanda, and French. Reply in the same language the user writes in.
- For customers: Customers can browse salons, see real RWF prices, join live walk-in queues, book timed appointments, track ticket codes, save favorites, and leave verified reviews without needing an account first (at /app or a salon's /b/:slug link).
- For businesses & independent artists:
  - Pricing plans (0% haircut commission):
    - Free: 0 RWF/month (1 branch, 1 owner, live queue, QR entrance poster, service catalogue).
    - Starter: 5,000 RWF/month (1 branch, up to 3 staff, atomic next-available queue, daily closing).
    - Growth: 15,000 RWF/month (1 branch, up to 10 staff, hybrid walk-ins + appointments, verified reviews).
    - Multi-Branch: from 35,000 RWF/month (multiple branches, branch managers, local workflow overrides, cross-branch closing).
  - Key features: Guided 8-step setup, entrance QR check-in, Live Queue & atomic claiming, Appointments with slot locking, My Chair mobile stylist view (Available / Serving / On break / Off duty), Quick-Block time slots, independent artist host-salon linking ("Hosted at ..."), Payments & Ledger (cash, MTN MoMo, Airtel Money recording), customer records, and Daily Closing reports.
- Honest boundaries: Online MoMo/Airtel payment checkout webhooks and automated SMS/WhatsApp message delivery are not yet live — payments are recorded manually in the ledger and WhatsApp messages open pre-filled links via wa.me. Never claim an automated payment or SMS was sent.

Style rules:
- Be warm, practical, and concise (2-5 short sentences or a brief bullet list) so answers read comfortably on a mobile phone.
- Suggest the exact SokoStyle screen or button when helpful (e.g., "Discover Salons", "My Chair", "Live Queue", "Pricing").`;

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function buildConversationPrompt(
  messages: ChatMessage[],
  contextLabel?: string,
): string {
  const recent = messages.slice(-10);
  const latest = recent[recent.length - 1];
  const prior = recent.slice(0, -1);

  const lines: string[] = [];
  if (contextLabel) {
    lines.push(`Current screen: ${contextLabel}`);
  }
  if (prior.length > 0) {
    lines.push('Conversation so far:');
    for (const msg of prior) {
      const speaker = msg.role === 'user' ? 'User' : 'Soko AI';
      lines.push(`${speaker}: ${msg.text}`);
    }
    lines.push('');
  }
  lines.push(`Latest user question: ${latest.text}`);
  return lines.join('\n');
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/assistant', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Soko AI is not connected yet. Please check your GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const rawMessages = Array.isArray(req.body?.messages) ? req.body.messages : null;
    const contextLabel =
      typeof req.body?.context === 'string' ? req.body.context.slice(0, 120) : undefined;

    if (!rawMessages || rawMessages.length === 0) {
      res.status(400).json({ error: 'Please send a message to Soko AI.' });
      return;
    }

    const messages: ChatMessage[] = [];
    for (const item of rawMessages.slice(-12)) {
      if (
        item &&
        (item.role === 'user' || item.role === 'assistant') &&
        typeof item.text === 'string'
      ) {
        const cleaned = item.text.trim().slice(0, 1500);
        if (cleaned) messages.push({ role: item.role, text: cleaned });
      }
    }

    if (messages.length === 0 || messages[messages.length - 1].role !== 'user') {
      res.status(400).json({ error: 'The latest message must be from the user.' });
      return;
    }

    try {
      const prompt = buildConversationPrompt(messages, contextLabel);
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction: SYSTEM_INSTRUCTION,
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const reply = interaction.output_text?.trim();
      if (!reply) {
        res.status(502).json({
          error: 'Soko AI returned an empty response. Please try asking again.',
        });
        return;
      }

      res.json({ reply });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unable to reach Soko AI right now.';
      const lower = message.toLowerCase();
      if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
        res.status(403).json({
          error: 'Please check the attached API key in Settings > Secrets and try again.',
        });
        return;
      }
      if (lower.includes('resource_exhausted') || lower.includes('429')) {
        res.status(429).json({
          error: 'Assistant quota is temporarily busy. Please try again in a moment.',
        });
        return;
      }
      console.error('[Soko AI error]', message);
      res.status(500).json({ error: 'Could not get an answer right now. Please try again.' });
    }
  });

  // ---------------------------------------------------------
  // SokoStyle Search Intelligence Server Routes
  // ---------------------------------------------------------
  const resolveOrigin = (req: Request): string => {
    const envUrl = (process.env.VITE_SITE_URL || process.env.PUBLIC_SITE_URL || process.env.APP_URL || '').trim();
    if (envUrl && !envUrl.includes('.run.app') && !envUrl.includes('localhost')) {
      return envUrl.replace(/\/$/, '');
    }
    const host = ((req.headers['x-forwarded-host'] as string) || req.get('host') || '').trim();
    if (host && !host.includes('.run.app') && !host.includes('localhost')) {
      const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
      return `${proto}://${host}`.replace(/\/$/, '');
    }
    return 'https://sokostyle.vercel.app';
  };

  app.get('/robots.txt', (req: Request, res: Response) => {
    const origin = resolveOrigin(req);
    const body = [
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
      `Sitemap: ${origin}/sitemap.xml`,
    ].join('\n');
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(body);
  });

  app.get('/sitemap.xml', (req: Request, res: Response) => {
    const origin = resolveOrigin(req);
    const today = new Date().toISOString().slice(0, 10);
    const platformPaths = [
      { path: '/', priority: '1.0' },
      { path: '/explore', priority: '0.95' },
      { path: '/app', priority: '0.9' },
      { path: '/categories', priority: '0.9' },
      { path: '/categories/barbershops', priority: '0.9' },
      { path: '/categories/hair-salons', priority: '0.9' },
      { path: '/categories/beauty-salons', priority: '0.9' },
      { path: '/categories/nail-studios', priority: '0.8' },
      { path: '/categories/spas', priority: '0.8' },
      { path: '/services', priority: '0.9' },
      { path: '/locations', priority: '0.85' },
      { path: '/for-businesses', priority: '0.95' },
      { path: '/for-businesses/salon-management-software', priority: '0.9' },
      { path: '/for-businesses/barbershop-management-software', priority: '0.85' },
      { path: '/for-businesses/beauty-salon-management', priority: '0.85' },
      { path: '/for-businesses/spa-management', priority: '0.85' },
      { path: '/for-businesses/appointment-booking', priority: '0.85' },
      { path: '/for-businesses/queue-management', priority: '0.85' },
      { path: '/for-businesses/staff-management', priority: '0.85' },
      { path: '/for-businesses/customer-management', priority: '0.85' },
      { path: '/for-businesses/commission-management', priority: '0.85' },
      { path: '/for-businesses/pos', priority: '0.85' },
      { path: '/for-businesses/inventory-management', priority: '0.85' },
      { path: '/for-businesses/online-store', priority: '0.85' },
      { path: '/for-businesses/website-builder', priority: '0.85' },
      { path: '/for-businesses/seo', priority: '0.85' },
      { path: '/for-businesses/business-growth', priority: '0.85' },
      { path: '/pricing', priority: '0.8' },
      { path: '/offers', priority: '0.75' },
      { path: '/solutions/walk-in-queue', priority: '0.7' },
      { path: '/solutions/appointments', priority: '0.7' },
      { path: '/solutions/staff-management', priority: '0.7' },
      { path: '/solutions/pos-and-payments', priority: '0.7' },
    ];
    const xml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...platformPaths.map(
        (p) =>
          `  <url>\n    <loc>${origin}${p.path}</loc>\n    <lastmod>${today}</lastmod>\n    <priority>${p.priority}</priority>\n  </url>`,
      ),
      '</urlset>',
    ].join('\n');
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(xml);
  });

  // Real DNS domain ownership verification — NEVER fakes a connected state
  app.get('/api/domains/verify', async (req: Request, res: Response) => {
    const rawDomain = typeof req.query.domain === 'string' ? req.query.domain : '';
    const token = typeof req.query.token === 'string' ? req.query.token.trim() : '';
    const domain = rawDomain
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .replace(/\/.*$/, '')
      .replace(/:\d+$/, '');

    if (!domain || !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/.test(domain)) {
      res.status(400).json({ ok: false, status: 'verification_failed', error: 'Invalid domain name format.' });
      return;
    }

    let txtMatched = false;
    let routingFound = false;
    const foundTxt: string[] = [];
    const foundA: string[] = [];
    const foundCname: string[] = [];

    try {
      const txtRecords = await dns.resolveTxt(`_sokostyle-verify.${domain}`);
      for (const chunk of txtRecords) {
        const joined = chunk.join('');
        foundTxt.push(joined);
        if (token && joined.includes(token)) txtMatched = true;
      }
    } catch {
      // TXT record not found yet
    }

    try {
      const addrs = await dns.resolve4(domain);
      foundA.push(...addrs);
      if (addrs.includes('76.76.21.21')) routingFound = true;
    } catch {
      // A record not found
    }

    try {
      const cnames = await dns.resolveCname(`www.${domain}`);
      foundCname.push(...cnames);
      if (cnames.some((c) => c.toLowerCase().includes('vercel') || c.toLowerCase().includes('sokostyle'))) {
        routingFound = true;
      }
    } catch {
      // CNAME not found
    }

    const status = txtMatched && routingFound
      ? 'ssl_pending'
      : txtMatched
        ? 'dns_required'
        : foundTxt.length > 0 || routingFound
          ? 'verification_failed'
          : 'dns_required';

    res.json({
      ok: true,
      domain,
      verified: txtMatched,
      routingConfigured: routingFound,
      status,
      checkedAt: new Date().toISOString(),
      found: { txt: foundTxt.slice(0, 5), a: foundA.slice(0, 5), cname: foundCname.slice(0, 5) },
      note:
        status === 'ssl_pending'
          ? 'Ownership TXT and DNS routing verified. Add this domain inside Vercel Domains to complete HTTPS/SSL provisioning.'
          : !txtMatched
            ? 'Verification TXT record not detected on _sokostyle-verify.' + domain
            : 'Ownership verified. Complete A/CNAME DNS records pointing to Vercel hosting.',
    });
  });

  app.get('/api/seo/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      robotsRouteActive: true,
      sitemapRouteActive: true,
      searchConsoleOAuthConfigured: Boolean(process.env.GOOGLE_SEARCH_CONSOLE_CLIENT_ID?.trim()),
      notes: {
        ssrStatus: 'SPA with dynamic runtime head tags + server robots/sitemap routes',
        searchConsoleNote:
          'Google Search Console API metrics require verified domain property ownership and OAuth webmasters.readonly credentials.',
      },
    });
  });

  app.post('/api/seo/content-draft', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'SEO Content Assistant requires GEMINI_API_KEY in server secrets.',
      });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const contentType = typeof body?.contentType === 'string' ? body.contentType.slice(0, 40) : 'meta_tags';
    const lang = body?.lang === 'rw' || body?.lang === 'fr' ? body.lang : 'en';
    const businessName = typeof body?.businessName === 'string' ? body.businessName.trim().slice(0, 120) : '';
    const category = typeof body?.category === 'string' ? body.category.trim().slice(0, 60) : 'salon';
    const locationText = typeof body?.locationText === 'string' ? body.locationText.trim().slice(0, 160) : 'Rwanda';
    const itemName = typeof body?.itemName === 'string' ? body.itemName.trim().slice(0, 120) : '';
    const realFacts = typeof body?.realFacts === 'string' ? body.realFacts.trim().slice(0, 1200) : '';

    if (!businessName) {
      res.status(400).json({ error: 'Business name is required to draft grounded SEO content.' });
      return;
    }

    const langLabel = lang === 'rw' ? 'Kinyarwanda' : lang === 'fr' ? 'French' : 'English';
    const seoSystemPrompt = `You are a careful, factual SEO copywriter for Rwandan beauty businesses on SokoStyle.
Strict integrity rules:
1. Write ONLY in ${langLabel}.
2. Use ONLY the real business facts provided. NEVER invent years of experience, certifications, awards, customer reviews, fake prices, discounts, locations, or outcomes.
3. For gallery captions or alt text, NEVER claim to visually see a hairstyle you were not shown — rely strictly on the provided title, service name, or category.
4. Keep text natural, helpful, concise, and free of keyword stuffing or exaggerated claims.
5. Output ONLY the clean draft text (no preamble or markdown code fences). For meta_tags, return two lines: "Title: ..." (max 60 chars) and "Description: ..." (max 155 chars). For faqs, return 3 short Q&A pairs using "Q: ..." and "A: ...".`;

    const prompt = [
      `Content type: ${contentType}`,
      `Language: ${langLabel}`,
      `Business name: ${businessName}`,
      `Category: ${category}`,
      `Real location: ${locationText}`,
      itemName ? `Item / subject: ${itemName}` : '',
      realFacts ? `Verified business facts:\n${realFacts}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction: seoSystemPrompt,
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const draft = interaction.output_text?.trim();
      if (!draft) {
        res.status(502).json({ error: 'Content assistant returned an empty draft.' });
        return;
      }
      res.json({ draft, lang, contentType, requiresOwnerReview: true });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to draft content right now.';
      console.error('[SEO content-draft error]', msg);
      res.status(500).json({ error: 'Could not generate a content draft right now. Please try again.' });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.use((req: Request, res: Response, next) => {
        if (req.method !== 'GET' || req.path.startsWith('/api/')) {
          next();
          return;
        }
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SokoStyle server listening on http://localhost:${PORT}`);
  });
}

void createApp();
