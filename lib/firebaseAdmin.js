// ─── Firebase Admin SDK (lazy init — only runs in API routes at request time) ─
import admin from "firebase-admin";

function getAdminApp() {
  if (admin.apps.length > 0) {
    return admin.apps[0];
  }

  const serviceAccountStr = process.env.FIREBASE_SERVICE_ACCOUNT;

  if (serviceAccountStr) {
    const serviceAccount = JSON.parse(serviceAccountStr);
    return admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
    });
  }

  // Dev fallback: use Application Default Credentials or project ID
  return admin.initializeApp({
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "demo-project",
  });
}

/** User id behind a request's "Authorization: Bearer <Firebase ID token>", or null */
export async function getRequestUid(req) {
  const token = (req.headers.get("authorization") || "").replace(/^Bearer /i, "");
  if (!token) return null;
  try {
    return (await getAdminApp().auth().verifyIdToken(token)).uid;
  } catch (err) {
    console.error("[Auth]", err.message);
    return null;
  }
}

export function getAdminDb() {
  getAdminApp();
  return admin.firestore();
}
