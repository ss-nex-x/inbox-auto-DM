// ─── Firebase Client SDK ─────────────────────────────────────────────────────
// Initialized only in browser context (useEffect) to avoid SSR/build issues.

let _app = null;
let _db  = null;
let _auth = null;

export function isFirebaseConfigured(config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
}) {
  const bad = (v) => !v || /YOUR_|your[-_ ]|xxx|<.*>/i.test(v);
  return !bad(config.apiKey) && !bad(config.projectId) && !bad(config.appId);
}

export async function getFirebase() {
  if (typeof window === "undefined") return { db: null, auth: null };

  if (_db && _auth) return { db: _db, auth: _auth };

  const { initializeApp, getApps, getApp } = await import("firebase/app");
  const { getFirestore }                   = await import("firebase/firestore");
  const { getAuth }                        = await import("firebase/auth");

  const config = {
    apiKey:            process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain:        process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId:         process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    storageBucket:     process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId:             process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  };

  // No real Firebase keys yet (missing / template placeholders) → run without auth
  // instead of letting the SDK hang. Public pages still render; login is disabled.
  if (!isFirebaseConfigured(config)) return { db: null, auth: null };

  _app = getApps().length === 0 ? initializeApp(config) : getApp();
  _db  = getFirestore(_app);
  _auth = getAuth(_app);

  return { db: _db, auth: _auth };
}
