// Works out who on a sheet can still be sent a link. Pure functions, no network.

const DAY = 24 * 60 * 60 * 1000;
/** Instagram accepts a DM reply to a comment for 7 days; stop an hour early to be safe */
export const REPLY_WINDOW_MS = 7 * DAY - 60 * 60 * 1000;
export const BATCH_SIZE = 10;

const HEADER = /^(instagram|ig|insta)?[ _-]*(user[ _-]*name|user[ _-]*id|handle|id)$/i;

/** "@Priya_K", "instagram.com/priya_k/" and "Priya_K" all become "priya_k" */
export function normalizeHandle(raw = "") {
  return raw.trim().replace(/^["']+|["']+$/g, "").trim()
    .replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, "")
    .replace(/[/?#].*$/, "").replace(/^@/, "").toLowerCase();
}

/** One list of possible usernames/ids per row. A username or id column wins when there is one. */
export function parseSheet(text = "") {
  const rows = text.replace(/^\uFEFF/, "").split(/\r?\n/)
    .map(line => line.split(/[,;\t]/).map(c => c.trim().replace(/^"+|"+$/g, "").trim()))
    .filter(cells => cells.some(Boolean));
  if (!rows.length) return [];
  const cols = rows[0].flatMap((c, i) => (HEADER.test(c) ? [i] : []));
  const body = cols.length ? rows.slice(1) : rows;
  return body
    .map(cells => (cols.length ? cols.map(i => cells[i] || "") : cells).map(normalizeHandle).filter(Boolean))
    .filter(cells => cells.length);
}

export function matchesKeywords(camp, text = "") {
  if (camp.triggerAllMessages) return true;
  const raw = camp.keywords?.length ? camp.keywords : camp.keyword;
  const words = (Array.isArray(raw) ? raw : (raw || "").split(",")).map(k => k.trim().toLowerCase()).filter(Boolean);
  return !words.length || words.some(k => text.toLowerCase().includes(k));
}

/**
 * ready:    commented in the last 7 days and has no DM yet
 * maybe:    already got a DM, or the comment is too old. Works only if they messaged in the last 24 hours
 * notFound: on the sheet but not among the reel's comments
 * With an empty sheet, everyone whose comment matches the automation is used.
 */
export function planResend({ comments, sentIds, sheet, camp, now = Date.now() }) {
  const people = new Map(); // newest comment per person: it has the most time left
  const matching = new Set();
  for (const c of comments) {
    if (!c.userId) continue;
    if (matchesKeywords(camp, c.text)) matching.add(c.userId);
    const seen = people.get(c.userId);
    if (!seen || Date.parse(c.timestamp) > Date.parse(seen.timestamp)) people.set(c.userId, c);
  }

  let chosen = [...people.values()].filter(p => sheet.length || matching.has(p.userId));
  const notFound = [];
  if (sheet.length) {
    const byKey = new Map();
    for (const p of chosen) {
      byKey.set(p.userId, p);
      if (p.username) byKey.set(p.username.toLowerCase(), p);
    }
    const picked = new Set();
    for (const cells of sheet) {
      const hit = cells.find(c => byKey.has(c));
      if (hit) picked.add(byKey.get(hit)); else notFound.push(cells[0]);
    }
    chosen = [...picked];
  }

  const ready = [], maybe = [];
  for (const p of chosen) {
    const fresh = now - Date.parse(p.timestamp) < REPLY_WINDOW_MS;
    if (sentIds.has(p.userId)) maybe.push({ ...p, viaComment: false, reason: "Already got a DM" });
    else if (!fresh) maybe.push({ ...p, viaComment: false, reason: "Comment is over 7 days old" });
    else ready.push({ ...p, viaComment: true });
  }
  // Oldest first: their 7 days run out soonest
  ready.sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
  return { ready, maybe, notFound: [...new Set(notFound)] };
}
