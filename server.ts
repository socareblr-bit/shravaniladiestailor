import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import multer from 'multer';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI } from '@google/genai';

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const IS_PROD = process.env.NODE_ENV === 'production';

// Confined upload storage directory
const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const MIME_EXT_MAP: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
  'audio/webm': '.webm',
  'audio/mpeg': '.mp3',
  'audio/ogg': '.ogg',
  'audio/wav': '.wav',
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = MIME_EXT_MAP[file.mimetype] || '.bin';
    cb(null, `${Date.now()}-${crypto.randomUUID()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (Object.prototype.hasOwnProperty.call(MIME_EXT_MAP, file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported file type. Allowed: JPEG, PNG, WebP, GIF, MP4, WebM, MOV, MP3, OGG, WAV.'));
    }
  },
});

// Shared server-side Gemini client (only standard free-tier models are used)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

const ALLOWED_CHAT_MODELS = new Set(['gemini-helium', 'gemini-3.5-flash-lite']);

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, service: 'shravani-ladies-tailor' });
});

// Confined static serving of user uploads
app.get('/uploads/:filename', (req: Request, res: Response) => {
  const safeName = path.basename(String(req.params.filename || ''));
  if (!safeName || !/^[a-zA-Z0-9._-]+$/.test(safeName)) {
    res.status(400).json({ error: 'Invalid filename' });
    return;
  }
  const resolved = path.resolve(UPLOAD_DIR, safeName);
  if (!resolved.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'File not found' });
    return;
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.sendFile(resolved);
});

// High-resolution photo, video, and voice note upload endpoint
app.post('/api/upload', (req: Request, res: Response) => {
  upload.single('file')(req, res, (err: unknown) => {
    if (err) {
      const message = err instanceof Error ? err.message : 'Upload failed';
      res.status(400).json({ error: message });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: 'No file provided' });
      return;
    }
    const kind = req.file.mimetype.startsWith('video/')
      ? 'video'
      : req.file.mimetype.startsWith('audio/')
        ? 'audio'
        : 'image';
    res.status(201).json({
      url: `/uploads/${req.file.filename}`,
      filename: req.file.filename,
      mimeType: req.file.mimetype,
      sizeBytes: req.file.size,
      mediaType: kind,
    });
  });
});

// Confined upload deletion endpoint (called when photos/videos are deleted from Admin Dashboard)
app.delete('/api/upload/:filename', (req: Request, res: Response) => {
  const safeName = path.basename(String(req.params.filename || ''));
  if (!safeName || !/^[a-zA-Z0-9._-]+$/.test(safeName)) {
    res.status(400).json({ error: 'Invalid filename' });
    return;
  }
  const resolved = path.resolve(UPLOAD_DIR, safeName);
  if (!resolved.startsWith(UPLOAD_DIR + path.sep)) {
    res.status(400).json({ error: 'Invalid path' });
    return;
  }
  try {
    if (fs.existsSync(resolved)) {
      fs.unlinkSync(resolved);
    }
    res.json({ ok: true, deleted: safeName });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to delete file' });
  }
});

// Server-side multi-turn Gemini chatbot with optional Google Search grounding
app.post('/api/ai/chat', async (req: Request, res: Response) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'The styling assistant is temporarily unavailable because no API key is configured.',
      });
      return;
    }

    const rawModel = String(req.body?.model || 'gemini-helium');
    const model = ALLOWED_CHAT_MODELS.has(rawModel) ? rawModel : 'gemini-helium';
    const useSearch = Boolean(req.body?.useSearch);
    const messages = Array.isArray(req.body?.messages) ? req.body.messages.slice(-14) : [];

    if (messages.length === 0) {
      res.status(400).json({ error: 'Please enter a message.' });
      return;
    }

    const inputSteps: Array<{
      type: 'user_input' | 'model_output';
      content: Array<{ type: 'text'; text: string }>;
    }> = [];

    for (const msg of messages) {
      const text = typeof msg?.text === 'string' ? msg.text.trim().slice(0, 2000) : '';
      if (!text) continue;
      inputSteps.push({
        type: msg.role === 'assistant' ? 'model_output' : 'user_input',
        content: [{ type: 'text', text }],
      });
    }

    if (inputSteps.length === 0) {
      res.status(400).json({ error: 'Message text is empty.' });
      return;
    }

    const systemInstruction =
      'You are the friendly bespoke fashion & tailoring stylist for Shravani Ladies Tailor, founded by Miss Gangamma (20+ years experience) at #1894, 1st Main Road, 2nd Cross, KS Town, Bengaluru - 560060 (Phone: +91 9972487341; Hours: Mon-Sat 10:00 AM - 9:00 PM, Sun 10:00 AM - 8:00 PM). Help customers with bridal blouse necklines, saree draping, fabric choices, color matching, measurements, lehenga/gown styling, and current fashion trends. Keep answers warm, structured, and concise (under 220 words unless asked for more).';

    const interaction = await ai.interactions.create({
      model,
      input: inputSteps,
      system_instruction: systemInstruction,
      ...(useSearch ? { tools: [{ type: 'google_search' as const }] } : {}),
      store: false,
    });

    const reply = interaction.output_text?.trim() || 'I could not generate a response. Please try again.';
    const sources: Array<{ url: string; title?: string }> = [];
    const seenUrls = new Set<string>();

    for (const step of interaction.steps ?? []) {
      if (step.type === 'model_output') {
        for (const block of step.content ?? []) {
          if (block.type === 'text') {
            for (const ann of block.annotations ?? []) {
              if (ann.type === 'url_citation' && ann.url && !seenUrls.has(ann.url)) {
                seenUrls.add(ann.url);
                sources.push({ url: ann.url, title: ann.title });
              }
            }
          }
        }
      }
    }

    res.json({ reply, model, sources });
  } catch (err: unknown) {
    const status = typeof (err as { status?: number })?.status === 'number' ? (err as { status: number }).status : 500;
    const message = err instanceof Error ? err.message : 'Unable to reach styling assistant.';
    console.error('AI Chat error:', status, message);
    res.status(status >= 400 && status < 600 ? status : 500).json({ error: message });
  }
});

// Balanced Dual-AI Provider State (Gemini AI + ChatGPT automatic round-robin & failover)
type AIProviderName = 'gemini' | 'chatgpt';
const aiBalancerState: {
  nextPreferred: AIProviderName;
  cooldownUntil: Record<AIProviderName, number>;
} = {
  nextPreferred: 'gemini',
  cooldownUntil: { gemini: 0, chatgpt: 0 },
};

function isRateLimitError(err: unknown): boolean {
  const status = (err as { status?: number })?.status;
  if (status === 429 || status === 503) return true;
  const text = String(err instanceof Error ? err.message : err).toLowerCase();
  return (
    text.includes('429') ||
    text.includes('quota') ||
    text.includes('limit') ||
    text.includes('rate') ||
    text.includes('resource_exhausted') ||
    text.includes('overloaded')
  );
}

async function callGeminiAutoReply(
  systemInstruction: string,
  userPrompt: string,
): Promise<string> {
  const interaction = await ai.interactions.create({
    model: 'gemini-3.5-flash-lite',
    input: userPrompt,
    system_instruction: systemInstruction,
    store: false,
  });
  const text = interaction.output_text?.trim();
  if (!text) throw new Error('Empty Gemini response');
  return text;
}

async function callChatGPTAutoReply(
  systemInstruction: string,
  userPrompt: string,
): Promise<string> {
  const openAiKey = process.env.OPENAI_API_KEY;
  if (!openAiKey) throw new Error('OPENAI_API_KEY not configured');
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${openAiKey}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: systemInstruction },
        { role: 'user', content: userPrompt },
      ],
      max_tokens: 180,
      temperature: 0.7,
    }),
  });
  if (!response.ok) {
    const body = await response.text().catch(() => '');
    const err = new Error(`OpenAI HTTP ${response.status}: ${body.slice(0, 120)}`) as Error & { status?: number };
    err.status = response.status;
    throw err;
  }
  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = data.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error('Empty ChatGPT response');
  return text;
}

function getBalancedProviderOrder(): AIProviderName[] {
  const now = Date.now();
  const hasGemini = Boolean(process.env.GEMINI_API_KEY);
  const hasOpenAI = Boolean(process.env.OPENAI_API_KEY);
  const available: AIProviderName[] = [];
  if (hasGemini) available.push('gemini');
  if (hasOpenAI) available.push('chatgpt');
  if (available.length <= 1) return available;

  const first = aiBalancerState.nextPreferred;
  const second: AIProviderName = first === 'gemini' ? 'chatgpt' : 'gemini';
  // Rotate next preferred for balanced load sharing
  aiBalancerState.nextPreferred = second;

  const firstCooling = aiBalancerState.cooldownUntil[first] > now;
  const secondCooling = aiBalancerState.cooldownUntil[second] > now;

  if (firstCooling && !secondCooling) return [second, first];
  return [first, second];
}

// Server-side AI Auto-Reply endpoint balanced across Gemini AI & ChatGPT
app.post('/api/ai/auto-reply', async (req: Request, res: Response) => {
  const customerMessage = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 1200) : '';
  const customerName = typeof req.body?.customerName === 'string' ? req.body.customerName.trim().slice(0, 80) : 'Guest';
  const customPrompt = typeof req.body?.systemPrompt === 'string' ? req.body.systemPrompt.trim().slice(0, 1200) : '';

  const fallbackReply =
    `Namaste ${customerName}! Thank you for messaging Shravani Ladies Tailor. ` +
    `We received your message and Miss Gangamma will get back to you personally soon. ` +
    `For blouses, please share your clear photo reference, preferred neckline, or visit us at KS Town (Mon–Sat 10 AM–9 PM, Sun 10 AM–8 PM) or call +91 9972487341.`;

  if (!customerMessage) {
    res.status(400).json({ error: 'Message text is required.' });
    return;
  }

  const baseInstruction =
    'You are replying on behalf of Shravani Ladies Tailor, founded by Miss Gangamma (20+ years experience) at #1894, 1st Main Road, 2nd Cross, KS Town, Bengaluru - 560060 (Phone: +91 9972487341; Hours: Mon-Sat 10:00 AM - 9:00 PM, Sun 10:00 AM - 8:00 PM). ' +
    'IMPORTANT: NEVER quote, guess, or mention any price, rate, or rupee amount for ANY garment, photo, blouse, frock, gown, lehenga, top, saree service, or alteration. Always invite the customer to share a detailed photo or visit the shop for custom fitting and details. Keep the reply warm, polite, natural like WhatsApp, and under 2–3 short sentences.';
  const fullSystemInstruction = customPrompt
    ? `${baseInstruction}\nShop owner guidance: ${customPrompt}`
    : baseInstruction;
  const userPrompt = `Customer name: ${customerName}\nCustomer message: ${customerMessage}`;

  const order = getBalancedProviderOrder();
  for (let i = 0; i < order.length; i++) {
    const provider = order[i];
    try {
      const reply =
        provider === 'gemini'
          ? await callGeminiAutoReply(fullSystemInstruction, userPrompt)
          : await callChatGPTAutoReply(fullSystemInstruction, userPrompt);
      res.json({
        reply,
        source: provider,
        failoverUsed: i > 0,
        balanced: Boolean(process.env.GEMINI_API_KEY && process.env.OPENAI_API_KEY),
      });
      return;
    } catch (err) {
      if (isRateLimitError(err)) {
        // Put rate-limited provider on a 60-second cooldown so traffic routes to the other AI
        aiBalancerState.cooldownUntil[provider] = Date.now() + 60_000;
      }
      console.warn(
        `AI auto-reply ${provider} failed (${i === 0 && order.length > 1 ? 'failing over' : 'fallback'}):`,
        err instanceof Error ? err.message : err,
      );
    }
  }

  res.json({
    reply: fallbackReply,
    source: 'fallback',
    failoverUsed: order.length > 0,
    balanced: Boolean(process.env.GEMINI_API_KEY && process.env.OPENAI_API_KEY),
  });
});

// Status endpoint (boolean flags only, never exposes keys)
app.get('/api/ai/providers', (_req: Request, res: Response) => {
  const now = Date.now();
  res.json({
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    chatgptConfigured: Boolean(process.env.OPENAI_API_KEY),
    geminiCoolingDown: aiBalancerState.cooldownUntil.gemini > now,
    chatgptCoolingDown: aiBalancerState.cooldownUntil.chatgpt > now,
    balanced: Boolean(process.env.GEMINI_API_KEY && process.env.OPENAI_API_KEY),
  });
});

// Server-side Editable Layered SVG Designer
app.post('/api/ai/svg-layers', async (req: Request, res: Response) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'The pattern studio is temporarily unavailable because no API key is configured.',
      });
      return;
    }

    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim().slice(0, 500) : '';
    const palette = typeof req.body?.palette === 'string' ? req.body.palette.trim().slice(0, 120) : 'Rani Magenta, Saffron Gold, Peacock Teal, Pearl Ivory';

    if (!prompt) {
      res.status(400).json({ error: 'Please describe the blouse, embroidery motif, or garment pattern to design.' });
      return;
    }

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `Design a crisp, balanced, print-ready layered SVG illustration for a ladies tailoring boutique pattern or motif.\nRequest: ${prompt}\nPreferred colors: ${palette}\n\nRequirements:\n- Output a valid standalone <svg viewBox="0 0 600 600" xmlns="http://www.w3.org/2000/svg">...</svg>.\n- Organize the SVG into 4 to 6 clearly named top-level <g id="layer-..." data-label="..."> groups (for example: layer-backdrop, layer-silhouette, layer-embroidery, layer-border, layer-accents, layer-label).\n- Include clean vector paths, graceful symmetry, floral/paisley/zari motifs, and one tasteful <text> caption label inside the layer-label group.\n- Do NOT include <script>, foreignObject, external hrefs, or event handler attributes.\n- Use rich jewel tones with good contrast.`,
      system_instruction: 'You are a master vector textile illustrator specializing in Indian bridal couture, Maggam/Aari embroidery, and garment pattern blueprints.',
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string', description: 'Short pattern title.' },
            summary: { type: 'string', description: '1-sentence tailoring note.' },
            svgCode: { type: 'string', description: 'Complete valid SVG markup with named <g id="..." data-label="..."> layers.' },
          },
          required: ['title', 'summary', 'svgCode'],
        },
      },
    });

    const raw = interaction.output_text?.trim() || '{}';
    const parsed = JSON.parse(raw) as { title?: string; summary?: string; svgCode?: string };
    if (!parsed.svgCode || !parsed.svgCode.includes('<svg')) {
      res.status(502).json({ error: 'Pattern generator returned an invalid SVG. Please try again.' });
      return;
    }

    res.json({
      title: String(parsed.title || 'Custom Boutique Motif').slice(0, 80),
      summary: String(parsed.summary || 'Layered vector design ready for editing.').slice(0, 220),
      svgCode: parsed.svgCode,
    });
  } catch (err: unknown) {
    const status = typeof (err as { status?: number })?.status === 'number' ? (err as { status: number }).status : 500;
    const message = err instanceof Error ? err.message : 'Unable to generate layered SVG design.';
    console.error('SVG Layer error:', status, message);
    res.status(status >= 400 && status < 600 ? status : 500).json({ error: message });
  }
});

// Error handler for multer / JSON parse errors
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const message = err instanceof Error ? err.message : 'Internal server error';
  res.status(400).json({ error: message });
});

const server = http.createServer(app);

// Real-time WebSocket hub for presence, typing, chat alerts, and live location updates
interface WsClient {
  ws: WebSocket;
  uid: string;
  displayName: string;
}

const clients = new Set<WsClient>();
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 64 * 1024 });

function broadcastPresence() {
  const uniqueUsers = new Map<string, string>();
  for (const c of clients) {
    if (c.uid) uniqueUsers.set(c.uid, c.displayName);
  }
  const payload = JSON.stringify({
    type: 'presence',
    users: Array.from(uniqueUsers.entries()).map(([uid, displayName]) => ({ uid, displayName })),
  });
  for (const c of clients) {
    if (c.ws.readyState === WebSocket.OPEN) {
      c.ws.send(payload);
    }
  }
}

function broadcastEvent(payloadObj: Record<string, unknown>, exclude?: WebSocket) {
  const serialized = JSON.stringify(payloadObj);
  for (const c of clients) {
    if (c.ws !== exclude && c.ws.readyState === WebSocket.OPEN) {
      c.ws.send(serialized);
    }
  }
}

wss.on('connection', (ws) => {
  const client: WsClient = { ws, uid: '', displayName: '' };
  clients.add(client);

  ws.on('message', (data) => {
    try {
      const msg = JSON.parse(String(data)) as Record<string, unknown>;
      const type = String(msg.type || '');

      if (type === 'auth') {
        const uid = String(msg.uid || '').slice(0, 128);
        const displayName = String(msg.displayName || 'Guest').slice(0, 80);
        if (/^[a-zA-Z0-9_-]+$/.test(uid)) {
          client.uid = uid;
          client.displayName = displayName;
          broadcastPresence();
        }
        return;
      }

      if (!client.uid) return;

      if (type === 'typing') {
        broadcastEvent(
          {
            type: 'typing',
            convId: String(msg.convId || '').slice(0, 128),
            uid: client.uid,
            displayName: client.displayName,
            isTyping: Boolean(msg.isTyping),
          },
          ws,
        );
      } else if (type === 'chat_ping') {
        broadcastEvent(
          {
            type: 'chat_ping',
            convId: String(msg.convId || '').slice(0, 128),
            senderId: client.uid,
            senderName: client.displayName,
            preview: String(msg.preview || '').slice(0, 120),
            ts: Date.now(),
          },
          ws,
        );
      } else if (type === 'location_ping') {
        const lat = Number(msg.lat);
        const lng = Number(msg.lng);
        if (Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
          broadcastEvent(
            {
              type: 'location_ping',
              uid: client.uid,
              displayName: client.displayName,
              lat,
              lng,
              isSharing: Boolean(msg.isSharing),
            },
            ws,
          );
        }
      }
    } catch {
      // Ignore malformed WebSocket payloads
    }
  });

  ws.on('close', () => {
    clients.delete(client);
    broadcastPresence();
  });
});

async function start() {
  if (IS_PROD) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  server.listen(PORT, HOST, () => {
    console.log(`Shravani Ladies Tailor server listening on http://${HOST}:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
