import React, { useEffect, useState } from 'react';
import { Phone, MapPin, Star, Send, CheckCircle2, Trash2 } from 'lucide-react';
import {
  collection,
  addDoc,
  deleteDoc,
  doc,
  query,
  where,
  onSnapshot,
  serverTimestamp,
  orderBy,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { SHOP_INFO } from '../types';

interface FeedbackEntry {
  id: string;
  name: string;
  phone: string;
  message: string;
  rating: number;
  createdAtMs: number;
}

interface ContactScreenProps {
  uid?: string;
  displayName: string;
  isAdmin: boolean;
  onRequireAuth: () => void;
}

export const ContactScreen: React.FC<ContactScreenProps> = ({
  uid,
  displayName,
  isAdmin,
  onRequireAuth,
}) => {
  const [name, setName] = useState(displayName || '');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [rating, setRating] = useState(5);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [entries, setEntries] = useState<FeedbackEntry[]>([]);

  useEffect(() => {
    if (!uid) {
      setEntries([]);
      return;
    }
    const q = isAdmin
      ? query(collection(db, 'feedback'), orderBy('createdAt', 'desc'))
      : query(collection(db, 'feedback'), where('ownerId', '==', uid));

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              name: String(data.name || ''),
              phone: String(data.phone || ''),
              message: String(data.message || ''),
              rating: Number(data.rating || 5),
              createdAtMs: data.createdAt?.toMillis?.() ?? 0,
            };
          })
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        setEntries(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'feedback');
      },
    );
    return unsub;
  }, [uid, isAdmin]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uid) {
      onRequireAuth();
      return;
    }
    const cleanName = name.trim();
    const cleanMsg = message.trim();
    if (!cleanName || cleanMsg.length < 3) {
      setError('Please enter your name and a short message (at least 3 characters).');
      return;
    }

    setSubmitting(true);
    setError(null);
    setSubmitted(false);
    try {
      await addDoc(collection(db, 'feedback'), {
        ownerId: uid,
        name: cleanName.slice(0, 80),
        phone: phone.trim().slice(0, 32),
        message: cleanMsg.slice(0, 1000),
        rating,
        createdAt: serverTimestamp(),
      });
      setMessage('');
      setSubmitted(true);
    } catch (err) {
      setError(handleFirestoreError(err, OperationType.CREATE, 'feedback'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'feedback', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `feedback/${id}`);
    }
  };

  return (
    <div className="space-y-8 pb-8">
      <div>
        <p className="text-xs font-semibold tracking-widest text-brand uppercase">
          Contact &amp; Feedback
        </p>
        <h1 className="mt-1 font-serif text-3xl font-bold text-ink md:text-4xl">
          Book a Fitting or Leave Feedback
        </h1>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-3xl border border-border bg-surface p-6 shadow-sm">
            <h2 className="font-serif text-xl font-bold text-ink">Direct Boutique Line</h2>
            <p className="mt-2 text-sm text-ink-secondary">
              Call directly for urgent bridal blouse alterations, bulk family orders, or appointment slots.
            </p>
            <a
              href={SHOP_INFO.phoneHref}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal px-5 py-3 text-sm font-semibold text-white transition hover:opacity-95"
            >
              <Phone className="h-4 w-4" />
              <span className="tabular-nums">Call {SHOP_INFO.phone}</span>
            </a>

            <div className="mt-5 flex items-start gap-3 border-t border-border pt-4 text-sm text-ink-secondary">
              <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
              <div>
                <p className="font-semibold text-ink">{SHOP_INFO.name}</p>
                <p>{SHOP_INFO.address}</p>
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-3xl border border-border bg-surface shadow-sm">
            <img
              src={SHOP_INFO.storefrontUrl}
              alt="Shravani Ladies Tailor KS Town"
              className="h-52 w-full object-cover"
            />
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-3xl border border-border bg-surface p-6 shadow-sm lg:col-span-7"
        >
          <h2 className="font-serif text-xl font-bold text-ink">Send Message / Review</h2>
          <p className="text-xs text-ink-muted">
            Saved securely to your boutique account history.
          </p>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1.5 text-xs font-semibold text-ink-secondary">
              <span>Your Name</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
                placeholder="Enter your name"
              />
            </label>
            <label className="space-y-1.5 text-xs font-semibold text-ink-secondary">
              <span>Phone (Optional)</span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
                placeholder="+91 ..."
              />
            </label>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-ink-secondary">Experience Rating</span>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  aria-label={`Rate ${star} stars`}
                  className="p-1 transition hover:scale-110"
                >
                  <Star
                    className={`h-6 w-6 ${
                      star <= rating ? 'fill-gold text-gold' : 'text-border-strong'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          <label className="block space-y-1.5 text-xs font-semibold text-ink-secondary">
            <span>Message or Fitting Request</span>
            <textarea
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              required
              placeholder="Share garment type, event date, or feedback..."
              className="w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
            />
          </label>

          {error && (
            <p className="rounded-xl bg-danger/10 px-4 py-2 text-xs text-danger">{error}</p>
          )}
          {submitted && (
            <p className="flex items-center gap-2 rounded-xl bg-teal/10 px-4 py-2 text-xs font-semibold text-teal">
              <CheckCircle2 className="h-4 w-4" /> Thank you! Your message has been saved securely.
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-6 py-3 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-60"
          >
            <Send className="h-4 w-4" />
            <span>{uid ? (submitting ? 'Sending…' : 'Send Securely') : 'Sign in to Submit'}</span>
          </button>
        </form>
      </div>

      {/* Saved Feedback History */}
      {uid && entries.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-serif text-xl font-bold text-ink">
            {isAdmin ? 'Customer Submissions' : 'Your Submitted Inquiries'}
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {entries.map((entry) => (
              <div key={entry.id} className="rounded-2xl border border-border bg-surface p-4 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-ink">{entry.name}</p>
                    {entry.phone && <p className="text-xs text-ink-muted tabular-nums">{entry.phone}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-gold">{entry.rating}/5 ★</span>
                    <button
                      type="button"
                      onClick={() => handleDelete(entry.id)}
                      aria-label="Delete feedback"
                      className="text-ink-muted hover:text-danger"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <p className="mt-2 text-sm text-ink-secondary">{entry.message}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
