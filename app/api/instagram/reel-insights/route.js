// GET /api/instagram/reel-insights
// Fetches connected user's reels + per-reel insights from Instagram Graph API
import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebaseAdmin";

export const dynamic = "force-dynamic";

/** Safely parse an insights metric value from the API response item */
function parseMetricValue(item) {
  if (!item) return 0;
  // Newer API: direct `value` field
  if (typeof item.value === "number") return item.value;
  // Older API: nested inside values[]
  if (Array.isArray(item.values) && item.values.length > 0) {
    return item.values[0]?.value ?? 0;
  }
  // total_value format (breakdown responses)
  if (item.total_value?.value != null) return item.total_value.value;
  return 0;
}

/** Fetch insights for a single reel, trying multiple metric sets */
async function fetchReelInsights(reelId, token) {
  const metrics = {};

  // Primary metric set for Reels (Graph API v21)
  const primaryMetrics = [
    "ig_reels_aggregated_all_plays_count",
    "ig_reels_avg_watch_time",
    "plays",
    "reach",
    "likes",
    "comments",
    "shares",
    "saved",
    "follows",
    "total_interactions",
  ].join(",");

  try {
    const res = await fetch(
      `https://graph.instagram.com/v21.0/${reelId}/insights` +
      `?metric=${primaryMetrics}&period=lifetime&access_token=${token}`
    );
    const data = await res.json();

    if (data.data && Array.isArray(data.data)) {
      data.data.forEach(item => {
        metrics[item.name] = parseMetricValue(item);
      });
    } else if (data.error) {
      // Primary set failed — try minimal fallback set
      const fallbackRes = await fetch(
        `https://graph.instagram.com/v21.0/${reelId}/insights` +
        `?metric=reach,likes,comments,shares,saved&period=lifetime&access_token=${token}`
      );
      const fallbackData = await fallbackRes.json();
      if (fallbackData.data && Array.isArray(fallbackData.data)) {
        fallbackData.data.forEach(item => {
          metrics[item.name] = parseMetricValue(item);
        });
      }
    }
  } catch (_) {
    // silently skip
  }

  return metrics;
}

/** Fetch follower vs non-follower reach breakdown */
async function fetchReachBreakdown(reelId, token, totalReach) {
  let followerReach = 0;
  let nonFollowerReach = 0;

  try {
    const res = await fetch(
      `https://graph.instagram.com/v21.0/${reelId}/insights` +
      `?metric=reach&period=lifetime&breakdown=follow_type&access_token=${token}`
    );
    const data = await res.json();

    if (data.data && data.data[0]) {
      const item = data.data[0];
      // breakdown results
      const results =
        item.total_value?.breakdowns?.[0]?.results ||
        item.values?.[0]?.breakdowns?.[0]?.results ||
        [];

      results.forEach(b => {
        const dims = b.dimension_values || [];
        if (dims.some(d => d === "FOLLOWER" || d === "follower")) {
          followerReach = b.value || 0;
        }
        if (dims.some(d => d === "NON_FOLLOWER" || d === "non_follower")) {
          nonFollowerReach = b.value || 0;
        }
      });
    }
  } catch (_) {
    // breakdown not available
  }

  // Fallback: if breakdown gave nothing, estimate from reach
  if (followerReach === 0 && nonFollowerReach === 0 && totalReach > 0) {
    nonFollowerReach = totalReach;
  }

  return { followerReach, nonFollowerReach };
}

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get("userId");

    if (!userId) {
      return NextResponse.json({ reels: [], error: "Missing userId" }, { status: 400 });
    }

    const adminDb = getAdminDb();
    const snap = await adminDb.collection("settings").doc(userId).get();
    const { igAccessToken, igUserId } = snap.data() || {};

    if (!igAccessToken || !igUserId) {
      return NextResponse.json({
        reels: [],
        error: "No Instagram account connected. Please connect your account first.",
      });
    }

    // ── Step 1: Fetch media list, requesting video_view_count directly ──
    const mediaRes = await fetch(
      `https://graph.instagram.com/v21.0/${igUserId}/media` +
      `?fields=id,caption,media_type,media_product_type,thumbnail_url,media_url,` +
      `permalink,timestamp,like_count,comments_count,video_view_count` +
      `&access_token=${igAccessToken}&limit=50`
    );
    const mediaData = await mediaRes.json();

    if (mediaData.error) {
      return NextResponse.json({ reels: [], error: mediaData.error.message });
    }

    const allMedia = mediaData.data || [];

    // Keep only Reels
    const reelsOnly = allMedia.filter(
      m => m.media_product_type === "REELS" || m.media_type === "VIDEO"
    );

    // ── Step 2: Enrich each reel with insights ──
    const reelsWithInsights = await Promise.all(
      reelsOnly.map(async (reel) => {
        const insightMetrics = await fetchReelInsights(reel.id, igAccessToken);

        // Plays: try all known field names
        const plays =
          insightMetrics.ig_reels_aggregated_all_plays_count ||
          insightMetrics.plays ||
          insightMetrics.video_views ||
          reel.video_view_count ||
          0;

        const totalReach = insightMetrics.reach || 0;

        // Reach breakdown
        const { followerReach, nonFollowerReach } = await fetchReachBreakdown(
          reel.id, igAccessToken, totalReach
        );

        return {
          id: reel.id,
          title: (reel.caption || "").slice(0, 80) || `Reel ${reel.id.slice(-6)}`,
          caption: reel.caption || "",
          permalink: reel.permalink || "",
          thumbnail: reel.thumbnail_url || reel.media_url || null,
          datePosted: reel.timestamp ? reel.timestamp.slice(0, 10) : "",
          views: plays,
          reach: totalReach,
          followerReach,
          nonFollowerReach: nonFollowerReach || Math.max(0, totalReach - followerReach),
          likes: insightMetrics.likes || reel.like_count || 0,
          comments: insightMetrics.comments || reel.comments_count || 0,
          shares: insightMetrics.shares || 0,
          saves: insightMetrics.saved || 0,
          newFollowers: insightMetrics.follows || 0,
          totalInteractions: insightMetrics.total_interactions || 0,
          avgWatchTime: insightMetrics.ig_reels_avg_watch_time || 0,
          // raw for debugging
          _rawInsights: insightMetrics,
        };
      })
    );

    // Sort newest first
    reelsWithInsights.sort((a, b) => b.datePosted.localeCompare(a.datePosted));

    return NextResponse.json({ reels: reelsWithInsights });
  } catch (err) {
    return NextResponse.json({ reels: [], error: err.message }, { status: 500 });
  }
}
