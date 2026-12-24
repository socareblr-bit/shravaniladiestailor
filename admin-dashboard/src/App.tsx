import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  addDoc,
  deleteDoc,
  getDoc,
  setDoc,
  updateDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
} from 'firebase/firestore';
import {
  ShieldCheck,
  Users,
  MessageCircle,
  Bot,
  Phone,
  Mail,
  MapPin,
  ExternalLink,
  Sparkles,
  Send,
  Save,
  CheckCircle2,
  LogOut,
  RefreshCw,
  Trash2,
  Image as ImageIcon,
} from 'lucide-react';
import {
  API_BASE_URL,
  OWNER_EMAIL,
  db,
  listenAuth,
  logout,
  signInEmail,
  signInGoogle,
  verifyOwnerAdmin,
  sendOwnerVerification,
  formatAuthError,
} from './firebase';

interface CustomerRow {
  uid: string;
  name: string;
  role: string;
  phone: string;
  email: string;
  lat?: number;
  lng?: number;
  isSharing?: boolean;
  locationUpdatedMs?: number;
}

interface PhotoRow {
  id: string;
  collectionName: 'userMedia' | 'garments';
  title: string;
  ownerLabel: string;
  category: string;
  mediaUrl: string;
  mediaType: 'image' | 'video';
  createdAtMs: number;
}

interface ConvRow {
  id: string;
  title: string;
  type: 'direct' | 'broadcast';
  lastMessage: string;
  updatedAtMs: number;
}

interface MsgRow {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  createdAtMs: number;
}

interface AgentConfig {
  enabled: boolean;
  mode: 'auto' | 'hybrid' | 'manual';
  greeting: string;
  systemPrompt: string;
  autoDeleteDays: number;
}

const DEFAULT_AGENT: AgentConfig = {
  enabled: true,
  mode: 'hybrid',
  greeting:
    'Namaste! Thank you for contacting Shravani Ladies Tailor. Share your blouse photo, neckline preference, or visit date — Miss Gangamma will assist you personally.',
  systemPrompt:
    'You are the warm boutique assistant for Shravani Ladies Tailor (founder Miss Gangamma, KS Town, Bengaluru, phone +91 9972487341). Never quote or invent prices or rates for any garment, photo, or alteration; invite customers to share detailed photos or visit the shop for custom fitting details.',
  autoDeleteDays: 0,
};

