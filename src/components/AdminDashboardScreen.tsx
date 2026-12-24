import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Users,
  MapPin,
  Mail,
  Phone,
  Bot,
  Send,
  Sparkles,
  ExternalLink,
  MessageCircle,
  Save,
  CheckCircle2,
  RefreshCw,
  Trash2,
  Image as ImageIcon,
} from 'lucide-react';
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
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  AIAgentSettings,
  DEFAULT_AI_AGENT_SETTINGS,
  LiveLocationRecord,
  UserMediaRecord,
  UserPrivateInfo,
  UserProfile,
} from '../types';
import { formatShortTime } from '../utils/chatUtils';

interface AdminPhotoRow {
  id: string;
  collectionName: 'userMedia' | 'garments';
  title: string;
  ownerLabel: string;
  category: string;
  mediaUrl: string;
  mediaType: 'image' | 'video';
  createdAtMs: number;
}

interface CustomerDirectoryRow {
  profile: UserProfile;
  privateInfo: UserPrivateInfo | null;
  location: LiveLocationRecord | null;
}

interface AdminConvRow {
  id: string;
  type: 'direct' | 'broadcast';
  title: string;
  lastMessage: string;
  updatedAtMs: number;
}

interface AdminMsgRow {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  createdAtMs: number;
}

interface AdminDashboardScreenProps {
  uid: string;
  displayName: string;
  isAdmin: boolean;
}

