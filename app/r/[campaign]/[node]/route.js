// Counts a tap on a DM link button, then opens the real link.
import admin from "firebase-admin";
import { getAdminDb } from "@/lib/firebaseAdmin";
import { normalizeUrl } from "@/lib/links";

export const dynamic = "force-dynamic";

// Instagram and others open links to build previews; those are not people
const BOTS = /bot|crawl|spider|facebookexternalhit|facebookcatalog|meta-external/i;

export async function GET(req, { params }) {
  const { campaign, node } = await params;
  const ref = getAdminDb().collection("campaigns").doc(campaign);
  const camp = (await ref.get()).data();
  const linkUrl = camp?.nodeCfgs?.[node]?.linkUrl;
  if (!linkUrl?.trim()) return new Response("This link is no longer available.", { status: 404 });

  if (!BOTS.test(req.headers.get("user-agent") || "")) {
    const person = new URL(req.url).searchParams.get("p") || "";
    // A counting problem must never stop the link from opening
    await countClick(ref, person).catch(e => console.error("[Link] Count failed:", e.message));
  }
  return new Response(null, {
    status: 302,
    headers: { Location: new URL(normalizeUrl(linkUrl)).href, "Cache-Control": "no-store" },
  });
}

export async function HEAD() {
  return new Response(null, { status: 200 });
}

async function countClick(ref, person) {
  const plusOne = admin.firestore.FieldValue.increment(1);
  if (!/^[a-f0-9]{16}$/.test(person)) return ref.update({ linkClicks: plusOne });

  const personRef = ref.collection("link_clicks").doc(person);
  await ref.firestore.runTransaction(async tx => {
    const seen = (await tx.get(personRef)).exists;
    tx.set(personRef, { clicks: plusOne, lastClickedAt: new Date().toISOString() }, { merge: true });
    tx.update(ref, seen ? { linkClicks: plusOne } : { linkClicks: plusOne, linkPeople: plusOne });
  });
}
