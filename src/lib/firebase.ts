import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import { getAuth, Auth } from 'firebase/auth';
import { getFirestore, Firestore, doc, getDocFromServer } from 'firebase/firestore';

export const REQUIRED_FIREBASE_ENV_VARS = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
] as const;

const firebaseConfig = {
  apiKey: (import.meta.env.VITE_FIREBASE_API_KEY as string | undefined)?.trim() || '',
  authDomain: (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined)?.trim() || '',
  projectId: (import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined)?.trim() || '',
  storageBucket: (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined)?.trim() || '',
  messagingSenderId: (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined)?.trim() || '',
  appId: (import.meta.env.VITE_FIREBASE_APP_ID as string | undefined)?.trim() || '',
};

const envKeyMap: Record<(typeof REQUIRED_FIREBASE_ENV_VARS)[number], string> = {
  VITE_FIREBASE_API_KEY: firebaseConfig.apiKey,
  VITE_FIREBASE_AUTH_DOMAIN: firebaseConfig.authDomain,
  VITE_FIREBASE_PROJECT_ID: firebaseConfig.projectId,
  VITE_FIREBASE_STORAGE_BUCKET: firebaseConfig.storageBucket,
  VITE_FIREBASE_MESSAGING_SENDER_ID: firebaseConfig.messagingSenderId,
  VITE_FIREBASE_APP_ID: firebaseConfig.appId,
};

export const missingFirebaseVars = REQUIRED_FIREBASE_ENV_VARS.filter((k) => !envKeyMap[k]);

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId
);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

if (isFirebaseConfigured) {
  app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
  auth = getAuth(app);
  db = getFirestore(app);
}

/**
 * Performs a real server-side Firebase reachability check via getDocFromServer.
 * Only resolves `ok: true` when configuration is present AND Firebase responds.
 */
export async function checkFirebaseConnection(): Promise<{
  ok: boolean;
  reason?: string;
}> {
  if (!isFirebaseConfigured || !db || missingFirebaseVars.length > 0) {
    return {
      ok: false,
      reason: `Missing env variable(s): ${missingFirebaseVars.join(', ')}`,
    };
  }
  try {
    await getDocFromServer(doc(db, 'qrCheckpoints', 'SITE-GATE-01'));
    return { ok: true };
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || '';
    const msg = (err as { message?: string })?.message || 'Unable to reach Firebase servers.';
    // `permission-denied` proves Cloud Firestore server responded and enforced firestore.rules
    if (code === 'permission-denied') {
      return { ok: true };
    }
    return {
      ok: false,
      reason: code ? `${code}: ${msg}` : msg,
    };
  }
}

export { app, auth, db, firebaseConfig };
