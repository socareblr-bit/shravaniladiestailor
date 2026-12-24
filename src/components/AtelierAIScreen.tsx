import React, { useMemo, useState } from 'react';
import DOMPurify from 'dompurify';
import {
  Sparkles,
  Send,
  Globe,
  Layers,
  Eye,
  EyeOff,
  ArrowUp,
  ArrowDown,
  Download,
  ExternalLink,
} from 'lucide-react';

interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
  sources?: Array<{ url: string; title?: string }>;
}

interface SvgLayerMeta {
  id: string;
  label: string;
  visible: boolean;
}

const DEFAULT_SVG = `<svg viewBox="0 0 600 600" xmlns="http://www.w3.org/2000/svg">
  <g id="layer-backdrop" data-label="Silk Backdrop">
    <rect width="600" height="600" rx="36" fill="#FDF8F5" />
    <circle cx="300" cy="260" r="210" fill="#FCE8F0" />
  </g>
  <g id="layer-border" data-label="Zari Border">
    <circle cx="300" cy="260" r="190" fill="none" stroke="#B87E14" stroke-width="7" stroke-dasharray="15 10" />
    <circle cx="300" cy="260" r="172" fill="none" stroke="#B81D5E" stroke-width="2.5" />
  </g>
  <g id="layer-silhouette" data-label="Lotus Neckline Motif">
    <path d="M300 120 C346 184 378 238 300 308 C222 238 254 184 300 120 Z" fill="#B81D5E" />
    <path d="M214 202 C268 220 286 266 300 314 C242 306 202 270 214 202 Z" fill="#0F766E" opacity="0.88" />
    <path d="M386 202 C332 220 314 266 300 314 C358 306 398 270 386 202 Z" fill="#0F766E" opacity="0.88" />
  </g>
  <g id="layer-accents" data-label="Gold Accents">
    <circle cx="300" cy="340" r="18" fill="#C2881E" />
    <circle cx="246" cy="354" r="9" fill="#C2881E" />
    <circle cx="354" cy="354" r="9" fill="#C2881E" />
  </g>
  <g id="layer-label" data-label="Caption Label">
    <text x="300" y="538" text-anchor="middle" font-family="Georgia, serif" font-size="30" font-weight="700" fill="#4C1D4F">Shravani Bridal Motif</text>
  </g>
</svg>`;

function parseSvgLayers(rawSvg: string): { sanitized: string; layers: SvgLayerMeta[]; firstText: string } {
  const sanitized = DOMPurify.sanitize(rawSvg, { USE_PROFILES: { svg: true } });
  const parser = new DOMParser();
  const doc = parser.parseFromString(sanitized, 'image/svg+xml');
  const svgEl = doc.querySelector('svg');
  if (!svgEl) return { sanitized, layers: [], firstText: '' };

  const groups = Array.from(svgEl.children).filter((el) => el.tagName.toLowerCase() === 'g');
  const layers: SvgLayerMeta[] = groups.map((g, i) => ({
    id: g.getAttribute('id') || `layer-${i + 1}`,
    label: g.getAttribute('data-label') || g.getAttribute('id') || `Layer ${i + 1}`,
    visible: true,
  }));
  const textEl = svgEl.querySelector('text');
  return { sanitized, layers, firstText: textEl?.textContent || '' };
}

