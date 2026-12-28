// Runs an automation's steps for one person. Shared by the webhook and Resend links.
import { sendInstagramDM, buildFollowRequest, getPersonName, getOwnUsername } from "@/lib/instagram";
import { usesName, personalizeCfg } from "@/lib/personalize";
import { normalizeUrl, trackedUrl } from "@/lib/links";

export async function getCampaignToken(adminDb, camp) {
  return (await getCampaignSettings(adminDb, camp))?.igAccessToken || process.env.INSTAGRAM_TOKEN;
}

async function getCampaignSettings(adminDb, camp) {
  // "main" is the legacy settings doc for campaigns saved without an owner
  return (await adminDb.collection("settings").doc(camp.ownerId || "main").get()).data();
}

/* Whose profile the "Follow us" button opens */
export async function getProfileUsername(adminDb, camp, accessToken) {
  const settings = await getCampaignSettings(adminDb, camp);
  return (settings?.igAccessToken && settings.igUsername) || getOwnUsername(accessToken);
}

/* ────────────────────────────────────────────────────────────────────────────
   executeGraph  — walks the node graph and fires each action node
   Builder saves:
     camp.nodes    = [{ id, type, position }]
     camp.edges    = [{ source, target, sourceHandle, targetHandle }]
     camp.nodeCfgs = { [nodeId]: { message, linkLabel, linkUrl, ... } }
   ──────────────────────────────────────────────────────────────────────────── */
export async function executeGraph(camp, { senderId, accessToken, adminDb, commentId, startIds, username, onError }) {
  const nodes    = camp.nodes    || [];
  const edges    = camp.edges    || [];
  const nodeCfgs = camp.nodeCfgs || {};
  let   dmSent   = false;

  // Only look the name up when a message uses it
  const name = Object.values(nodeCfgs).some(c => usesName(c || {}))
    ? await getPersonName(senderId, accessToken, username)
    : "";

  // Build adjacency map: nodeId → [targetNodeId]
  const adj = {};
  for (const edge of edges) {
    if (!adj[edge.source]) adj[edge.source] = [];
    adj[edge.source].push(edge.target);
  }

  // BFS from the trigger node, or from startIds when resuming after a follow button
  const queue   = startIds ? [...startIds] : ["trigger"];
  const visited = new Set();

  while (queue.length > 0) {
    const nodeId = queue.shift();
    if (visited.has(nodeId)) continue;
    visited.add(nodeId);

    const node = nodes.find(n => n.id === nodeId);
    if (!node) continue;

    const cfg = personalizeCfg(nodeCfgs[nodeId] || {}, name);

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
                  url: trackedUrl(camp.id, nodeId, senderId) || normalizeUrl(cfg.linkUrl),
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
          onError?.(err);
          await adminDb.collection("webhook_errors").add({
            timestamp: new Date().toISOString(),
            error: err.message,
            commentId: commentId || "",
            senderId
          });
        }
      } else {
        console.log(`[Webhook] messageNode "${nodeId}" has no text/link — skipping.`);
      }

    } else if (node.type === "followNode") {
      const recipient = commentId ? { comment_id: commentId } : { id: senderId };
      console.log(`[Webhook] 📨 Sending follow-request DM (recipient: ${JSON.stringify(recipient)})`);
      try {
        const profile = await getProfileUsername(adminDb, camp, accessToken);
        await sendInstagramDM(recipient, buildFollowRequest(camp.id, nodeId, cfg, { username: profile }), accessToken);
        dmSent = true;
      } catch (err) {
        console.error(`[Webhook] ❌ Follow DM failed: ${err.message}`);
        onError?.(err);
        await adminDb.collection("webhook_errors").add({
          timestamp: new Date().toISOString(),
          error: err.message,
          commentId: commentId || "",
          senderId,
          type: "follow"
        });
      }
      // Stop here: the next steps run when the button is tapped (resumeAfterFollow)
      continue;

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
  if (!dmSent && !startIds && camp.replyMessage) {
    console.log(`[Webhook] Using legacy replyMessage`);
    try {
      const recipient = commentId ? { comment_id: commentId } : { id: senderId };
      await sendInstagramDM(recipient, camp.replyMessage, accessToken);
      dmSent = true;
    } catch (err) {
      console.error(`[Webhook] ❌ Legacy DM failed: ${err.message}`);
      onError?.(err);
      await adminDb.collection("webhook_errors").add({
        timestamp: new Date().toISOString(),
        error: err.message,
        commentId,
        senderId,
        type: "legacy"
      });
    }
  }

  return dmSent;
}

