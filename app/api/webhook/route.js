// ─── Meta Webhook Handler ─────────────────────────────────────────────────────
// app/api/webhook/route.js
//
// GET  → Meta verification handshake
// POST → Receives comment events → keyword match → send DM → log lead

import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebaseAdmin";
import { sendInstagramDM } from "@/lib/instagram";
import { matchKeyword } from "@/lib/keywords";

// ── GET: Verify webhook with Meta ─────────────────────────────────────────────
export async function GET(req) {
  const { searchParams } = new URL(req.url);

  const mode      = searchParams.get("hub.mode");
  const token     = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  if (mode === "subscribe" && token === process.env.VERIFY_TOKEN) {
    console.log("[Webhook] Verified ✓");
    return new Response(challenge, { status: 200 });
  }

  console.warn("[Webhook] Verification failed — token mismatch");
  return new Response("Forbidden", { status: 403 });
}

// ── POST: Handle incoming comment events ──────────────────────────────────────
export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  // Meta sends a "test" ping — always acknowledge
  if (body.object === "instagram" || body.object === "page") {
    const entries = body.entry || [];

    for (const entry of entries) {
      const changes = entry.changes || [];

      for (const change of changes) {
        await processChange(change);
      }
    }
  }

  // Meta requires a 200 response quickly (within 20s)
  return NextResponse.json({ status: "ok" }, { status: 200 });
}

// ── Core processing logic ─────────────────────────────────────────────────────
async function processChange(change) {
  const field = change.field;
  const value = change.value;

  // We handle both "comments" and "mentions" fields
  if (field !== "comments" && field !== "mentions") return;

  const commentText = value?.text || "";
  const senderId    = value?.from?.id || value?.sender?.id || "";
  const mediaId     = value?.media?.id || value?.media_id || "";

  if (!senderId || !commentText) return;

  console.log(`[Webhook] Comment from ${senderId}: "${commentText}"`);

  try {
    // Load active campaigns from Firestore
    const adminDb = getAdminDb();
    const snapshot = await adminDb
      .collection("campaigns")
      .where("active", "==", true)
      .get();

    const campaigns = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    // Match keyword
    const matched = matchKeyword(commentText, campaigns);
    if (!matched) {
      console.log("[Webhook] No keyword match — skipping");
      return;
    }

    console.log(`[Webhook] Matched campaign: "${matched.keyword}"`);

    // Send DM
    const token = matched.accountToken || process.env.INSTAGRAM_TOKEN;
    await sendInstagramDM(senderId, matched.replyMessage, token);

    // Log lead to Firestore
    await adminDb.collection("leads").add({
      userId:      senderId,
      commentText: commentText,
      mediaId:     mediaId,
      campaign:    matched.keyword,
      campaignId:  matched.id,
      dmSent:      true,
      timestamp:   new Date().toISOString(),
    });

    // Update campaign stats
    await adminDb.collection("campaigns").doc(matched.id).update({
      totalDMs: (matched.totalDMs || 0) + 1,
      lastTriggered: new Date().toISOString(),
    });

    console.log(`[Webhook] DM sent ✓ to ${senderId}`);
  } catch (err) {
    console.error("[Webhook] Error:", err.message);

    // Log failed attempt
    try {
      await getAdminDb().collection("leads").add({
        userId:      senderId,
        commentText: commentText,
        campaign:    "error",
        dmSent:      false,
        error:       err.message,
        timestamp:   new Date().toISOString(),
      });
    } catch (_) {
      // Silently ignore secondary logging errors
    }
  }
}
