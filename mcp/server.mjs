#!/usr/bin/env node
// ─── SocialPulse AI — Instagram Analytics MCP Server ─────────────────────────
// Lets Claude (Claude Code / Claude Desktop) read the connected Instagram
// account(s) and this app's automation data, so it can analyse performance.
//
// READ-ONLY by design: no tool publishes, replies, sends DMs or edits data.
// Access tokens are read from Firestore (saved by the app's OAuth flow) and are
// never returned to Claude.
//
// Run:  node mcp/server.mjs          (stdio transport — started by the client)
// ─────────────────────────────────────────────────────────────────────────────
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");
const IG = "https://graph.instagram.com/v21.0";

// stdout is the MCP channel — all logging must go to stderr.
const log = (...a) => console.error("[socialpulse-mcp]", ...a);

// ── Env: load .env.local (same file the Next.js app uses) ───────────────────
function loadEnv() {
  for (const f of [".env.local", ".env"]) {
    const p = path.join(ROOT, f);
    if (!fs.existsSync(p)) continue;
    for (const line of fs.readFileSync(p, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (!m || process.env[m[1]] !== undefined) continue;
      let v = m[2];
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
      process.env[m[1]] = v;
    }
  }
}
loadEnv();

// ── Firestore ───────────────────────────────────────────────────────────────
const isPlaceholder = (v) => !v || /YOUR_|your[-_ ]|xxx|<.*>/i.test(v);

function firebaseConfigured() {
  const sa = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (isPlaceholder(sa)) return false;
  try {
    const j = JSON.parse(sa);
    return !isPlaceholder(j.private_key) && !isPlaceholder(j.client_email);
  } catch {
    return false;
  }
}

let _db;
function db() {
  if (_db) return _db;
  if (!firebaseConfigured())
    throw new Error(
      "FIREBASE_SERVICE_ACCOUNT in .env.local is missing or still the template placeholder. Paste the real service-account JSON (Firebase Console → Project settings → Service accounts → Generate new private key) as one line."
    );
  if (!getApps().length) initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
  _db = getFirestore();
  return _db;
}

// ── Account resolution ──────────────────────────────────────────────────────
// Accounts = Firestore `settings/{firebaseUid}` docs that hold an igAccessToken.
// Fallback (no Firebase): a single account from INSTAGRAM_TOKEN in .env.local.
let _envAccount;
async function listAccounts() {
  if (firebaseConfigured()) {
    const snap = await db().collection("settings").get();
    return snap.docs
      .map((d) => ({ ownerId: d.id, ...d.data() }))
      .filter((a) => a.igAccessToken);
  }
  const token = process.env.INSTAGRAM_TOKEN;
  if (isPlaceholder(token))
    throw new Error(
      "No credentials configured. In .env.local set FIREBASE_SERVICE_ACCOUNT (to use accounts connected in the app) or INSTAGRAM_TOKEN (single account) — both are still placeholders."
    );
  if (!_envAccount) {
    const me = await ig("/me", { fields: "user_id,username,account_type" }, token);
    _envAccount = {
      ownerId: "env",
      igAccessToken: token,
      igUserId: me.user_id || me.id,
      igUsername: me.username,
      igAccountType: me.account_type,
      source: "INSTAGRAM_TOKEN (campaign/lead tools need Firebase)",
    };
  }
  return [_envAccount];
}

async function resolveAccount(account) {
  const all = await listAccounts();
  if (!all.length) throw new Error("No Instagram account is connected. Connect one in the app first.");
  if (!account) {
    if (all.length === 1) return all[0];
    throw new Error(
      `Multiple accounts connected — pass "account". Options: ${all.map((a) => "@" + a.igUsername).join(", ")}`
    );
  }
  const key = account.replace(/^@/, "").toLowerCase();
  const hit = all.find(
    (a) => a.ownerId === account || (a.igUsername || "").toLowerCase() === key || a.igUserId === account
  );
  if (!hit) throw new Error(`Account "${account}" not found. Use list_accounts.`);
  return hit;
}

function tokenAgeDays(acc) {
  const t = acc.igConnectedAt || acc.updatedAt;
  return t ? Math.floor((Date.now() - new Date(t).getTime()) / 86400000) : null;
}

// ── Instagram Graph API helper ──────────────────────────────────────────────
async function ig(pathname, params, token) {
  const url = new URL(IG + pathname);
  for (const [k, v] of Object.entries(params || {})) if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
  url.searchParams.set("access_token", token);
  const res = await fetch(url);
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) {
    const e = data.error || {};
    const err = new Error(e.message || `Instagram API HTTP ${res.status}`);
    err.code = e.code;
    throw err;
  }
  return data;
}