export const AdminDashboardScreen: React.FC<AdminDashboardScreenProps> = ({
  uid,
  displayName,
  isAdmin,
}) => {
  const [tab, setTab] = useState<'customers' | 'media' | 'inbox' | 'agent'>('customers');
  const [customers, setCustomers] = useState<CustomerDirectoryRow[]>([]);
  const [loadingCustomers, setLoadingCustomers] = useState(true);
  const [mediaRows, setMediaRows] = useState<AdminPhotoRow[]>([]);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [deletingKey, setDeletingKey] = useState<string | null>(null);
  const [runningAutoClean, setRunningAutoClean] = useState(false);
  const [conversations, setConversations] = useState<AdminConvRow[]>([]);
  const [activeConvId, setActiveConvId] = useState<string>('');
  const [messages, setMessages] = useState<AdminMsgRow[]>([]);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const [draftingAI, setDraftingAI] = useState(false);
  const [lastAISource, setLastAISource] = useState<string | null>(null);

  const [agent, setAgent] = useState<AIAgentSettings>(DEFAULT_AI_AGENT_SETTINGS);
  const [savingAgent, setSavingAgent] = useState(false);
  const [agentSaved, setAgentSaved] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadCustomers = async () => {
    if (!isAdmin) return;
    setLoadingCustomers(true);
    try {
      // Real-time listeners feed profiles + locations below; refresh button re-pulls private info
      const rows = await Promise.all(
        customers.map(async (c) => {
          try {
            const snap = await getDoc(doc(db, 'users', c.profile.uid, 'private', 'info'));
            return {
              ...c,
              privateInfo: snap.exists() ? (snap.data() as UserPrivateInfo) : null,
            };
          } catch {
            return c;
          }
        }),
      );
      if (rows.length > 0) setCustomers(rows);
    } finally {
      setLoadingCustomers(false);
    }
  };

  // Load AI Agent settings
  useEffect(() => {
    if (!isAdmin) return;
    getDoc(doc(db, 'settings', 'aiAgent'))
      .then((snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<AIAgentSettings>;
          setAgent({
            enabled: data.enabled !== false,
            mode:
              data.mode === 'auto' || data.mode === 'manual' || data.mode === 'hybrid'
                ? data.mode
                : 'hybrid',
            greeting: String(data.greeting || DEFAULT_AI_AGENT_SETTINGS.greeting),
            systemPrompt: String(data.systemPrompt || DEFAULT_AI_AGENT_SETTINGS.systemPrompt),
            autoDeleteDays: typeof data.autoDeleteDays === 'number' ? data.autoDeleteDays : 0,
          });
        }
      })
      .catch(() => {});
  }, [isAdmin]);

  // Listen to all uploaded photos/videos (userMedia + garments) for Firebase management & deletion
  useEffect(() => {
    if (!isAdmin) return;
    let userUploads: AdminPhotoRow[] = [];
    let garmentPhotos: AdminPhotoRow[] = [];
    const emit = () => {
      setMediaRows(
        [...userUploads, ...garmentPhotos].sort((a, b) => b.createdAtMs - a.createdAtMs),
      );
    };

    const uMedia = onSnapshot(
      collection(db, 'userMedia'),
      (snap) => {
        userUploads = snap.docs.map((d) => {
          const data = d.data() as Partial<UserMediaRecord> & { createdAt?: { toMillis?: () => number } };
          return {
            id: d.id,
            collectionName: 'userMedia',
            title: String(data.title || 'Customer Upload'),
            ownerLabel: String(data.ownerName || 'Customer'),
            category: String(data.category || 'Blouses'),
            mediaUrl: String(data.mediaUrl || ''),
            mediaType: data.mediaType === 'video' ? 'video' : 'image',
            createdAtMs: data.createdAt?.toMillis?.() ?? 0,
          };
        });
        emit();
      },
      () => {},
    );

    const uGarments = onSnapshot(
      collection(db, 'garments'),
      (snap) => {
        garmentPhotos = snap.docs
          .filter((d) => d.id !== 'healthcheck_nonexistent')
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              collectionName: 'garments',
              title: String(data.title || 'Catalog Item'),
              ownerLabel: String(data.brand || 'Shravani Catalog'),
              category: String(data.category || 'Blouses'),
              mediaUrl: String(data.mediaUrl || ''),
              mediaType: data.mediaType === 'video' ? 'video' : 'image',
              createdAtMs: data.createdAt?.toMillis?.() ?? 0,
            };
          });
        emit();
      },
      () => {},
    );

    return () => {
      uMedia();
      uGarments();
    };
  }, [isAdmin]);

  // Listen to all users, their private contact details, and live locations
  useEffect(() => {
    if (!isAdmin) return;
    let profilesList: UserProfile[] = [];
    let locationsMap = new Map<string, LiveLocationRecord>();
    const privateCache = new Map<string, UserPrivateInfo | null>();

    const rebuild = async () => {
      const next: CustomerDirectoryRow[] = [];
      for (const p of profilesList) {
        if (!privateCache.has(p.uid)) {
          try {
            const pSnap = await getDoc(doc(db, 'users', p.uid, 'private', 'info'));
            privateCache.set(p.uid, pSnap.exists() ? (pSnap.data() as UserPrivateInfo) : null);
          } catch {
            privateCache.set(p.uid, null);
          }
        }
        next.push({
          profile: p,
          privateInfo: privateCache.get(p.uid) ?? null,
          location: locationsMap.get(p.uid) ?? null,
        });
      }
      setCustomers(next);
      setLoadingCustomers(false);
    };

    const uUsers = onSnapshot(
      collection(db, 'users'),
      (snap) => {
        profilesList = snap.docs.map((d) => {
          const data = d.data();
          return {
            uid: String(data.uid || d.id),
            displayName: String(data.displayName || 'Customer'),
            photoURL: String(data.photoURL || ''),
            role: data.role === 'tailor' ? 'tailor' : 'customer',
            bio: String(data.bio || ''),
            discoverable: data.discoverable !== false,
          };
        });
        void rebuild();
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'users');
        setLoadingCustomers(false);
      },
    );

    const uLocs = onSnapshot(
      collection(db, 'locations'),
      (snap) => {
        locationsMap = new Map();
        snap.docs.forEach((d) => {
          const data = d.data();
          locationsMap.set(d.id, {
            uid: String(data.uid || d.id),
            displayName: String(data.displayName || 'Customer'),
            lat: Number(data.lat || 0),
            lng: Number(data.lng || 0),
            accuracy: Number(data.accuracy || 0),
            isSharing: Boolean(data.isSharing),
            updatedAtMs: data.updatedAt?.toMillis?.() ?? 0,
          });
        });
        void rebuild();
      },
      () => {},
    );

    return () => {
      uUsers();
      uLocs();
    };
  }, [isAdmin]);

  // Listen to all conversations for the Admin Reply Inbox
  useEffect(() => {
    if (!isAdmin) return;
    const unsub = onSnapshot(
      collection(db, 'conversations'),
      (snap) => {
        const list: AdminConvRow[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              type: data.type === 'broadcast' ? ('broadcast' as const) : ('direct' as const),
              title: String(data.title || 'Conversation'),
              lastMessage: String(data.lastMessage || ''),
              updatedAtMs: data.updatedAt?.toMillis?.() ?? 0,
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
    return unsub;
  }, [isAdmin, activeConvId]);

  // Listen to messages of active admin conversation
  useEffect(() => {
    if (!isAdmin || !activeConvId) {
      setMessages([]);
      return;
    }
    const q = query(
      collection(db, 'conversations', activeConvId, 'messages'),
      orderBy('createdAt', 'asc'),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setMessages(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              senderId: String(data.senderId || ''),
              senderName: String(data.senderName || 'Customer'),
              text: String(data.text || ''),
              createdAtMs: data.createdAt?.toMillis?.() ?? Date.now(),
            };
          }),
        );
      },
      () => {},
    );
    return unsub;
  }, [isAdmin, activeConvId]);

  const sendAdminReply = async (textToSend: string, asAI = false) => {
    if (!activeConvId || !textToSend.trim()) return;
    setSending(true);
    setStatusMsg(null);
    try {
      await addDoc(collection(db, 'conversations', activeConvId, 'messages'), {
        senderId: uid,
        senderName: asAI ? 'Shravani Auto-Reply' : displayName.slice(0, 80),
        type: 'text',
        text: textToSend.trim().slice(0, 1500),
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
        lastMessage: textToSend.trim().slice(0, 120),
        lastSenderId: uid,
        updatedAt: serverTimestamp(),
      });
      setReplyText('');
      setStatusMsg(asAI ? 'AI auto-reply sent to customer.' : 'Manual reply sent to customer.');
    } catch (err) {
      setStatusMsg(handleFirestoreError(err, OperationType.CREATE, `conversations/${activeConvId}/messages`));
    } finally {
      setSending(false);
    }
  };

  const deletePhotoEverywhere = async (row: AdminPhotoRow) => {
    const key = `${row.collectionName}:${row.id}`;
    setDeletingKey(key);
    setStatusMsg(null);
    try {
      await deleteDoc(doc(db, row.collectionName, row.id));
      if (row.mediaUrl.startsWith('/uploads/')) {
        const filename = row.mediaUrl.split('/').pop();
        if (filename) {
          await fetch(`/api/upload/${encodeURIComponent(filename)}`, {
            method: 'DELETE',
          }).catch(() => {});
        }
      }
      setConfirmDeleteKey(null);
      setStatusMsg(`Deleted "${row.title}" from Firebase and server storage.`);
    } catch (err) {
      setStatusMsg(handleFirestoreError(err, OperationType.DELETE, `${row.collectionName}/${row.id}`));
    } finally {
      setDeletingKey(null);
    }
  };

  const runAutoDeleteOlderPhotos = async (daysOverride?: number) => {
    const days = typeof daysOverride === 'number' ? daysOverride : agent.autoDeleteDays ?? 0;
    if (days <= 0) {
      setStatusMsg('Choose an auto-delete window (7, 30, or 90 days) first.');
      return;
    }
    const cutoff = Date.now() - days * 86_400_000;
    const expired = mediaRows.filter(
      (r) => r.collectionName === 'userMedia' && r.createdAtMs > 0 && r.createdAtMs < cutoff,
    );
    if (expired.length === 0) {
      setStatusMsg(`No customer photos older than ${days} days found.`);
      return;
    }
    setRunningAutoClean(true);
    try {
      for (const row of expired) {
        await deleteDoc(doc(db, row.collectionName, row.id));
        if (row.mediaUrl.startsWith('/uploads/')) {
          const filename = row.mediaUrl.split('/').pop();
          if (filename) {
            await fetch(`/api/upload/${encodeURIComponent(filename)}`, {
              method: 'DELETE',
            }).catch(() => {});
          }
        }
      }
      setStatusMsg(`Auto-deleted ${expired.length} photo(s) older than ${days} days from Firebase.`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Auto-delete failed.');
    } finally {
      setRunningAutoClean(false);
    }
  };

  const generateAIReply = async (autoSend = false) => {
    const lastCustomerMsg = [...messages].reverse().find((m) => m.senderId !== uid);
    const seedText = lastCustomerMsg?.text || 'Hello, I would like to inquire about custom tailoring.';
    const customerName = lastCustomerMsg?.senderName || 'Customer';

    setDraftingAI(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/ai/auto-reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: seedText,
          customerName,
          systemPrompt: agent.systemPrompt,
        }),
      });
      const data = (await res.json()) as {
        reply?: string;
        source?: string;
        failoverUsed?: boolean;
      };
      const reply = data.reply || agent.greeting;
      const sourceLabel =
        data.source === 'gemini'
          ? 'Gemini AI'
          : data.source === 'chatgpt'
            ? 'ChatGPT'
            : 'Saved Greeting';
      setLastAISource(data.failoverUsed ? `${sourceLabel} (auto-balanced)` : sourceLabel);
      if (autoSend) {
        await sendAdminReply(reply, true);
        setStatusMsg(`Sent via ${sourceLabel}${data.failoverUsed ? ' (automatic failover)' : ''}.`);
      } else {
        setReplyText(reply);
      }
    } catch {
      setLastAISource('Saved Greeting');
      if (autoSend) {
        await sendAdminReply(agent.greeting, true);
      } else {
        setReplyText(agent.greeting);
      }
    } finally {
      setDraftingAI(false);
    }
  };

  const saveAgentSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAgent(true);
    setAgentSaved(false);
    try {
      await setDoc(doc(db, 'settings', 'aiAgent'), {
        enabled: agent.enabled,
        mode: agent.mode,
        greeting: agent.greeting.trim().slice(0, 300),
        systemPrompt: agent.systemPrompt.trim().slice(0, 1200),
        autoDeleteDays: Number(agent.autoDeleteDays || 0),
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
      setAgentSaved(true);
    } catch (err) {
      setStatusMsg(handleFirestoreError(err, OperationType.WRITE, 'settings/aiAgent'));
    } finally {
      setSavingAgent(false);
    }
  };

  if (!isAdmin) {
    return (
      <div className="rounded-3xl border border-danger/30 bg-surface p-10 text-center">
        <ShieldCheck className="mx-auto h-10 w-10 text-danger" />
        <h2 className="mt-3 font-serif text-2xl font-bold text-ink">Owner Access Only</h2>
        <p className="mt-2 text-sm text-ink-secondary">
          This admin dashboard is restricted exclusively to the Shravani Ladies Tailor owner account.
        </p>
      </div>
    );
  }

  const liveCount = customers.filter((c) => c.location?.isSharing).length;

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-semibold tracking-widest text-gold uppercase">
            <ShieldCheck className="h-3.5 w-3.5" />
            Owner Admin Dashboard
          </p>
          <h1 className="mt-1 font-serif text-3xl font-bold text-ink md:text-4xl">
            Customers, Live Locations &amp; Reply Center
          </h1>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'customers' as const, label: `Customers (${customers.length})`, icon: Users },
            { id: 'media' as const, label: `Photos (${mediaRows.length})`, icon: ImageIcon },
            { id: 'inbox' as const, label: `Replies (${conversations.length})`, icon: MessageCircle },
            { id: 'agent' as const, label: 'AI Auto-Reply', icon: Bot },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                  tab === item.id
                    ? 'bg-brand text-white shadow-sm'
                    : 'border border-border bg-surface text-ink hover:border-brand'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-sm">
          <p className="text-xs font-semibold text-ink-muted">Registered Customers</p>
          <p className="mt-1 font-serif text-3xl font-bold text-ink tabular-nums">{customers.length}</p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-sm">
          <p className="text-xs font-semibold text-ink-muted">Sharing Live Location</p>
          <p className="mt-1 font-serif text-3xl font-bold text-teal tabular-nums">{liveCount}</p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-sm">
          <p className="text-xs font-semibold text-ink-muted">AI Auto-Reply Mode</p>
          <p className="mt-1 font-serif text-2xl font-bold text-brand capitalize">
            {agent.enabled ? `${agent.mode} (On)` : 'Paused'}
          </p>
        </div>
      </div>

      {tab === 'customers' && (
        <div className="rounded-3xl border border-border bg-surface p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-serif text-xl font-bold text-ink">Customer Directory</h2>
            <button
              type="button"
              onClick={loadCustomers}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-ink hover:border-brand"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingCustomers ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="border-b border-border text-[11px] font-bold tracking-wide text-ink-muted uppercase">
                <tr>
                  <th className="py-3 pr-4">Name</th>
                  <th className="py-3 pr-4">Phone Number</th>
                  <th className="py-3 pr-4">Email Address</th>
                  <th className="py-3 pr-4">Live Location</th>
                  <th className="py-3">Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {customers.map(({ profile, privateInfo, location }) => (
                  <tr key={profile.uid} className="hover:bg-surface-muted/50">
                    <td className="py-3.5 pr-4 font-semibold text-ink">{profile.displayName}</td>
                    <td className="py-3.5 pr-4 text-ink-secondary tabular-nums">
                      {privateInfo?.phone ? (
                        <a
                          href={`tel:${privateInfo.phone}`}
                          className="inline-flex items-center gap-1 text-teal hover:underline"
                        >
                          <Phone className="h-3 w-3" /> {privateInfo.phone}
                        </a>
                      ) : (
                        <span className="text-ink-muted">Not provided</span>
                      )}
                    </td>
                    <td className="py-3.5 pr-4 text-ink-secondary">
                      {privateInfo?.email ? (
                        <span className="inline-flex items-center gap-1">
                          <Mail className="h-3 w-3 text-brand" /> {privateInfo.email}
                        </span>
                      ) : (
                        <span className="text-ink-muted">Hidden / pending</span>
                      )}
                    </td>
                    <td className="py-3.5 pr-4">
                      {location?.isSharing ? (
                        <a
                          href={`https://www.google.com/maps?q=${location.lat},${location.lng}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-teal hover:underline tabular-nums"
                        >
                          <MapPin className="h-3.5 w-3.5" />
                          <span>
                            {location.lat.toFixed(4)}, {location.lng.toFixed(4)}
                          </span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <span className="text-ink-muted">Not sharing</span>
                      )}
                    </td>
                    <td className="py-3.5 font-semibold text-ink-muted capitalize">
                      {profile.role}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'media' && (
        <div className="space-y-4 rounded-3xl border border-border bg-surface p-5 shadow-sm">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="font-serif text-xl font-bold text-ink">Photos &amp; Uploaded Media</h2>
              <p className="text-xs text-ink-muted">
                Deleting a photo here immediately removes it from Firebase and the server.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={agent.autoDeleteDays ?? 0}
                onChange={(e) => setAgent((a) => ({ ...a, autoDeleteDays: Number(e.target.value) }))}
                aria-label="Auto-delete older photos window"
                className="rounded-xl border border-border bg-surface-elevated px-3 py-1.5 text-xs font-semibold text-ink focus:border-brand focus:outline-none"
              >
                <option value={0}>Auto-delete: Off</option>
                <option value={7}>Auto-delete &gt; 7 days</option>
                <option value={30}>Auto-delete &gt; 30 days</option>
                <option value={90}>Auto-delete &gt; 90 days</option>
              </select>
              <button
                type="button"
                disabled={runningAutoClean}
                onClick={() => void runAutoDeleteOlderPhotos()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-hover disabled:opacity-60"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{runningAutoClean ? 'Cleaning…' : 'Run Auto-Delete'}</span>
              </button>
            </div>
          </div>

          {statusMsg && (
            <p className="rounded-xl bg-teal/10 px-3.5 py-2 text-xs font-semibold text-teal">
              {statusMsg}
            </p>
          )}

          {mediaRows.length === 0 ? (
            <div className="rounded-2xl border border-border bg-surface-elevated p-10 text-center text-sm text-ink-muted">
              No uploaded photos or catalog items found in Firebase yet.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {mediaRows.map((row) => {
                const key = `${row.collectionName}:${row.id}`;
                const confirming = confirmDeleteKey === key;
                const busy = deletingKey === key;
                return (
                  <div
                    key={key}
                    className="overflow-hidden rounded-2xl border border-border bg-surface-elevated shadow-sm"
                  >
                    <div className="aspect-[4/3] w-full overflow-hidden bg-surface-muted">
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
                        <p className="truncate text-sm font-bold text-ink">{row.title}</p>
                        <p className="truncate text-[11px] text-ink-muted">
                          {row.category} · {row.ownerLabel} ·{' '}
                          {row.collectionName === 'garments' ? 'Catalog' : 'Upload'}
                        </p>
                      </div>
                      {confirming ? (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void deletePhotoEverywhere(row)}
                            className="flex-1 rounded-lg bg-danger px-2.5 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60"
                          >
                            {busy ? 'Deleting…' : 'Confirm Delete'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteKey(null)}
                            className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold text-ink-secondary"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteKey(key)}
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-danger/30 bg-danger/10 px-3 py-1.5 text-xs font-semibold text-danger hover:bg-danger/20"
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
        <div className="grid h-[540px] overflow-hidden rounded-3xl border border-border bg-surface shadow-sm lg:grid-cols-12">
          <div className="overflow-y-auto border-r border-border lg:col-span-4">
            <p className="border-b border-border p-4 font-serif text-base font-bold text-ink">
              All Conversations
            </p>
            <div className="divide-y divide-border">
              {conversations.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setActiveConvId(c.id)}
                  className={`block w-full p-3.5 text-left transition ${
                    activeConvId === c.id ? 'bg-brand-soft/60' : 'hover:bg-surface-muted'
                  }`}
                >
                  <p className="truncate text-sm font-bold text-ink">{c.title}</p>
                  <p className="truncate text-xs text-ink-muted">{c.lastMessage || 'No messages yet'}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col lg:col-span-8">
            <div className="chat-wallpaper flex-1 space-y-2.5 overflow-y-auto p-4">
              {messages.map((m) => {
                const mine = m.senderId === uid;
                return (
                  <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                    <div
                      className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm shadow-sm ${
                        mine ? 'bg-brand text-white' : 'border border-border bg-surface text-ink'
                      }`}
                    >
                      <p className={`text-[10px] font-bold ${mine ? 'text-white/80' : 'text-brand'}`}>
                        {m.senderName} · {formatShortTime(m.createdAtMs)}
                      </p>
                      <p className="mt-0.5 whitespace-pre-wrap">{m.text}</p>
                    </div>
                  </div>
                );
              })}
            </div>

            {statusMsg && (
              <p className="border-t border-border bg-teal/10 px-4 py-1.5 text-xs font-semibold text-teal">
                {statusMsg}
              </p>
            )}

            <div className="space-y-2 border-t border-border bg-surface p-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={draftingAI || sending}
                  onClick={() => generateAIReply(false)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-brand bg-brand-soft px-3 py-1.5 text-xs font-semibold text-brand hover:opacity-90"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{draftingAI ? 'Drafting…' : 'Draft AI Reply'}</span>
                </button>
                <button
                  type="button"
                  disabled={draftingAI || sending}
                  onClick={() => generateAIReply(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95"
                >
                  <Bot className="h-3.5 w-3.5" />
                  <span>Send AI Auto-Reply Now</span>
                </button>
                {lastAISource && (
                  <span className="text-[11px] font-medium text-ink-muted">
                    Last reply: {lastAISource}
                  </span>
                )}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendAdminReply(replyText, false);
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Type your manual reply directly to this customer…"
                  className="min-w-0 flex-1 rounded-xl border border-border bg-surface-elevated px-3.5 py-2 text-sm text-ink focus:border-brand focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || !replyText.trim()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  <span>Send</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {tab === 'agent' && (
        <form
          onSubmit={saveAgentSettings}
          className="max-w-2xl space-y-5 rounded-3xl border border-border bg-surface p-6 shadow-sm"
        >
          <div>
            <h2 className="font-serif text-xl font-bold text-ink">AI Auto-Reply Agent Settings</h2>
            <p className="mt-1 text-xs text-ink-muted">
              Replies automatically balance between <strong>Gemini AI</strong> and{' '}
              <strong>ChatGPT</strong> — whenever one hits a limit, traffic switches smoothly to the
              other. Prices and rates are never quoted for any design or alteration.
            </p>
          </div>

          <label className="flex items-center gap-3 text-sm font-semibold text-ink">
            <input
              type="checkbox"
              checked={agent.enabled}
              onChange={(e) => setAgent({ ...agent, enabled: e.target.checked })}
              className="h-4 w-4 accent-brand"
            />
            <span>Enable AI Auto-Reply Agent</span>
          </label>

          <label className="block space-y-1 text-xs font-semibold text-ink-secondary">
            <span>Reply Mode</span>
            <select
              value={agent.mode}
              onChange={(e) => setAgent({ ...agent, mode: e.target.value as AIAgentSettings['mode'] })}
              className="w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
            >
              <option value="hybrid">Hybrid (Auto-reply first, manual follow-up anytime)</option>
              <option value="auto">Full Auto-Reply (Instant AI responses)</option>
              <option value="manual">Manual Only (Owner replies personally)</option>
            </select>
          </label>

          <label className="block space-y-1 text-xs font-semibold text-ink-secondary">
            <span>Instant Welcome / Fallback Auto-Reply</span>
            <textarea
              rows={3}
              value={agent.greeting}
              onChange={(e) => setAgent({ ...agent, greeting: e.target.value })}
              className="w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
            />
          </label>

          <label className="block space-y-1 text-xs font-semibold text-ink-secondary">
            <span>Extra AI Guidance for Replies</span>
            <textarea
              rows={4}
              value={agent.systemPrompt}
              onChange={(e) => setAgent({ ...agent, systemPrompt: e.target.value })}
              className="w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
            />
          </label>

          {agentSaved && (
            <p className="flex items-center gap-1.5 rounded-xl bg-teal/10 px-3 py-2 text-xs font-semibold text-teal">
              <CheckCircle2 className="h-4 w-4" /> AI Auto-Reply settings saved to database.
            </p>
          )}

          <button
            type="submit"
            disabled={savingAgent}
            className="inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            <span>{savingAgent ? 'Saving…' : 'Save Agent Settings'}</span>
          </button>
        </form>
      )}
    </div>
  );
};
