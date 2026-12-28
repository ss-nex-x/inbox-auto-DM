// ─── Meta Webhook Handler (v3 — node-graph campaign executor) ─────────────────
import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebaseAdmin";
import { sendInstagramDM, replyToComment, buildFollowRequest, parseFollowPayload, isFollowing, getPersonName } from "@/lib/instagram";
import { fillName, usesName, personalizeCfg } from "@/lib/personalize";
import { executeGraph, getCampaignToken, getProfileUsername } from "@/lib/campaignRunner";
import { searchKnowledgeBase, generateKBReply } from "@/lib/kbAgent";

export const dynamic = "force-dynamic";

/* ────────────────────────────────────────────────────────────────────────────
   GET  — Meta webhook verification
   ──────────────────────────────────────────────────────────────────────────── */
export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const mode      = searchParams.get("hub.mode");
  const token     = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");
  if (mode === "subscribe" && token === process.env.VERIFY_TOKEN) {
    console.log("[Webhook] ✅ Verified");
    return new Response(challenge, { status: 200 });
  }
  return new Response("Forbidden", { status: 403 });
}

/* ────────────────────────────────────────────────────────────────────────────
   POST  — Incoming Instagram events
   ──────────────────────────────────────────────────────────────────────────── */
export async function POST(req) {
  let body;
  try { body = await req.json(); }
  catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }

  console.log("[Webhook] Received payload:", JSON.stringify(body).slice(0, 500));

  // Log to Firestore for diagnostics
  try {
    const adminDb = getAdminDb();
    await adminDb.collection("webhook_logs").add({
      timestamp: new Date().toISOString(),
      payload: body,
    });
    // Keep only the last 50 logs to prevent Firestore bloat
    const logsSnap = await adminDb.collection("webhook_logs").orderBy("timestamp", "desc").get();
    if (logsSnap.size > 50) {
      const deletePromises = logsSnap.docs.slice(50).map(doc => doc.ref.delete());
      await Promise.all(deletePromises);
    }
  } catch (err) {
    console.error("[Webhook] Diagnostics logging error:", err.message);
  }

  if (body.object === "instagram" || body.object === "page") {
    for (const entry of body.entry || []) {
      const recipientId = entry.id || "";
      // Messaging events (DMs, story replies)
      for (const msg of entry.messaging || []) {
        await processMessaging(msg, recipientId).catch(e =>
          console.error("[Webhook] processMessaging error:", e.message, e.stack)
        );
      }
      // Change events (comments, mentions)
      for (const change of entry.changes || []) {
        await processChange(change, recipientId).catch(e =>
          console.error("[Webhook] processChange error:", e.message, e.stack)
        );
      }
    }
  }
  return NextResponse.json({ status: "ok" });
}

/* ────────────────────────────────────────────────────────────────────────────
   Parse comment / mention changes
   ──────────────────────────────────────────────────────────────────────────── */
async function processChange(change, recipientId) {
  const field = change.field;
  const value = change.value;

  let eventType   = null;
  let commentText = "";
  let senderId    = "";
  let mediaId     = "";
  let commentId   = "";
  const username  = value?.from?.username || "";

  if (field === "comments" || field === "mentions") {
    eventType   = "comment";
    commentText = value?.text || "";
    senderId    = value?.from?.id || value?.sender?.id || "";
    mediaId     = value?.media?.id || value?.media_id || "";
    commentId   = value?.id || "";
  } else if (field === "story_insights" || field === "story_mentions") {
    eventType   = "story_reply";
    commentText = value?.text || "";
    senderId    = value?.from?.id || "";
  } else {
    return; // not handled here — DMs come through entry.messaging
  }

  if (!eventType || !senderId) return;
  if (senderId === recipientId) return; // our own comment or public reply
  await runCampaigns({ eventType, commentText, senderId, mediaId, commentId, recipientId, username });
}

/* ────────────────────────────────────────────────────────────────────────────
   Parse DM / story-reply messaging events
   ──────────────────────────────────────────────────────────────────────────── */