/** Request a metric set; if Instagram rejects it, retry one metric at a time
 *  so unsupported metrics are reported instead of failing the whole call. */
async function insightsWithFallback(pathname, metrics, params, token) {
  try {
    const d = await ig(pathname, { ...params, metric: metrics.join(",") }, token);
    return { data: d.data || [], unavailable: [] };
  } catch (e) {
    if (e.code === 190) throw e; // token invalid — no point retrying
    const data = [];
    const unavailable = [];
    for (const m of metrics) {
      try {
        const d = await ig(pathname, { ...params, metric: m }, token);
        data.push(...(d.data || []));
      } catch (err) {
        unavailable.push({ metric: m, reason: err.message });
      }
    }
    return { data, unavailable };
  }
}

function metricValue(item) {
  if (!item) return null;
  if (item.total_value?.value != null) return item.total_value.value;
  if (typeof item.value === "number") return item.value;
  if (Array.isArray(item.values) && item.values.length) {
    if (item.values.length === 1) return item.values[0].value;
    return item.values.map((v) => ({ date: v.end_time?.slice(0, 10), value: v.value }));
  }
  return null;
}

const toUnix = (d) => Math.floor(new Date(d).getTime() / 1000);
const isoDay = (d) => new Date(d).toISOString().slice(0, 10);

// ── MCP plumbing ────────────────────────────────────────────────────────────
const ok = (obj) => ({ content: [{ type: "text", text: JSON.stringify(obj, null, 2) }] });
const fail = (e) => {
  let hint = "";
  if (e.code === 190) hint = " — the Instagram token is expired/invalid. Reconnect Instagram in the app.";
  if (e.code === 10 || e.code === 200) hint = " — permission missing. Check the app's granted Instagram permissions.";
  return { isError: true, content: [{ type: "text", text: `Error: ${e.message}${hint}` }] };
};
const safe = (fn) => async (args) => {
  try {
    return ok(await fn(args || {}));
  } catch (e) {
    log(e.stack || e.message);
    return fail(e);
  }
};

const accountArg = z
  .string()
  .optional()
  .describe("Instagram @username, IG user id, or app owner id. Optional when only one account is connected.");

const server = new McpServer({ name: "socialpulse-instagram", version: "1.0.0" });

// 1 ─ list_accounts
server.registerTool(
  "list_accounts",
  {
    title: "List connected Instagram accounts",
    description: "Lists Instagram accounts connected to the app (no tokens). Start here.",
    inputSchema: {},
  },
  safe(async () => {
    const all = await listAccounts();
    return all.map((a) => ({
      username: a.igUsername,
      igUserId: a.igUserId,
      ownerId: a.ownerId,
      accountType: a.igAccountType,
      connectedAt: a.igConnectedAt,
      tokenAgeDays: tokenAgeDays(a),
      tokenNote: tokenAgeDays(a) > 55 ? "Long-lived tokens last ~60 days — may need reconnect/refresh soon." : undefined,
    }));
  })
);

