import React, { useEffect, useRef, useState } from 'react';
import {
  Send,
  Paperclip,
  MapPin,
  Mic,
  Square,
  Users,
  Megaphone,
  Reply,
  X,
  ArrowLeft,
  Check,
  CheckCheck,
  Bot,
  Sparkles,
} from 'lucide-react';
import {
  collection,
  doc,
  addDoc,
  setDoc,
  updateDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  writeBatch,
  serverTimestamp,
  getDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { makeDirectConversationId, formatShortTime } from '../utils/chatUtils';
import { OnlinePeer, TypingEvent } from '../hooks/useRealtimeWS';
import { AIAgentSettings, DEFAULT_AI_AGENT_SETTINGS, UserProfile } from '../types';

interface ConversationRow {
  id: string;
  type: 'direct' | 'broadcast';
  title: string;
  participantA: string;
  participantB: string;
  lastMessage: string;
  updatedAtMs: number;
}

interface MessageRow {
  id: string;
  senderId: string;
  senderName: string;
  type: 'text' | 'image' | 'video' | 'audio' | 'location';
  text: string;
  mediaUrl: string;
  lat: number;
  lng: number;
  locationLabel: string;
  replyToId: string;
  replyToText: string;
  reaction: string;
  status: 'sent' | 'delivered' | 'read';
  createdAtMs: number;
}

interface AutoReplyBubble {
  id: string;
  text: string;
  createdAtMs: number;
}

interface ChatScreenProps {
  uid?: string;
  displayName: string;
  isAdmin: boolean;
  onlinePeers: OnlinePeer[];
  typingByConv: Record<string, TypingEvent>;
  onSendTyping: (convId: string, isTyping: boolean) => void;
  onSendChatPing: (convId: string, preview: string) => void;
  draftTopic?: string | null;
  onClearDraftTopic?: () => void;
  onRequireAuth: () => void;
}

export const ChatScreen: React.FC<ChatScreenProps> = ({
  uid,
  displayName,
  isAdmin,
  onlinePeers,
  typingByConv,
  onSendTyping,
  onSendChatPing,
  draftTopic,
  onClearDraftTopic,
  onRequireAuth,
}) => {
  const [conversations, setConversations] = useState<ConversationRow[]>([]);
  const [directoryUsers, setDirectoryUsers] = useState<UserProfile[]>([]);
  const [activeConvId, setActiveConvId] = useState<string>('official_broadcast');
  const [mobileShowThread, setMobileShowThread] = useState(false);
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [inputText, setInputText] = useState('');
  const [replyTo, setReplyTo] = useState<MessageRow | null>(null);
  const [showContactsPanel, setShowContactsPanel] = useState(false);
  const [aiSettings, setAiSettings] = useState<AIAgentSettings>(DEFAULT_AI_AGENT_SETTINGS);
  const [autoReplyEnabled, setAutoReplyEnabled] = useState(true);
  const [autoRepliesByConv, setAutoRepliesByConv] = useState<Record<string, AutoReplyBubble[]>>({});
  const [loadingAutoReply, setLoadingAutoReply] = useState(false);
  const [recording, setRecording] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const fileRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (draftTopic) {
      setInputText(draftTopic);
      onClearDraftTopic?.();
    }
  }, [draftTopic, onClearDraftTopic]);

  // Listen to conversations the user can access
  useEffect(() => {
    if (!uid) {
      setConversations([]);
      return;
    }
    const qBroadcast = query(collection(db, 'conversations'), where('type', '==', 'broadcast'));
    const qDirectA = query(collection(db, 'conversations'), where('participantA', '==', uid));
    const qDirectB = query(collection(db, 'conversations'), where('participantB', '==', uid));

    const map = new Map<string, ConversationRow>();
    const emit = () => {
      const list = Array.from(map.values()).sort((a, b) => {
        if (a.type === 'broadcast' && b.type !== 'broadcast') return -1;
        if (b.type === 'broadcast' && a.type !== 'broadcast') return 1;
        return b.updatedAtMs - a.updatedAtMs;
      });
      setConversations(list);
    };

    const ingest = (snap: { docs: Array<{ id: string; data: () => Record<string, unknown> }> }) => {
      for (const d of snap.docs) {
        const data = d.data();
        const ts = data.updatedAt as { toMillis?: () => number } | undefined;
        map.set(d.id, {
          id: d.id,
          type: data.type === 'broadcast' ? 'broadcast' : 'direct',
          title: String(data.title || 'Chat'),
          participantA: String(data.participantA || ''),
          participantB: String(data.participantB || ''),
          lastMessage: String(data.lastMessage || ''),
          updatedAtMs: ts?.toMillis?.() ?? 0,
        });
      }
      emit();
    };

    const u1 = onSnapshot(qBroadcast, ingest, () => {});
    const u2 = onSnapshot(qDirectA, ingest, () => {});
    const u3 = onSnapshot(qDirectB, ingest, () => {});

    return () => {
      u1();
      u2();
      u3();
    };
  }, [uid]);

  // Load discoverable directory members
  useEffect(() => {
    if (!uid) {
      setDirectoryUsers([]);
      return;
    }
    const q = query(collection(db, 'users'), where('discoverable', '==', true));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const rows = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              uid: String(data.uid || d.id),
              displayName: String(data.displayName || 'Customer'),
              photoURL: String(data.photoURL || ''),
              role: data.role === 'tailor' ? ('tailor' as const) : ('customer' as const),
              bio: String(data.bio || ''),
              discoverable: Boolean(data.discoverable),
            };
          })
          .filter((u) => u.uid !== uid);
        setDirectoryUsers(rows);
      },
      () => {},
    );
    return unsub;
  }, [uid]);

  // Subscribe to AI auto-reply settings configured by admin
  useEffect(() => {
    if (!uid) return;
    const unsub = onSnapshot(
      doc(db, 'settings', 'aiAgent'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<AIAgentSettings>;
          setAiSettings({
            enabled: data.enabled !== false,
            mode:
              data.mode === 'auto' || data.mode === 'manual' || data.mode === 'hybrid'
                ? data.mode
                : DEFAULT_AI_AGENT_SETTINGS.mode,
            greeting: String(data.greeting || DEFAULT_AI_AGENT_SETTINGS.greeting),
            systemPrompt: String(data.systemPrompt || DEFAULT_AI_AGENT_SETTINGS.systemPrompt),
          });
        }
      },
      () => {},
    );
    return unsub;
  }, [uid]);

  // Listen to active conversation messages
  useEffect(() => {
    if (!uid || !activeConvId) {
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
        const rows: MessageRow[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            senderId: String(data.senderId || ''),
            senderName: String(data.senderName || 'Guest'),
            type: (data.type as MessageRow['type']) || 'text',
            text: String(data.text || ''),
            mediaUrl: String(data.mediaUrl || ''),
            lat: Number(data.lat || 0),
            lng: Number(data.lng || 0),
            locationLabel: String(data.locationLabel || ''),
            replyToId: String(data.replyToId || ''),
            replyToText: String(data.replyToText || ''),
            reaction: String(data.reaction || ''),
            status: (data.status as MessageRow['status']) || 'sent',
            createdAtMs: data.createdAt?.toMillis?.() ?? Date.now(),
          };
        });
        setMessages(rows);
        setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
      },
      () => {
        setMessages([]);
      },
    );
    return unsub;
  }, [uid, activeConvId]);

  const startDirectChat = async (peer: UserProfile) => {
    if (!uid) {
      onRequireAuth();
      return;
    }
    setChatError(null);
    const convId = makeDirectConversationId(uid, peer.uid);
    try {
      const convRef = doc(db, 'conversations', convId);
      const snap = await getDoc(convRef);
      if (!snap.exists()) {
        const [a, b] = [uid, peer.uid].sort();
        const batch = writeBatch(db);
        batch.set(convRef, {
          type: 'direct',
          title: `${displayName} & ${peer.displayName}`.slice(0, 100),
          ownerId: uid,
          participantA: a,
          participantB: b,
          lastMessage: 'Started a direct conversation',
          lastSenderId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'conversations', convId, 'members', uid), {
          uid,
          displayName: displayName.slice(0, 80),
          role: 'owner',
          joinedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'conversations', convId, 'members', peer.uid), {
          uid: peer.uid,
          displayName: peer.displayName.slice(0, 80),
          role: 'member',
          joinedAt: serverTimestamp(),
        });
        await batch.commit();
      }
      setActiveConvId(convId);
      setMobileShowThread(true);
      setShowContactsPanel(false);
    } catch (err) {
      setChatError(handleFirestoreError(err, OperationType.WRITE, `conversations/${convId}`));
    }
  };

  const triggerAutoReply = async (customerText: string, convId: string, postAsAdmin = false) => {
    if (!uid) return;
    setLoadingAutoReply(true);
    try {
      const res = await fetch('/api/ai/auto-reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: displayName,
          message: customerText,
          systemPrompt: aiSettings.systemPrompt,
          greeting: aiSettings.greeting,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { reply?: string };
      const replyText =
        data.reply?.trim() ||
        aiSettings.greeting ||
        DEFAULT_AI_AGENT_SETTINGS.greeting;

      if (postAsAdmin && isAdmin) {
        await addDoc(collection(db, 'conversations', convId, 'messages'), {
          senderId: uid,
          senderName: 'Shravani Auto-Reply',
          type: 'text',
          text: replyText.slice(0, 1500),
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
        await updateDoc(doc(db, 'conversations', convId), {
          lastMessage: replyText.slice(0, 120),
          lastSenderId: uid,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      } else {
        setAutoRepliesByConv((prev) => ({
          ...prev,
          [convId]: [
            ...(prev[convId] || []).slice(-4),
            {
              id: `ai-${Date.now()}`,
              text: replyText,
              createdAtMs: Date.now(),
            },
          ],
        }));
      }
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 80);
    } catch {
      const fallback = aiSettings.greeting || DEFAULT_AI_AGENT_SETTINGS.greeting;
      setAutoRepliesByConv((prev) => ({
        ...prev,
        [convId]: [
          ...(prev[convId] || []).slice(-4),
          {
            id: `ai-${Date.now()}`,
            text: fallback,
            createdAtMs: Date.now(),
          },
        ],
      }));
    } finally {
      setLoadingAutoReply(false);
    }
  };

  const sendMessage = async (
    payload: Partial<MessageRow> & { type: MessageRow['type'] },
  ) => {
    if (!uid) {
      onRequireAuth();
      return;
    }
    setChatError(null);
    const isBroadcast = activeConvId === 'official_broadcast';
    if (isBroadcast && !isAdmin) {
      setChatError('Only boutique tailors can post announcements to the Official Channel.');
      return;
    }
    try {
      await addDoc(collection(db, 'conversations', activeConvId, 'messages'), {
        senderId: uid,
        senderName: displayName.slice(0, 80),
        type: payload.type,
        text: (payload.text || '').slice(0, 1500),
        mediaUrl: (payload.mediaUrl || '').slice(0, 600),
        lat: Number(payload.lat || 0),
        lng: Number(payload.lng || 0),
        locationLabel: (payload.locationLabel || '').slice(0, 160),
        replyToId: replyTo ? replyTo.id.slice(0, 128) : '',
        replyToText: replyTo ? (replyTo.text || replyTo.type).slice(0, 200) : '',
        reaction: '',
        status: 'sent',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const preview =
        payload.type === 'text'
          ? (payload.text || '').slice(0, 120)
          : `Sent a ${payload.type}`;

      const convRef = doc(db, 'conversations', activeConvId);
      const convSnap = await getDoc(convRef);
      if (convSnap.exists()) {
        await updateDoc(convRef, {
          lastMessage: preview,
          lastSenderId: uid,
          updatedAt: serverTimestamp(),
        });
      } else if (isBroadcast && isAdmin) {
        await setDoc(convRef, {
          type: 'broadcast',
          title: 'Shravani Official Updates',
          ownerId: uid,
          participantA: 'broadcast',
          participantB: 'all',
          lastMessage: preview,
          lastSenderId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      onSendChatPing(activeConvId, preview);
      onSendTyping(activeConvId, false);
      setInputText('');
      setReplyTo(null);

      // Show warm instant AI auto-reply helper for direct inquiries when enabled
      if (
        payload.type === 'text' &&
        (payload.text || '').trim().length > 0 &&
        !isBroadcast &&
        autoReplyEnabled &&
        aiSettings.enabled &&
        aiSettings.mode !== 'manual' &&
        !isAdmin
      ) {
        void triggerAutoReply(payload.text || '', activeConvId, false);
      }
    } catch (err) {
      setChatError(handleFirestoreError(err, OperationType.CREATE, `conversations/${activeConvId}/messages`));
    }
  };

  const handleUploadAttachment = async (file: File | null) => {
    if (!file || !uid) return;
    setUploadingMedia(true);
    setChatError(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      const data = (await res.json()) as {
        url?: string;
        mediaType?: 'image' | 'video' | 'audio';
        error?: string;
      };
      if (!res.ok || !data.url) throw new Error(data.error || 'Upload failed.');
      await sendMessage({
        type: data.mediaType === 'video' ? 'video' : data.mediaType === 'audio' ? 'audio' : 'image',
        mediaUrl: data.url,
        text: file.name.slice(0, 80),
      });
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Attachment upload failed.');
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleShareLocationInChat = () => {
    if (!navigator.geolocation) {
      setChatError('Geolocation is not supported in this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        void sendMessage({
          type: 'location',
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          locationLabel: 'Shared Current GPS Location',
          text: `${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`,
        });
      },
      (err) => setChatError(err.message || 'Location permission denied.'),
    );
  };

  const toggleVoiceNote = async () => {
    if (recording) {
      mediaRecorderRef.current?.stop();
      setRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      audioChunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const file = new File([blob], `voice-${Date.now()}.webm`, { type: 'audio/webm' });
        await handleUploadAttachment(file);
      };
      rec.start();
      mediaRecorderRef.current = rec;
      setRecording(true);
    } catch {
      setChatError('Microphone access was declined.');
    }
  };

  const reactToMessage = async (msg: MessageRow, emoji: string) => {
    if (!uid || activeConvId === 'official_broadcast') return;
    try {
      await updateDoc(doc(db, 'conversations', activeConvId, 'messages', msg.id), {
        reaction: msg.reaction === emoji ? '' : emoji,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // ignore non-member reaction error
    }
  };

  if (!uid) {
    return (
      <div className="rounded-3xl border border-border bg-surface p-10 text-center shadow-sm">
        <h2 className="font-serif text-2xl font-bold text-ink">Sign in to Open Live Boutique Chat</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-secondary">
          Message Miss Gangamma and fellow friends one-to-one with photos, videos, voice notes, live location cards, and instant auto-replies.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="mt-5 rounded-xl bg-brand px-6 py-3 text-sm font-semibold text-white hover:bg-brand-hover"
        >
          Sign in or Create Account
        </button>
      </div>
    );
  }

  const activeConv = conversations.find((c) => c.id === activeConvId);
  const typingEvent = typingByConv[activeConvId];
  const isOnline = (peerUid: string) => onlinePeers.some((p) => p.uid === peerUid);

  return (
    <div className="grid h-[calc(100vh-190px)] min-h-[540px] overflow-hidden rounded-3xl border border-border bg-surface shadow-md lg:grid-cols-12">
      {/* Left Sidebar: Threads & Contacts */}
      <aside
        className={`flex flex-col border-r border-border lg:col-span-4 ${
          mobileShowThread ? 'hidden lg:flex' : 'flex'
        }`}
      >
        <div className="flex items-center justify-between border-b border-border p-4">
          <div>
            <h1 className="font-serif text-xl font-bold text-ink">Chats</h1>
            <p className="text-[11px] text-ink-muted">{onlinePeers.length} online now</p>
          </div>
          <button
            type="button"
            onClick={() => setShowContactsPanel((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              showContactsPanel
                ? 'bg-brand text-white'
                : 'border border-border bg-surface-elevated text-ink hover:border-brand'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>Friends</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {showContactsPanel ? (
            <div className="space-y-4 p-4">
              <div>
                <p className="text-xs font-bold tracking-wide text-ink-muted uppercase">
                  Tailors &amp; Friends
                </p>
                <p className="mt-1 text-[11px] text-ink-muted">
                  Start a 1-to-1 chat with Miss Gangamma or other boutique members.
                </p>
                {directoryUsers.length === 0 ? (
                  <p className="mt-3 rounded-xl border border-border bg-surface-elevated p-3 text-xs text-ink-muted">
                    No other members have joined yet. Invite friends to sign in to chat together!
                  </p>
                ) : (
                  <div className="mt-3 space-y-2">
                    {directoryUsers.map((u) => (
                      <button
                        key={u.uid}
                        type="button"
                        onClick={() => startDirectChat(u)}
                        className="flex w-full items-center gap-3 rounded-xl border border-border bg-surface-elevated p-2.5 text-left hover:border-brand"
                      >
                        {u.photoURL ? (
                          <img
                            src={u.photoURL}
                            alt={u.displayName}
                            referrerPolicy="no-referrer"
                            className="h-9 w-9 shrink-0 rounded-full object-cover"
                          />
                        ) : (
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-bold text-brand">
                            {u.displayName.slice(0, 1).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-ink">{u.displayName}</p>
                          <p className="text-[11px] text-ink-muted">
                            {u.role === 'tailor' ? 'Master Tailor' : 'Friend / Customer'} ·{' '}
                            <span className={isOnline(u.uid) ? 'font-semibold text-teal' : ''}>
                              {isOnline(u.uid) ? 'Online now' : 'Tap to chat'}
                            </span>
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {/* Always surface official broadcast channel */}
              <button
                type="button"
                onClick={() => {
                  setActiveConvId('official_broadcast');
                  setMobileShowThread(true);
                }}
                className={`flex w-full items-center gap-3 p-4 text-left transition ${
                  activeConvId === 'official_broadcast' ? 'bg-brand-soft/60' : 'hover:bg-surface-muted'
                }`}
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand text-white">
                  <Megaphone className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-ink">Shravani Official Channel</p>
                  <p className="truncate text-xs text-ink-muted">
                    Announcements, festive slots &amp; new launches
                  </p>
                </div>
              </button>

              {conversations
                .filter((c) => c.id !== 'official_broadcast')
                .map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setActiveConvId(c.id);
                      setMobileShowThread(true);
                    }}
                    className={`flex w-full items-center gap-3 p-4 text-left transition ${
                      activeConvId === c.id ? 'bg-brand-soft/60' : 'hover:bg-surface-muted'
                    }`}
                  >
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-teal/15 text-sm font-bold text-teal">
                      {c.title.slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-ink">{c.title}</p>
                      <p className="truncate text-xs text-ink-muted">{c.lastMessage}</p>
                    </div>
                  </button>
                ))}
            </div>
          )}
        </div>
      </aside>

      {/* Right Pane: Message Stream & Composer */}
      <section
        className={`flex flex-col lg:col-span-8 ${
          mobileShowThread ? 'flex' : 'hidden lg:flex'
        }`}
      >
        {/* Thread Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface px-4 py-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileShowThread(false)}
              aria-label="Back to chats"
              className="rounded-lg p-1.5 text-ink hover:bg-surface-muted lg:hidden"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div>
              <p className="font-serif text-base font-bold text-ink">
                {activeConvId === 'official_broadcast'
                  ? 'Shravani Official Channel'
                  : activeConv?.title || 'Boutique Chat'}
              </p>
              <p className="text-[11px] text-ink-muted">
                {typingEvent && typingEvent.uid !== uid
                  ? `${typingEvent.displayName} is typing…`
                  : activeConvId === 'official_broadcast'
                    ? 'Broadcast channel · Updates from Miss Gangamma'
                    : 'Tailor ↔ Customer & Friends real-time chat'}
              </p>
            </div>
          </div>

          {activeConvId !== 'official_broadcast' && (
            <div className="flex items-center gap-2">
              {isAdmin ? (
                <button
                  type="button"
                  disabled={loadingAutoReply}
                  onClick={() => {
                    const lastMsg = [...messages].reverse().find((m) => m.senderId !== uid)?.text || 'Customer inquiry';
                    void triggerAutoReply(lastMsg, activeConvId, true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-teal/15 px-3 py-1.5 text-xs font-semibold text-teal transition hover:bg-teal/25 disabled:opacity-60"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{loadingAutoReply ? 'Drafting…' : 'Send Auto-Reply'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setAutoReplyEnabled((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    autoReplyEnabled && aiSettings.enabled
                      ? 'border-teal/40 bg-teal/10 text-teal'
                      : 'border-border bg-surface-elevated text-ink-muted'
                  }`}
                >
                  <Bot className="h-3.5 w-3.5" />
                  <span>Auto-Reply {autoReplyEnabled && aiSettings.enabled ? 'On' : 'Off'}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Messages Wallpaper Area */}
        <div className="chat-wallpaper flex-1 space-y-3 overflow-y-auto p-4">
          {messages.length === 0 ? (
            <div className="mx-auto mt-12 max-w-sm rounded-2xl border border-border bg-surface/95 p-5 text-center shadow-sm">
              <p className="font-serif text-base font-bold text-ink">No messages yet</p>
              <p className="mt-1 text-xs text-ink-muted">
                {activeConvId === 'official_broadcast'
                  ? isAdmin
                    ? 'Post your first boutique announcement below.'
                    : 'Tailor announcements and festive openings will appear here.'
                  : 'Send a text, design photo, video, voice note, or location pin.'}
              </p>
            </div>
          ) : (
            messages.map((m) => {
              const mine = m.senderId === uid;
              return (
                <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                  <div
                    className={`group relative max-w-[82%] rounded-2xl px-3.5 py-2.5 shadow-sm sm:max-w-[70%] ${
                      mine
                        ? 'rounded-br-sm bg-brand text-white'
                        : 'rounded-bl-sm border border-border bg-surface text-ink'
                    }`}
                  >
                    {!mine && (
                      <p className="mb-0.5 text-[11px] font-bold text-brand">{m.senderName}</p>
                    )}

                    {m.replyToText && (
                      <div
                        className={`mb-1.5 rounded-lg border-l-2 px-2 py-1 text-[11px] ${
                          mine
                            ? 'border-white/60 bg-white/15 text-white/90'
                            : 'border-brand bg-surface-muted text-ink-secondary'
                        }`}
                      >
                        {m.replyToText}
                      </div>
                    )}

                    {m.type === 'image' && m.mediaUrl && (
                      <img
                        src={m.mediaUrl}
                        alt={m.text || 'Shared photo'}
                        className="mb-1.5 max-h-64 w-full rounded-xl object-cover"
                      />
                    )}
                    {m.type === 'video' && m.mediaUrl && (
                      <video
                        src={m.mediaUrl}
                        controls
                        playsInline
                        className="mb-1.5 max-h-64 w-full rounded-xl"
                      />
                    )}
                    {m.type === 'audio' && m.mediaUrl && (
                      <audio src={m.mediaUrl} controls className="mb-1.5 w-56" />
                    )}
                    {m.type === 'location' && (
                      <a
                        href={`https://www.google.com/maps?q=${m.lat},${m.lng}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`mb-1.5 flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold ${
                          mine ? 'bg-white/20 text-white' : 'bg-teal/10 text-teal'
                        }`}
                      >
                        <MapPin className="h-4 w-4 shrink-0" />
                        <span>{m.locationLabel || 'View Location on Map'}</span>
                      </a>
                    )}

                    {m.text && <p className="text-sm leading-relaxed whitespace-pre-wrap">{m.text}</p>}

                    <div
                      className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${
                        mine ? 'text-white/80' : 'text-ink-muted'
                      }`}
                    >
                      <span className="tabular-nums">{formatShortTime(m.createdAtMs)}</span>
                      {mine &&
                        (m.status === 'read' ? (
                          <CheckCheck className="h-3 w-3" />
                        ) : (
                          <Check className="h-3 w-3" />
                        ))}
                    </div>

                    {m.reaction && (
                      <span className="absolute -bottom-2.5 right-2 rounded-full border border-border bg-surface px-1.5 py-0.5 text-xs shadow-sm">
                        {m.reaction}
                      </span>
                    )}

                    {/* Quick reply / react actions on hover */}
                    <div
                      className={`mt-1 hidden items-center gap-1 group-hover:flex ${
                        mine ? 'justify-end' : 'justify-start'
                      }`}
                    >
                      {['❤️', '👍', '✨'].map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => reactToMessage(m, emoji)}
                          className="rounded px-1 text-xs hover:bg-black/10"
                        >
                          {emoji}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => setReplyTo(m)}
                        aria-label="Reply to message"
                        className="rounded p-1 hover:bg-black/10"
                      >
                        <Reply className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
          {(autoRepliesByConv[activeConvId] || []).map((ar) => (
            <div key={ar.id} className="flex flex-col items-start">
              <div className="max-w-[82%] rounded-2xl rounded-bl-sm border border-teal/30 bg-teal/10 px-3.5 py-2.5 text-ink shadow-sm sm:max-w-[70%]">
                <p className="mb-0.5 inline-flex items-center gap-1 text-[11px] font-bold text-teal">
                  <Bot className="h-3.5 w-3.5" />
                  <span>Shravani Auto-Reply</span>
                </p>
                <p className="text-sm leading-relaxed whitespace-pre-wrap">{ar.text}</p>
                <p className="mt-1 text-right text-[10px] text-ink-muted tabular-nums">
                  {formatShortTime(ar.createdAtMs)}
                </p>
              </div>
            </div>
          ))}
          {loadingAutoReply && (
            <div className="flex items-start">
              <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-sm border border-teal/30 bg-teal/10 px-3.5 py-2 text-xs text-teal">
                <Sparkles className="h-3.5 w-3.5 animate-pulse" />
                <span>Shravani Auto-Reply is typing…</span>
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Reply Bar / Error */}
        {chatError && (
          <p className="border-t border-danger/20 bg-danger/10 px-4 py-2 text-xs text-danger">
            {chatError}
          </p>
        )}
        {replyTo && (
          <div className="flex items-center justify-between border-t border-border bg-surface-muted px-4 py-2 text-xs">
            <span className="truncate text-ink-secondary">
              Replying to <strong>{replyTo.senderName}</strong>: {replyTo.text || replyTo.type}
            </span>
            <button type="button" onClick={() => setReplyTo(null)} aria-label="Cancel reply">
              <X className="h-4 w-4 text-ink-muted" />
            </button>
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!inputText.trim()) return;
            void sendMessage({ type: 'text', text: inputText.trim() });
          }}
          className="flex items-center gap-2 border-t border-border bg-surface p-3"
        >
          <input
            ref={fileRef}
            type="file"
            accept="image/*,video/*"
            className="hidden"
            onChange={(e) => handleUploadAttachment(e.target.files?.[0] || null)}
          />
          <button
            type="button"
            disabled={uploadingMedia}
            onClick={() => fileRef.current?.click()}
            title="Send photo or video"
            aria-label="Attach photo or video"
            className="rounded-xl p-2 text-ink-secondary hover:bg-surface-muted hover:text-brand"
          >
            <Paperclip className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={handleShareLocationInChat}
            title="Send current location"
            aria-label="Send current location"
            className="rounded-xl p-2 text-ink-secondary hover:bg-surface-muted hover:text-teal"
          >
            <MapPin className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={toggleVoiceNote}
            title={recording ? 'Stop recording' : 'Record voice note'}
            aria-label={recording ? 'Stop recording voice note' : 'Record voice note'}
            className={`rounded-xl p-2 ${
              recording ? 'bg-danger text-white' : 'text-ink-secondary hover:bg-surface-muted hover:text-brand'
            }`}
          >
            {recording ? <Square className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
          </button>

          <input
            type="text"
            value={inputText}
            onChange={(e) => {
              setInputText(e.target.value);
              onSendTyping(activeConvId, e.target.value.length > 0);
            }}
            placeholder={
              activeConvId === 'official_broadcast' && !isAdmin
                ? 'Official updates channel (read-only)'
                : 'Type a message…'
            }
            disabled={activeConvId === 'official_broadcast' && !isAdmin}
            className="min-w-0 flex-1 rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none disabled:opacity-60"
          />

          <button
            type="submit"
            disabled={
              !inputText.trim() || (activeConvId === 'official_broadcast' && !isAdmin)
            }
            aria-label="Send message"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand text-white transition hover:bg-brand-hover disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </section>
    </div>
  );
};
