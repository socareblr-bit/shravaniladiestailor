import React, { useEffect, useState } from 'react';
import { SHOP_INFO } from '../types';
import { SewingLoader } from './SewingLoader';

interface AppPreloaderProps {
  ready: boolean;
  onComplete: () => void;
}

const PRELOAD_DURATION_MS = 1850;

/**
 * One-time 0% -> 100% launch preloader shown only when the app opens.
 * Never re-appears while navigating or chatting between tailor and customers.
 */
export const AppPreloader: React.FC<AppPreloaderProps> = ({ ready, onComplete }) => {
  const [progress, setProgress] = useState(0);
  const [fading, setFading] = useState(false);

  const startRef = React.useRef<number>(performance.now());
  const readyRef = React.useRef<boolean>(ready);
  readyRef.current = ready;

  useEffect(() => {
    let rafId = 0;
    let finishTimer = 0;

    const tick = (now: number) => {
      const elapsed = Math.max(0, now - startRef.current);
      const ratio = Math.min(1, elapsed / PRELOAD_DURATION_MS);
      // Smooth ease-out curve holding at 94% until auth is ready, then finishing cleanly at 100%
      const eased = 1 - Math.pow(1 - ratio, 2.2);
      const target = readyRef.current
        ? Math.min(100, Math.max(0, Math.round(eased * 100)))
        : Math.min(94, Math.max(0, Math.round(eased * 94)));
      setProgress(target);

      if (ratio < 1 || !readyRef.current) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        setProgress(100);
        setFading(true);
        finishTimer = window.setTimeout(() => {
          onComplete();
        }, 320);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (finishTimer) window.clearTimeout(finishTimer);
    };
  }, [onComplete]);

  const statusText =
    progress < 35
      ? 'Opening boutique studio…'
      : progress < 70
        ? 'Loading garment gallery…'
        : progress < 100
          ? 'Preparing live chat & maps…'
          : 'Ready!';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`silk-backdrop fixed inset-0 z-[100] flex flex-col items-center justify-center p-6 transition-opacity duration-300 ${
        fading ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <div className="flex w-full max-w-sm flex-col items-center rounded-3xl border border-border bg-surface/95 p-7 text-center shadow-2xl">
        <div className="mb-2 flex items-center gap-2.5">
          <img
            src={SHOP_INFO.logoUrl}
            alt={SHOP_INFO.name}
            className="h-10 w-10 rounded-xl border-2 border-gold object-cover shadow-sm"
          />
          <div className="text-left">
            <p className="font-serif text-base leading-tight font-bold text-ink">{SHOP_INFO.name}</p>
            <p className="text-[10px] font-semibold tracking-wider text-brand uppercase">
              Est. by {SHOP_INFO.founder}
            </p>
          </div>
        </div>

        <SewingLoader label={statusText} />

        <div className="mt-1 w-full space-y-2">
          <div className="h-2.5 w-full overflow-hidden rounded-full border border-border bg-surface-muted">
            <div
              className="h-full rounded-full bg-gradient-to-r from-brand via-gold to-teal"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-ink-muted">Loading app</span>
            <span className="font-bold text-brand tabular-nums">{progress}%</span>
          </div>
        </div>
      </div>
    </div>
  );
};