// 2 ─ get_profile
server.registerTool(
  "get_profile",
  {
    title: "Instagram profile",
    description: "Live profile info: username, name, bio, followers, following, post count, account type.",
    inputSchema: { account: accountArg },
  },
  safe(async ({ account }) => {
    const acc = await resolveAccount(account);
    return ig(
      "/me",
      { fields: "user_id,username,name,account_type,biography,website,profile_picture_url,followers_count,follows_count,media_count" },
      acc.igAccessToken
    );
  })
);

// 3 ─ list_media
server.registerTool(
  "list_media",
  {
    title: "List posts and reels",
    description:
      "Recent posts/reels/carousels with caption, type, date, permalink, likes and comment counts. Use get_media_insights for reach, views, saves, shares.",
    inputSchema: {
      account: accountArg,
      limit: z.number().int().min(1).max(200).default(25).describe("How many recent items (max 200)."),
      since: z.string().optional().describe("Only items posted on/after this date (YYYY-MM-DD)."),
      type: z.enum(["ALL", "REELS", "FEED", "STORY"]).default("ALL").describe("Filter by media product type."),
    },
  },
  safe(async ({ account, limit = 25, since, type = "ALL" }) => {
    const acc = await resolveAccount(account);
    const fields = "id,caption,media_type,media_product_type,timestamp,permalink,like_count,comments_count";
    let items = [];
    let page = await ig(`/${acc.igUserId}/media`, { fields, limit: Math.min(limit, 50) }, acc.igAccessToken);
    const sinceT = since ? new Date(since).getTime() : 0;
    while (true) {
      items.push(...(page.data || []));
      const last = items[items.length - 1];
      const reachedSince = sinceT && last && new Date(last.timestamp).getTime() < sinceT;
      if (items.length >= limit || reachedSince || !page.paging?.next) break;
      const r = await fetch(page.paging.next);
      page = await r.json();
      if (page.error) break;
    }
    if (sinceT) items = items.filter((m) => new Date(m.timestamp).getTime() >= sinceT);
    if (type !== "ALL") items = items.filter((m) => m.media_product_type === type);
    return items.slice(0, limit).map((m) => ({
      id: m.id,
      date: m.timestamp,
      type: m.media_product_type,
      mediaType: m.media_type,
      likes: m.like_count,
      comments: m.comments_count,
      permalink: m.permalink,
      caption: (m.caption || "").slice(0, 300),
    }));
  })
);

// 4 ─ get_media_insights
const MEDIA_METRICS = {
  REELS: ["views", "reach", "likes", "comments", "shares", "saved", "total_interactions", "ig_reels_avg_watch_time", "ig_reels_video_view_total_time"],
  FEED: ["views", "reach", "likes", "comments", "shares", "saved", "total_interactions", "profile_visits", "follows"],
  STORY: ["views", "reach", "replies", "shares", "total_interactions", "navigation", "profile_visits", "follows"],
};
server.registerTool(
  "get_media_insights",
  {
    title: "Post / reel insights",
    description:
      "Performance metrics for one or more posts/reels (views, reach, likes, comments, shares, saves, interactions; reels add watch time). Story insights exist only while the story is live (24h). Metrics Instagram does not provide for an item are listed under 'unavailable'.",
    inputSchema: {
      account: accountArg,
      mediaIds: z.array(z.string()).min(1).max(30).describe("Media ids from list_media (max 30)."),
    },
  },
  safe(async ({ account, mediaIds }) => {
    const acc = await resolveAccount(account);
    const out = [];
    for (const id of mediaIds) {
      try {
        const meta = await ig(`/${id}`, { fields: "id,media_product_type,timestamp,permalink,caption" }, acc.igAccessToken);
        const kind = MEDIA_METRICS[meta.media_product_type] ? meta.media_product_type : "FEED";
        const { data, unavailable } = await insightsWithFallback(`/${id}/insights`, MEDIA_METRICS[kind], {}, acc.igAccessToken);
        const metrics = Object.fromEntries(data.map((d) => [d.name, metricValue(d)]));
        if (metrics.reach > 0 && metrics.total_interactions != null)
          metrics.engagement_rate_on_reach_pct = +((metrics.total_interactions / metrics.reach) * 100).toFixed(2);
        out.push({
          id,
          type: meta.media_product_type,
          date: meta.timestamp,
          permalink: meta.permalink,
          caption: (meta.caption || "").slice(0, 150),
          metrics,
          unavailable: unavailable.map((u) => u.metric),
        });
      } catch (e) {
        if (e.code === 190) throw e;
        out.push({ id, error: e.message });
      }
    }
    return {
      note: "engagement_rate_on_reach_pct is calculated by this server (total_interactions / reach), not reported by Instagram.",
      items: out,
    };
  })
);

