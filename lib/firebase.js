// ─── Firebase Client SDK ─────────────────────────────────────────────────────
// Initialized only in browser context (useEffect) to avoid SSR/build issues.

let _app = null;
let _db  = null;

export async function getFirebase() {
  if (typeof window === "undefined") return { db: null };

  if (_db) return { db: _db };

  const { initializeApp, getApps, getApp } = await import("firebase/app");
  const { getFirestore }                   = await import("firebase/firestore");

  const config = {
    apiKey:            process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain:        process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId:         process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    storageBucket:     process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId:             process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  };

  _app = getApps().length === 0 ? initializeApp(config) : getApp();
  _db  = getFirestore(_app);

  return { db: _db };
}
