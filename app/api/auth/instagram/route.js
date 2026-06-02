// app/api/auth/instagram/route.js
// GET /api/auth/instagram  →  Redirects to Instagram's own OAuth login page
import { NextResponse } from "next/server";
import { cookies }      from "next/headers";
import crypto           from "crypto";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const userId = searchParams.get("userId") || "main";

  const APP_ID       = process.env.META_APP_ID;
  const APP_URL      = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const REDIRECT_URI = `${APP_URL}/api/auth/instagram/callback`;

  if (!APP_ID || APP_ID === "your_meta_app_id_here") {
    return new NextResponse(
      `<html><body style="font-family:sans-serif;padding:40px;background:#0a0a0f;color:#fff">
        <h2>⚠️ META_APP_ID not configured</h2>
        <p>Add your real <strong>META_APP_ID</strong> to .env.local</p>
        <p>Get it from: <a href="https://developers.facebook.com/apps" style="color:#f09433">developers.facebook.com/apps</a></p>
        <a href="/connect-instagram" style="color:#f471b5">← Go back</a>
      </body></html>`,
      { status: 400, headers: { "Content-Type": "text/html" } }
    );
  }

  // Generate CSRF state token and include userId to flow back in the redirect callback
  const randomBytes = crypto.randomBytes(16).toString("hex");
  const state = `${userId}:${randomBytes}`;

  const cookieStore = await cookies();
  cookieStore.set("ig_oauth_state", state, {
    httpOnly: true,
    secure:   process.env.NODE_ENV === "production",
    maxAge:   600,
    sameSite: "lax",
    path:     "/",
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // IMPORTANT: Use instagram.com/oauth/authorize (NOT facebook.com/dialog/oauth)
  //
  // instagram_business_basic           → valid ONLY with instagram.com/oauth/authorize
  // instagram_business_manage_messages → valid ONLY with instagram.com/oauth/authorize
  // instagram_business_manage_comments → valid ONLY with instagram.com/oauth/authorize
  //
  // Token exchange then uses api.instagram.com/oauth/access_token (POST)
  //
  // Required in Meta App Dashboard:
  //   Products → Instagram → "Instagram Login for Business" → Set Up
  //   Valid OAuth Redirect URIs → add: <APP_URL>/api/auth/instagram/callback
  //   If app is in Dev mode → Roles → Add your IG account as Instagram Tester
  // ─────────────────────────────────────────────────────────────────────────────

  const scopes = [
    "instagram_business_basic",
    "instagram_business_manage_messages",
    "instagram_business_manage_comments",
    "instagram_business_content_publish",
    "instagram_business_manage_insights",
  ].join(",");

  // Matches the exact working URL format with force_reauth=true and state parameter
  const authUrl =
    `https://www.instagram.com/oauth/authorize` +
    `?force_reauth=true` +
    `&client_id=${APP_ID}` +
    `&redirect_uri=${encodeURIComponent(REDIRECT_URI)}` +
    `&response_type=code` +
    `&scope=${encodeURIComponent(scopes)}` +
    `&state=${state}`;

  return NextResponse.redirect(authUrl);
}