// 5 ─ get_account_insights
const ACCOUNT_TOTAL_METRICS = [
  "reach", "views", "accounts_engaged", "total_interactions", "likes", "comments",
  "shares", "saves", "replies", "profile_links_taps", "follows_and_unfollows",
];
server.registerTool(
  "get_account_insights",
  {
    title: "Account insights for a period",
    description:
      "Account-level totals for a date range (reach, views, accounts engaged, interactions, likes, comments, shares, saves, replies, profile link taps, follows/unfollows) plus daily follower change. Data can lag up to ~48h. Ranges over 30 days are split and summed (reach/accounts_engaged are de-duplicated per 30-day chunk only).",
    inputSchema: {
      account: accountArg,
      since: z.string().optional().describe("Start date YYYY-MM-DD (default: 28 days ago)."),
      until: z.string().optional().describe("End date YYYY-MM-DD (default: today)."),
    },
  },
  safe(async ({ account, since, until }) => {
    const acc = await resolveAccount(account);
    const end = until ? new Date(until) : new Date();
    const start = since ? new Date(since) : new Date(end.getTime() - 28 * 86400000);
    if (start >= end) throw new Error("since must be before until");

    const totals = {};
    const unavailable = new Set();
    const chunks = [];
    for (let s = start.getTime(); s < end.getTime(); s += 30 * 86400000) {
      chunks.push([new Date(s), new Date(Math.min(s + 30 * 86400000, end.getTime()))]);
    }
    for (const [cs, ce] of chunks) {
      const { data, unavailable: un } = await insightsWithFallback(
        `/${acc.igUserId}/insights`,
        ACCOUNT_TOTAL_METRICS,
        { period: "day", metric_type: "total_value", since: toUnix(cs), until: toUnix(ce) },
        acc.igAccessToken
      );
      un.forEach((u) => unavailable.add(u.metric));
      for (const d of data) {
        const bd = d.total_value?.breakdowns?.[0]?.results;
        if (d.name === "follows_and_unfollows" && bd) {
          for (const r of bd) {
            const k = (r.dimension_values || []).join("_").toLowerCase() || "value";
            totals[`follows_and_unfollows_${k}`] = (totals[`follows_and_unfollows_${k}`] || 0) + (r.value || 0);
          }
        } else {
          const v = metricValue(d);
          if (typeof v === "number") totals[d.name] = (totals[d.name] || 0) + v;
        }
      }
    }

    // Daily follower change (Meta: only last 30 days, accounts with 100+ followers)
    let followerTrend = null;
    try {
      const fcStart = new Date(Math.max(start.getTime(), Date.now() - 29 * 86400000));
      const d = await ig(
        `/${acc.igUserId}/insights`,
        { metric: "follower_count", period: "day", since: toUnix(fcStart), until: toUnix(end) },
        acc.igAccessToken
      );
      followerTrend = (d.data?.[0]?.values || []).map((v) => ({ date: v.end_time?.slice(0, 10), newFollowers: v.value }));
    } catch (e) {
      if (e.code === 190) throw e;
      unavailable.add("follower_count (needs 100+ followers; last 30 days only)");
    }

    return {
      account: "@" + acc.igUsername,
      range: { since: isoDay(start), until: isoDay(end), chunks: chunks.length },
      totals,
      followerTrend,
      unavailable: [...unavailable],
    };
  })
);

