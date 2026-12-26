// ─── Webhook Tester (Dev only) — shows ALL campaigns, not just first match ────
// POST /api/test-webhook  { userId, eventType, commentText, senderId, mediaId, dryRun }
// GET  /api/test-webhook  — returns full system diagnostic for a user

import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebaseAdmin";
import { sendInstagramDM, buildFollowRequest, getPersonName, getOwnUsername } from "@/lib/instagram";
import { usesName, personalizeCfg } from "@/lib/personalize";

export const dynamic = "force-dynamic";

/* ── GET: full system diagnostic ─────────────────────────────────────────── */
export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get("userId");

    if (!userId) {
      return NextResponse.json({ error: "Missing userId parameter" }, { status: 400 });
    }

    const adminDb = getAdminDb();

    // Load user settings
    const settingsDoc = await adminDb.collection("settings").doc(userId).get();
    const settings    = settingsDoc.data() || {};

    // Load campaigns matching this ownerId
    const allSnap = await adminDb.collection("campaigns").where("ownerId", "==", userId).get();
    const allCamps = allSnap.docs.map(d => {
      const data = d.data();
      return {
        id: d.id,
        name: data.name,
        active: data.active,
        trigger: data.trigger,
        keywords: data.keywords,
        triggerAllMessages: data.triggerAllMessages,
        mediaScope: data.mediaScope,
        mediaId: data.mediaId,
        nodeCount: (data.nodes || []).length,
        edgeCount: (data.edges || []).length,
        messageNodes: (data.nodes || []).filter(n => n.type === "messageNode").map(n => ({
          id: n.id,
          message: (data.nodeCfgs?.[n.id]?.message || "(empty)").slice(0, 60),
        })),
      };
    });

    // Load leads count matching this ownerId
    const leadsSnap = await adminDb.collection("leads").where("ownerId", "==", userId).get();
    const today = new Date().toISOString().slice(0, 10);
    const todayLeads = leadsSnap.docs.filter(d => d.data().timestamp?.startsWith(today));

    // Load latest 15 webhook logs for diagnostics
    let webhookLogs = [];
    try {
      const logsSnap = await adminDb.collection("webhook_logs").orderBy("timestamp", "desc").limit(15).get();
      webhookLogs = logsSnap.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          timestamp: data.timestamp,
          payload: data.payload,
        };
      });
    } catch (err) {
      webhookLogs = [`Error fetching logs: ${err.message}`];
    }

    // Token check
    const accessToken = settings.igAccessToken || process.env.INSTAGRAM_TOKEN;
    let tokenStatus = "❌ No token found";
    if (accessToken) {
      try {
        const r = await fetch(`https://graph.instagram.com/v21.0/me?fields=id,username&access_token=${accessToken}`);
        const j = await r.json();
        tokenStatus = r.ok ? `✅ Valid — connected as: ${j.name || j.id || j.username}` : `❌ Token error: ${j.error?.message}`;
      } catch (e) {
        tokenStatus = `❌ Token check failed: ${e.message}`;
      }
    }

    return NextResponse.json({
      diagnostic: true,
      settings: {
        igUsername: settings.igUsername || "(not connected)",
        igUserId: settings.igUserId || "(not set)",
        hasToken: !!accessToken,
        tokenStatus,
      },
      webhookUrl: {
        configured: process.env.NEXT_PUBLIC_APP_URL
          ? `${process.env.NEXT_PUBLIC_APP_URL}/api/webhook`
          : "⚠️ NEXT_PUBLIC_APP_URL not set",
        note: "This is what Meta sends events to. Must be a public HTTPS URL, NOT localhost.",
      },
      campaigns: allCamps,
      leads: {
        total: leadsSnap.size,
        today: todayLeads.length,
      },
      webhookLogs,
    });
  } catch (err) {
    console.error("[Test Webhook GET] Error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

/* ── POST: simulate a webhook event ─────────────────────────────────────── */
export async function POST(req) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Test endpoint disabled in production" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);

  let body;
  try { body = await req.json(); }
  catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }

  const userId = searchParams.get("userId") || body.userId;
  if (!userId) {
    return NextResponse.json({ error: "Missing userId parameter" }, { status: 400 });
  }

  const {
    eventType   = "comment",
    commentText = "link",
    senderId    = "",
    mediaId     = "",
    commentId   = "",
    dryRun      = true,
    matchAll    = false, // if true, don't stop at first match
  } = body;

  const adminDb = getAdminDb();

  const settingsDoc = await adminDb.collection("settings").doc(userId).get();
  const settings    = settingsDoc.data() || {};
  const accessToken = settings.igAccessToken || process.env.INSTAGRAM_TOKEN;
  const igUserId    = settings.igUserId || "";

  const effectiveSenderId = senderId || igUserId;

  if (!effectiveSenderId) {
    return NextResponse.json({
      error: "No senderId and no igUserId in user settings. Connect Instagram first.",
    }, { status: 400 });
  }

  // Token check
  let tokenOk = false;
  let tokenError = null;
  if (accessToken) {
    try {
      const r = await fetch(`https://graph.instagram.com/v21.0/me?fields=id,username&access_token=${accessToken}`);
      tokenOk = r.ok;
      if (!r.ok) { const j = await r.json(); tokenError = j.error?.message; }
    } catch (e) { tokenError = e.message; }
  }

  // Filter campaigns by ownerId and active status
  const snap      = await adminDb.collection("campaigns")
    .where("ownerId", "==", userId)
    .where("active", "==", true)
    .get();
  const campaigns = snap.docs.map(d => ({ id: d.id, ...d.data() }));

  const results = [];

  for (const camp of campaigns) {
    const matched = matchCampaign(camp, { eventType, commentText, mediaId });

    if (!matched) {
      results.push({
        campaign: camp.name,
        id: camp.id,
        matched: false,
        reason: diagnose(camp, { eventType, commentText, mediaId }),
        campData: {
          trigger: camp.trigger,
          keywords: camp.keywords,
          triggerAllMessages: camp.triggerAllMessages,
          mediaScope: camp.mediaScope,
          mediaId: camp.mediaId,
        },
      });
      continue;
    }

    // Walk the graph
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
      let cfg = nodeCfgs[nodeId] || {};
      if (!dryRun && tokenOk && usesName(cfg)) {
        cfg = personalizeCfg(cfg, await getPersonName(effectiveSenderId, accessToken));
      }

      if (node.type === "messageNode") {
        const action = { nodeId, type: "message", text: cfg.message || "(EMPTY — no message set!)", link: cfg.linkUrl || null };
        if (!dryRun && (cfg.message?.trim() || (cfg.linkLabel && cfg.linkUrl)) && tokenOk) {
          try {
            const recipient = commentId ? { comment_id: commentId } : { id: effectiveSenderId };

            if (cfg.linkLabel && cfg.linkUrl) {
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

              const subtitleText = cfg.message ? cfg.message.slice(0, 80) : "";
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
              await sendInstagramDM(recipient, genericPayload, accessToken);
              action.dmSent = true;
              action.linkSent = true;
            } else {
              await sendInstagramDM(recipient, cfg.message, accessToken);
              action.dmSent = true;
            }
          } catch (err) {
            action.error = err.message;
          }
        } else if (!dryRun && !tokenOk) {
          action.error = `Token invalid: ${tokenError}`;
        }
        actions.push(action);
      } else if (node.type === "followNode") {
        const lines = cfg.lines || ["Follow us to continue!"];
        const action = { nodeId, type: "followRequest", text: lines.join("\n") };
        if (!dryRun && tokenOk) {
          try {
            const recipient = commentId ? { comment_id: commentId } : { id: effectiveSenderId };
            await sendInstagramDM(recipient, buildFollowRequest(camp.id, nodeId, cfg, { username: await getOwnUsername(accessToken) }), accessToken);
            action.dmSent = true;
          } catch (err) { action.error = err.message; }
        }
        actions.push(action);
        // Live sends wait for the button tap; a dry run still lists the later steps
        if (!dryRun) continue;
      }

      for (const child of (adj[nodeId] || [])) {
        if (!visited.has(child)) queue.push(child);
      }
    }

    results.push({
      campaign: camp.name,
      id: camp.id,
      matched: true,
      trigger: camp.trigger,
      keywords: camp.keywords,
      triggerAllMessages: camp.triggerAllMessages,
      mediaScope: camp.mediaScope,
      mediaId: camp.mediaId,
      nodes: nodes.length,
      edges: edges.length,
      actions,
      warning: actions.length === 0
        ? "⚠️ No actions found! Campaign has no Message/Follow nodes connected to the trigger."
        : null,
      dryRun,
    });

    if (!matchAll) break; // stop at first match (real webhook behaviour)
  }

  return NextResponse.json({
    ok: true,
    eventType,
    commentText,
    mediaId,
    senderId: effectiveSenderId,
    dryRun,
    tokenOk,
    tokenError,
    results,
  });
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

  return true; // no keyword filter = match all
}

function diagnose(camp, { eventType, commentText, mediaId }) {
  const campTrigger = typeof camp.trigger === "string" ? camp.trigger : camp.trigger?.type;
  if (campTrigger && campTrigger !== eventType)
    return `Trigger type mismatch: campaign="${campTrigger}", event="${eventType}"`;

  if (camp.mediaScope === "specific") {
    if (!camp.mediaId) return "mediaScope=specific but no mediaId set";
    if (mediaId && camp.mediaId !== mediaId)
      return `mediaId mismatch: campaign="${camp.mediaId}", event="${mediaId}"`;
  }

  if (Array.isArray(camp.keywords) && camp.keywords.length > 0) {
    const matched = camp.keywords.some(kw => commentText.toLowerCase().includes(kw.toLowerCase()));
    if (!matched) return `No keyword matched: text="${commentText}", keywords=[${camp.keywords.join(", ")}]`;
  }

  return "No match (unknown reason)";
}
