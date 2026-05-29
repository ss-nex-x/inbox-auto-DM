// app/api/auth/instagram/callback/route.js
// GET /api/auth/instagram/callback  →  Handles Instagram OAuth callback (2025 - Instagram Login for Business)
import { NextResponse } from "next/server";
import { cookies }      from "next/headers";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const code  = searchParams.get("code");
  const state = searchParams.get("state");
  const error = searchParams.get("error");
  const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  // ── User denied permission ──────────────────────────────────────────────────
  if (error) {
    return NextResponse.redirect(
      `${APP_URL}/connect-instagram?error=${encodeURIComponent("Access denied. Please try again.")}`
    );
  }

  // ── Validate CSRF state ─────────────────────────────────────────────────────
  const cookieStore = await cookies();
  const savedState  = cookieStore.get("ig_oauth_state")?.value;

  if (!savedState || savedState !== state) {
    return NextResponse.redirect(
      `${APP_URL}/connect-instagram?error=${encodeURIComponent("Security check failed. Please try again.")}`
    );
  }

  // Clear state cookie
  cookieStore.delete("ig_oauth_state");

  const APP_ID       = process.env.META_APP_ID;
  const APP_SECRET   = process.env.META_APP_SECRET;
  const REDIRECT_URI = `${APP_URL}/api/auth/instagram/callback`;

  try {
    // ── Step 1: Exchange code → short-lived user access token ─────────────────
    // Use graph.facebook.com (NOT api.instagram.com — that was deprecated Dec 2024)
    const tokenRes = await fetch(
      `https://graph.facebook.com/v21.0/oauth/access_token` +
      `?client_id=${APP_ID}` +
      `&client_secret=${APP_SECRET}` +
      `&redirect_uri=${encodeURIComponent(REDIRECT_URI)}` +
      `&code=${code}`
    );

    const tokenData = await tokenRes.json();

    if (tokenData.error) {
      console.error("Token exchange error:", tokenData.error);
      return NextResponse.redirect(
        `${APP_URL}/connect-instagram?error=${encodeURIComponent(
          tokenData.error.message || "Token exchange failed."
        )}`
      );
    }

    const shortLivedToken = tokenData.access_token;

    // ── Step 2: Exchange for long-lived token (valid ~60 days) ───────────────
    const longRes = await fetch(
      `https://graph.facebook.com/v21.0/oauth/access_token` +
      `?grant_type=fb_exchange_token` +
      `&client_id=${APP_ID}` +
      `&client_secret=${APP_SECRET}` +
      `&fb_exchange_token=${shortLivedToken}`
    );

    const longData    = await longRes.json();
    const accessToken = longData.access_token || shortLivedToken;

    // ── Step 3: Get the user's Instagram Business Account ────────────────────
    // First get their Facebook Pages
    const pagesRes  = await fetch(
      `https://graph.facebook.com/v21.0/me/accounts` +
      `?access_token=${accessToken}`
    );
    const pagesData = await pagesRes.json();
    const page      = pagesData?.data?.[0];

    if (!page) {
      return NextResponse.redirect(
        `${APP_URL}/connect-instagram?error=${encodeURIComponent(
          "No Facebook Page found. Please connect a Page to your Instagram Business account first."
        )}`
      );
    }

    const pageToken = page.access_token;
    const pageId    = page.id;

    // Then get the IG Business Account linked to that Page
    const igRes  = await fetch(
      `https://graph.facebook.com/v21.0/${pageId}` +
      `?fields=instagram_business_account` +
      `&access_token=${pageToken}`
    );
    const igData       = await igRes.json();
    const igBusinessId = igData?.instagram_business_account?.id;

    if (!igBusinessId) {
      return NextResponse.redirect(
        `${APP_URL}/connect-instagram?error=${encodeURIComponent(
          "No Instagram Business Account linked. Go to Instagram → Settings → Account Type → Switch to Professional Account, then link it to your Facebook Page."
        )}`
      );
    }

    // ── Step 4: Get Instagram profile info ───────────────────────────────────
    const profileRes  = await fetch(
      `https://graph.facebook.com/v21.0/${igBusinessId}` +
      `?fields=id,username,profile_picture_url,followers_count,account_type` +
      `&access_token=${pageToken}`
    );
    const profileData = await profileRes.json();

    // ── Step 5: Save to Firestore (server-side, Firebase Admin SDK) ──────────
    const admin = await import("firebase-admin");

    let firebaseApp;
    if (!admin.default.apps.length) {
      const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
      firebaseApp = admin.default.initializeApp({
        credential: admin.default.credential.cert(serviceAccount),
      });
    } else {
      firebaseApp = admin.default.apps[0];
    }

    const db = admin.default.firestore(firebaseApp);

    await db.collection("settings").doc("main").set({
      // Instagram Business Account
      igAccessToken:  pageToken,
      igUserId:       igBusinessId,
      igUsername:     profileData.username  || "",
      igProfilePic:   profileData.profile_picture_url || "",
      igFollowers:    profileData.followers_count || 0,
      igAccountType:  profileData.account_type || "BUSINESS",
      // Facebook Page (used for API calls)
      fbPageId:       pageId,
      fbPageName:     page.name || "",
      // Meta
      igConnectedAt:  new Date().toISOString(),
      updatedAt:      new Date().toISOString(),
    }, { merge: true });

    // ── Step 6: Redirect to success ──────────────────────────────────────────
    return NextResponse.redirect(`${APP_URL}/connect-instagram?connected=true`);

  } catch (err) {
    console.error("Instagram OAuth callback error:", err);
    return NextResponse.redirect(
      `${APP_URL}/connect-instagram?error=${encodeURIComponent(
        "Something went wrong: " + err.message
      )}`
    );
  }
}
