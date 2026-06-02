// GET /api/instagram/media
// Fetches the connected user's Instagram posts & reels for the media picker
import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebaseAdmin";

export const dynamic = "force-dynamic";

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get("userId");

    if (!userId) {
      return NextResponse.json({ media: [], error: "Missing userId parameter" }, { status: 400 });
    }

    const adminDb = getAdminDb();
    const snap = await adminDb.collection("settings").doc(userId).get();
    const { igAccessToken, igUserId } = snap.data() || {};

    if (!igAccessToken || !igUserId) {
      return NextResponse.json({ media: [], error: "No Instagram account connected" });
    }

    const res = await fetch(
      `https://graph.instagram.com/v21.0/${igUserId}/media` +
      `?fields=id,caption,media_type,thumbnail_url,media_url,permalink,comments_count,like_count` +
      `&access_token=${igAccessToken}&limit=24`
    );
    const data = await res.json();

    if (data.error) {
      return NextResponse.json({ media: [], error: data.error.message });
    }

    return NextResponse.json({ media: data.data || [] });
  } catch (err) {
    return NextResponse.json({ media: [], error: err.message });
  }
}