// 6 ─ get_audience
server.registerTool(
  "get_audience",
  {
    title: "Audience demographics & online hours",
    description:
      "Follower or engaged-audience demographics (age, gender, city, country — top segments only) and hourly online-follower counts. Requires 100+ followers; Instagram returns nothing below that.",
    inputSchema: {
      account: accountArg,
      audience: z.enum(["followers", "engaged", "reached"]).default("followers"),
      timeframe: z.enum(["this_week", "this_month"]).default("this_month").describe("Applies to engaged/reached audiences."),
    },
  },
  safe(async ({ account, audience = "followers", timeframe = "this_month" }) => {
    const acc = await resolveAccount(account);
    const metric = { followers: "follower_demographics", engaged: "engaged_audience_demographics", reached: "reached_audience_demographics" }[audience];
    const result = { account: "@" + acc.igUsername, audience, breakdowns: {}, unavailable: [] };
    for (const breakdown of ["age", "gender", "country", "city"]) {
      try {
        const d = await ig(
          `/${acc.igUserId}/insights`,
          { metric, period: "lifetime", timeframe, breakdown, metric_type: "total_value" },
          acc.igAccessToken
        );
        const rows = d.data?.[0]?.total_value?.breakdowns?.[0]?.results || [];
        result.breakdowns[breakdown] = rows
          .map((r) => ({ segment: (r.dimension_values || []).join(" "), value: r.value }))
          .sort((a, b) => b.value - a.value)
          .slice(0, 15);
      } catch (e) {
        if (e.code === 190) throw e;
        result.unavailable.push({ breakdown, reason: e.message });
      }
    }
    try {
      const d = await ig(`/${acc.igUserId}/insights`, { metric: "online_followers", period: "lifetime" }, acc.igAccessToken);
      const vals = d.data?.[0]?.values || [];
      result.onlineFollowersByHour = vals.length ? { note: "Hour keys are in the account's reporting timezone (Pacific Time per Meta).", days: vals.map((v) => ({ date: v.end_time?.slice(0, 10), byHour: v.value })) } : null;
    } catch (e) {
      if (e.code === 190) throw e;
      result.unavailable.push({ breakdown: "online_followers", reason: e.message });
    }
    return result;
  })
);

// 7 ─ get_comments
server.registerTool(
  "get_comments",
  {
    title: "Comments on a post",
    description: "Comments (and replies) on one of the account's posts — for sentiment, FAQ and lead-intent analysis. Read-only.",
    inputSchema: {
      account: accountArg,
      mediaId: z.string().describe("Media id from list_media."),
      limit: z.number().int().min(1).max(200).default(50),
    },
  },
  safe(async ({ account, mediaId, limit = 50 }) => {
    const acc = await resolveAccount(account);
    const fields = "id,text,username,timestamp,like_count,hidden,replies{id,text,username,timestamp}";
    const out = [];
    let page = await ig(`/${mediaId}/comments`, { fields, limit: Math.min(limit, 50) }, acc.igAccessToken);
    while (true) {
      out.push(...(page.data || []));
      if (out.length >= limit || !page.paging?.next) break;
      page = await (await fetch(page.paging.next)).json();
      if (page.error) break;
    }
    const ownUser = (acc.igUsername || "").toLowerCase();
    return out.slice(0, limit).map((c) => {
      const replies = c.replies?.data || [];
      return {
        id: c.id,
        username: c.username,
        date: c.timestamp,
        text: c.text,
        likes: c.like_count,
        hidden: c.hidden,
        answeredByAccount: replies.some((r) => (r.username || "").toLowerCase() === ownUser),
        replies: replies.map((r) => ({ username: r.username, date: r.timestamp, text: r.text })),
      };
    });
  })
);

