import React, { useEffect, useState } from 'react';
import {
  User as UserIcon,
  Save,
  LogOut,
  Sun,
  Moon,
  ArrowUp,
  ArrowDown,
  CheckCircle2,
  Heart,
} from 'lucide-react';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { UserPrivateInfo, UserProfile } from '../types';
import { CatalogItem } from '../utils/catalogSearch';

interface ProfileScreenProps {
  uid?: string;
  email: string;
  profile: UserProfile | null;
  darkMode: boolean;
  onToggleTheme: () => void;
  dashboardOrder: string[];
  onChangeDashboardOrder: (next: string[]) => void;
  savedItems: CatalogItem[];
  onSignOut: () => void;
  onRequireAuth: () => void;
}

const SECTION_LABELS: Record<string, string> = {
  welcome: '3D Hero & Welcome',
  hours: 'Live IST Shop Hours Bar',
  quickActions: 'Quick Workspace Cards',
  recentMedia: 'Signature Collections',
  saved: 'Founder Story & Heritage',
};

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  uid,
  email,
  profile,
  darkMode,
  onToggleTheme,
  dashboardOrder,
  onChangeDashboardOrder,
  savedItems,
  onSignOut,
  onRequireAuth,
}) => {
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [discoverable, setDiscoverable] = useState(profile?.discoverable ?? true);
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [measurements, setMeasurements] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDisplayName(profile?.displayName || '');
    setBio(profile?.bio || '');
    setDiscoverable(profile?.discoverable ?? true);
  }, [profile]);

  useEffect(() => {
    if (!uid) return;
    getDoc(doc(db, 'users', uid, 'private', 'info'))
      .then((snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<UserPrivateInfo>;
          setPhone(String(data.phone || ''));
          setAddress(String(data.address || ''));
          setMeasurements(String(data.measurements || ''));
        }
      })
      .catch(() => {});
  }, [uid]);

  if (!uid) {
    return (
      <div className="rounded-3xl border border-border bg-surface p-10 text-center shadow-sm">
        <h2 className="font-serif text-2xl font-bold text-ink">Personal Profile &amp; Dashboard</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-secondary">
          Sign in to manage private tailoring measurements, saved garments, and customize your home dashboard layout.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="mt-5 rounded-xl bg-brand px-6 py-3 text-sm font-semibold text-white hover:bg-brand-hover"
        >
          Sign in with Google
        </button>
      </div>
    );
  }

  const moveSection = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= dashboardOrder.length) return;
    const next = [...dashboardOrder];
    [next[idx], next[target]] = [next[target], next[idx]];
    onChangeDashboardOrder(next);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedNotice(false);
    try {
      await setDoc(
        doc(db, 'users', uid),
        {
          uid,
          displayName: (displayName.trim() || 'Guest').slice(0, 80),
          photoURL: (profile?.photoURL || '').slice(0, 600),
          role: profile?.role || 'customer',
          bio: bio.trim().slice(0, 240),
          discoverable,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );

      await setDoc(
        doc(db, 'users', uid, 'private', 'info'),
        {
          uid,
          email: email.slice(0, 160),
          phone: phone.trim().slice(0, 32),
          address: address.trim().slice(0, 280),
          measurements: measurements.trim().slice(0, 500),
          dashboardOrder: dashboardOrder.slice(0, 8),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
      setSavedNotice(true);
    } catch (err) {
      setError(handleFirestoreError(err, OperationType.WRITE, `users/${uid}`));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {profile?.photoURL ? (
            <img
              src={profile.photoURL}
              alt={displayName}
              referrerPolicy="no-referrer"
              className="h-16 w-16 rounded-2xl border-2 border-gold object-cover shadow-sm"
            />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-soft text-brand">
              <UserIcon className="h-8 w-8" />
            </div>
          )}
          <div>
            <h1 className="font-serif text-3xl font-bold text-ink">{profile?.displayName || 'Your Profile'}</h1>
            <p className="text-xs text-ink-muted">
              {profile?.role === 'tailor' ? 'Master Tailor Account' : 'Customer Account'} · {email}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-4 py-2 text-xs font-semibold text-ink hover:border-brand"
          >
            {darkMode ? <Sun className="h-4 w-4 text-gold" /> : <Moon className="h-4 w-4 text-plum" />}
            <span>{darkMode ? 'Light Mode' : 'Dark Mode'}</span>
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-2 rounded-xl border border-danger/40 px-4 py-2 text-xs font-semibold text-danger hover:bg-danger/10"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSave}
          className="space-y-4 rounded-3xl border border-border bg-surface p-6 shadow-sm lg:col-span-7"
        >
          <h2 className="font-serif text-xl font-bold text-ink">Profile &amp; Private Measurements</h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1 text-xs font-semibold text-ink-secondary">
              <span>Display Name</span>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2 text-sm text-ink focus:border-brand focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-ink-secondary">
              <span>Private Phone</span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 ..."
                className="w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2 text-sm text-ink focus:border-brand focus:outline-none"
              />
            </label>
          </div>

          <label className="block space-y-1 text-xs font-semibold text-ink-secondary">
            <span>Public Bio</span>
            <input
              type="text"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2 text-sm text-ink focus:border-brand focus:outline-none"
            />
          </label>

          <label className="block space-y-1 text-xs font-semibold text-ink-secondary">
            <span>Private Delivery Address (Only you can see this)</span>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2 text-sm text-ink focus:border-brand focus:outline-none"
            />
          </label>

          <label className="block space-y-1 text-xs font-semibold text-ink-secondary">
            <span>Saved Tailoring Measurements (Private)</span>
            <textarea
              rows={3}
              value={measurements}
              onChange={(e) => setMeasurements(e.target.value)}
              placeholder="e.g., Bust 36, Waist 30, Shoulder 14.5, Blouse Length 14.5, Sleeve 10"
              className="w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2 text-sm text-ink focus:border-brand focus:outline-none"
            />
          </label>

          <label className="flex items-center gap-2 text-xs font-semibold text-ink-secondary">
            <input
              type="checkbox"
              checked={discoverable}
              onChange={(e) => setDiscoverable(e.target.checked)}
              className="h-4 w-4 accent-brand"
            />
            <span>Allow boutique members to find me by name for chat</span>
          </label>

          {error && <p className="rounded-xl bg-danger/10 px-3 py-2 text-xs text-danger">{error}</p>}
          {savedNotice && (
            <p className="flex items-center gap-1.5 rounded-xl bg-teal/10 px-3 py-2 text-xs font-semibold text-teal">
              <CheckCircle2 className="h-4 w-4" /> Profile &amp; dashboard preferences saved.
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? 'Saving…' : 'Save Changes'}</span>
          </button>
        </form>

        {/* Customizable Dashboard Order */}
        <div className="space-y-4 rounded-3xl border border-border bg-surface p-6 shadow-sm lg:col-span-5">
          <div>
            <h2 className="font-serif text-xl font-bold text-ink">Customize Home Dashboard</h2>
            <p className="mt-1 text-xs text-ink-muted">
              Reorder which sections appear first on your Home screen, then click “Save Changes”.
            </p>
          </div>
          <div className="space-y-2">
            {dashboardOrder.map((key, idx) => (
              <div
                key={key}
                className="flex items-center justify-between rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-sm font-semibold text-ink"
              >
                <span>{SECTION_LABELS[key] || key}</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => moveSection(idx, -1)}
                    disabled={idx === 0}
                    aria-label="Move section up"
                    className="rounded p-1 text-ink-muted hover:text-ink disabled:opacity-30"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveSection(idx, 1)}
                    disabled={idx === dashboardOrder.length - 1}
                    aria-label="Move section down"
                    className="rounded p-1 text-ink-muted hover:text-ink disabled:opacity-30"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Saved Bookmarks */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 font-serif text-2xl font-bold text-ink">
          <Heart className="h-5 w-5 fill-brand text-brand" />
          Saved Designs ({savedItems.length})
        </h2>
        {savedItems.length === 0 ? (
          <p className="text-sm text-ink-muted">Tap the heart icon on any catalog design to save it here.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
            {savedItems.map((item) => (
              <div key={item.id} className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
                <img src={item.mediaUrl} alt={item.title} className="aspect-[4/5] w-full object-cover" />
                <div className="p-3">
                  <p className="truncate font-serif text-sm font-bold text-ink">{item.title}</p>
                  <p className="text-xs text-ink-muted">
                    {item.fabric} · {item.color}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
