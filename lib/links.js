import { createHash } from "node:crypto";

export function normalizeUrl(raw = "") {
  const url = raw.trim().replace(/^htttps:\/\//i, "https://");
  return /^https?:\/\//i.test(url) ? url : `https://${url}`;
}

/** Link that counts the tap at /r/... and then opens the real page */
export function trackedUrl(campaignId, nodeId, senderId) {
  const base = (process.env.NEXT_PUBLIC_APP_URL || "").replace(/\/+$/, "");
  // Without a public address the counting link would not open, so the caller sends the real one
  if (!base.startsWith("https://")) return null;
  const person = createHash("sha256").update(`${campaignId}:${senderId}`).digest("hex").slice(0, 16);
  return `${base}/r/${encodeURIComponent(campaignId)}/${encodeURIComponent(nodeId)}?p=${person}`;
}