// 8 ─ list_conversations
server.registerTool(
  "list_conversations",
  {
    title: "DM conversations",
    description:
      "Recent Instagram DM conversations with the latest messages, who sent the last message, and whether the 24-hour reply window is still open. Needs the messages permission.",
    inputSchema: {
      account: accountArg,
      limit: z.number().int().min(1).max(50).default(20),
      messagesPerConversation: z.number().int().min(1).max(20).default(5),
    },
  },
  safe(async ({ account, limit = 20, messagesPerConversation = 5 }) => {
    const acc = await resolveAccount(account);
    const d = await ig(
      "/me/conversations",
      { platform: "instagram", fields: "id,updated_time,participants", limit },
      acc.igAccessToken
    );
    const out = [];
    for (const c of d.data || []) {
      let messages = [];
      try {
        const m = await ig(
          `/${c.id}`,
          { fields: `messages.limit(${messagesPerConversation}){id,created_time,from,message}` },
          acc.igAccessToken
        );
        messages = (m.messages?.data || []).map((x) => ({
          date: x.created_time,
          from: x.from?.username || x.from?.id,
          fromAccount: x.from?.id === acc.igUserId || (x.from?.username || "").toLowerCase() === (acc.igUsername || "").toLowerCase(),
          text: x.message || "(attachment/other)",
        }));
      } catch (e) {
        if (e.code === 190) throw e;
      }
      const lastCustomerMsg = messages.find((x) => !x.fromAccount);
      const windowOpen = lastCustomerMsg ? Date.now() - new Date(lastCustomerMsg.date).getTime() < 24 * 3600000 : null;
      out.push({
        id: c.id,
        updated: c.updated_time,
        participant: (c.participants?.data || []).map((p) => p.username).filter((u) => u && u.toLowerCase() !== (acc.igUsername || "").toLowerCase())[0],
        lastMessageFrom: messages[0] ? (messages[0].fromAccount ? "account" : "customer") : null,
        awaitingReply: messages[0] ? !messages[0].fromAccount : null,
        replyWindowOpen: windowOpen,
        messages,
      });
    }
    return out;
  })
);

// 9 ─ get_campaigns (app data)
server.registerTool(
  "get_campaigns",
  {
    title: "Auto-DM campaigns",
    description: "This app's auto-DM campaigns: name, trigger, keywords, active status, total DMs sent, last triggered.",
    inputSchema: { account: accountArg, activeOnly: z.boolean().default(false) },
  },
  safe(async ({ account, activeOnly = false }) => {
    const acc = await resolveAccount(account);
    let q = db().collection("campaigns").where("ownerId", "==", acc.ownerId);
    const snap = await q.get();
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((c) => !activeOnly || c.active)
      .map((c) => ({
        id: c.id,
        name: c.name,
        active: !!c.active,
        trigger: typeof c.trigger === "string" ? c.trigger : c.trigger?.type,
        keywords: c.keywords,
        triggerAllMessages: c.triggerAllMessages,
        mediaScope: c.mediaScope,
        mediaId: c.mediaId,
        totalDMs: c.totalDMs || 0,
        lastTriggered: c.lastTriggered,
        createdAt: c.createdAt,
      }));
  })
);

