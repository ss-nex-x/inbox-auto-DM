// app/api/auth/instagram/route.js
// GET /api/auth/instagram  →  Redirects user to Instagram OAuth (2025 - Instagram Login for Business)
import { NextResponse } from "next/server";
import { cookies }      from "next/headers";
import crypto           from "crypto";

export const dynamic = "force-dynamic";

export async function GET() {
  const APP_ID       = process.env.META_APP_ID;
  const APP_URL      = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const REDIRECT_URI = `${APP_URL}/api/auth/instagram/callback`;

  if (!APP_ID || APP_ID === "your_meta_app_id_here") {
    return new NextResponse(
      `<html><body style="font-family:sans-serif;padding:40px;background:#0a0a0f;color:#fff">
        <h2>⚠️ META_APP_ID not configured</h2>
        <p>Open <code>.env.local</code> and set your real <strong>META_APP_ID</strong>.</p>
        <p>Get it from: <a href="https://developers.facebook.com/apps" target="_blank" style="color:#f09433">developers.facebook.com/apps</a></p>
        <p>→ Your App → App Settings → Basic → App ID</p>
        <a href="/connect-instagram" style="color:#f471b5">← Go back</a>
      </body></html>`,
      { status: 400, headers: { "Content-Type": "text/html" } }
    );
  }

  // Generate a CSRF state token
  const state = crypto.randomBytes(16).toString("hex");

  // Store state in a short-lived cookie
  const cookieStore = await cookies();
  cookieStore.set("ig_oauth_state", state, {
    httpOnly: true,
    secure:   process.env.NODE_ENV === "production",
    maxAge:   600, // 10 minutes
    sameSite: "lax",
    path:     "/",
  });

  // ── Instagram Login for Business (2025) ──────────────────────────────────
  // Uses graph.facebook.com OAuth with instagram_business_* scopes.
  // This shows the Instagram login page (instagram.com/accounts/login)
  // when the user is not already logged into Facebook in the browser.
  //
  // Required setup in Meta App Dashboard:
  //   1. Add product: "Instagram" → "Instagram Login for Business"
  //   2. Add redirect URI: <APP_URL>/api/auth/instagram/callback
  //   3. Your Instagram account must be added as a Tester (if app is in Dev mode)
  //
  // Scopes:
  //   instagram_business_basic           → read profile, media
  //   instagram_business_manage_messages → send/receive DMs
  //   instagram_business_manage_comments → read & reply to comments

  const scopes = [
    "instagram_business_basic",
    "instagram_business_manage_messages",
    "instagram_business_manage_comments",
  ].join(",");

  const authUrl =
    `https://www.facebook.com/dialog/oauth` +
    `?client_id=${APP_ID}` +
    `&redirect_uri=${encodeURIComponent(REDIRECT_URI)}` +
    `&scope=${encodeURIComponent(scopes)}` +
    `&state=${state}` +
    `&response_type=code` +
    `&display=popup`;

  return NextResponse.redirect(authUrl);
}
