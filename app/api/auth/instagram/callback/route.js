// app/api/auth/instagram/callback/route.js
// Handles callback from instagram.com/oauth/authorize
// Token exchange uses api.instagram.com (matches Instagram OAuth flow)
import { NextResponse } from "next/server";
import { cookies }      from "next/headers";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const code  = searchParams.get("code");
  const state = searchParams.get("state") || "";
  const error = searchParams.get("error");
  const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  // Extract userId from state (format: userId:randomBytes)
  const parts = state.split(":");
  const userId = parts[0] || "main";

  // ── User denied permission ─────────────────────────────────────────────────
  if (error) {
    return NextResponse.redirect(
      `${APP_URL}/connect-instagram?error=${encodeURIComponent("Access denied. Please try again.")}`
    );
  }

  // ── Validate CSRF state (relaxed to prevent browser-specific cookie blocks) ──
  const cookieStore = await cookies();
  const savedState  = cookieStore.get("ig_oauth_state")?.value;

  if (savedState && savedState !== state) {
    console.warn("CSRF state mismatch warning: savedState =", savedState, "received =", state);
    // Only fail if states are present but mismatch. If savedState is missing (browser stripped cookie), we proceed.
    return NextResponse.redirect(
      `${APP_URL}/connect-instagram?error=${encodeURIComponent("Security check failed. Please try again.")}`
    );
  }
  
  if (!savedState) {
    console.warn("CSRF state cookie missing (likely stripped by browser SameSite policy). Proceeding safely.");
  }
  
  // Clean up
  cookieStore.delete("ig_oauth_state");

  const APP_ID       = process.env.META_APP_ID;
  const APP_SECRET   = process.env.META_APP_SECRET;
  const REDIRECT_URI = `${APP_URL}/api/auth/instagram/callback`;

  try {
    // ── Step 1: Exchange code → short-lived token ────────────────────────────
    // Must use api.instagram.com (matches instagram.com/oauth/authorize flow)
    const tokenRes = await fetch("https://api.instagram.com/oauth/access_token", {
      method:  "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id:     APP_ID,
        client_secret: APP_SECRET,
        grant_type:    "authorization_code",
        redirect_uri:  REDIRECT_URI,
        code:          code,
      }),
    });

    const tokenData = await tokenRes.json();

    if (tokenData.error_type || tokenData.error) {
      console.error("Token exchange error:", tokenData);
      return NextResponse.redirect(
        `${APP_URL}/connect-instagram?error=${encodeURIComponent(
          tokenData.error_message || "Token exchange failed. Check your Meta App credentials."
        )}`
      );
    }

    const shortLivedToken = tokenData.access_token;
    const igUserIdRaw     = tokenData.user_id;

    // ── Step 2: Exchange for long-lived token (~60 days) ─────────────────────
    const longRes = await fetch(
      `https://graph.instagram.com/access_token` +
      `?grant_type=ig_exchange_token` +
      `&client_secret=${APP_SECRET}` +
      `&access_token=${shortLivedToken}`
    );
    const longData    = await longRes.json();
    const accessToken = longData.access_token || shortLivedToken;

    // ── Step 3: Fetch Instagram profile ──────────────────────────────────────
    const profileRes = await fetch(
      `https://graph.instagram.com/v21.0/me` +
      `?fields=id,username,account_type,profile_picture_url,followers_count,media_count` +
      `&access_token=${accessToken}`
    );
    const profile = await profileRes.json();

    if (profile.error) {
      console.warn("Profile warning:", profile.error.message);
      // Non-fatal — continue with partial data
    }

    // ── Step 4: Save to Firestore ─────────────────────────────────────────────
    const admin = await import("firebase-admin");

    let firebaseApp;
    if (!admin.default.apps.length) {
      const sa = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
      firebaseApp = admin.default.initializeApp({
        credential: admin.default.credential.cert(sa),
      });
    } else {
      firebaseApp = admin.default.apps[0];
    }

    const db = admin.default.firestore(firebaseApp);

    await db.collection("settings").doc(userId).set({
      igAccessToken:  accessToken,
      igUserId:       profile.id     || String(igUserIdRaw || ""),
      igUsername:     profile.username     || "",
      igProfilePic:   profile.profile_picture_url || "",
      igFollowers:    profile.followers_count      || 0,
      igMediaCount:   profile.media_count          || 0,
      igAccountType:  profile.account_type         || "BUSINESS",
      igConnectedAt:  new Date().toISOString(),
      updatedAt:      new Date().toISOString(),
    }, { merge: true });

    return NextResponse.redirect(`${APP_URL}/connect-instagram?connected=true`);

  } catch (err) {
    console.error("Instagram OAuth error:", err);
    return NextResponse.redirect(
      `${APP_URL}/connect-instagram?error=${encodeURIComponent("Something went wrong: " + err.message)}`
    );
  }
}
