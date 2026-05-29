// ─── Meta Webhook Handler (v2 — supports visual flow campaigns) ───────────────
import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebaseAdmin";
import { sendInstagramDM } from "@/lib/instagram";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const mode      = searchParams.get("hub.mode");
  const token     = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");
  if (mode === "subscribe" && token === process.env.VERIFY_TOKEN) {
    console.log("[Webhook] Verified ✓");
    return new Response(challenge, { status: 200 });
  }
  return new Response("Forbidden", { status: 403 });
}

export async function POST(req) {
  let body;
  try { body = await req.json(); } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (body.object === "instagram" || body.object === "page") {
    for (const entry of body.entry || []) {
      for (const change of entry.changes || []) {
        await processChange(change).catch(e => console.error("[Webhook] processChange error:", e.message));
      }
    }
  }
  return NextResponse.json({ status: "ok" });
}

async function processChange(change) {
  const field = change.field;
  const value = change.value;

  // Determine event type
  let eventType = null;
  let commentText = "";
  let senderId = "";
  let mediaId = "";

  if (field === "comments" || field === "mentions") {
    eventType = "comment";
    commentText = value?.text || "";
    senderId    = value?.from?.id || value?.sender?.id || "";
    mediaId     = value?.media?.id || value?.media_id || "";
  } else if (field === "messages") {
    eventType = "dm";
    commentText = value?.message?.text || "";
    senderId    = value?.sender?.id || "";
  } else if (field === "story_insights" || field === "story_mentions") {
    eventType = "story_reply";
    commentText = value?.text || "";
    senderId    = value?.from?.id || "";
  }

  if (!eventType || !senderId) return;

  console.log(`[Webhook] ${eventType} from ${senderId}: "${commentText}"`);

  const adminDb = getAdminDb();
  const snapshot = await adminDb.collection("campaigns").where("active", "==", true).get();
  const campaigns = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));

  for (const camp of campaigns) {
    const matched = matchCampaign(camp, { eventType, commentText, mediaId });
    if (!matched) continue;

    console.log(`[Webhook] Matched: "${camp.name}"`);

    // Get access token from settings
    const settingsDoc = await adminDb.collection("settings").doc("main").get();
    const token = settingsDoc.data()?.igAccessToken || process.env.INSTAGRAM_TOKEN;

    // Execute actions in order
    const actions = camp.actions || [];

    // Legacy support: if no actions array, fall back to old replyMessage
    if (actions.length === 0 && camp.replyMessage) {
      await sendInstagramDM(senderId, camp.replyMessage, token);
      await logLead(adminDb, { senderId, commentText, mediaId, camp, dmSent: true });
      await updateStats(adminDb, camp);
      continue;
    }

    for (const action of actions) {
      if (action.type === "message") {
        await sendInstagramDM(senderId, action.messageText, token);
      } else if (action.type === "follow_request") {
        // Send the follow-request message (user clicks button reply to continue)
        await sendInstagramDM(senderId, action.messageText, token);
      }
    }

    await logLead(adminDb, { senderId, commentText, mediaId, camp, dmSent: true });
    await updateStats(adminDb, camp);
    break; // only match first campaign per event
  }
}

function matchCampaign(camp, { eventType, commentText, mediaId }) {
  // ── New flow-based campaign ────────────────────────────────────────────────
  if (camp.trigger) {
    const t = camp.trigger;

    // 1. Trigger type must match event
    const typeMap = { comment: "comment", dm: "dm", story_reply: "story_reply" };
    if (t.type && typeMap[t.type] !== eventType) return false;

    // 2. Media filter (for comment triggers)
    if (eventType === "comment" && t.mediaOption === "specific") {
      if (!t.mediaIds?.length) return false;
      if (!t.mediaIds.includes(mediaId)) return false;
    }

    // 3. Keyword filter
    if (t.keywordOption === "specific") {
      if (!t.keywords?.trim()) return false;
      const kws = t.keywords.split(",").map(k => k.trim().toLowerCase()).filter(Boolean);
      const text = commentText.toLowerCase();
      return kws.some(kw => text.includes(kw));
    }

    return true; // keywordOption === "all"
  }

  // ── Legacy simple campaign ─────────────────────────────────────────────────
  if (camp.keyword && eventType === "comment") {
    const kws = camp.keyword.split(",").map(k => k.trim().toLowerCase());
    return kws.some(kw => commentText.toLowerCase().includes(kw));
  }

  return false;
}

async function logLead(adminDb, { senderId, commentText, mediaId, camp, dmSent }) {
  await adminDb.collection("leads").add({
    userId: senderId, commentText, mediaId,
    campaign: camp.name || camp.keyword || "",
    campaignId: camp.id, dmSent,
    timestamp: new Date().toISOString(),
  });
}

async function updateStats(adminDb, camp) {
  await adminDb.collection("campaigns").doc(camp.id).update({
    totalDMs: (camp.totalDMs || 0) + 1,
    lastTriggered: new Date().toISOString(),
  });
}
