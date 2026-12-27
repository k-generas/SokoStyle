import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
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
