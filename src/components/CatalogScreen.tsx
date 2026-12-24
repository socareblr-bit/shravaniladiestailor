import React, { useMemo, useState } from 'react';
import {
  Search,
  SlidersHorizontal,
  Heart,
  X,
  Plus,
  Video,
  MessageCircle,
  RotateCcw,
} from 'lucide-react';
import { CatalogItem, filterAndCorrectCatalog } from '../utils/catalogSearch';
import { BRANDS, CATEGORIES, COLORS, FABRICS, SIZES } from '../data/seedCatalog';

interface CatalogScreenProps {
  items: CatalogItem[];
  savedIds: Set<string>;
  onToggleSave: (item: CatalogItem) => void;
  onAskTailor: (item: CatalogItem) => void;
  onOpenUpload: () => void;
  initialCategory?: string;
}

export const CatalogScreen: React.FC<CatalogScreenProps> = ({
  items,
  savedIds,
  onToggleSave,
  onAskTailor,
  onOpenUpload,
  initialCategory = 'All',
}) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState(initialCategory);
  const [size, setSize] = useState('All');
  const [color, setColor] = useState('All');
  const [brand, setBrand] = useState('All');
  const [fabric, setFabric] = useState('All');
  const [showFilters, setShowFilters] = useState(false);
  const [activeItem, setActiveItem] = useState<CatalogItem | null>(null);

  const searchResult = useMemo(
    () =>
      filterAndCorrectCatalog(items, {
        query,
        category,
        size,
        color,
        brand,
        fabric,
      }),
    [items, query, category, size, color, brand, fabric],
  );

  const activeFilterCount = [category, size, color, brand, fabric].filter((v) => v !== 'All').length;

  const resetFilters = () => {
    setQuery('');
    setCategory('All');
    setSize('All');
    setColor('All');
    setBrand('All');
    setFabric('All');
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-widest text-brand uppercase">
            Garment Catalog &amp; Services
          </p>
          <h1 className="mt-1 font-serif text-3xl font-bold text-ink md:text-4xl">
            Bespoke Design Gallery
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Smart spelling-aware search across {items.length} boutique photos, videos &amp; tailoring services.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenUpload}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-hover"
        >
          <Plus className="h-4 w-4" />
          <span>Upload Design</span>
        </button>
      </div>

      {/* Advanced Search Bar */}
      <div className="rounded-2xl border border-border bg-surface p-4 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder='Try "frok", "blus", "lehanga", "bridal velvet", or "kanjeevaram"...'
              aria-label="Search garments with auto-spelling correction"
              className="w-full rounded-xl border border-border bg-surface-elevated py-2.5 pr-10 pl-10 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-3 -translate-y-1/2 text-ink-muted hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
                showFilters || activeFilterCount > 0
                  ? 'border-brand bg-brand-soft text-brand'
                  : 'border-border bg-surface-elevated text-ink hover:border-brand'
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span>Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
            </button>

            {(activeFilterCount > 0 || query) && (
              <button
                type="button"
                onClick={resetFilters}
                aria-label="Reset all filters"
                className="inline-flex items-center gap-1 rounded-xl border border-border bg-surface-elevated px-3 py-2.5 text-sm font-medium text-ink-secondary hover:text-brand"
              >
                <RotateCcw className="h-4 w-4" />
                <span className="hidden sm:inline">Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* Category Quick Strip */}
        <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto pb-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                category === cat
                  ? 'bg-brand text-white shadow-sm'
                  : 'bg-surface-muted text-ink-secondary hover:bg-brand-soft hover:text-brand'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Expandable Multi-Facet Filters */}
        {showFilters && (
          <div className="mt-4 grid gap-3 border-t border-border pt-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="space-y-1 text-xs font-semibold text-ink-secondary">
              <span>Size</span>
              <select
                value={size}
                onChange={(e) => setSize(e.target.value)}
                className="w-full rounded-lg border border-border bg-surface-elevated px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
              >
                {SIZES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs font-semibold text-ink-secondary">
              <span>Color</span>
              <select
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="w-full rounded-lg border border-border bg-surface-elevated px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
              >
                {COLORS.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs font-semibold text-ink-secondary">
              <span>Brand / Collection</span>
              <select
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className="w-full rounded-lg border border-border bg-surface-elevated px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
              >
                {BRANDS.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs font-semibold text-ink-secondary">
              <span>Fabric</span>
              <select
                value={fabric}
                onChange={(e) => setFabric(e.target.value)}
                className="w-full rounded-lg border border-border bg-surface-elevated px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
              >
                {FABRICS.map((f) => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>
            </label>
          </div>
        )}

        {/* Spelling Correction Notice */}
        {searchResult.didAutoCorrect && searchResult.correctedQuery && (
          <div className="mt-3 flex items-center justify-between rounded-xl bg-gold-soft px-3.5 py-2 text-xs text-ink">
            <span>
              Showing auto-corrected results for{' '}
              <strong className="text-brand">“{searchResult.correctedQuery}”</strong>{' '}
              <span className="text-ink-muted">(searched “{query}”)</span>
            </span>
            <button
              type="button"
              onClick={() => setQuery(searchResult.correctedQuery || '')}
              className="font-semibold text-brand hover:underline"
            >
              Use spelling
            </button>
          </div>
        )}
      </div>

      {/* Results Count */}
      <p className="text-xs font-medium text-ink-muted tabular-nums">
        Showing {searchResult.items.length} of {items.length} designs &amp; services
      </p>

      {/* 3D Tiltable Garment Grid */}
      {searchResult.items.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface p-12 text-center">
          <p className="font-serif text-xl font-bold text-ink">No matching designs found</p>
          <p className="mt-2 text-sm text-ink-muted">
            Try clearing a filter or searching a broader term like “blouse”, “frock”, or “silk”.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 rounded-xl bg-brand px-5 py-2 text-sm font-semibold text-white hover:bg-brand-hover"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="perspective-stage grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {searchResult.items.map((item) => {
            const isSaved = savedIds.has(item.id);
            return (
              <article
                key={item.id}
                className="tilt-card group flex flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-sm hover:-translate-y-1 hover:shadow-xl"
              >
                <div
                  onClick={() => setActiveItem(item)}
                  className="relative aspect-[4/5] w-full cursor-pointer overflow-hidden bg-surface-muted"
                >
                  {item.mediaType === 'video' ? (
                    <video
                      src={item.mediaUrl}
                      className="h-full w-full object-cover"
                      muted
                      playsInline
                    />
                  ) : (
                    <img
                      src={item.mediaUrl}
                      alt={item.title}
                      loading="lazy"
                      className="h-full w-full object-cover object-top transition duration-500 group-hover:scale-105"
                    />
                  )}
                  {item.mediaType === 'video' && (
                    <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-md bg-ink/80 px-2 py-1 text-[11px] font-semibold text-white">
                      <Video className="h-3 w-3" /> Video
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleSave(item);
                    }}
                    aria-label={isSaved ? 'Remove bookmark' : 'Save design'}
                    className={`absolute top-3 right-3 flex h-8 w-8 items-center justify-center rounded-full border border-border bg-surface/92 shadow-sm transition hover:scale-110 ${
                      isSaved ? 'text-brand' : 'text-ink-muted'
                    }`}
                  >
                    <Heart className={`h-4 w-4 ${isSaved ? 'fill-brand' : ''}`} />
                  </button>
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-brand">{item.category}</span>
                    <span className="text-[11px] font-medium text-teal">Custom Fit</span>
                  </div>
                  <h3
                    onClick={() => setActiveItem(item)}
                    className="mt-1 cursor-pointer font-serif text-base font-bold text-ink hover:text-brand"
                  >
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs text-ink-muted">
                    {item.brand} · {item.fabric} · {item.color}
                  </p>
                  <div className="mt-auto flex items-center gap-2 pt-3">
                    <button
                      type="button"
                      onClick={() => setActiveItem(item)}
                      className="flex-1 rounded-lg bg-surface-muted px-3 py-2 text-xs font-semibold text-ink transition hover:bg-brand-soft hover:text-brand"
                    >
                      Details
                    </button>
                    <button
                      type="button"
                      onClick={() => onAskTailor(item)}
                      aria-label={`Ask tailor about ${item.title}`}
                      className="inline-flex items-center justify-center rounded-lg border border-border p-2 text-teal transition hover:border-teal hover:bg-teal/10"
                    >
                      <MessageCircle className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Detail Modal */}
      {activeItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setActiveItem(null)}
        >
          <div
            className="grid max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-border bg-surface shadow-2xl md:grid-cols-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="aspect-[4/5] bg-surface-muted md:aspect-auto">
              {activeItem.mediaType === 'video' ? (
                <video
                  src={activeItem.mediaUrl}
                  controls
                  playsInline
                  className="h-full w-full object-cover"
                />
              ) : (
                <img
                  src={activeItem.mediaUrl}
                  alt={activeItem.title}
                  className="h-full w-full object-cover object-top"
                />
              )}
            </div>
            <div className="flex flex-col p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-brand uppercase">{activeItem.category}</p>
                  <h2 className="mt-1 font-serif text-2xl font-bold text-ink">{activeItem.title}</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveItem(null)}
                  aria-label="Close details"
                  className="rounded-lg border border-border p-1.5 text-ink-muted hover:text-ink"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className="mt-3 text-sm font-semibold text-teal">
                Photo &amp; design details only · Message or visit the shop for custom fitting
              </p>

              <p className="mt-4 text-sm leading-relaxed text-ink-secondary">
                {activeItem.description}
              </p>

              <dl className="mt-5 grid grid-cols-2 gap-3 border-y border-border py-4 text-xs">
                <div>
                  <dt className="text-ink-muted">Brand / Line</dt>
                  <dd className="font-semibold text-ink">{activeItem.brand}</dd>
                </div>
                <div>
                  <dt className="text-ink-muted">Fabric</dt>
                  <dd className="font-semibold text-ink">{activeItem.fabric}</dd>
                </div>
                <div>
                  <dt className="text-ink-muted">Color</dt>
                  <dd className="font-semibold text-ink">{activeItem.color}</dd>
                </div>
                <div>
                  <dt className="text-ink-muted">Available Sizes</dt>
                  <dd className="font-semibold text-ink">{activeItem.size}</dd>
                </div>
              </dl>

              <div className="mt-auto flex flex-col gap-2 pt-5">
                <button
                  type="button"
                  onClick={() => {
                    onAskTailor(activeItem);
                    setActiveItem(null);
                  }}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-white hover:bg-brand-hover"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>Discuss This Design in Chat</span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleSave(activeItem)}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-semibold text-ink hover:border-brand hover:text-brand"
                >
                  <Heart className={`h-4 w-4 ${savedIds.has(activeItem.id) ? 'fill-brand text-brand' : ''}`} />
                  <span>{savedIds.has(activeItem.id) ? 'Saved to Favorites' : 'Save Design'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
