// ─── Instagram Graph API Wrapper ─────────────────────────────────────────────
// Sends a DM to an Instagram user via the Messenger API (works for IG Business accounts)

const IG_API_BASE = "https://graph.instagram.com/v21.0";

/**
 * Send a DM to an Instagram user
 * @param {string} recipientId  - Instagram-scoped user ID
 * @param {string} message      - Text message to send
 * @param {string} accessToken  - Page access token
 */
export async function sendInstagramDM(recipient, messagePayload, accessToken) {
  const token = accessToken || process.env.INSTAGRAM_TOKEN;

  const recipientPayload = typeof recipient === "object" && recipient !== null
    ? recipient
    : { id: recipient };

  const message = typeof messagePayload === "string"
    ? { text: messagePayload }
    : messagePayload;

  const res = await fetch(`${IG_API_BASE}/me/messages`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      recipient: recipientPayload,
      message,
      access_token: token,
    }),
  });

  const data = await res.json();

  if (!res.ok) {
    console.error("[IG DM Error]", data);
    throw new Error(data.error?.message || "Failed to send DM");
  }

  return data;
}

/** Post a public reply under a comment */
export async function replyToComment(commentId, message, accessToken) {
  const res = await fetch(`${IG_API_BASE}/${commentId}/replies`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, access_token: accessToken }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || "Failed to reply to comment");
  return data;
}

const FOLLOW_PREFIX = "FOLLOW:";

/** Follow-request message with its confirm button. The tap comes back as a postback. */
export function buildFollowRequest(campaignId, nodeId, cfg = {}) {
  const lines = cfg.lines || [
    "✨ Before we go ahead",
    "📸 Following this page = access to exclusive content!",
    "💡 Once you follow, let me know and we'll proceed.",
  ];
  return {
    attachment: {
      type: "template",
      payload: {
        template_type: "button",
        text: lines.join("\n").trim().slice(0, 640) || "Please follow us to continue.",
        buttons: [{
          type: "postback",
          title: (cfg.btnLabel || "").trim().slice(0, 20) || "I'm Following",
          payload: `${FOLLOW_PREFIX}${campaignId}:${nodeId}`,
        }],
      },
    },
  };
}

/** Returns { campaignId, nodeId } for a follow-button payload, otherwise null */
export function parseFollowPayload(payload) {
  if (!payload?.startsWith(FOLLOW_PREFIX)) return null;
  const [campaignId, ...rest] = payload.slice(FOLLOW_PREFIX.length).split(":");
  const nodeId = rest.join(":");
  return campaignId && nodeId ? { campaignId, nodeId } : null;
}

/**
 * What to call someone: first name when Instagram shares it (only after they have
 * messaged or tapped something), otherwise their username, otherwise "".
 */
export async function getPersonName(userId, accessToken, username = "") {
  try {
    const res = await fetch(`${IG_API_BASE}/${userId}?fields=name,username&access_token=${accessToken}`);
    const data = await res.json();
    const words = (data.name || "").trim().split(/\s+/);
    // Skip initials: "S. Priya" should give "Priya"
    const first = words.find(w => (w.match(/\p{L}/gu) || []).length >= 3) || words.join(" ");
    return first || data.username || username;
  } catch (err) {
    console.error("[IG Name]", err.message);
    return username;
  }
}

/** true / false, or null when Instagram won't tell us */
export async function isFollowing(userId, accessToken) {
  try {
    const res = await fetch(
      `${IG_API_BASE}/${userId}?fields=is_user_follow_business&access_token=${accessToken}`
    );
    const data = await res.json();
    if (typeof data.is_user_follow_business === "boolean") return data.is_user_follow_business;
    console.error("[IG Follow Check]", data.error?.message || "follow status missing");
  } catch (err) {
    console.error("[IG Follow Check]", err.message);
  }
  return null;
}

/**
 * Get basic info about the connected IG account
 */
export async function getAccountInfo(accessToken) {
  const token = accessToken || process.env.INSTAGRAM_TOKEN;
  const res = await fetch(
    `${IG_API_BASE}/me?fields=id,name,username,profile_picture_url&access_token=${token}`
  );
  return res.json();
}
