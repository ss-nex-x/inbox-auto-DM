// GET /api/auth/refresh-token
// Refreshes the stored long-lived token before it expires (or if it has expired).
// Long-lived tokens can be refreshed if they're not yet expired.
// If expired, user must re-do full OAuth.

import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebaseAdmin";

export const dynamic = "force-dynamic";

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get("userId");

    if (!userId) {
      return NextResponse.json({ error: "Missing userId parameter" }, { status: 400 });
    }

    const adminDb = getAdminDb();
    const settingsDoc = await adminDb.collection("settings").doc(userId).get();
    const settings = settingsDoc.data() || {};

    const currentToken = settings.igAccessToken;
    const APP_SECRET = process.env.META_APP_SECRET;

    if (!currentToken) {
      return NextResponse.json({ error: "No token stored. Please reconnect Instagram." }, { status: 400 });
    }

    if (!APP_SECRET) {
      return NextResponse.json({ error: "META_APP_SECRET not set in .env.local" }, { status: 500 });
    }

    // Attempt to refresh the long-lived token
    const res = await fetch(
      `https://graph.instagram.com/refresh_access_token` +
      `?grant_type=ig_refresh_token` +
      `&access_token=${currentToken}`
    );
    const data = await res.json();

    if (data.error) {
      return NextResponse.json({
        ok: false,
        error: data.error.message,
        code: data.error.code,
        hint: data.error.code === 190
          ? "Token has fully expired. You must go to Settings → Reconnect Instagram to get a new one."
          : "Unknown error",
      });
    }

    const newToken = data.access_token;
    const expiresIn = data.expires_in; // seconds

    // Save new token
    await adminDb.collection("settings").doc(userId).set({
      igAccessToken: newToken,
      igTokenRefreshedAt: new Date().toISOString(),
      igTokenExpiresAt: new Date(Date.now() + expiresIn * 1000).toISOString(),
    }, { merge: true });

    return NextResponse.json({
      ok: true,
      message: "Token refreshed successfully!",
      expiresIn: `${Math.round(expiresIn / 86400)} days`,
      expiresAt: new Date(Date.now() + expiresIn * 1000).toLocaleDateString(),
    });

  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