async function processMessaging(msg, recipientId) {
  // Ignore echo messages (sent by the page itself)
  if (msg.message?.is_echo) return;

  const senderId = msg.sender?.id || "";
  if (!senderId) return;

  if (msg.postback) {
    const payload = msg.postback.payload || "";
    console.log(`[Webhook] Postback received: payload="${payload}" title="${msg.postback.title}"`);
    
    const follow = parseFollowPayload(payload);
    if (follow) {
      await resumeAfterFollow(follow, senderId);
      return;
    }

    let eventType = "persistent_menu";
    if (payload.startsWith("ICE_BREAKER_")) {
      eventType = "ice_breaker";
    }
    
    await runCampaigns({ eventType, commentText: payload, senderId, mediaId: "", recipientId });
  } else {
    const commentText = msg.message?.text || "";
    const eventType   = "dm";
    await runCampaigns({ eventType, commentText, senderId, mediaId: "", recipientId });
  }
}

/* ────────────────────────────────────────────────────────────────────────────
   Follow button tapped: check the follow, then continue on the Yes or No path
   ──────────────────────────────────────────────────────────────────────────── */
async function resumeAfterFollow({ campaignId, nodeId }, senderId) {
  const adminDb = getAdminDb();
  const doc = await adminDb.collection("campaigns").doc(campaignId).get();
  if (!doc.exists) return;
  const camp = { id: doc.id, ...doc.data() };
  if (!camp.active) return;

  const accessToken = await getCampaignToken(adminDb, camp);
  if (!accessToken) {
    console.error(`[Webhook] ❌ No access token found for campaign owner: ${camp.ownerId || "legacy"}`);
    return;
  }

  // If Instagram can't confirm either way, trust the person rather than block them
  const following = (await isFollowing(senderId, accessToken)) !== false;
  console.log(`[Webhook] Follow button tapped: ${following ? "Yes" : "No"} path`);

  // Edges without a Yes/No handle (templates, older campaigns) count as Yes
  const startIds = (camp.edges || [])
    .filter(e => e.source === nodeId && (e.sourceHandle !== "out-no") === following)
    .map(e => e.target);

  if (!following && startIds.length === 0) {
    // Nothing on the No path: ask again so they still have a button to tap
    const raw = camp.nodeCfgs?.[nodeId] || {};
    const cfg = usesName(raw) ? personalizeCfg(raw, await getPersonName(senderId, accessToken)) : raw;
    const username = await getProfileUsername(adminDb, camp, accessToken);
    await sendInstagramDM(
      { id: senderId }, buildFollowRequest(camp.id, nodeId, cfg, { username, retry: true }), accessToken
    );
    return;
  }
  await executeGraph(camp, { senderId, accessToken, adminDb, startIds });
}

/* Replies say "check your DM", so stay quiet when the DM did not go out */
async function postPublicReply(adminDb, camp, { commentId, senderId, accessToken, dmSent, username }) {
  const replies = Array.isArray(camp.commentReplies) ? camp.commentReplies.filter(r => r?.trim()) : [];
  if (!camp.commentReplyEnabled || !commentId || !dmSent || replies.length === 0) return;
  try {
    const reply = replies[Math.floor(Math.random() * replies.length)];
    await replyToComment(commentId, fillName(reply, username && `@${username}`), accessToken);
    console.log(`[Webhook] 💬 Public reply posted on comment ${commentId}`);
  } catch (err) {
    console.error(`[Webhook] ❌ Public reply failed: ${err.message}`);
    await adminDb.collection("webhook_errors").add({
      timestamp: new Date().toISOString(),
      error: err.message,
      commentId,
      senderId,
      type: "comment_reply"
    });
  }
}

/* ────────────────────────────────────────────────────────────────────────────
   Core: find matching campaigns and execute their node graphs
   ──────────────────────────────────────────────────────────────────────────── */
