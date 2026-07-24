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

  const res = await fetch(`https://graph.facebook.com/v21.0/me/messages`, {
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