export const AtelierAIScreen: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'stylist' | 'svg'>('stylist');

  // Stylist Chatbot State
  const [chatModel, setChatModel] = useState<'gemini-helium' | 'gemini-3.5-flash-lite'>('gemini-helium');
  const [useSearch, setUseSearch] = useState(true);
  const [chatInput, setChatInput] = useState('');
  const [turns, setTurns] = useState<ChatTurn[]>([
    {
      role: 'assistant',
      text: 'Namaste! I am the Shravani Ladies Tailor styling assistant. Ask me about bridal blouse necklines, Kanjeevaram color pairings, fabric quantities, or trending festive silhouettes.',
    },
  ]);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  // Editable Layered SVG Studio State
  const initialParsed = useMemo(() => parseSvgLayers(DEFAULT_SVG), []);
  const [svgPrompt, setSvgPrompt] = useState('');
  const [svgTitle, setSvgTitle] = useState('Shravani Bridal Motif');
  const [svgSummary, setSvgSummary] = useState('Starter lotus zari motif — toggle, reorder, recolor, or generate a new pattern.');
  const [baseSvg, setBaseSvg] = useState(initialParsed.sanitized);
  const [layers, setLayers] = useState<SvgLayerMeta[]>(initialParsed.layers);
  const [editableText, setEditableText] = useState(initialParsed.firstText);
  const [tintColor, setTintColor] = useState('#B81D5E');
  const [svgLoading, setSvgLoading] = useState(false);
  const [svgError, setSvgError] = useState<string | null>(null);

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const prompt = chatInput.trim();
    if (!prompt || chatLoading) return;
    const nextTurns: ChatTurn[] = [...turns, { role: 'user', text: prompt }];
    setTurns(nextTurns);
    setChatInput('');
    setChatLoading(true);
    setChatError(null);
    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: chatModel,
          useSearch,
          messages: nextTurns.map((t) => ({ role: t.role, text: t.text })),
        }),
      });
      const data = (await res.json()) as {
        reply?: string;
        sources?: Array<{ url: string; title?: string }>;
        error?: string;
      };
      if (!res.ok || !data.reply) throw new Error(data.error || 'Could not reach stylist.');
      setTurns([...nextTurns, { role: 'assistant', text: data.reply, sources: data.sources }]);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setChatLoading(false);
    }
  };

  const handleGenerateSvg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!svgPrompt.trim() || svgLoading) return;
    setSvgLoading(true);
    setSvgError(null);
    try {
      const res = await fetch('/api/ai/svg-layers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: svgPrompt.trim() }),
      });
      const data = (await res.json()) as {
        title?: string;
        summary?: string;
        svgCode?: string;
        error?: string;
      };
      if (!res.ok || !data.svgCode) throw new Error(data.error || 'Generation failed.');
      const parsed = parseSvgLayers(data.svgCode);
      setBaseSvg(parsed.sanitized);
      setLayers(parsed.layers);
      setEditableText(parsed.firstText);
      setSvgTitle(data.title || 'Custom Boutique Motif');
      setSvgSummary(data.summary || 'Generated layered SVG design.');
    } catch (err) {
      setSvgError(err instanceof Error ? err.message : 'Pattern generation failed.');
    } finally {
      setSvgLoading(false);
    }
  };

  const renderedSvg = useMemo(() => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(baseSvg, 'image/svg+xml');
    const svgEl = doc.querySelector('svg');
    if (!svgEl) return '';

    // Apply layer ordering & visibility
    const byId = new Map<string, Element>();
    Array.from(svgEl.children).forEach((el, i) => {
      if (el.tagName.toLowerCase() === 'g') {
        const id = el.getAttribute('id') || `layer-${i + 1}`;
        byId.set(id, el);
      }
    });

    for (const meta of layers) {
      const g = byId.get(meta.id);
      if (g) {
        g.setAttribute('style', meta.visible ? '' : 'display:none');
        if (meta.id.includes('silhouette') && tintColor) {
          const shape = g.querySelector('path, polygon, ellipse, circle');
          if (shape) shape.setAttribute('fill', tintColor);
        }
        svgEl.appendChild(g);
      }
    }

    const textEl = svgEl.querySelector('text');
    if (textEl && editableText) {
      textEl.textContent = editableText;
    }

    return DOMPurify.sanitize(svgEl.outerHTML, { USE_PROFILES: { svg: true } });
  }, [baseSvg, layers, editableText, tintColor]);

  const moveLayer = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= layers.length) return;
    setLayers((prev) => {
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const downloadSvg = () => {
    const blob = new Blob([renderedSvg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${svgTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'design'}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-widest text-gold uppercase">
            Design Studio &amp; Trend Search
          </p>
          <h1 className="mt-1 font-serif text-3xl font-bold text-ink md:text-4xl">
            Stylist &amp; Layered Pattern Atelier
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('stylist')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              activeTab === 'stylist'
                ? 'bg-brand text-white shadow-sm'
                : 'border border-border bg-surface text-ink hover:border-brand'
            }`}
          >
            <Sparkles className="h-4 w-4" />
            <span>Stylist Chat</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('svg')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              activeTab === 'svg'
                ? 'bg-brand text-white shadow-sm'
                : 'border border-border bg-surface text-ink hover:border-brand'
            }`}
          >
            <Layers className="h-4 w-4" />
            <span>Editable SVG Layers</span>
          </button>
        </div>
      </div>

      {activeTab === 'stylist' ? (
        <div className="flex h-[560px] flex-col overflow-hidden rounded-3xl border border-border bg-surface shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface-elevated px-4 py-3">
            <div className="flex items-center gap-2 text-xs">
              <label className="font-semibold text-ink-muted" htmlFor="stylist-model">
                Model
              </label>
              <select
                id="stylist-model"
                value={chatModel}
                onChange={(e) =>
                  setChatModel(e.target.value as 'gemini-helium' | 'gemini-3.5-flash-lite')
                }
                className="rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-semibold text-ink focus:border-brand focus:outline-none"
              >
                <option value="gemini-helium">Balanced Stylist</option>
                <option value="gemini-3.5-flash-lite">Quick Replies</option>
              </select>
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold text-ink-secondary">
              <input
                type="checkbox"
                checked={useSearch}
                onChange={(e) => setUseSearch(e.target.checked)}
                className="h-4 w-4 accent-teal"
              />
              <Globe className="h-3.5 w-3.5 text-teal" />
              <span>Use Live Web Search</span>
            </label>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {turns.map((turn, idx) => (
              <div
                key={idx}
                className={`flex ${turn.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm ${
                    turn.role === 'user'
                      ? 'bg-brand text-white'
                      : 'border border-border bg-surface-elevated text-ink'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{turn.text}</p>
                  {turn.sources && turn.sources.length > 0 && (
                    <div className="mt-3 space-y-1 border-t border-border pt-2">
                      <p className="text-[11px] font-bold text-ink-muted uppercase">Sources</p>
                      <div className="flex flex-wrap gap-2">
                        {turn.sources.map((src, i) => (
                          <a
                            key={i}
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-md bg-teal/10 px-2 py-1 text-[11px] font-semibold text-teal hover:underline"
                          >
                            <span className="max-w-[180px] truncate">
                              {src.title || src.url.replace(/^https?:\/\//, '')}
                            </span>
                            <ExternalLink className="h-3 w-3 shrink-0" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
            {chatLoading && (
              <p className="text-xs font-medium text-ink-muted">Thinking through fabrics &amp; trends…</p>
            )}
            {chatError && (
              <p className="rounded-xl bg-danger/10 px-3 py-2 text-xs text-danger">{chatError}</p>
            )}
          </div>

          <form onSubmit={handleSendChat} className="flex items-center gap-2 border-t border-border p-3">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Ask about trending bridal blouse designs, saree matching, or silk care…"
              className="min-w-0 flex-1 rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none"
            />
            <button
              type="submit"
              disabled={chatLoading || !chatInput.trim()}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand text-white hover:bg-brand-hover disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* SVG Canvas */}
          <div className="space-y-4 lg:col-span-7">
            <div className="overflow-hidden rounded-3xl border border-border bg-surface p-6 shadow-sm">
              <div className="mb-3 flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-serif text-xl font-bold text-ink">{svgTitle}</h2>
                  <p className="text-xs text-ink-muted">{svgSummary}</p>
                </div>
                <button
                  type="button"
                  onClick={downloadSvg}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-teal px-3.5 py-2 text-xs font-semibold text-white hover:opacity-95"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export .SVG</span>
                </button>
              </div>
              <div
                className="mx-auto aspect-square w-full max-w-[460px] overflow-hidden rounded-2xl border border-border bg-[#FDF8F5] shadow-inner [&>svg]:h-full [&>svg]:w-full"
                dangerouslySetInnerHTML={{ __html: renderedSvg }}
              />
            </div>

            <form
              onSubmit={handleGenerateSvg}
              className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:flex-row"
            >
              <input
                type="text"
                value={svgPrompt}
                onChange={(e) => setSvgPrompt(e.target.value)}
                placeholder="Describe a layered motif (e.g., peacock zari back-neck border)…"
                className="min-w-0 flex-1 rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
              />
              <button
                type="submit"
                disabled={svgLoading || !svgPrompt.trim()}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
              >
                <Sparkles className="h-4 w-4" />
                <span>{svgLoading ? 'Generating…' : 'Generate Layers'}</span>
              </button>
            </form>
            {svgError && (
              <p className="rounded-xl bg-danger/10 px-4 py-2 text-xs text-danger">{svgError}</p>
            )}
          </div>

          {/* Layer Controls */}
          <div className="space-y-4 rounded-3xl border border-border bg-surface p-6 shadow-sm lg:col-span-5">
            <h3 className="font-serif text-xl font-bold text-ink">Layer Stack</h3>

            <div className="space-y-2">
              {layers.map((layer, idx) => (
                <div
                  key={layer.id}
                  className="flex items-center justify-between rounded-xl border border-border bg-surface-elevated px-3 py-2.5"
                >
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        setLayers((prev) =>
                          prev.map((l) => (l.id === layer.id ? { ...l, visible: !l.visible } : l)),
                        )
                      }
                      aria-label={`Toggle ${layer.label}`}
                      className="text-ink-secondary hover:text-brand"
                    >
                      {layer.visible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4 text-ink-muted" />}
                    </button>
                    <span className="text-sm font-semibold text-ink">{layer.label}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveLayer(idx, -1)}
                      disabled={idx === 0}
                      aria-label="Move layer down"
                      className="rounded p-1 text-ink-muted hover:text-ink disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveLayer(idx, 1)}
                      disabled={idx === layers.length - 1}
                      aria-label="Move layer up"
                      className="rounded p-1 text-ink-muted hover:text-ink disabled:opacity-30"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-3 border-t border-border pt-4">
              <label className="block space-y-1 text-xs font-semibold text-ink-secondary">
                <span>Editable Caption Text</span>
                <input
                  type="text"
                  value={editableText}
                  onChange={(e) => setEditableText(e.target.value)}
                  className="w-full rounded-xl border border-border bg-surface-elevated px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
                />
              </label>

              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-ink-secondary">Primary Motif Color</span>
                <div className="flex items-center gap-2">
                  {['#B81D5E', '#C2881E', '#0F766E', '#6B21A8', '#BE123C', '#1D4ED8'].map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setTintColor(hex)}
                      aria-label={`Set motif color ${hex}`}
                      className={`h-7 w-7 rounded-full border-2 ${
                        tintColor === hex ? 'border-ink scale-110' : 'border-white'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
