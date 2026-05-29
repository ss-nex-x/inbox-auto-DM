// ─── Admin helper (dev only) ─────────────────────────────────────────────────
// POST /api/admin/campaign-toggle  { id, active }
import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebaseAdmin";

export const dynamic = "force-dynamic";

export async function POST(req) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Disabled in production" }, { status: 403 });
  }
  const { id, active } = await req.json();
  const adminDb = getAdminDb();
  await adminDb.collection("campaigns").doc(id).update({ active });
  return NextResponse.json({ ok: true, id, active });
}
