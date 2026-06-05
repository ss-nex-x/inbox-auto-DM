// POST /api/ai/kb-reply
// Test endpoint: given a message, search KB + generate reply
import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebaseAdmin";
import { searchKnowledgeBase, generateKBReply } from "@/lib/kbAgent";

export const dynamic = "force-dynamic";

export async function POST(req) {
  try {
    const { message, userId } = await req.json();
    if (!message || !userId) {
      return NextResponse.json({ error: "Missing message or userId" }, { status: 400 });
    }

    const adminDb = getAdminDb();

    // Load this user's knowledge base entries
    const snap = await adminDb
      .collection("knowledge_base")
      .where("ownerId", "==", userId)
      .where("active", "==", true)
      .get();

    const entries = snap.docs.map(d => ({ id: d.id, ...d.data() }));

    if (entries.length === 0) {
      return NextResponse.json({
        reply: null,
        matches: [],
        error: "No knowledge base entries found. Add some entries first.",
      });
    }

    // Search with Fuse.js
    const matches = searchKnowledgeBase(entries, message, 3);

    if (matches.length === 0) {
      return NextResponse.json({
        reply: null,
        matches: [],
        error: "No matching entries found for this message.",
      });
    }

    // Load business name from settings
    const settingsSnap = await adminDb.collection("settings").doc(userId).get();
    const businessName = settingsSnap?.data()?.businessName || "Nex-X";

    // Generate reply
    const reply = await generateKBReply({
      userMessage: message,
      matches,
      businessName,
    });

    return NextResponse.json({ reply, matches, entriesSearched: entries.length });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