// 10 ─ analyze_leads (app data)
server.registerTool(
  "analyze_leads",
  {
    title: "Lead & automation analytics",
    description:
      "Aggregates leads captured by auto-DM campaigns and the Knowledge Base agent: totals, DM success rate, leads per campaign, per day, per post, unique people, and recent sample messages.",
    inputSchema: {
      account: accountArg,
      since: z.string().optional().describe("YYYY-MM-DD (default: 30 days ago)."),
      until: z.string().optional().describe("YYYY-MM-DD (default: now)."),
      samples: z.number().int().min(0).max(100).default(20).describe("How many recent raw lead messages to include."),
    },
  },
  safe(async ({ account, since, until, samples = 20 }) => {
    const acc = await resolveAccount(account);
    const s = since ? new Date(since) : new Date(Date.now() - 30 * 86400000);
    const u = until ? new Date(until) : new Date();
    const snap = await db().collection("leads").where("ownerId", "==", acc.ownerId).get();
    const leads = snap.docs
      .map((d) => d.data())
      .filter((l) => l.timestamp && new Date(l.timestamp) >= s && new Date(l.timestamp) <= u)
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp));

    const count = (keyFn) =>
      Object.entries(leads.reduce((m, l) => ((m[keyFn(l)] = (m[keyFn(l)] || 0) + 1), m), {}))
        .map(([key, n]) => ({ key, leads: n }))
        .sort((a, b) => b.leads - a.leads);

    const byCampaign = Object.values(
      leads.reduce((m, l) => {
        const k = l.campaign || l.campaignId || "unknown";
        m[k] ||= { campaign: k, leads: 0, dmSent: 0 };
        m[k].leads++;
        if (l.dmSent) m[k].dmSent++;
        return m;
      }, {})
    ).map((c) => ({ ...c, dmSuccessRatePct: +((c.dmSent / c.leads) * 100).toFixed(1) }))
      .sort((a, b) => b.leads - a.leads);

    return {
      account: "@" + acc.igUsername,
      range: { since: isoDay(s), until: isoDay(u) },
      totalLeads: leads.length,
      uniquePeople: new Set(leads.map((l) => l.userId)).size,
      dmSent: leads.filter((l) => l.dmSent).length,
      dmSuccessRatePct: leads.length ? +((leads.filter((l) => l.dmSent).length / leads.length) * 100).toFixed(1) : null,
      byCampaign,
      byDay: count((l) => l.timestamp.slice(0, 10)).sort((a, b) => a.key.localeCompare(b.key)),
      byPost: count((l) => l.mediaId || "(DM / no post)").slice(0, 15),
      recent: leads.slice(0, samples).map((l) => ({ date: l.timestamp, campaign: l.campaign, text: l.commentText, dmSent: l.dmSent })),
    };
  })
);

// 11 ─ get_automation_health
server.registerTool(
  "get_automation_health",
  {
    title: "Automation health",
    description: "Recent webhook errors and webhook activity — use to diagnose why auto-DMs did not fire.",
    inputSchema: { limit: z.number().int().min(1).max(50).default(15) },
  },
  safe(async ({ limit = 15 }) => {
    const grab = async (col) => {
      try {
        const snap = await db().collection(col).orderBy("timestamp", "desc").limit(limit).get();
        return snap.docs.map((d) => {
          const x = d.data();
          const str = JSON.stringify(x);
          return str.length > 1500 ? { timestamp: x.timestamp, truncated: str.slice(0, 1500) } : x;
        });
      } catch (e) {
        return [{ error: e.message }];
      }
    };
    return { webhookErrors: await grab("webhook_errors"), recentWebhookEvents: await grab("webhook_logs") };
  })
);

// ── Prompt: ready-made analysis request ─────────────────────────────────────
server.registerPrompt(
  "instagram_report",
  {
    title: "Instagram performance report",
    description: "Full performance + automation analysis with recommendations.",
    argsSchema: { days: z.string().optional().describe("Lookback in days (default 30)") },
  },
  ({ days }) => ({
    messages: [
      {
        role: "user",
        content: {
          type: "text",
          text: `Analyse my Instagram for the last ${days || 30} days using the socialpulse tools:
1. get_profile and get_account_insights for the period.
2. list_media for the period, then get_media_insights on those posts. Rank top 5 and bottom 5 by engagement rate and by reach; compare Reels vs Feed.
3. get_audience (followers) — who they are and when they're online.
4. analyze_leads and get_campaigns — which campaigns/posts generate leads and DM success rate.
5. list_conversations — how many DMs are awaiting a reply, and any with the 24h window still open.
Then give: a short summary, what worked, what didn't, and 5 specific recommendations for next week.
Only use numbers the tools returned; say clearly when a metric was unavailable.`,
        },
      },
    ],
  })
);

// ── Start ───────────────────────────────────────────────────────────────────
await server.connect(new StdioServerTransport());
log("ready (stdio)");
