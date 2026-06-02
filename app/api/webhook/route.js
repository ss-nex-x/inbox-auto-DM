// ─── Meta Webhook Handler (v3 — node-graph campaign executor) ─────────────────
import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebaseAdmin";
import { sendInstagramDM } from "@/lib/instagram";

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
      // Messaging events (DMs, story replies)
      for (const msg of entry.messaging || []) {
        await processMessaging(msg).catch(e =>
          console.error("[Webhook] processMessaging error:", e.message, e.stack)
        );
      }
      // Change events (comments, mentions)
      for (const change of entry.changes || []) {
        await processChange(change).catch(e =>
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
async function processChange(change) {
  const field = change.field;
  const value = change.value;

  let eventType   = null;
  let commentText = "";
  let senderId    = "";
  let mediaId     = "";
  let commentId   = "";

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
  await runCampaigns({ eventType, commentText, senderId, mediaId, commentId });
}

/* ────────────────────────────────────────────────────────────────────────────
   Parse DM / story-reply messaging events
   ──────────────────────────────────────────────────────────────────────────── */
async function processMessaging(msg) {
  // Ignore echo messages (sent by the page itself)
  if (msg.message?.is_echo) return;

  const senderId = msg.sender?.id || "";
  if (!senderId) return;

  if (msg.postback) {
    const payload = msg.postback.payload || "";
    console.log(`[Webhook] Postback received: payload="${payload}" title="${msg.postback.title}"`);
    
    let eventType = "persistent_menu";
    if (payload.startsWith("ICE_BREAKER_")) {
      eventType = "ice_breaker";
    }
    
    await runCampaigns({ eventType, commentText: payload, senderId, mediaId: "" });
  } else {
    const commentText = msg.message?.text || "";
    const eventType   = "dm";
    await runCampaigns({ eventType, commentText, senderId, mediaId: "" });
  }
}

/* ────────────────────────────────────────────────────────────────────────────
   Core: find matching campaigns and execute their node graphs
   ──────────────────────────────────────────────────────────────────────────── */
async function runCampaigns({ eventType, commentText, senderId, mediaId, commentId }) {
  console.log(`[Webhook] Event: ${eventType} | sender: ${senderId} | text: "${commentText}" | mediaId: "${mediaId}" | commentId: "${commentId}"`);

  const adminDb  = getAdminDb();

  // Load active campaigns
  const snap     = await adminDb.collection("campaigns").where("active", "==", true).get();
  const campaigns = snap.docs.map(d => ({ id: d.id, ...d.data() }));

  if (campaigns.length === 0) {
    console.log("[Webhook] No active campaigns found.");
    return;
  }

  for (const camp of campaigns) {
    console.log(`[Webhook] Checking campaign: "${camp.name}" (id: ${camp.id})`);
    const matched = matchCampaign(camp, { eventType, commentText, mediaId });
    if (!matched) {
      console.log(`[Webhook] ↳ No match.`);
      continue;
    }

    console.log(`[Webhook] ✅ Matched campaign: "${camp.name}"`);

    // Fetch the correct access token for this campaign's owner
    const ownerId = camp.ownerId;
    let accessToken = process.env.INSTAGRAM_TOKEN;
    if (ownerId) {
      const settingsDoc = await adminDb.collection("settings").doc(ownerId).get();
      if (settingsDoc.exists) {
        accessToken = settingsDoc.data()?.igAccessToken || accessToken;
      }
    } else {
      // Legacy fallback
      const settingsDoc = await adminDb.collection("settings").doc("main").get();
      if (settingsDoc.exists) {
        accessToken = settingsDoc.data()?.igAccessToken || accessToken;
      }
    }

    if (!accessToken) {
      console.error(`[Webhook] ❌ No access token found for campaign owner: ${ownerId || "legacy"}`);
      continue;
    }

    // Execute the node graph
    const dmSent = await executeGraph(camp, { senderId, commentText, accessToken, adminDb, commentId });

    // Log lead + update stats
    await logLead(adminDb, { senderId, commentText, mediaId, camp, dmSent });
    await updateStats(adminDb, camp);
    break; // one campaign per event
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
   executeGraph  — walks the node graph and fires each action node
   Builder saves:
     camp.nodes    = [{ id, type, position }]
     camp.edges    = [{ source, target, sourceHandle, targetHandle }]
     camp.nodeCfgs = { [nodeId]: { message, linkLabel, linkUrl, ... } }
   ──────────────────────────────────────────────────────────────────────────── */
async function executeGraph(camp, { senderId, commentText, accessToken, adminDb, commentId }) {
  const nodes    = camp.nodes    || [];
  const edges    = camp.edges    || [];
  const nodeCfgs = camp.nodeCfgs || {};
  let   dmSent   = false;

  // Build adjacency map: nodeId → [targetNodeId]
  const adj = {};
  for (const edge of edges) {
    if (!adj[edge.source]) adj[edge.source] = [];
    adj[edge.source].push(edge.target);
  }

  // BFS starting from trigger node
  const queue   = ["trigger"];
  const visited = new Set();

  while (queue.length > 0) {
    const nodeId = queue.shift();
    if (visited.has(nodeId)) continue;
    visited.add(nodeId);

    const node = nodes.find(n => n.id === nodeId);
    if (!node) continue;

    const cfg = nodeCfgs[nodeId] || {};

    if (node.type === "messageNode") {
      const text = cfg.message || "";
      if (text.trim() || (cfg.linkLabel && cfg.linkUrl)) {
        try {
          const recipient = commentId ? { comment_id: commentId } : { id: senderId };

          if (cfg.linkLabel && cfg.linkUrl) {
            // Send Generic Template for a rich Card UI
            const cardTitle = (cfg.cardTitle || "Here is your link!").slice(0, 80);
            const element = {
              title: cardTitle,
              buttons: [
                {
                  type: "web_url",
                  url: cfg.linkUrl,
                  title: cfg.linkLabel.slice(0, 20)
                }
              ]
            };

            const subtitleText = text ? text.slice(0, 80) : "";
            if (subtitleText) {
              element.subtitle = subtitleText;
            }

            if (cfg.cardImageUrl && cfg.cardImageUrl.trim()) {
              element.image_url = cfg.cardImageUrl.trim();
            }

            const genericPayload = {
              attachment: {
                type: "template",
                payload: {
                  template_type: "generic",
                  elements: [element]
                }
              }
            };

            console.log(`[Webhook] 📨 Sending Generic Template DM (recipient: ${JSON.stringify(recipient)}): "${cardTitle.slice(0, 60)}..."`);
            await sendInstagramDM(recipient, genericPayload, accessToken);
            dmSent = true;
          } else {
            // No link: send plain text DM
            console.log(`[Webhook] 📨 Sending plain text DM (recipient: ${JSON.stringify(recipient)}): "${text.slice(0, 60)}..."`);
            await sendInstagramDM(recipient, text, accessToken);
            dmSent = true;
          }
        } catch (err) {
          console.error(`[Webhook] ❌ DM failed: ${err.message}`);
        }
      } else {
        console.log(`[Webhook] messageNode "${nodeId}" has no text/link — skipping.`);
      }

    } else if (node.type === "followNode") {
      // Send the follow-request lines as a single DM
      const lines = cfg.lines || [
        "✨ Before we go ahead",
        "📸 Following this page = access to exclusive content!",
        "💡 Once you follow, let me know and we'll proceed.",
      ];
      const text = lines.join("\n");
      const recipient = commentId ? { comment_id: commentId } : { id: senderId };
      console.log(`[Webhook] 📨 Sending follow-request DM (recipient: ${JSON.stringify(recipient)})`);
      try {
        await sendInstagramDM(recipient, text, accessToken);
        dmSent = true;
      } catch (err) {
        console.error(`[Webhook] ❌ Follow DM failed: ${err.message}`);
      }

    } else if (node.type === "likeNode") {
      // Like the comment — not supported by official Instagram Graph API
      console.log(`[Webhook] ❤️ Like node (not supported by Instagram API for comment like)`);
    }

    // Queue child nodes
    for (const childId of (adj[nodeId] || [])) {
      if (!visited.has(childId)) queue.push(childId);
    }
  }

  // Legacy fallback: no nodes/edges, use replyMessage
  if (!dmSent && camp.replyMessage) {
    console.log(`[Webhook] Using legacy replyMessage`);
    try {
      const recipient = commentId ? { comment_id: commentId } : { id: senderId };
      await sendInstagramDM(recipient, camp.replyMessage, accessToken);
      dmSent = true;
    } catch (err) {
      console.error(`[Webhook] ❌ Legacy DM failed: ${err.message}`);
    }
  }

  return dmSent;
}

/* ────────────────────────────────────────────────────────────────────────────
   Helpers
   ──────────────────────────────────────────────────────────────────────────── */
async function logLead(adminDb, { senderId, commentText, mediaId, camp, dmSent }) {
  await adminDb.collection("leads").add({
    userId:     senderId,
    commentText,
    mediaId:    mediaId || "",
    campaign:   camp.name || "",
    campaignId: camp.id,
    ownerId:    camp.ownerId || "",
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