async function runCampaigns({ eventType, commentText, senderId, mediaId, commentId, recipientId, username }) {
  console.log(`[Webhook] Event: ${eventType} | sender: ${senderId} | text: "${commentText}" | mediaId: "${mediaId}" | commentId: "${commentId}" | recipientId: "${recipientId}"`);

  const adminDb  = getAdminDb();

  // Load active campaigns
  const snap     = await adminDb.collection("campaigns").where("active", "==", true).get();
  const campaigns = snap.docs.map(d => ({ id: d.id, ...d.data() }));

  // Our own public replies can come back as comments; answering them would loop forever
  if (eventType === "comment" && campaigns.some(c =>
    Array.isArray(c.commentReplies) && c.commentReplies.some(r => r?.trim() === commentText.trim())
  )) {
    console.log("[Webhook] Comment is one of our own public replies, skipping.");
    return;
  }

  let campaignMatched = false;

  for (const camp of campaigns) {
    console.log(`[Webhook] Checking campaign: "${camp.name}" (id: ${camp.id})`);
    const matched = matchCampaign(camp, { eventType, commentText, mediaId });
    if (!matched) {
      console.log(`[Webhook] ↳ No match.`);
      continue;
    }

    console.log(`[Webhook] ✅ Matched campaign: "${camp.name}"`);
    campaignMatched = true;

    const accessToken = await getCampaignToken(adminDb, camp);

    if (!accessToken) {
      console.error(`[Webhook] ❌ No access token found for campaign owner: ${camp.ownerId || "legacy"}`);
      continue;
    }

    // Execute the node graph
    const dmSent = await executeGraph(camp, { senderId, accessToken, adminDb, commentId, username });
    if (eventType === "comment") await postPublicReply(adminDb, camp, { commentId, senderId, accessToken, dmSent, username });

    // Log lead + update stats
    await logLead(adminDb, { senderId, commentText, mediaId, commentId, username, camp, dmSent });
    await updateStats(adminDb, camp);
    break; // one campaign per event
  }

  // Knowledge Base agent fallback if no campaign matched and this is a DM/story reply
  if (!campaignMatched && (eventType === "dm" || eventType === "story_reply")) {
    console.log(`[Webhook] No campaign matched. Checking Knowledge Base fallback for recipient: ${recipientId}`);
    if (!recipientId) {
      console.log("[Webhook] Missing recipientId. Cannot fetch settings.");
      return;
    }

    try {
      // Find the user settings matching this igUserId
      const settingsSnap = await adminDb.collection("settings").where("igUserId", "==", recipientId).get();
      if (settingsSnap.empty) {
        console.log(`[Webhook] No user settings found for igUserId: ${recipientId}`);
        return;
      }

      const settingsDoc = settingsSnap.docs[0];
      const settingsData = settingsDoc.data();
      const ownerId = settingsDoc.id;

      if (!settingsData.kbEnabled) {
        console.log(`[Webhook] KB fallback is disabled for user: ${ownerId}`);
        return;
      }

      const accessToken = settingsData.igAccessToken;
      if (!accessToken) {
        console.error(`[Webhook] ❌ No access token found for KB user: ${ownerId}`);
        return;
      }

      // Load active knowledge base entries for this user
      const kbSnap = await adminDb
        .collection("knowledge_base")
        .where("ownerId", "==", ownerId)
        .where("active", "==", true)
        .get();

      const entries = kbSnap.docs.map(d => ({ id: d.id, ...d.data() }));

      if (entries.length === 0) {
        console.log(`[Webhook] No active KB entries found for user: ${ownerId}`);
        return;
      }

      // Search with Fuse.js
      const matches = searchKnowledgeBase(entries, commentText, 3);

      if (matches.length === 0) {
        console.log(`[Webhook] No matching KB entries found for message: "${commentText}"`);
        return;
      }

      const businessName = settingsData.businessName || "Inbox Automation DM";

      // Generate reply via Gemini (falls back to direct answer if no key)
      const reply = await generateKBReply({
        userMessage: commentText,
        matches,
        businessName,
      });

      if (reply) {
        const recipient = commentId ? { comment_id: commentId } : { id: senderId };
        console.log(`[Webhook] 📨 Sending KB Agent DM (recipient: ${JSON.stringify(recipient)}): "${reply.slice(0, 60)}..."`);
        await sendInstagramDM(recipient, reply, accessToken);

        // Log KB lead
        await logKBLead(adminDb, { senderId, commentText, mediaId, ownerId, dmSent: true });
      }
    } catch (err) {
      console.error("[Webhook] Knowledge Base fallback execution error:", err.message, err.stack);
    }
  }
}

/* ────────────────────────────────────────────────────────────────────────────
   matchCampaign  — reads the NEW builder schema
   Builder saves:
     camp.trigger            = "comment" | "dm" | "story_reply" | ...  (string)
     camp.triggerAllMessages = true | false
     camp.keywords           = ["link", "free"]   (array of strings)
     camp.mediaScope         = "all" | "specific" | "position"
     camp.mediaId            = "17854321..."
   ──────────────────────────────────────────────────────────────────────────── */
