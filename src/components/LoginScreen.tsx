import React, { useState } from 'react';
import { ShieldCheck, MapPin, MessageCircle, Sparkles, Clock, Mail, Lock, User, Phone } from 'lucide-react';
import { SHOP_INFO } from '../types';
import { SewingLoader } from './SewingLoader';
import { getShopStatus } from '../utils/shopHours';

interface LoginScreenProps {
  onGoogleSignIn: () => void;
  onEmailSignIn: (email: string, password: string) => void;
  onCreateAccount: (name: string, email: string, password: string, phone: string) => void;
  isSigningIn: boolean;
  error: string | null;
  onExploreGuest?: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onGoogleSignIn,
  onEmailSignIn,
  onCreateAccount,
  isSigningIn,
  error,
  onExploreGuest,
}) => {
  const status = getShopStatus();
  const [mode, setMode] = useState<'google' | 'signin' | 'signup'>('google');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  if (isSigningIn) {
    return (
      <div className="silk-backdrop flex min-h-screen items-center justify-center p-6">
        <SewingLoader label="Signing you in securely…" />
      </div>
    );
  }

  const handleEmailSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || password.length < 6) return;
    if (mode === 'signup') {
      onCreateAccount(name, email, password, phone);
    } else {
      onEmailSignIn(email, password);
    }
  };

  return (
    <div className="silk-backdrop flex min-h-screen items-center justify-center p-4 md:p-8">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-3xl border border-border bg-surface shadow-2xl lg:grid-cols-2">
        {/* Left Boutique Showcase */}
        <div className="relative flex flex-col justify-between bg-plum p-8 text-white md:p-10">
          <div
            className="absolute inset-0 bg-cover bg-center opacity-25"
            style={{ backgroundImage: `url(${SHOP_INFO.storefrontUrl})` }}
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-plum via-plum/75 to-plum/60" />

          <div className="relative z-10 flex items-center gap-3">
            <img
              src={SHOP_INFO.logoUrl}
              alt={SHOP_INFO.name}
              className="h-12 w-12 rounded-xl border-2 border-gold object-cover shadow-md"
            />
            <div>
              <p className="font-serif text-xl font-bold tracking-tight text-white">
                {SHOP_INFO.name}
              </p>
              <p className="text-xs font-medium text-white/80">Est. by {SHOP_INFO.founder}</p>
            </div>
          </div>

          <div className="relative z-10 my-8">
            <h1 className="font-serif text-3xl leading-tight font-bold text-white md:text-4xl">
              Crafted Elegance, Tailored to Your Fit.
            </h1>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-white/85">
              Sign in with one tap using Google, Gmail, or create your boutique account to browse
              detailed blouse photos, chat with friends and Miss Gangamma, upload videos, and share
              your location.
            </p>
          </div>

          <div className="relative z-10 grid grid-cols-2 gap-3 text-xs text-white/90">
            <div className="flex items-center gap-2 rounded-xl bg-white/10 p-3">
              <Clock className="h-4 w-4 shrink-0 text-amber-300" />
              <div>
                <p className="font-semibold">{status.label}</p>
                <p className="text-white/75">{status.detail}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-white/10 p-3">
              <MapPin className="h-4 w-4 shrink-0 text-amber-300" />
              <div>
                <p className="font-semibold">KS Town</p>
                <p className="text-white/75">Bengaluru - 560060</p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Simple Sign-In & Create Account Panel */}
        <div className="flex flex-col justify-center p-8 md:p-11">
          <p className="text-xs font-semibold tracking-widest text-brand uppercase">
            Quick &amp; Simple Access
          </p>
          <h2 className="mt-2 font-serif text-3xl font-bold text-ink">Welcome to the Atelier</h2>
          <p className="mt-1.5 text-sm text-ink-secondary">
            Choose your Google account and continue — no extra permissions asked. Or sign in with
            Gmail / create a new account.
          </p>

          {/* Method Tabs */}
          <div className="mt-5 grid grid-cols-3 gap-1 rounded-xl border border-border bg-surface-muted p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setMode('google')}
              className={`rounded-lg py-2 transition ${
                mode === 'google' ? 'bg-surface text-brand shadow-sm' : 'text-ink-secondary hover:text-ink'
              }`}
            >
              Google
            </button>
            <button
              type="button"
              onClick={() => setMode('signin')}
              className={`rounded-lg py-2 transition ${
                mode === 'signin' ? 'bg-surface text-brand shadow-sm' : 'text-ink-secondary hover:text-ink'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setMode('signup')}
              className={`rounded-lg py-2 transition ${
                mode === 'signup' ? 'bg-surface text-brand shadow-sm' : 'text-ink-secondary hover:text-ink'
              }`}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div className="mt-4 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-xs text-danger">
              {error}
            </div>
          )}

          {mode === 'google' ? (
            <div className="mt-5 space-y-5">
              <div className="space-y-2.5 border-y border-border py-4 text-sm text-ink-secondary">
                <div className="flex items-start gap-3">
                  <MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                  <span>Chat tailor-to-customer &amp; customer-to-customer with smart auto-replies.</span>
                </div>
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-teal" />
                  <span>Opt-in live location map &amp; 360° KS Town storefront tour.</span>
                </div>
                <div className="flex items-start gap-3">
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                  <span>High-resolution blouse photos &amp; layered pattern studio.</span>
                </div>
                <div className="flex items-start gap-3">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                  <span>Simple account sign-in only — no extra access prompts.</span>
                </div>
              </div>

              <button
                type="button"
                onClick={onGoogleSignIn}
                disabled={isSigningIn}
                className="gsi-material-button w-full"
              >
                <svg
                  version="1.1"
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 48 48"
                  className="h-5 w-5 shrink-0"
                >
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                </svg>
                <span>Continue with Google</span>
              </button>
            </div>
          ) : (
            <form onSubmit={handleEmailSubmit} className="mt-5 space-y-3.5">
              {mode === 'signup' && (
                <>
                  <label className="block space-y-1 text-xs font-semibold text-ink-secondary">
                    <span>Full Name</span>
                    <div className="relative">
                      <User className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Your name"
                        className="w-full rounded-xl border border-border bg-surface-elevated py-2.5 pr-3 pl-9 text-sm text-ink focus:border-brand focus:outline-none"
                      />
                    </div>
                  </label>
                  <label className="block space-y-1 text-xs font-semibold text-ink-secondary">
                    <span>Phone Number</span>
                    <div className="relative">
                      <Phone className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98XXXXXXXX"
                        className="w-full rounded-xl border border-border bg-surface-elevated py-2.5 pr-3 pl-9 text-sm text-ink focus:border-brand focus:outline-none"
                      />
                    </div>
                  </label>
                </>
              )}

              <label className="block space-y-1 text-xs font-semibold text-ink-secondary">
                <span>Email / Gmail Address</span>
                <div className="relative">
                  <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@gmail.com"
                    className="w-full rounded-xl border border-border bg-surface-elevated py-2.5 pr-3 pl-9 text-sm text-ink focus:border-brand focus:outline-none"
                  />
                </div>
              </label>

              <label className="block space-y-1 text-xs font-semibold text-ink-secondary">
                <span>Password</span>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full rounded-xl border border-border bg-surface-elevated py-2.5 pr-3 pl-9 text-sm text-ink focus:border-brand focus:outline-none"
                  />
                </div>
              </label>

              <button
                type="submit"
                disabled={isSigningIn}
                className="w-full rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-hover disabled:opacity-60"
              >
                {mode === 'signup' ? 'Create Account' : 'Sign In'}
              </button>
            </form>
          )}

          {onExploreGuest && (
            <button
              type="button"
              onClick={onExploreGuest}
              className="mt-3 w-full rounded-xl border border-border bg-surface-muted px-4 py-2.5 text-sm font-semibold text-ink transition hover:bg-brand-soft hover:text-brand"
            >
              Browse Public Catalog First
            </button>
          )}

          <p className="mt-5 text-center text-xs text-ink-muted">
            {SHOP_INFO.address} · <span className="whitespace-nowrap">{SHOP_INFO.phone}</span>
          </p>
        </div>
      </div>
    </div>
  );
};
