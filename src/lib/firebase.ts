import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  signOut,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  serverTimestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
const resolvedDbId =
  (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId ||
  'ai-studio-1d301b47-c791-4a01-9248-f6945fa9b692';
export const db = getFirestore(app, resolvedDbId);

// Simple account-picker Google Sign-In with NO extra sensitive scope prompts
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

let isSigningIn = false;

export const INITIAL_ADMIN_EMAIL = 'spgangamma6@gmail.com';

export function getAccessToken(): string | null {
  return null;
}

export function clearAccessToken(): void {
  // No extra OAuth access tokens cached
}

export function initAuth(onUserChange: (user: User | null) => void) {
  return onAuthStateChanged(auth, (user) => {
    if (!user) {
      onUserChange(null);
      return;
    }
    if (!isSigningIn) {
      onUserChange(user);
    }
  });
}

export async function signInWithGoogle(): Promise<User> {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, googleProvider);
    await ensureUserRecords(result.user);
    return result.user;
  } finally {
    isSigningIn = false;
  }
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  try {
    isSigningIn = true;
    const result = await signInWithEmailAndPassword(auth, email.trim(), password);
    await ensureUserRecords(result.user);
    return result.user;
  } finally {
    isSigningIn = false;
  }
}

export async function createAccountWithEmail(
  name: string,
  email: string,
  password: string,
  phone = '',
): Promise<User> {
  try {
    isSigningIn = true;
    const result = await createUserWithEmailAndPassword(auth, email.trim(), password);
    const cleanName = name.trim().slice(0, 80) || email.split('@')[0] || 'Customer';
    await updateProfile(result.user, { displayName: cleanName });
    await ensureUserRecords(result.user, cleanName, phone.trim().slice(0, 32));
    return result.user;
  } finally {
    isSigningIn = false;
  }
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export function formatAuthError(error: unknown): string {
  const code = (error as { code?: string })?.code || '';
  const host = typeof window !== 'undefined' ? window.location.hostname : '';
  switch (code) {
    case 'auth/unauthorized-domain':
      return `Add "${host}" under Firebase Console → Authentication → Settings → Authorized domains, then try again.`;
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google sign-in popup. Please allow popups for this site or use the Sign In tab.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Sign-in popup was closed. Tap Continue with Google to try again.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes before trying again, or use Continue with Google.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email or password did not match. Check your details or use Create Account.';
    case 'auth/email-already-in-use':
      return 'This email already has an account. Switch to the Sign In tab.';
    case 'auth/operation-not-allowed':
      return 'This sign-in method is turned off in Firebase Console → Authentication → Sign-in method. Enable Google and Email/Password there.';
    default:
      return error instanceof Error ? error.message : 'Sign-in failed. Please try again.';
  }
}

export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'garments', 'healthcheck_nonexistent'));
    return true;
  } catch (err) {
    const msg = String(err);
    if (msg.includes('offline') || msg.includes('unavailable')) {
      console.error('Firestore appears offline. Please check your configuration.');
      return false;
    }
    return true;
  }
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): string {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    uid: auth.currentUser?.uid ?? null,
    emailVerified: auth.currentUser?.emailVerified ?? false,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  return errInfo.error;
}

export async function ensureUserRecords(
  user: User,
  overrideName?: string,
  initialPhone = '',
): Promise<boolean> {
  let isAdminUser = false;

  if (user.emailVerified) {
    try {
      const adminRef = doc(db, 'admins', user.uid);
      const adminSnap = await getDoc(adminRef);
      if (adminSnap.exists()) {
        isAdminUser = true;
      } else if (user.email === INITIAL_ADMIN_EMAIL) {
        await setDoc(adminRef, {
          uid: user.uid,
          grantedAt: serverTimestamp(),
        });
        isAdminUser = true;
      }
    } catch {
      isAdminUser = false;
    }
  }

  try {
    const resolvedName = (
      overrideName ||
      user.displayName ||
      user.email?.split('@')[0] ||
      'Customer'
    ).slice(0, 80);

    const profileRef = doc(db, 'users', user.uid);
    const profileSnap = await getDoc(profileRef);
    if (!profileSnap.exists()) {
      await setDoc(profileRef, {
        uid: user.uid,
        displayName: resolvedName,
        photoURL: (user.photoURL || '').slice(0, 600),
        role: isAdminUser ? 'tailor' : 'customer',
        bio: isAdminUser
          ? 'Master tailor at Shravani Ladies Tailor, Bengaluru.'
          : 'Boutique member',
        discoverable: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const privateRef = doc(db, 'users', user.uid, 'private', 'info');
    const privateSnap = await getDoc(privateRef);
    if (!privateSnap.exists()) {
      await setDoc(privateRef, {
        uid: user.uid,
        email: (user.email || '').slice(0, 160),
        phone: initialPhone.slice(0, 32),
        address: '',
        measurements: '',
        dashboardOrder: ['welcome', 'hours', 'quickActions', 'recentMedia', 'saved'],
        updatedAt: serverTimestamp(),
      });
    }

    if (isAdminUser) {
      const broadcastRef = doc(db, 'conversations', 'official_broadcast');
      const broadcastSnap = await getDoc(broadcastRef);
      if (!broadcastSnap.exists()) {
        await setDoc(broadcastRef, {
          type: 'broadcast',
          title: 'Shravani Official Updates',
          ownerId: user.uid,
          participantA: 'broadcast',
          participantB: 'all',
          lastMessage: 'Welcome to Shravani Ladies Tailor! Festive designs and live slots are open.',
          lastSenderId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
  }

  return isAdminUser;
}

export async function checkIsAdmin(uid: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}
