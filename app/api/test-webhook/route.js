// ─── Webhook Tester (Dev only) ─────────────────────────────────────────────
// POST /api/test-webhook
// Body: { eventType, commentText, senderId, mediaId }
// Simulates a Meta webhook hit to test your campaign matching + DM sending.

import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebaseAdmin";
import { sendInstagramDM } from "@/lib/instagram";

export const dynamic = "force-dynamic";

export async function POST(req) {
  // Only allow in development
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Test endpoint disabled in production" }, { status: 403 });
  }

  let body;
  try { body = await req.json(); }
  catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }

  const {
    eventType   = "comment",
    commentText = "link",
    senderId    = "",       // Your own IG user ID to send test DM to yourself
    mediaId     = "",
    dryRun      = false,    // true = don't actually send DM, just match
  } = body;

  const adminDb = getAdminDb();

  // Load settings
  const settingsDoc = await adminDb.collection("settings").doc("main").get();
  const settings    = settingsDoc.data() || {};
  const accessToken = settings.igAccessToken || process.env.INSTAGRAM_TOKEN;
  const igUserId    = settings.igUserId || "";

  // Use the connected account's own ID if senderId is not provided
  const effectiveSenderId = senderId || igUserId;

  if (!effectiveSenderId) {
    return NextResponse.json({
      error: "No senderId provided and no igUserId in settings. Connect Instagram first.",
    }, { status: 400 });
  }

  const results = [];

  // Load active campaigns
  const snap      = await adminDb.collection("campaigns").where("active", "==", true).get();
  const campaigns = snap.docs.map(d => ({ id: d.id, ...d.data() }));

  if (campaigns.length === 0) {
    return NextResponse.json({ error: "No active campaigns found.", results });
  }

  for (const camp of campaigns) {
    const matched = matchCampaign(camp, { eventType, commentText, mediaId });

    if (!matched) {
      results.push({
        campaign: camp.name,
        id: camp.id,
        matched: false,
        reason: diagnose(camp, { eventType, commentText, mediaId }),
      });
      continue;
    }

    // Walk the node graph
    const nodes    = camp.nodes    || [];
    const edges    = camp.edges    || [];
    const nodeCfgs = camp.nodeCfgs || {};

    const adj = {};
    for (const e of edges) {
      if (!adj[e.source]) adj[e.source] = [];
      adj[e.source].push(e.target);
    }

    const actions  = [];
    const queue    = ["trigger"];
    const visited  = new Set();

    while (queue.length > 0) {
      const nodeId = queue.shift();
      if (visited.has(nodeId)) continue;
      visited.add(nodeId);

      const node = nodes.find(n => n.id === nodeId);
      if (!node) continue;
      const cfg = nodeCfgs[nodeId] || {};

      if (node.type === "messageNode") {
        actions.push({ nodeId, type: "message", text: cfg.message || "(empty)", link: cfg.linkUrl || null });
        if (!dryRun && cfg.message?.trim()) {
          try {
            await sendInstagramDM(effectiveSenderId, cfg.message, accessToken);
            if (cfg.linkLabel && cfg.linkUrl) {
              await sendInstagramDM(effectiveSenderId, `${cfg.linkLabel}: ${cfg.linkUrl}`, accessToken);
            }
          } catch (err) {
            actions[actions.length - 1].error = err.message;
          }
        }
      } else if (node.type === "followNode") {
        const lines = cfg.lines || ["Follow us to continue!"];
        actions.push({ nodeId, type: "followRequest", text: lines.join("\n") });
        if (!dryRun) {
          try { await sendInstagramDM(effectiveSenderId, lines.join("\n"), accessToken); }
          catch (err) { actions[actions.length - 1].error = err.message; }
        }
      }

      for (const child of (adj[nodeId] || [])) {
        if (!visited.has(child)) queue.push(child);
      }
    }

    results.push({
      campaign: camp.name,
      id: camp.id,
      matched: true,
      triggerType: camp.trigger,
      keywords: camp.keywords,
      nodes: nodes.length,
      edges: edges.length,
      actions,
      dryRun,
    });
    break; // first match wins
  }

  return NextResponse.json({ ok: true, eventType, commentText, senderId: effectiveSenderId, results });
}

function matchCampaign(camp, { eventType, commentText, mediaId }) {
  const campTrigger = typeof camp.trigger === "string" ? camp.trigger : camp.trigger?.type;
  if (campTrigger && campTrigger !== eventType) return false;

  if (eventType === "comment" && camp.mediaScope === "specific") {
    if (!camp.mediaId) return false;
    if (mediaId && camp.mediaId !== mediaId) return false;
  }

  if (camp.triggerAllMessages) return true;

  if (Array.isArray(camp.keywords) && camp.keywords.length > 0) {
    const text = commentText.toLowerCase();
    return camp.keywords.some(kw => text.includes(kw.toLowerCase()));
  }

  const legacyKw = camp.keyword || (typeof camp.keywords === "string" ? camp.keywords : "");
  if (legacyKw?.trim()) {
    return legacyKw.split(",").map(k => k.trim().toLowerCase()).some(kw => commentText.toLowerCase().includes(kw));
  }

  return true;
}

function diagnose(camp, { eventType, commentText, mediaId }) {
  const campTrigger = typeof camp.trigger === "string" ? camp.trigger : camp.trigger?.type;
  if (campTrigger && campTrigger !== eventType)
    return `Trigger type mismatch: campaign="${campTrigger}", event="${eventType}"`;

  if (Array.isArray(camp.keywords) && camp.keywords.length > 0) {
    const matched = camp.keywords.some(kw => commentText.toLowerCase().includes(kw.toLowerCase()));
    if (!matched) return `No keyword matched: text="${commentText}", keywords=[${camp.keywords.join(", ")}]`;
  }

  return "No match";
}
