import React from 'react';
import { Award, Scissors, HeartHandshake, Clock, MapPin } from 'lucide-react';
import { SHOP_HOURS, getShopStatus } from '../utils/shopHours';
import { SHOP_INFO } from '../types';

export const AboutScreen: React.FC = () => {
  const status = getShopStatus();
  const istToday = new Date(
    Date.now() + new Date().getTimezoneOffset() * 60_000 + 5.5 * 3600_000,
  ).getDay();

  return (
    <div className="space-y-8 pb-8">
      <div className="grid items-center gap-8 rounded-3xl border border-border bg-surface p-6 shadow-sm md:grid-cols-12 md:p-10">
        <div className="md:col-span-5">
          <img
            src={SHOP_INFO.founderUrl}
            alt={`Founder ${SHOP_INFO.founder}`}
            className="aspect-[4/5] w-full rounded-2xl border border-border object-cover shadow-lg"
          />
        </div>
        <div className="space-y-4 md:col-span-7">
          <p className="text-xs font-semibold tracking-widest text-brand uppercase">
            Our Heritage · KS Town, Bengaluru
          </p>
          <h1 className="font-serif text-3xl font-bold text-ink md:text-4xl">
            Meet {SHOP_INFO.founder}
          </h1>
          <p className="text-sm leading-relaxed text-ink-secondary md:text-base">
            Founded with passion and precision, <strong>{SHOP_INFO.name}</strong> has served
            generations of women and families in Kengeri Satellite Town for over{' '}
            <strong>{SHOP_INFO.experienceYears} years</strong>. Every bridal blouse, silk frock,
            evening gown, and lehenga set is cut individually from client measurements for a
            breathable, sculpted fit.
          </p>
          <p className="text-sm leading-relaxed text-ink-secondary md:text-base">
            Whether you are bringing a cherished Kanjeevaram wedding saree or a contemporary video
            reference, our studio blends traditional hand finishing with modern online communication.
          </p>
          <div className="grid gap-3 pt-2 sm:grid-cols-3">
            {[
              { icon: Award, label: '20+ Years', desc: 'Master tailoring craft' },
              { icon: Scissors, label: 'Custom Fit', desc: 'Individual patterns' },
              { icon: HeartHandshake, label: 'Personal Care', desc: 'Direct tailor chat' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="rounded-xl border border-border bg-surface-elevated p-3">
                  <Icon className="h-5 w-5 text-gold" />
                  <p className="mt-2 text-sm font-bold text-ink">{item.label}</p>
                  <p className="text-xs text-ink-muted">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Storefront & Weekly Hours */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="overflow-hidden rounded-3xl border border-border bg-surface shadow-sm">
          <img
            src={SHOP_INFO.storefrontUrl}
            alt="Shravani Ladies Tailor storefront"
            className="h-64 w-full object-cover"
          />
          <div className="p-6">
            <h2 className="font-serif text-xl font-bold text-ink">Visit Our Boutique</h2>
            <p className="mt-2 flex items-start gap-2 text-sm text-ink-secondary">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
              <span>{SHOP_INFO.address}</span>
            </p>
          </div>
        </div>

        <div className="rounded-3xl border border-border bg-surface p-6 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-serif text-xl font-bold text-ink">
              <Clock className="h-5 w-5 text-teal" />
              Weekly Opening Hours
            </h2>
            <span className={`text-xs font-bold ${status.isOpen ? 'text-teal' : 'text-danger'}`}>
              {status.label}
            </span>
          </div>
          <p className="mt-1 text-xs text-ink-muted">{status.detail}</p>

          <ul className="mt-5 divide-y divide-border text-sm">
            {[...SHOP_HOURS.slice(1), SHOP_HOURS[0]].map((day) => {
              const isToday = day.dayIndex === istToday;
              return (
                <li
                  key={day.dayName}
                  className={`flex items-center justify-between py-2.5 ${
                    isToday ? 'font-bold text-brand' : 'text-ink-secondary'
                  }`}
                >
                  <span>
                    {day.dayName} {isToday ? '(Today)' : ''}
                  </span>
                  <span className="tabular-nums">{day.label}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
};