function fmtTime(ms: number): string {
  if (!ms) return '';
  return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [isOwner, setIsOwner] = useState(false);
  const [ready, setReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState(OWNER_EMAIL);
  const [password, setPassword] = useState('');
  const [verificationSent, setVerificationSent] = useState(false);

  const [tab, setTab] = useState<'customers' | 'media' | 'inbox' | 'agent'>('customers');
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [photos, setPhotos] = useState<PhotoRow[]>([]);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [deletingKey, setDeletingKey] = useState<string | null>(null);
  const [runningAutoClean, setRunningAutoClean] = useState(false);

  const [conversations, setConversations] = useState<ConvRow[]>([]);
  const [activeConvId, setActiveConvId] = useState('');
  const [messages, setMessages] = useState<MsgRow[]>([]);
  const [replyText, setReplyText] = useState('');
  const [draftingAI, setDraftingAI] = useState(false);
  const [lastAISource, setLastAISource] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [agent, setAgent] = useState<AgentConfig>(DEFAULT_AGENT);
  const [agentSaved, setAgentSaved] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const unsub = listenAuth(async (u) => {
      setUser(u);
      if (u) {
        const ok = await verifyOwnerAdmin(u);
        setIsOwner(ok);
      } else {
        setIsOwner(false);
      }
      setReady(true);
    });
    return unsub;
  }, []);

  const loadCustomers = async () => {
    if (!isOwner) return;
    setLoadingCustomers(true);
    setNotice(null);
    try {
      const usersSnap = await new Promise<Array<{ id: string; data: Record<string, unknown> }>>((resolve, reject) => {
        const unsub = onSnapshot(
          collection(db, 'users'),
          (s) => {
            unsub();
            resolve(s.docs.map((d) => ({ id: d.id, data: d.data() })));
          },
          (err) => {
            unsub();
            reject(err);
          },
        );
      });

      const locMap = new Map<string, { lat: number; lng: number; isSharing: boolean; ms: number }>();
      await new Promise<void>((resolve) => {
        const unsub = onSnapshot(
          collection(db, 'locations'),
          (s) => {
            unsub();
            for (const d of s.docs) {
              const v = d.data();
              locMap.set(d.id, {
                lat: Number(v.lat || 0),
                lng: Number(v.lng || 0),
                isSharing: Boolean(v.isSharing),
                ms: v.updatedAt?.toMillis?.() ?? 0,
              });
            }
            resolve();
          },
          () => {
            unsub();
            resolve();
          },
        );
      });

      const rows = await Promise.all(
        usersSnap.map(async (u) => {
          let phone = '';
          let emailVal = '';
          try {
            const privSnap = await getDoc(doc(db, 'users', u.id, 'private', 'info'));
            if (privSnap.exists()) {
              const p = privSnap.data();
              phone = String(p.phone || '');
              emailVal = String(p.email || '');
            }
          } catch {
            // keep empty if inaccessible
          }
          const loc = locMap.get(u.id);
          return {
            uid: u.id,
            name: String(u.data.displayName || 'Customer'),
            role: u.data.role === 'tailor' ? 'Master Tailor' : 'Customer',
            phone,
            email: emailVal,
            lat: loc?.lat,
            lng: loc?.lng,
            isSharing: loc?.isSharing,
            locationUpdatedMs: loc?.ms,
          } satisfies CustomerRow;
        }),
      );
      setCustomers(rows);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not load customer directory.');
    } finally {
      setLoadingCustomers(false);
    }
  };

  useEffect(() => {
    if (!isOwner) return;
    void loadCustomers();

    let userUploads: PhotoRow[] = [];
    let garmentPhotos: PhotoRow[] = [];
    const emitPhotos = () => {
      setPhotos([...userUploads, ...garmentPhotos].sort((a, b) => b.createdAtMs - a.createdAtMs));
    };

    const unsubMedia = onSnapshot(
      collection(db, 'userMedia'),
      (snap) => {
        userUploads = snap.docs.map((d) => {
          const v = d.data();
          return {
            id: d.id,
            collectionName: 'userMedia',
            title: String(v.title || 'Customer Upload'),
            ownerLabel: String(v.ownerName || 'Customer'),
            category: String(v.category || 'Blouses'),
            mediaUrl: String(v.mediaUrl || ''),
            mediaType: v.mediaType === 'video' ? 'video' : 'image',
            createdAtMs: v.createdAt?.toMillis?.() ?? 0,
          };
        });
        emitPhotos();
      },
      () => {},
    );

    const unsubGarments = onSnapshot(
      collection(db, 'garments'),
      (snap) => {
        garmentPhotos = snap.docs
          .filter((d) => d.id !== 'healthcheck_nonexistent')
          .map((d) => {
            const v = d.data();
            return {
              id: d.id,
              collectionName: 'garments',
              title: String(v.title || 'Catalog Item'),
              ownerLabel: String(v.brand || 'Shravani Catalog'),
              category: String(v.category || 'Blouses'),
              mediaUrl: String(v.mediaUrl || ''),
              mediaType: v.mediaType === 'video' ? 'video' : 'image',
              createdAtMs: v.createdAt?.toMillis?.() ?? 0,
            };
          });
        emitPhotos();
      },
      () => {},
    );

    const unsubConv = onSnapshot(
      collection(db, 'conversations'),
      (snap) => {
        const list: ConvRow[] = snap.docs
          .map((d) => {
            const v = d.data();
            return {
              id: d.id,
              title: String(v.title || 'Chat'),
              type: v.type === 'broadcast' ? ('broadcast' as const) : ('direct' as const),
              lastMessage: String(v.lastMessage || ''),
              updatedAtMs: v.updatedAt?.toMillis?.() ?? 0,
            };
          })
          .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
        setConversations(list);
        if (!activeConvId && list.length > 0) {
          setActiveConvId(list[0].id);
        }
      },
      () => {},
    );

    const unsubAgent = onSnapshot(
      doc(db, 'settings', 'aiAgent'),
      (snap) => {
        if (snap.exists()) {
          const v = snap.data() as Partial<AgentConfig>;
          setAgent({
            enabled: v.enabled !== false,
            mode: v.mode === 'auto' || v.mode === 'manual' || v.mode === 'hybrid' ? v.mode : 'hybrid',
            greeting: String(v.greeting || DEFAULT_AGENT.greeting),
            systemPrompt: String(v.systemPrompt || DEFAULT_AGENT.systemPrompt),
            autoDeleteDays: typeof v.autoDeleteDays === 'number' ? v.autoDeleteDays : 0,
          });
        }
      },
      () => {},
    );

    return () => {
      unsubMedia();
      unsubGarments();
      unsubConv();
      unsubAgent();
    };
  }, [isOwner]);

  useEffect(() => {
    if (!isOwner || !activeConvId) {
      setMessages([]);
      return;
    }
    const q = query(
      collection(db, 'conversations', activeConvId, 'messages'),
      orderBy('createdAt', 'asc'),
    );
    return onSnapshot(
      q,
      (snap) => {
        setMessages(
          snap.docs.map((d) => {
            const v = d.data();
            return {
              id: d.id,
              senderId: String(v.senderId || ''),
              senderName: String(v.senderName || 'Guest'),
              text: String(v.text || ''),
              createdAtMs: v.createdAt?.toMillis?.() ?? 0,
            };
          }),
        );
      },
      () => setMessages([]),
    );
  }, [isOwner, activeConvId]);

  const handleGoogleLogin = async () => {
    setBusy(true);
    setAuthError(null);
    try {
      const u = await signInGoogle();
      const ok = await verifyOwnerAdmin(u);
      setIsOwner(ok);
      if (!ok) {
        setAuthError(`This dashboard is locked to the owner account (${OWNER_EMAIL}).`);
      }
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setAuthError(null);
    try {
      const u = await signInEmail(email, password);
      const ok = await verifyOwnerAdmin(u);
      setIsOwner(ok);
      if (!ok) {
        setAuthError(
          u.email === OWNER_EMAIL && !u.emailVerified
            ? 'Please verify your email once using the button below to unlock admin access.'
            : `This dashboard is locked to the verified owner account (${OWNER_EMAIL}).`,
        );
      }
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const deletePhotoEverywhere = async (row: PhotoRow) => {
    const key = `${row.collectionName}:${row.id}`;
    setDeletingKey(key);
    setNotice(null);
    try {
      await deleteDoc(doc(db, row.collectionName, row.id));
      if (API_BASE_URL && row.mediaUrl.startsWith('/uploads/')) {
        const filename = row.mediaUrl.split('/').pop();
        if (filename) {
          await fetch(`${API_BASE_URL}/api/upload/${encodeURIComponent(filename)}`, {
            method: 'DELETE',
          }).catch(() => {});
        }
      }
      setConfirmDeleteKey(null);
      setNotice(`Deleted "${row.title}" from Firebase.`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not delete photo from Firebase.');
    } finally {
      setDeletingKey(null);
    }
  };

  const runAutoDelete = async () => {
    const days = agent.autoDeleteDays;
    if (days <= 0) {
      setNotice('Select an auto-delete window (7, 30, or 90 days) first.');
      return;
    }
    const cutoff = Date.now() - days * 86_400_000;
    const expired = photos.filter(
      (r) => r.collectionName === 'userMedia' && r.createdAtMs > 0 && r.createdAtMs < cutoff,
    );
    if (expired.length === 0) {
      setNotice(`No customer photos older than ${days} days found.`);
      return;
    }
    setRunningAutoClean(true);
    try {
      for (const row of expired) {
        await deleteDoc(doc(db, row.collectionName, row.id));
        if (API_BASE_URL && row.mediaUrl.startsWith('/uploads/')) {
          const filename = row.mediaUrl.split('/').pop();
          if (filename) {
            await fetch(`${API_BASE_URL}/api/upload/${encodeURIComponent(filename)}`, {
              method: 'DELETE',
            }).catch(() => {});
          }
        }
      }
      setNotice(`Auto-deleted ${expired.length} photo(s) older than ${days} days from Firebase.`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Auto-delete failed.');
    } finally {
      setRunningAutoClean(false);
    }
  };

  const sendReply = async (text: string, label: string) => {
    if (!user || !activeConvId || !text.trim()) return;
    setSending(true);
    setNotice(null);
    try {
      await addDoc(collection(db, 'conversations', activeConvId, 'messages'), {
        senderId: user.uid,
        senderName: label.slice(0, 80),
        type: 'text',
        text: text.trim().slice(0, 1500),
        mediaUrl: '',
        lat: 0,
        lng: 0,
        locationLabel: '',
        replyToId: '',
        replyToText: '',
        reaction: '',
        status: 'sent',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'conversations', activeConvId), {
        lastMessage: text.trim().slice(0, 120),
        lastSenderId: user.uid,
        updatedAt: serverTimestamp(),
      });
      setReplyText('');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Failed to send reply.');
    } finally {
      setSending(false);
    }
  };

  const generateAIReply = async (sendNow: boolean) => {
    const lastCustomerMsg =
      [...messages].reverse().find((m) => m.senderId !== user?.uid)?.text || 'Customer inquiry';
    setDraftingAI(true);
    setNotice(null);
    let reply = agent.greeting || DEFAULT_AGENT.greeting;
    let sourceLabel = 'Saved Greeting';
    try {
      if (API_BASE_URL) {
        const res = await fetch(`${API_BASE_URL}/api/ai/auto-reply`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            customerName: conversations.find((c) => c.id === activeConvId)?.title || 'Customer',
            message: lastCustomerMsg,
            systemPrompt: agent.systemPrompt,
            greeting: agent.greeting,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          reply?: string;
          source?: string;
          failoverUsed?: boolean;
        };
        if (data.reply?.trim()) reply = data.reply.trim();
        sourceLabel =
          data.source === 'gemini'
            ? 'Gemini AI'
            : data.source === 'chatgpt'
              ? 'ChatGPT'
              : 'Saved Greeting';
        if (data.failoverUsed) sourceLabel += ' (balanced failover)';
      }
    } catch {
      // Fall back cleanly to owner-configured greeting when API endpoint is offline
    } finally {
      setDraftingAI(false);
    }

    setLastAISource(sourceLabel);
    if (sendNow) {
      await sendReply(reply, 'Shravani Auto-Reply');
    } else {
      setReplyText(reply);
    }
  };

  const saveAgentSettings = async () => {
    if (!user) return;
    setAgentSaved(false);
    setNotice(null);
    try {
      await setDoc(doc(db, 'settings', 'aiAgent'), {
        enabled: agent.enabled,
        mode: agent.mode,
        greeting: agent.greeting.slice(0, 300),
        systemPrompt: agent.systemPrompt.slice(0, 1200),
        autoDeleteDays: Number(agent.autoDeleteDays || 0),
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      });
      setAgentSaved(true);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not save AI agent settings.');
    }
  };

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FDF8F5] text-sm font-semibold text-[#5C4959]">
        Loading Shravani Admin…
      </div>
    );
  }

  if (!user || !isOwner) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#FDF8F5] via-[#FCEFF4] to-[#F3F8F7] p-4">
        <div className="w-full max-w-md rounded-3xl border border-[#E9D7DF] bg-white p-8 shadow-xl">
          <div className="flex items-center gap-3">
            <img
              src="/slt-logo.jpg"
              alt="Shravani Ladies Tailor"
              className="h-12 w-12 rounded-2xl border border-[#D4AF37] object-cover"
            />
            <div>
              <h1 className="text-xl font-bold text-[#1F1221]">Shravani Admin</h1>
              <p className="text-xs font-medium text-[#B81D5E]">Owner-Only Control Dashboard</p>
            </div>
          </div>

          <p className="mt-4 text-sm text-[#5C4959]">
            Sign in with the verified owner account (<strong>{OWNER_EMAIL}</strong>) to view
            customers, delete Firebase photos, configure balanced Gemini + ChatGPT auto-replies, and
            reply to chats.
          </p>

          {authError && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {authError}
            </div>
          )}

          {user && !isOwner ? (
            <div className="mt-5 space-y-2.5">
              {user.email === OWNER_EMAIL && !user.emailVerified && (
                <button
                  type="button"
                  onClick={async () => {
                    await sendOwnerVerification(user);
                    setVerificationSent(true);
                  }}
                  className="w-full rounded-xl bg-[#0D9488] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-95"
                >
                  {verificationSent
                    ? 'Verification email sent — check inbox'
                    : 'Send verification email to unlock admin'}
                </button>
              )}
              <button
                type="button"
                onClick={() => void logout()}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#B81D5E] px-4 py-3 text-sm font-semibold text-white"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign out ({user.email})</span>
              </button>
            </div>
          ) : (
            <>
              <form onSubmit={handleEmailLogin} className="mt-5 space-y-3">
                <label className="block space-y-1 text-xs font-semibold text-[#5C4959]">
                  <span>Admin Gmail</span>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={OWNER_EMAIL}
                    className="w-full rounded-xl border border-[#E2D0D8] bg-[#FDF8F5] px-3.5 py-2.5 text-sm font-semibold text-[#1F1221] focus:border-[#B81D5E] focus:outline-none"
                  />
                </label>
                <label className="block space-y-1 text-xs font-semibold text-[#5C4959]">
                  <span>Admin Password</span>
                  <input
                    type="password"
                    required
                    autoFocus
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-xl border border-[#E2D0D8] px-3.5 py-2.5 text-sm text-[#1F1221] focus:border-[#B81D5E] focus:outline-none"
                  />
                </label>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-xl bg-[#B81D5E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#99154C] disabled:opacity-60"
                >
                  {busy ? 'Signing in…' : 'Sign In to Admin Dashboard'}
                </button>
              </form>

              <button
                type="button"
                disabled={busy}
                onClick={handleGoogleLogin}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-[#D8C7D0] bg-white px-4 py-2.5 text-sm font-semibold text-[#1F1221] shadow-sm transition hover:bg-[#FDF8F5]"
              >
                <ShieldCheck className="h-4 w-4 text-[#0D9488]" />
                <span>Or Continue with Google</span>
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FDF8F5] text-[#1F1221]">
      <header className="sticky top-0 z-30 border-b border-[#E9D7DF] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 md:px-6">
          <div className="flex items-center gap-3">
            <img
              src="/slt-logo.jpg"
              alt="Shravani Ladies Tailor"
              className="h-9 w-9 rounded-xl border border-[#D4AF37] object-cover"
            />
            <div>
              <p className="text-base font-bold leading-tight">Shravani Admin Dashboard</p>
              <p className="text-[11px] font-medium text-[#0D9488]">Owner Mode · {user.email}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E9D7DF] px-3 py-1.5 text-xs font-semibold text-[#5C4959] hover:border-[#B81D5E] hover:text-[#B81D5E]"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 md:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'customers' as const, label: `Customers (${customers.length})`, icon: Users },
              { id: 'media' as const, label: `Photos (${photos.length})`, icon: ImageIcon },
              { id: 'inbox' as const, label: `Replies Inbox (${conversations.length})`, icon: MessageCircle },
              { id: 'agent' as const, label: 'AI Auto-Reply Agent', icon: Bot },
            ].map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                    active
                      ? 'bg-[#B81D5E] text-white shadow-sm'
                      : 'border border-[#E9D7DF] bg-white text-[#5C4959] hover:border-[#B81D5E]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {tab === 'customers' && (
            <button
              type="button"
              onClick={() => void loadCustomers()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E9D7DF] bg-white px-3 py-2 text-xs font-semibold text-[#1F1221] hover:border-[#B81D5E]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingCustomers ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          )}
        </div>

        {notice && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
            {notice}
          </div>
        )}

        {tab === 'customers' && (
          <div className="overflow-hidden rounded-3xl border border-[#E9D7DF] bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="border-b border-[#E9D7DF] bg-[#FBF4F7] text-xs font-bold tracking-wide text-[#6E586A] uppercase">
                  <tr>
                    <th className="px-4 py-3.5">Name</th>
                    <th className="px-4 py-3.5">Phone Number</th>
                    <th className="px-4 py-3.5">Email Address</th>
                    <th className="px-4 py-3.5">Live Location</th>
                    <th className="px-4 py-3.5">Role</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3E7EC]">
                  {loadingCustomers ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-10 text-center text-sm text-[#6E586A]">
                        Loading customer directory…
                      </td>
                    </tr>
                  ) : customers.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-10 text-center text-sm text-[#6E586A]">
                        No customers registered yet.
                      </td>
                    </tr>
                  ) : (
                    customers.map((c) => (
                      <tr key={c.uid} className="hover:bg-[#FDF8F5]">
                        <td className="px-4 py-3.5 font-semibold">{c.name}</td>
                        <td className="px-4 py-3.5">
                          {c.phone ? (
                            <a
                              href={`tel:${c.phone}`}
                              className="inline-flex items-center gap-1.5 text-[#0D9488] hover:underline"
                            >
                              <Phone className="h-3.5 w-3.5" />
                              <span>{c.phone}</span>
                            </a>
                          ) : (
                            <span className="text-[#9A8495]">Not added</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          {c.email ? (
                            <span className="inline-flex items-center gap-1.5">
                              <Mail className="h-3.5 w-3.5 text-[#B81D5E]" />
                              <span>{c.email}</span>
                            </span>
                          ) : (
                            <span className="text-[#9A8495]">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          {c.isSharing && c.lat && c.lng ? (
                            <a
                              href={`https://www.google.com/maps?q=${c.lat},${c.lng}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#E6F6F4] px-2.5 py-1 text-xs font-semibold text-[#0D9488] hover:bg-[#D2F0EC]"
                            >
                              <MapPin className="h-3.5 w-3.5" />
                              <span>
                                {c.lat.toFixed(4)}, {c.lng.toFixed(4)}
                              </span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          ) : (
                            <span className="text-xs text-[#9A8495]">Not sharing</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-xs font-semibold text-[#6E586A]">
                          {c.role}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'media' && (
          <div className="space-y-4 rounded-3xl border border-[#E9D7DF] bg-white p-5 shadow-sm">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <h2 className="text-lg font-bold">Photos &amp; Uploaded Media</h2>
                <p className="text-xs text-[#6E586A]">
                  Deleting a photo removes it directly from Firebase Firestore and linked storage.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={agent.autoDeleteDays}
                  onChange={(e) => setAgent((a) => ({ ...a, autoDeleteDays: Number(e.target.value) }))}
                  className="rounded-xl border border-[#E2D0D8] px-3 py-1.5 text-xs font-semibold focus:border-[#B81D5E] focus:outline-none"
                >
                  <option value={0}>Auto-delete: Off</option>
                  <option value={7}>Auto-delete &gt; 7 days</option>
                  <option value={30}>Auto-delete &gt; 30 days</option>
                  <option value={90}>Auto-delete &gt; 90 days</option>
                </select>
                <button
                  type="button"
                  disabled={runningAutoClean}
                  onClick={() => void runAutoDelete()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#B81D5E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#99154C] disabled:opacity-60"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{runningAutoClean ? 'Cleaning…' : 'Run Auto-Delete'}</span>
                </button>
              </div>
            </div>

            {photos.length === 0 ? (
              <p className="rounded-2xl border border-[#F0E2E8] bg-[#FDF8F5] p-10 text-center text-sm text-[#6E586A]">
                No uploaded photos found in Firebase yet.
              </p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {photos.map((row) => {
                  const key = `${row.collectionName}:${row.id}`;
                  const confirming = confirmDeleteKey === key;
                  const isBusy = deletingKey === key;
                  return (
                    <div
                      key={key}
                      className="overflow-hidden rounded-2xl border border-[#E9D7DF] bg-[#FDF8F5]"
                    >
                      <div className="aspect-[4/3] w-full overflow-hidden bg-[#F5EBF0]">
                        {row.mediaType === 'video' ? (
                          <video src={row.mediaUrl} controls className="h-full w-full object-cover" />
                        ) : (
                          <img
                            src={row.mediaUrl}
                            alt={row.title}
                            className="h-full w-full object-cover object-top"
                          />
                        )}
                      </div>
                      <div className="space-y-2 p-3.5">
                        <div>
                          <p className="truncate text-sm font-bold">{row.title}</p>
                          <p className="truncate text-[11px] text-[#6E586A]">
                            {row.category} · {row.ownerLabel} ·{' '}
                            {row.collectionName === 'garments' ? 'Catalog' : 'Upload'}
                          </p>
                        </div>
                        {confirming ? (
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void deletePhotoEverywhere(row)}
                              className="flex-1 rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                            >
                              {isBusy ? 'Deleting…' : 'Confirm Delete'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteKey(null)}
                              className="rounded-lg border border-[#D8C7D0] bg-white px-2.5 py-1.5 text-xs font-semibold"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteKey(key)}
                            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Delete from Firebase</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {tab === 'inbox' && (
          <div className="grid min-h-[540px] overflow-hidden rounded-3xl border border-[#E9D7DF] bg-white shadow-sm lg:grid-cols-12">
            <aside className="divide-y divide-[#F3E7EC] border-r border-[#E9D7DF] lg:col-span-4">
              {conversations.length === 0 ? (
                <p className="p-6 text-sm text-[#6E586A]">No customer chats yet.</p>
              ) : (
                conversations.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setActiveConvId(c.id)}
                    className={`block w-full p-4 text-left transition ${
                      activeConvId === c.id ? 'bg-[#FCEFF4]' : 'hover:bg-[#FDF8F5]'
                    }`}
                  >
                    <p className="truncate text-sm font-bold">{c.title}</p>
                    <p className="mt-0.5 truncate text-xs text-[#6E586A]">{c.lastMessage}</p>
                  </button>
                ))
              )}
            </aside>

            <section className="flex flex-col lg:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E9D7DF] px-4 py-3">
                <div>
                  <p className="font-bold">
                    {conversations.find((c) => c.id === activeConvId)?.title || 'Select a chat'}
                  </p>
                  {lastAISource && (
                    <p className="text-[11px] text-[#6E586A]">Last AI reply: {lastAISource}</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!activeConvId || draftingAI}
                    onClick={() => void generateAIReply(false)}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#0D9488]/30 bg-[#E6F6F4] px-3 py-1.5 text-xs font-semibold text-[#0D9488] hover:bg-[#D2F0EC] disabled:opacity-50"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>{draftingAI ? 'Drafting…' : 'Draft AI Reply'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={!activeConvId || draftingAI || sending}
                    onClick={() => void generateAIReply(true)}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#0D9488] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
                  >
                    <Bot className="h-3.5 w-3.5" />
                    <span>Send Auto-Reply Now</span>
                  </button>
                </div>
              </div>

              <div className="flex-1 space-y-2.5 overflow-y-auto bg-[#FDF8F5] p-4">
                {messages.map((m) => {
                  const mine = m.senderId === user.uid;
                  return (
                    <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                      <div
                        className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-sm shadow-sm ${
                          mine
                            ? 'rounded-br-sm bg-[#B81D5E] text-white'
                            : 'rounded-bl-sm border border-[#E9D7DF] bg-white text-[#1F1221]'
                        }`}
                      >
                        {!mine && (
                          <p className="mb-0.5 text-[11px] font-bold text-[#B81D5E]">
                            {m.senderName}
                          </p>
                        )}
                        <p className="whitespace-pre-wrap">{m.text}</p>
                        <p
                          className={`mt-1 text-right text-[10px] ${
                            mine ? 'text-white/80' : 'text-[#9A8495]'
                          }`}
                        >
                          {fmtTime(m.createdAtMs)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendReply(replyText, 'Miss Gangamma');
                }}
                className="flex items-center gap-2 border-t border-[#E9D7DF] bg-white p-3"
              >
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write a manual reply or edit AI draft…"
                  className="min-w-0 flex-1 rounded-xl border border-[#E2D0D8] px-3.5 py-2.5 text-sm focus:border-[#B81D5E] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!activeConvId || !replyText.trim() || sending}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#B81D5E] px-4 text-sm font-semibold text-white hover:bg-[#99154C] disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  <span>Reply</span>
                </button>
              </form>
            </section>
          </div>
        )}

        {tab === 'agent' && (
          <div className="max-w-2xl space-y-5 rounded-3xl border border-[#E9D7DF] bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold">AI Auto-Reply Agent</h2>
                <p className="text-xs text-[#6E586A]">
                  Balances replies between <strong>Gemini AI</strong> and <strong>ChatGPT</strong> —
                  if one hits a limit, the other takes over automatically. Prices and rates are
                  never quoted for any design or alteration.
                </p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={agent.enabled}
                  onChange={(e) => setAgent((a) => ({ ...a, enabled: e.target.checked }))}
                  className="h-4 w-4 accent-[#B81D5E]"
                />
                <span>{agent.enabled ? 'Enabled' : 'Paused'}</span>
              </label>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(['auto', 'hybrid', 'manual'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setAgent((a) => ({ ...a, mode: m }))}
                  className={`rounded-xl border px-3 py-2.5 text-xs font-bold capitalize transition ${
                    agent.mode === m
                      ? 'border-[#B81D5E] bg-[#FCEFF4] text-[#B81D5E]'
                      : 'border-[#E9D7DF] bg-[#FDF8F5] text-[#5C4959]'
                  }`}
                >
                  {m === 'auto' ? 'Auto Reply' : m === 'hybrid' ? 'Auto + Manual' : 'Manual Only'}
                </button>
              ))}
            </div>

            <label className="block space-y-1.5 text-xs font-semibold text-[#5C4959]">
              <span>Default Welcome / Fallback Auto-Reply</span>
              <textarea
                rows={3}
                value={agent.greeting}
                onChange={(e) => setAgent((a) => ({ ...a, greeting: e.target.value }))}
                className="w-full rounded-xl border border-[#E2D0D8] p-3 text-sm text-[#1F1221] focus:border-[#B81D5E] focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5 text-xs font-semibold text-[#5C4959]">
              <span>AI Assistant Instructions</span>
              <textarea
                rows={4}
                value={agent.systemPrompt}
                onChange={(e) => setAgent((a) => ({ ...a, systemPrompt: e.target.value }))}
                className="w-full rounded-xl border border-[#E2D0D8] p-3 text-sm text-[#1F1221] focus:border-[#B81D5E] focus:outline-none"
              />
            </label>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => void saveAgentSettings()}
                className="inline-flex items-center gap-2 rounded-xl bg-[#B81D5E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#99154C]"
              >
                <Save className="h-4 w-4" />
                <span>Save Settings</span>
              </button>
              {agentSaved && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D9488]">
                  <CheckCircle2 className="h-4 w-4" /> Saved
                </span>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
