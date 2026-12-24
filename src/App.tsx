import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  addDoc,
  deleteDoc,
  updateDoc,
  query,
  where,
  onSnapshot,
  getDoc,
  serverTimestamp,
} from 'firebase/firestore';
import {
  Home,
  Sparkles,
  MessageCircle,
  Upload,
  MapPin,
  Palette,
  Info,
  Phone,
  User as UserIcon,
  Sun,
  Moon,
  Bell,
  Download,
  WifiOff,
  Menu,
  X,
  AlertTriangle,
  ExternalLink,
  CheckCheck,
  Trash2,
  ShieldCheck,
} from 'lucide-react';
import {
  db,
  initAuth,
  signInWithGoogle,
  signInWithEmail,
  createAccountWithEmail,
  signOutUser,
  checkIsAdmin,
  testFirestoreConnection,
  handleFirestoreError,
  OperationType,
  formatAuthError,
} from './lib/firebase';
import { SEED_CATALOG } from './data/seedCatalog';
import type { CatalogItem } from './utils/catalogSearch';
import type {
  AppNotification,
  ScreenId,
  UserMediaRecord,
  UserPrivateInfo,
  UserProfile,
} from './types';
import { SHOP_INFO } from './types';
import { usePWAInstall, useOnlineStatus } from './hooks/usePWAInstall';
import { useRealtimeWS, ChatPingEvent } from './hooks/useRealtimeWS';
import { AppPreloader } from './components/AppPreloader';
import { LoginScreen } from './components/LoginScreen';
import { HomeScreen } from './components/HomeScreen';
import { CatalogScreen } from './components/CatalogScreen';
import { ChatScreen } from './components/ChatScreen';
import { MediaStudioScreen } from './components/MediaStudioScreen';
import { LiveMapScreen } from './components/LiveMapScreen';
import { AtelierAIScreen } from './components/AtelierAIScreen';
import { AboutScreen } from './components/AboutScreen';
import { ContactScreen } from './components/ContactScreen';
import { ProfileScreen } from './components/ProfileScreen';
import { AdminDashboardScreen } from './components/AdminDashboardScreen';

const DEFAULT_DASHBOARD_ORDER = ['welcome', 'hours', 'quickActions', 'recentMedia', 'saved'];
const GMP_QUOTA_DOCS_URL =
  'https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors';

interface ToastNotice {
  id: string;
  title: string;
  body: string;
}

const DESKTOP_NAV: Array<{ id: ScreenId; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'catalog', label: 'Catalog' },
  { id: 'chat', label: 'Chat' },
  { id: 'media', label: 'Uploads' },
  { id: 'map', label: 'Map' },
  { id: 'atelier', label: 'Studio' },
  { id: 'about', label: 'About' },
  { id: 'contact', label: 'Contact' },
];