function matchCampaign(camp, { eventType, commentText, mediaId }) {

  // ── 1. Trigger type must match ─────────────────────────────────────────────
  const campTrigger = (typeof camp.trigger === "string")
    ? camp.trigger          // new schema: "comment"
    : camp.trigger?.type;   // old schema fallback

  if (campTrigger && campTrigger !== eventType) {
    console.log(`[Webhook]   trigger mismatch: campaign wants "${campTrigger}", got "${eventType}"`);
    return false;
  }

  // ── 1b. Persistent Menu / Ice Breaker exact payload matching ───────────────
  if (eventType === "persistent_menu") {
    const isMatch = commentText === `PERSISTENT_MENU_${camp.id}`;
    if (!isMatch) {
      console.log(`[Webhook]   persistent_menu mismatch: campaign is "${camp.id}", clicked payload was "${commentText}"`);
    }
    return isMatch;
  }

  if (eventType === "ice_breaker") {
    const isMatch = commentText === `ICE_BREAKER_${camp.id}`;
    if (!isMatch) {
      console.log(`[Webhook]   ice_breaker mismatch: campaign is "${camp.id}", clicked payload was "${commentText}"`);
    }
    return isMatch;
  }

  // ── 2. Media filter (only for comment triggers) ────────────────────────────
  if (eventType === "comment" && camp.mediaScope === "specific") {
    if (!camp.mediaId) return false;
    if (mediaId && camp.mediaId !== mediaId) {
      console.log(`[Webhook]   mediaId mismatch: campaign "${camp.mediaId}" vs event "${mediaId}"`);
      return false;
    }
  }

  // ── 3. Keyword filter ──────────────────────────────────────────────────────
  if (camp.triggerAllMessages) {
    // Trigger on every event matching the type
    return true;
  }

  // New builder: keywords is an array
  if (Array.isArray(camp.keywords) && camp.keywords.length > 0) {
    const text = commentText.toLowerCase();
    const matched = camp.keywords.some(kw => text.includes(kw.toLowerCase()));
    if (!matched) {
      console.log(`[Webhook]   keyword mismatch: "${commentText}" vs [${camp.keywords.join(", ")}]`);
    }
    return matched;
  }

  // Legacy: keywords stored as comma-separated string
  if (typeof camp.keyword === "string" && camp.keyword.trim()) {
    const kws = camp.keyword.split(",").map(k => k.trim().toLowerCase());
    return kws.some(kw => commentText.toLowerCase().includes(kw));
  }

  // Legacy: keyword (single field)
  if (typeof camp.keywords === "string" && camp.keywords.trim()) {
    const kws = camp.keywords.split(",").map(k => k.trim().toLowerCase());
    return kws.some(kw => commentText.toLowerCase().includes(kw));
  }

  // No keyword filter → match everything of this trigger type
  return true;
}

/* ────────────────────────────────────────────────────────────────────────────
   Helpers
   ──────────────────────────────────────────────────────────────────────────── */
async function logLead(adminDb, { senderId, commentText, mediaId, commentId, username, camp, dmSent }) {
  await adminDb.collection("leads").add({
    userId:     senderId,
    username:   username || "",
    commentId:  commentId || "",
    commentText,
    mediaId:    mediaId || "",
    campaign:   camp.name || "",
    campaignId: camp.id,
    ownerId:    camp.ownerId || "",
    dmSent,
    timestamp:  new Date().toISOString(),
  });
}

async function logKBLead(adminDb, { senderId, commentText, mediaId, ownerId, dmSent }) {
  await adminDb.collection("leads").add({
    userId:     senderId,
    commentText,
    mediaId:    mediaId || "",
    campaign:   "Knowledge Base Agent",
    campaignId: "kb_agent",
    ownerId:    ownerId || "",
    dmSent,
    timestamp:  new Date().toISOString(),
  });
}

async function updateStats(adminDb, camp) {
  await adminDb.collection("campaigns").doc(camp.id).update({
    totalDMs:     (camp.totalDMs || 0) + 1,
    lastTriggered: new Date().toISOString(),
  });
}
