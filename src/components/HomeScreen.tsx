import React from 'react';
import {
  ArrowRight,
  Clock,
  MapPin,
  MessageCircle,
  Phone,
  Sparkles,
  Upload,
  Palette,
  Compass,
} from 'lucide-react';
import { AtelierHero3D } from './AtelierHero3D';
import { HERO_HIGHLIGHTS } from '../data/seedCatalog';
import { getShopStatus } from '../utils/shopHours';
import { ScreenId, SHOP_INFO } from '../types';

interface HomeScreenProps {
  darkMode: boolean;
  onNavigate: (screen: ScreenId, searchPreset?: string) => void;
  totalDesigns: number;
  dashboardOrder: string[];
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  darkMode,
  onNavigate,
  totalDesigns,
  dashboardOrder,
}) => {
  const status = getShopStatus();

  const quickActions = [
    {
      id: 'catalog' as ScreenId,
      title: 'Explore Catalog',
      desc: `${totalDesigns} designs with typo-tolerant search & filters`,
      icon: Sparkles,
      accent: 'text-brand',
      bg: 'bg-brand-soft',
    },
    {
      id: 'chat' as ScreenId,
      title: 'Live Boutique Chat',
      desc: 'One-to-one messages, voice notes & location pins',
      icon: MessageCircle,
      accent: 'text-teal',
      bg: 'bg-teal/10',
    },
    {
      id: 'media' as ScreenId,
      title: 'Upload Photos & Video',
      desc: 'Share high-resolution reference clips & fabrics',
      icon: Upload,
      accent: 'text-gold',
      bg: 'bg-gold-soft',
    },
    {
      id: 'atelier' as ScreenId,
      title: 'Layered Pattern Studio',
      desc: 'Ask the stylist & customize editable SVG layers',
      icon: Palette,
      accent: 'text-brand',
      bg: 'bg-brand-soft',
    },
    {
      id: 'map' as ScreenId,
      title: 'Live Map & 360° Tour',
      desc: 'Locate our KS Town studio & view live opt-in pins',
      icon: Compass,
      accent: 'text-teal',
      bg: 'bg-teal/10',
    },
  ];

  const sections: Record<string, React.ReactNode> = {
    welcome: (
      <section
        key="welcome"
        className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10"
      >
        <div className="space-y-6 lg:col-span-6">
          <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-widest text-brand uppercase">
            <span>KS Town, Bengaluru</span>
            <span className="h-1 w-1 rounded-full bg-gold" />
            <span>{SHOP_INFO.experienceYears}+ Years Craft</span>
          </div>

          <h1 className="font-serif text-4xl leading-[1.08] font-bold tracking-tight text-ink md:text-5xl lg:text-6xl">
            Bespoke Bridal &amp; Designer Tailoring, Reimagined in 3D.
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-ink-secondary md:text-lg">
            Custom Maggam blouses, flared party frocks, reception gowns, and heritage lehenga sets
            personally fitted by <strong className="text-ink">{SHOP_INFO.founder}</strong>.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('catalog')}
              className="inline-flex items-center gap-2 rounded-xl bg-brand px-6 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-brand-hover"
            >
              <span>Browse Designs</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('chat')}
              className="inline-flex items-center gap-2 rounded-xl border border-border-strong bg-surface px-5 py-3 text-sm font-semibold text-ink transition hover:border-brand hover:text-brand"
            >
              <MessageCircle className="h-4 w-4" />
              <span>Chat with Tailor</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-6">
          <AtelierHero3D darkMode={darkMode} accentColor={darkMode ? '#E54D8D' : '#B81D5E'} />
        </div>
      </section>
    ),

    hours: (
      <section
        key="hours"
        className="grid gap-4 rounded-2xl border border-border bg-surface p-5 shadow-sm md:grid-cols-3 md:items-center md:p-6"
      >
        <div className="flex items-start gap-3">
          <Clock className={`mt-0.5 h-5 w-5 shrink-0 ${status.isOpen ? 'text-teal' : 'text-danger'}`} />
          <div>
            <p className="text-sm font-bold text-ink">
              {status.label} · <span className="font-normal text-ink-secondary">{status.detail}</span>
            </p>
            <p className="text-xs text-ink-muted tabular-nums">
              Mon–Sat 10:00 AM–9:00 PM · Sun 10:00 AM–8:00 PM
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
          <div>
            <p className="text-sm font-bold text-ink">KS Town Studio</p>
            <p className="text-xs text-ink-muted">{SHOP_INFO.address}</p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 md:justify-end">
          <a
            href={SHOP_INFO.phoneHref}
            className="inline-flex items-center gap-2 rounded-xl bg-gold-soft px-4 py-2.5 text-sm font-semibold text-gold transition hover:opacity-90"
          >
            <Phone className="h-4 w-4" />
            <span className="tabular-nums">{SHOP_INFO.phone}</span>
          </a>
        </div>
      </section>
    ),

    quickActions: (
      <section key="quickActions" className="space-y-4">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="font-serif text-2xl font-bold text-ink">Atelier Workspace</h2>
            <p className="text-sm text-ink-muted">Every screen organized clearly for mobile &amp; desktop.</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="text-xs font-semibold text-brand hover:underline"
          >
            Customize Layout
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {quickActions.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onNavigate(card.id)}
                className="group flex flex-col items-start rounded-2xl border border-border bg-surface p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-brand/50 hover:shadow-md"
              >
                <div className={`mb-3 flex h-10 w-10 items-center justify-center rounded-xl ${card.bg}`}>
                  <Icon className={`h-5 w-5 ${card.accent}`} />
                </div>
                <p className="text-sm font-bold text-ink group-hover:text-brand">{card.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-ink-muted">{card.desc}</p>
              </button>
            );
          })}
        </div>
      </section>
    ),

    recentMedia: (
      <section key="recentMedia" className="space-y-4">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="font-serif text-2xl font-bold text-ink">Signature Collections</h2>
            <p className="text-sm text-ink-muted">Real studio pieces stitched at Shravani Ladies Tailor.</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('catalog')}
            className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline"
          >
            <span>View all {totalDesigns}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="perspective-stage grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {HERO_HIGHLIGHTS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate('catalog', item.category)}
              className="tilt-card group overflow-hidden rounded-2xl border border-border bg-surface text-left shadow-sm hover:-translate-y-1 hover:shadow-xl"
            >
              <div className="aspect-[4/5] w-full overflow-hidden bg-surface-muted">
                <img
                  src={item.mediaUrl}
                  alt={item.title}
                  className="h-full w-full object-cover object-top transition duration-500 group-hover:scale-105"
                />
              </div>
              <div className="p-4">
                <p className="text-xs font-semibold text-brand">{item.category}</p>
                <p className="mt-1 font-serif text-base font-bold text-ink">{item.title}</p>
                <div className="mt-2 flex items-center justify-between text-xs text-ink-muted">
                  <span>{item.fabric} · {item.color}</span>
                  <span className="font-semibold text-teal">Custom Fit</span>
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>
    ),

    saved: (
      <section
        key="saved"
        className="grid items-center gap-6 overflow-hidden rounded-3xl border border-border bg-surface p-6 shadow-sm md:grid-cols-12 md:p-8"
      >
        <div className="md:col-span-4">
          <img
            src={SHOP_INFO.founderUrl}
            alt={SHOP_INFO.founder}
            className="aspect-square w-full rounded-2xl border border-border object-cover shadow-md"
          />
        </div>
        <div className="space-y-3 md:col-span-8">
          <p className="text-xs font-semibold tracking-widest text-gold uppercase">
            Founder &amp; Master Tailor
          </p>
          <h2 className="font-serif text-3xl font-bold text-ink">{SHOP_INFO.founder}</h2>
          <p className="text-sm leading-relaxed text-ink-secondary md:text-base">
            For over two decades in Kengeri Satellite Town, {SHOP_INFO.founder} has helped brides,
            families, and working professionals achieve effortless comfort and heirloom finishes
            across silk blouses, custom lehengas, frocks, gowns, and daily wear.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('about')}
              className="rounded-xl bg-surface-muted px-4 py-2.5 text-sm font-semibold text-ink transition hover:bg-brand-soft hover:text-brand"
            >
              Read Full Story
            </button>
            <button
              type="button"
              onClick={() => onNavigate('contact')}
              className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold text-ink-secondary transition hover:border-brand hover:text-brand"
            >
              Book Consultation
            </button>
          </div>
        </div>
      </section>
    ),
  };

  const orderedKeys =
    dashboardOrder && dashboardOrder.length > 0
      ? [...dashboardOrder.filter((k) => sections[k]), ...Object.keys(sections).filter((k) => !dashboardOrder.includes(k))]
      : ['welcome', 'hours', 'quickActions', 'recentMedia', 'saved'];

  return <div className="space-y-10 pb-8">{orderedKeys.map((key) => sections[key])}</div>;
};