const MOBILE_BOTTOM_NAV: Array<{
  id: ScreenId;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'catalog', label: 'Catalog', icon: Sparkles },
  { id: 'chat', label: 'Chat', icon: MessageCircle },
  { id: 'map', label: 'Map', icon: MapPin },
  { id: 'atelier', label: 'Studio', icon: Palette },
];

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [guestMode, setGuestMode] = useState(false);
  const [preloaderDone, setPreloaderDone] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('slt_preloaded') === '1';
    } catch {
      return false;
    }
  });

  const handlePreloaderComplete = useCallback(() => {
    try {
      sessionStorage.setItem('slt_preloaded', '1');
    } catch {
      // ignore storage errors
    }
    setPreloaderDone(true);
  }, []);

  const [screen, setScreen] = useState<ScreenId>('home');
  const [catalogInitialCategory, setCatalogInitialCategory] = useState('All');
  const [chatDraftTopic, setChatDraftTopic] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('slt_theme') === 'dark';
    } catch {
      return false;
    }
  });

  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [dashboardOrder, setDashboardOrder] = useState<string[]>(DEFAULT_DASHBOARD_ORDER);
  const [remoteGarments, setRemoteGarments] = useState<CatalogItem[]>([]);
  const [publicMedia, setPublicMedia] = useState<UserMediaRecord[]>([]);
  const [ownMedia, setOwnMedia] = useState<UserMediaRecord[]>([]);
  const [savedRows, setSavedRows] = useState<Array<{ docId: string; itemId: string }>>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const screenRef = useRef(screen);
  screenRef.current = screen;

  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  const pushToast = useCallback((title: string, body: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-2), { id, title, body }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  // Theme class sync
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('slt_theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  // Listen for Case A Google Maps quota/auth alert
  useEffect(() => {
    if (window.__gmpQuotaTripped) {
      setMapsQuotaExceeded(true);
    }
    const onQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  // Boot health check + Auth listener
  useEffect(() => {
    void testFirestoreConnection();
    const unsub = initAuth(async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        setGuestMode(false);
        const admin = await checkIsAdmin(nextUser.uid);
        setIsAdmin(admin);
      } else {
        setIsAdmin(false);
        setProfile(null);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Load user profile & private dashboard order
  useEffect(() => {
    if (!user) return;
    const unsubProfile = onSnapshot(
      doc(db, 'users', user.uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setProfile({
            uid: String(data.uid || user.uid),
            displayName: String(data.displayName || user.displayName || 'Customer'),
            photoURL: String(data.photoURL || user.photoURL || ''),
            role: data.role === 'tailor' ? 'tailor' : 'customer',
            bio: String(data.bio || ''),
            discoverable: data.discoverable !== false,
          });
        } else {
          setProfile({
            uid: user.uid,
            displayName: user.displayName || 'Customer',
            photoURL: user.photoURL || '',
            role: isAdmin ? 'tailor' : 'customer',
            bio: '',
            discoverable: true,
          });
        }
      },
      () => {},
    );

    getDoc(doc(db, 'users', user.uid, 'private', 'info'))
      .then((snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<UserPrivateInfo>;
          if (Array.isArray(data.dashboardOrder) && data.dashboardOrder.length > 0) {
            setDashboardOrder(data.dashboardOrder);
          }
        }
      })
      .catch(() => {});

    return unsubProfile;
  }, [user, isAdmin]);

  // Subscribe to public garments catalog
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'garments'),
      (snap) => {
        const rows: CatalogItem[] = snap.docs
          .filter((d) => d.id !== 'healthcheck_nonexistent')
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              title: String(data.title || 'Custom Design'),
              category: String(data.category || 'Blouses'),
              size: String(data.size || 'Custom'),
              color: String(data.color || 'Gold'),
              brand: String(data.brand || 'Shravani Couture'),
              fabric: String(data.fabric || 'Silk'),
              priceINR: Number(data.priceINR || 1500),
              mediaUrl: String(data.mediaUrl || ''),
              mediaType: data.mediaType === 'video' ? ('video' as const) : ('image' as const),
              description: String(data.description || ''),
            };
          })
          .filter((item) => item.mediaUrl.length > 0);
        setRemoteGarments(rows);
      },
      () => {},
    );
    return unsub;
  }, []);

  // Subscribe to public userMedia (rule-aligned list query)
  useEffect(() => {
    const qPublic = query(collection(db, 'userMedia'), where('isPublic', '==', true));
    const unsubPublic = onSnapshot(
      qPublic,
      (snap) => {
        const rows: UserMediaRecord[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId || ''),
            ownerName: String(data.ownerName || 'Customer'),
            title: String(data.title || 'Upload'),
            category: String(data.category || 'Blouses'),
            mediaType: data.mediaType === 'video' ? 'video' : 'image',
            mediaUrl: String(data.mediaUrl || ''),
            caption: String(data.caption || ''),
            sizeBytes: Number(data.sizeBytes || 0),
            isPublic: Boolean(data.isPublic),
            createdAtMs: data.createdAt?.toMillis?.() ?? 0,
          };
        });
        setPublicMedia(rows);
      },
      () => {},
    );
    return unsubPublic;
  }, []);

  // Subscribe to signed-in user's own media (includes private uploads)
  useEffect(() => {
    if (!user) {
      setOwnMedia([]);
      return;
    }
    const qOwn = query(collection(db, 'userMedia'), where('ownerId', '==', user.uid));
    const unsubOwn = onSnapshot(
      qOwn,
      (snap) => {
        const rows: UserMediaRecord[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId || ''),
            ownerName: String(data.ownerName || 'Customer'),
            title: String(data.title || 'Upload'),
            category: String(data.category || 'Blouses'),
            mediaType: data.mediaType === 'video' ? 'video' : 'image',
            mediaUrl: String(data.mediaUrl || ''),
            caption: String(data.caption || ''),
            sizeBytes: Number(data.sizeBytes || 0),
            isPublic: Boolean(data.isPublic),
            createdAtMs: data.createdAt?.toMillis?.() ?? 0,
          };
        });
        setOwnMedia(rows);
      },
      () => {},
    );
    return unsubOwn;
  }, [user]);

  // Subscribe to saved items
  useEffect(() => {
    if (!user) {
      setSavedRows([]);
      return;
    }
    const q = query(collection(db, 'savedItems'), where('ownerId', '==', user.uid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setSavedRows(
          snap.docs.map((d) => ({
            docId: d.id,
            itemId: String(d.data().garmentId || d.data().itemId || ''),
          })),
        );
      },
      () => {},
    );
    return unsub;
  }, [user]);

  // Subscribe to notifications
  useEffect(() => {
    if (!user) {
      setNotifications([]);
      return;
    }
    const q = query(collection(db, 'notifications'), where('recipientId', '==', user.uid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: AppNotification[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              recipientId: String(data.recipientId || ''),
              senderName: String(data.senderName || 'Shravani Tailor'),
              title: String(data.title || 'Notification'),
              body: String(data.body || ''),
              type: (data.type as AppNotification['type']) || 'announcement',
              read: Boolean(data.read),
              createdAtMs: data.createdAt?.toMillis?.() ?? 0,
            };
          })
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        setNotifications(list);
      },
      () => {},
    );
    return unsub;
  }, [user]);

  const handleChatPing = useCallback(
    (ev: ChatPingEvent) => {
      if (user && ev.senderId !== user.uid && screenRef.current !== 'chat') {
        pushToast(`New message from ${ev.senderName}`, ev.preview || 'Open Chat to reply');
      }
    },
    [user, pushToast],
  );

  const displayName = profile?.displayName || user?.displayName || 'Customer';
  const { onlinePeers, typingByConv, sendTyping, sendChatPing, sendLocationPing } = useRealtimeWS(
    user?.uid,
    displayName,
    handleChatPing,
  );

  const allCatalogItems = useMemo(() => {
    const seen = new Set<string>();
    const merged: CatalogItem[] = [];
    for (const item of [...remoteGarments, ...SEED_CATALOG]) {
      const key = `${item.title.toLowerCase()}::${item.mediaUrl}`;
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(item);
      }
    }
    return merged;
  }, [remoteGarments]);

  const mergedMediaItems = useMemo(() => {
    const map = new Map<string, UserMediaRecord>();
    for (const row of [...ownMedia, ...publicMedia]) {
      map.set(row.id, row);
    }
    return Array.from(map.values()).sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, [ownMedia, publicMedia]);

  const savedIds = useMemo(() => new Set(savedRows.map((r) => r.itemId)), [savedRows]);
  const savedCatalogItems = useMemo(
    () => allCatalogItems.filter((item) => savedIds.has(item.id)),
    [allCatalogItems, savedIds],
  );
  const unreadNotifCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );

  const handleGoogleSignIn = async () => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      const signedInUser = await signInWithGoogle();
      setUser(signedInUser);
      setGuestMode(false);
      const admin = await checkIsAdmin(signedInUser.uid);
      setIsAdmin(admin);
      pushToast('Welcome to Shravani Atelier', `Signed in as ${signedInUser.displayName || 'Guest'}`);
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleEmailSignIn = async (email: string, password: string) => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      const signedInUser = await signInWithEmail(email, password);
      setUser(signedInUser);
      setGuestMode(false);
      const admin = await checkIsAdmin(signedInUser.uid);
      setIsAdmin(admin);
      pushToast('Welcome back', `Signed in as ${signedInUser.displayName || signedInUser.email || 'Guest'}`);
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleCreateAccount = async (name: string, email: string, password: string, phone: string) => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      const signedInUser = await createAccountWithEmail(name, email, password, phone);
      setUser(signedInUser);
      setGuestMode(false);
      const admin = await checkIsAdmin(signedInUser.uid);
      setIsAdmin(admin);
      pushToast('Account created', `Welcome to Shravani Atelier, ${name.trim() || 'Guest'}!`);
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    setUser(null);
    setIsAdmin(false);
    setProfile(null);
    setGuestMode(false);
    setScreen('home');
    setNotifOpen(false);
  };

  const requireAuth = () => {
    setGuestMode(false);
    setAuthError(null);
  };

  const handleNavigate = (next: ScreenId, searchPreset?: string) => {
    if (next === 'catalog') {
      setCatalogInitialCategory(searchPreset || 'All');
    }
    setScreen(next);
    setMobileMenuOpen(false);
    setNotifOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleSave = async (item: CatalogItem) => {
    if (!user) {
      pushToast('Sign in required', 'Sign in with Google to save designs to your favorites.');
      requireAuth();
      return;
    }
    const existing = savedRows.find((r) => r.itemId === item.id);
    try {
      if (existing) {
        await deleteDoc(doc(db, 'savedItems', existing.docId));
        pushToast('Removed from saved', item.title);
      } else {
        await addDoc(collection(db, 'savedItems'), {
          ownerId: user.uid,
          garmentId: item.id,
          title: item.title.slice(0, 100),
          imageUrl: item.mediaUrl.slice(0, 600),
          createdAt: serverTimestamp(),
        });
        pushToast('Saved design', item.title);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'savedItems');
    }
  };

  const handleAskTailor = (item: CatalogItem) => {
    setChatDraftTopic(
      `Hi Miss Gangamma, I would like design details and custom fitting availability for "${item.title}" (${item.category}, ${item.fabric}, ${item.color}).`,
    );
    handleNavigate('chat');
  };

  const markNotificationRead = async (n: AppNotification) => {
    try {
      await updateDoc(doc(db, 'notifications', n.id), { read: true });
    } catch {
      // ignore
    }
  };

  const deleteNotification = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'notifications', id));
    } catch {
      // ignore
    }
  };

  const markAllNotificationsRead = async () => {
    const unread = notifications.filter((n) => !n.read);
    await Promise.all(
      unread.map((n) => updateDoc(doc(db, 'notifications', n.id), { read: true }).catch(() => {})),
    );
  };

  const handleInstallClick = async () => {
    if (isIOS) {
      setShowIOSGuide(true);
      return;
    }
    const accepted = await install();
    if (accepted) {
      pushToast('App installed', 'Shravani Ladies Tailor is ready on your home screen.');
    }
  };

  if (!preloaderDone) {
    return <AppPreloader ready={authReady} onComplete={handlePreloaderComplete} />;
  }

  if (!authReady) {
    return <AppPreloader ready={false} onComplete={handlePreloaderComplete} />;
  }

  if (!user && !guestMode) {
    return (
      <LoginScreen
        onGoogleSignIn={handleGoogleSignIn}
        onEmailSignIn={handleEmailSignIn}
        onCreateAccount={handleCreateAccount}
        isSigningIn={isSigningIn}
        error={authError}
        onExploreGuest={() => {
          setGuestMode(true);
          window.scrollTo({ top: 0 });
        }}
      />
    );
  }

  return (
    <div className="silk-backdrop flex min-h-screen flex-col text-ink">
      {/* Case A: Sticky Top Amber Banner for Google Maps Quota / Auth Errors */}
      {mapsQuotaExceeded && (
        <div
          role="alert"
          className="sticky top-0 z-50 flex flex-wrap items-center justify-center gap-2 border-b border-amber-400/60 bg-amber-100 px-4 py-2 text-xs font-medium text-amber-950"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
          <span>
            Google Maps demo key quota or authorization error detected — configure your own key to
            restore full map rendering.
          </span>
          <a
            href={GMP_QUOTA_DOCS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-bold text-amber-900 underline"
          >
            <span>Quota guide</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      )}

      {/* Offline Status Banner */}
      {!isOnline && (
        <div className="flex items-center justify-center gap-2 bg-plum px-4 py-1.5 text-xs font-semibold text-white">
          <WifiOff className="h-3.5 w-3.5" />
          <span>You are offline — browsing cached designs until connection returns.</span>
        </div>
      )}

      {/* 3-Zone Responsive Header */}
      <header className="sticky top-0 z-40 border-b border-border bg-surface/92 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 md:px-6">
          {/* Brand */}
          <button
            type="button"
            onClick={() => handleNavigate('home')}
            className="flex min-w-0 shrink-0 items-center gap-2.5 text-left"
          >
            <img
              src={SHOP_INFO.logoUrl}
              alt={SHOP_INFO.name}
              className="h-9 w-9 rounded-xl border border-gold object-cover"
            />
            <div className="min-w-0">
              <p className="truncate font-serif text-base leading-tight font-bold text-ink md:text-lg">
                Shravani
              </p>
              <p className="hidden truncate text-[10px] font-semibold tracking-wider text-brand uppercase sm:block">
                Ladies Tailor
              </p>
            </div>
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Main navigation">
            {DESKTOP_NAV.map((item) => {
              const active = screen === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`rounded-lg px-3 py-1.5 text-sm font-semibold whitespace-nowrap transition ${
                    active
                      ? 'bg-brand-soft text-brand'
                      : 'text-ink-secondary hover:bg-surface-muted hover:text-ink'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            {isAdmin && (
              <button
                type="button"
                onClick={() => handleNavigate('admin')}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-semibold whitespace-nowrap transition ${
                  screen === 'admin'
                    ? 'bg-teal text-white'
                    : 'bg-teal/10 text-teal hover:bg-teal/20'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Admin</span>
              </button>
            )}
          </nav>

          {/* Utility Controls */}
          <div className="flex shrink-0 items-center gap-1.5">
            {!isInstalled && (isInstallable || isIOS) && (
              <button
                type="button"
                onClick={handleInstallClick}
                title="Install app"
                aria-label="Install app"
                className="hidden items-center gap-1.5 rounded-lg border border-border bg-surface-elevated px-2.5 py-1.5 text-xs font-semibold text-ink hover:border-brand sm:inline-flex"
              >
                <Download className="h-3.5 w-3.5 text-brand" />
                <span>Install</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setDarkMode((v) => !v)}
              title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface-elevated text-ink-secondary transition hover:border-brand hover:text-brand"
            >
              {darkMode ? <Sun className="h-4 w-4 text-gold" /> : <Moon className="h-4 w-4" />}
            </button>

            {user && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((v) => !v)}
                  aria-label="Notifications"
                  className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface-elevated text-ink-secondary transition hover:border-brand hover:text-brand"
                >
                  <Bell className="h-4 w-4" />
                  {unreadNotifCount > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[10px] font-bold text-white tabular-nums">
                      {unreadNotifCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl">
                    <div className="flex items-center justify-between border-b border-border px-4 py-3">
                      <p className="font-serif text-sm font-bold text-ink">Notifications</p>
                      {unreadNotifCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllNotificationsRead}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand hover:underline"
                        >
                          <CheckCheck className="h-3.5 w-3.5" /> Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-border">
                      {notifications.length === 0 ? (
                        <p className="p-5 text-center text-xs text-ink-muted">
                          You are all caught up. Real-time boutique alerts appear here.
                        </p>
                      ) : (
                        notifications.map((n) => (
                          <div
                            key={n.id}
                            className={`flex items-start gap-2.5 px-4 py-3 text-xs ${
                              n.read ? 'bg-surface' : 'bg-brand-soft/40'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => markNotificationRead(n)}
                              className="min-w-0 flex-1 text-left"
                            >
                              <p className="font-bold text-ink">{n.title}</p>
                              <p className="mt-0.5 text-ink-secondary">{n.body}</p>
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteNotification(n.id)}
                              aria-label="Delete notification"
                              className="shrink-0 text-ink-muted hover:text-danger"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {user ? (
              <button
                type="button"
                onClick={() => handleNavigate('profile')}
                aria-label="Open profile"
                className={`flex h-9 items-center gap-2 rounded-lg border px-2 transition ${
                  screen === 'profile'
                    ? 'border-brand bg-brand-soft text-brand'
                    : 'border-border bg-surface-elevated text-ink hover:border-brand'
                }`}
              >
                {profile?.photoURL ? (
                  <img
                    src={profile.photoURL}
                    alt={displayName}
                    referrerPolicy="no-referrer"
                    className="h-6 w-6 rounded-full object-cover"
                  />
                ) : (
                  <UserIcon className="h-4 w-4" />
                )}
                <span className="hidden max-w-[90px] truncate text-xs font-semibold sm:inline">
                  {displayName.split(' ')[0]}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={requireAuth}
                className="rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-white transition hover:bg-brand-hover"
              >
                Sign In
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface-elevated text-ink lg:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Menu (secondary screens: Uploads, About, Contact, Profile, Install) */}
        {mobileMenuOpen && (
          <div className="border-t border-border bg-surface px-4 py-3 lg:hidden">
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'media' as ScreenId, label: 'Uploads', icon: Upload },
                { id: 'about' as ScreenId, label: 'About Us', icon: Info },
                { id: 'contact' as ScreenId, label: 'Contact', icon: Phone },
                { id: 'profile' as ScreenId, label: 'Profile', icon: UserIcon },
                ...(isAdmin
                  ? [{ id: 'admin' as ScreenId, label: 'Admin', icon: ShieldCheck }]
                  : []),
              ].map((entry) => {
                const Icon = entry.icon;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => handleNavigate(entry.id)}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold ${
                      screen === entry.id
                        ? 'border-brand bg-brand-soft text-brand'
                        : 'border-border bg-surface-elevated text-ink'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{entry.label}</span>
                  </button>
                );
              })}
            </div>
            {!isInstalled && (isInstallable || isIOS) && (
              <button
                type="button"
                onClick={handleInstallClick}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-xs font-semibold text-white"
              >
                <Download className="h-4 w-4" />
                <span>Install Shravani App</span>
              </button>
            )}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-6 pb-24 md:px-6 md:pt-8 lg:pb-10">
        {screen === 'home' && (
          <HomeScreen
            darkMode={darkMode}
            onNavigate={handleNavigate}
            totalDesigns={allCatalogItems.length}
            dashboardOrder={dashboardOrder}
          />
        )}

        {screen === 'catalog' && (
          <CatalogScreen
            key={catalogInitialCategory}
            items={allCatalogItems}
            savedIds={savedIds}
            onToggleSave={handleToggleSave}
            onAskTailor={handleAskTailor}
            onOpenUpload={() => handleNavigate('media')}
            initialCategory={catalogInitialCategory}
          />
        )}

        {screen === 'chat' && (
          <ChatScreen
            uid={user?.uid}
            displayName={displayName}
            isAdmin={isAdmin}
            onlinePeers={onlinePeers}
            typingByConv={typingByConv}
            onSendTyping={sendTyping}
            onSendChatPing={sendChatPing}
            draftTopic={chatDraftTopic}
            onClearDraftTopic={() => setChatDraftTopic(null)}
            onRequireAuth={requireAuth}
          />
        )}

        {screen === 'media' && (
          <MediaStudioScreen
            uid={user?.uid}
            displayName={displayName}
            isAdmin={isAdmin}
            mediaItems={mergedMediaItems}
            onRequireAuth={requireAuth}
            onAddToCatalog={(item) => handleNavigate('catalog', item.category)}
          />
        )}

        {screen === 'map' && (
          <LiveMapScreen
            uid={user?.uid}
            displayName={displayName}
            onLocationBroadcast={sendLocationPing}
            onRequireAuth={requireAuth}
          />
        )}

        {screen === 'atelier' && <AtelierAIScreen />}

        {screen === 'about' && <AboutScreen />}

        {screen === 'contact' && (
          <ContactScreen
            uid={user?.uid}
            displayName={displayName}
            isAdmin={isAdmin}
            onRequireAuth={requireAuth}
          />
        )}

        {screen === 'profile' && (
          <ProfileScreen
            uid={user?.uid}
            email={user?.email || ''}
            profile={profile}
            darkMode={darkMode}
            onToggleTheme={() => setDarkMode((v) => !v)}
            dashboardOrder={dashboardOrder}
            onChangeDashboardOrder={setDashboardOrder}
            savedItems={savedCatalogItems}
            onSignOut={handleSignOut}
            onRequireAuth={requireAuth}
          />
        )}

        {screen === 'admin' && user && isAdmin && (
          <AdminDashboardScreen
            uid={user.uid}
            displayName={displayName}
            isAdmin={isAdmin}
          />
        )}
      </main>

      {/* Desktop Footer */}
      <footer className="hidden border-t border-border bg-surface/70 px-6 py-5 text-xs text-ink-muted lg:block">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <p>
            <strong className="text-ink">{SHOP_INFO.name}</strong> · {SHOP_INFO.address}
          </p>
          <p className="tabular-nums">
            Mon–Sat 10:00 AM–9:00 PM · Sun 10:00 AM–8:00 PM ·{' '}
            <a href={SHOP_INFO.phoneHref} className="font-semibold text-brand hover:underline">
              {SHOP_INFO.phone}
            </a>
          </p>
        </div>
      </footer>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed right-0 bottom-0 left-0 z-40 grid grid-cols-5 border-t border-border bg-surface/95 px-1 py-1.5 backdrop-blur-md lg:hidden"
      >
        {MOBILE_BOTTOM_NAV.map((tab) => {
          const Icon = tab.icon;
          const active = screen === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleNavigate(tab.id)}
              className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-semibold transition ${
                active ? 'text-brand' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Real-time Toast Notifications */}
      {toasts.length > 0 && (
        <div className="fixed right-4 bottom-20 z-50 flex w-72 max-w-[calc(100vw-2rem)] flex-col gap-2 lg:bottom-5">
          {toasts.map((t) => (
            <div
              key={t.id}
              className="rounded-2xl border border-border bg-surface p-3.5 shadow-xl"
            >
              <p className="text-xs font-bold text-brand">{t.title}</p>
              <p className="mt-0.5 text-xs text-ink-secondary">{t.body}</p>
            </div>
          ))}
        </div>
      )}

      {/* iOS Add to Home Screen Modal */}
      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl border border-border bg-surface p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <h2 className="font-serif text-xl font-bold text-ink">Install on iPhone / iPad</h2>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Close install guide"
                className="text-ink-muted hover:text-ink"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm text-ink-secondary">
              <li>Tap the <strong>Share</strong> button in Safari.</li>
              <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
              <li>Tap <strong>Add</strong> to launch Shravani Ladies Tailor like an app.</li>
            </ol>
          </div>
        </div>
      )}
    </div>
  );
}
