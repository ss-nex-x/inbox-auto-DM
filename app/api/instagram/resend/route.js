// Resend links: list a post's comments (GET, one page at a time), or DM a small batch (POST)
import { NextResponse } from "next/server";
import admin from "firebase-admin";
import { getAdminDb, getRequestUid } from "@/lib/firebaseAdmin";
import { executeGraph, getCampaignToken } from "@/lib/campaignRunner";
import { BATCH_SIZE } from "@/lib/resend";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const RATE_LIMIT_CODES = [4, 17, 32, 613, 80002, 80006];
const fail = (error, status) => NextResponse.json({ error }, { status });
const isId = (v) => typeof v === "string" && /^\d{1,40}$/.test(v);

export async function GET(req) {
  const uid = await getRequestUid(req);
  if (!uid) return fail("Please sign in again.", 401);

  const { searchParams } = new URL(req.url);
  const mediaId = searchParams.get("mediaId");
  if (!isId(mediaId)) return fail("Choose a reel first.", 400);

  try {
    const { igAccessToken, igUserId, igUsername } =
      (await getAdminDb().collection("settings").doc(uid).get()).data() || {};
    if (!igAccessToken) return fail("Connect your Instagram account first.", 400);

    const params = new URLSearchParams({
      fields: "id,text,username,timestamp,from", limit: "50", access_token: igAccessToken,
    });
    if (searchParams.get("after")) params.set("after", searchParams.get("after"));
    const data = await (await fetch(`https://graph.instagram.com/v21.0/${mediaId}/comments?${params}`)).json();
    if (data.error) return fail(data.error.message, 502);

    const comments = (data.data || []).map(c => ({
      commentId: c.id,
      userId: c.from?.id || "",
      username: c.from?.username || c.username || "",
      text: c.text || "",
      timestamp: c.timestamp,
    })).filter(c => c.userId !== igUserId && (!igUsername || c.username !== igUsername));
    return NextResponse.json({
      comments,
      after: data.paging?.next ? data.paging.cursors?.after || null : null,
    });
  } catch (err) {
    console.error("[Resend] Comments:", err.message);
    return fail("The comments could not be loaded. Try again.", 500);
  }
}

export async function POST(req) {
  const uid = await getRequestUid(req);
  if (!uid) return fail("Please sign in again.", 401);

  const { campaignId, mediaId, people } = await req.json().catch(() => ({}));
  if (typeof campaignId !== "string" || !campaignId || campaignId.includes("/")) return fail("Choose an automation first.", 400);
  if (!isId(mediaId)) return fail("Choose a reel first.", 400);
  if (!Array.isArray(people) || !people.length || people.length > BATCH_SIZE ||
      !people.every(p => isId(p?.userId) && (!p.viaComment || isId(p.commentId)))) {
    return fail("That list of people is not valid.", 400);
  }

  try {
    const adminDb = getAdminDb();
    const ref = adminDb.collection("campaigns").doc(campaignId);
    const snap = await ref.get();
    if (!snap.exists || snap.data().ownerId !== uid) return fail("Automation not found.", 404);
    const camp = { id: snap.id, ...snap.data() };
    // The follow button and its next step only work while the automation is on
    if (!camp.active) return fail("Turn this automation on first.", 400);
    const accessToken = await getCampaignToken(adminDb, camp);
    if (!accessToken) return fail("Connect your Instagram account first.", 400);

    const results = await Promise.all(people.map(async p => {
      let error = null;
      let sent = false;
      const username = String(p.username || "").slice(0, 60);
      try {
        sent = await executeGraph(camp, {
          senderId: p.userId, accessToken, adminDb, username,
          commentId: p.viaComment ? p.commentId : undefined,
          onError: e => { error ||= e; },
        });
      } catch (e) {
        error = e;
      }
      const message = sent ? "" : error?.message || "This automation has no message to send.";
      // The DM may already be out, so a logging problem must not report it as failed
      await adminDb.collection("leads").add({
        userId: p.userId, username, commentId: p.commentId || "",
        commentText: String(p.text || "").slice(0, 1000), mediaId,
        campaign: camp.name || "", campaignId: camp.id, ownerId: uid,
        dmSent: sent, error: message, resend: true, timestamp: new Date().toISOString(),
      }).catch(e => console.error("[Resend] Lead log:", e.message));
      return { userId: p.userId, sent, error: message, code: error?.code };
    }));

    const sentCount = results.filter(r => r.sent).length;
    if (sentCount) {
      await ref.update({ totalDMs: admin.firestore.FieldValue.increment(sentCount) })
        .catch(e => console.error("[Resend] Stats:", e.message));
    }
    const stop = results.some(r => RATE_LIMIT_CODES.includes(r.code)) ? "limit"
      : results.some(r => r.code === 190) ? "token" : null;
    return NextResponse.json({ results, stop });
  } catch (err) {
    console.error("[Resend] Send:", err.message);
    return fail("Sending stopped because of a server problem.", 500);
  }
}
