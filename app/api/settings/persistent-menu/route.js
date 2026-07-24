import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebaseAdmin";

export const dynamic = "force-dynamic";

/* ────────────────────────────────────────────────────────────────────────────
   GET  — Retrieve Persistent Menu from Firestore for a specific user
   ──────────────────────────────────────────────────────────────────────────── */
export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get("userId");

    if (!userId) {
      return NextResponse.json({ error: "Missing userId parameter" }, { status: 400 });
    }

    const adminDb = getAdminDb();
    const docRef = adminDb.collection("settings").doc(userId);
    const docSnap = await docRef.get();

    if (!docSnap.exists) {
      return NextResponse.json({ call_to_actions: [] });
    }

    const data = docSnap.data() || {};
    return NextResponse.json({
      call_to_actions: data.persistentMenu || data.call_to_actions || []
    });
  } catch (err) {
    console.error("[Persistent Menu GET] Error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

const IG_API_BASE = "https://graph.instagram.com/v21.0";

/* ────────────────────────────────────────────────────────────────────────────
   POST — Save Persistent Menu and Sync with Meta for a specific user
   ──────────────────────────────────────────────────────────────────────────── */
export async function POST(req) {
  try {
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get("userId");

    if (!userId) {
      return NextResponse.json({ error: "Missing userId parameter" }, { status: 400 });
    }

    const body = await req.json();
    const { call_to_actions } = body;

    if (!Array.isArray(call_to_actions)) {
      return NextResponse.json({ error: "call_to_actions must be an array" }, { status: 400 });
    }

    // 1. Validation & Sanitization
    if (call_to_actions.length > 10) {
      return NextResponse.json({ error: "You can add up to 10 menu items only." }, { status: 400 });
    }

    const sanitizedCallToActions = [];
    for (let i = 0; i < call_to_actions.length; i++) {
      const item = call_to_actions[i];
      if (!item.title) {
        return NextResponse.json({ error: `Item ${i + 1}: Title is required.` }, { status: 400 });
      }

      // Instagram persistent menu items support a maximum of 20 characters.
      const sanitizedTitle = item.title.trim().slice(0, 20);

      if (item.type === "postback") {
        if (!item.payload) {
          return NextResponse.json({ error: `Item ${i + 1} (Postback): Selection of automation/campaign is required.` }, { status: 400 });
        }
        sanitizedCallToActions.push({
          type: "postback",
          title: sanitizedTitle,
          payload: item.payload
        });
      } else if (item.type === "web_url") {
        if (!item.url || !item.url.startsWith("http")) {
          return NextResponse.json({ error: `Item ${i + 1} (Web URL): A valid URL starting with http:// or https:// is required.` }, { status: 400 });
        }
        sanitizedCallToActions.push({
          type: "web_url",
          title: sanitizedTitle,
          url: item.url.trim()
        });
      } else {
        return NextResponse.json({ error: `Item ${i + 1}: Invalid item type "${item.type}".` }, { status: 400 });
      }
    }

    const adminDb = getAdminDb();

    // 2. Fetch IG Access Token from the user's settings document
    const settingsDoc = await adminDb.collection("settings").doc(userId).get();
    const accessToken = settingsDoc.data()?.igAccessToken;

    if (!accessToken) {
      return NextResponse.json({
        error: "Instagram account not connected or access token missing. Please connect your account first."
      }, { status: 400 });
    }

    // 3. Save to user's isolated Firestore settings document
    await adminDb.collection("settings").doc(userId).set({
      persistentMenu: call_to_actions,
      call_to_actions: sanitizedCallToActions,
      updatedAt: new Date().toISOString()
    }, { merge: true });

    // 4. Sync with Meta
    if (sanitizedCallToActions.length === 0) {
      // If empty, delete from Meta
      const metaRes = await fetch(
        `${IG_API_BASE}/me/messenger_profile?fields=["persistent_menu"]&access_token=${accessToken}`,
        { method: "DELETE" }
      );
      const metaData = await metaRes.json();
      if (!metaRes.ok || metaData.error) {
        throw new Error(metaData.error?.message || "Failed to remove Persistent Menu from Meta.");
      }
    } else {
      // Update Meta
      const payload = {
        platform: "instagram",
        persistent_menu: [
          {
            locale: "default",
            call_to_actions: sanitizedCallToActions
          }
        ]
      };
      const metaRes = await fetch(`${IG_API_BASE}/me/messenger_profile?access_token=${accessToken}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const metaData = await metaRes.json();
      if (!metaRes.ok || metaData.error) {
        throw new Error(metaData.error?.message || "Failed to update Persistent Menu on Meta.");
      }
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[Persistent Menu POST] Error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

