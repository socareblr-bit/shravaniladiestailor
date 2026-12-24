import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  sendEmailVerification,
  signOut,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import { getFirestore, doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyBDG9_FpoFFtBJVaVOMkkm9lauI2_ngFbk',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'gen-lang-client-0707956956.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'gen-lang-client-0707956956',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'gen-lang-client-0707956956.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '441253915289',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:441253915289:web:01f9075ef09f50bacc6608',
};

const databaseId =
  import.meta.env.VITE_FIRESTORE_DATABASE_ID || 'ai-studio-1d301b47-c791-4a01-9248-f6945fa9b692';

export const OWNER_EMAIL = 'spgangamma6@gmail.com';
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, databaseId);

// Simple account picker only — no extra OAuth permissions requested
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export function listenAuth(cb: (user: User | null) => void) {
  return onAuthStateChanged(auth, cb);
}

export async function signInGoogle(): Promise<User> {
  const res = await signInWithPopup(auth, googleProvider);
  return res.user;
}

export async function signInEmail(email: string, password: string): Promise<User> {
  const res = await signInWithEmailAndPassword(auth, email.trim(), password);
  return res.user;
}

export async function logout(): Promise<void> {
  await signOut(auth);
}

export async function verifyOwnerAdmin(user: User): Promise<boolean> {
  if (!user.emailVerified) return false;
  try {
    const adminRef = doc(db, 'admins', user.uid);
    const snap = await getDoc(adminRef);
    if (snap.exists()) return true;
    if (user.email === OWNER_EMAIL) {
      await setDoc(adminRef, {
        uid: user.uid,
        grantedAt: serverTimestamp(),
      });
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export async function sendOwnerVerification(user: User): Promise<void> {
  if (!user.emailVerified) {
    await sendEmailVerification(user);
  }
}

export function formatAuthError(error: unknown): string {
  const code = (error as { code?: string })?.code || '';
  const host = typeof window !== 'undefined' ? window.location.hostname : '';
  switch (code) {
    case 'auth/unauthorized-domain':
      return `Add "${host}" under Firebase Console → Authentication → Settings → Authorized domains, then try again.`;
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google sign-in popup. Allow popups or sign in with your admin email and password.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Sign-in popup was closed. Please try again.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes before trying again, or use Google Sign-In.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Password did not match spgangamma6@gmail.com in Firebase Authentication.';
    case 'auth/operation-not-allowed':
      return 'Enable Email/Password and Google in Firebase Console → Authentication → Sign-in method.';
    default:
      return error instanceof Error ? error.message : 'Sign-in failed. Please try again.';
  }
}
