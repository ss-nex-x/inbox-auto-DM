import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebaseAdmin";

export const dynamic = "force-dynamic";

// Base Instagram API URL (matches lib/instagram.js)
const IG_API_BASE = "https://graph.instagram.com/v21.0";

/**
 * GET /api/instagram/persistent-menu
 * Retrieves the saved persistent menu configuration from Firestore for a specific user
 */
export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get("userId");

    if (!userId) {
      return NextResponse.json({ error: "Missing userId parameter" }, { status: 400 });
    }

    const adminDb = getAdminDb();
    const snap = await adminDb.collection("settings").doc(userId).get();
    const data = snap.data() || {};
    
    return NextResponse.json({
      persistentMenu: data.persistentMenu || data.call_to_actions || []
    });
  } catch (err) {
    console.error("[Persistent Menu GET Error]", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

/**
 * POST /api/instagram/persistent-menu
 * Saves the persistent menu to Firestore and publishes it to the Meta API for a specific user
 */
export async function POST(req) {
  try {
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get("userId");

    if (!userId) {
      return NextResponse.json({ error: "Missing userId parameter" }, { status: 400 });
    }

    const body = await req.json();
    const { items } = body; // Array of { id, type, title, url, payload, campaignId }

    if (!Array.isArray(items)) {
      return NextResponse.json({ error: "Invalid items format" }, { status: 400 });
    }

    if (items.length > 10) {
      return NextResponse.json({ error: "Instagram persistent menu supports a maximum of 10 items." }, { status: 400 });
    }

    const adminDb = getAdminDb();
    const snap = await adminDb.collection("settings").doc(userId).get();
    const settings = snap.data() || {};
    const { igAccessToken } = settings;

    if (!igAccessToken) {
      return NextResponse.json({ error: "Instagram account not connected. Please connect your account first." }, { status: 400 });
    }

    // 1. Map to Meta API format
    const callToActions = items.map(item => {
      // Validate title length (Max 20 characters for Instagram Persistent Menu)
      const sanitizedTitle = (item.title || "").trim().slice(0, 20);
      if (!sanitizedTitle) {
        throw new Error("All menu items must have a title.");
      }

      if (item.type === "web_url") {
        const url = (item.url || "").trim();
        if (!url || (!url.startsWith("http://") && !url.startsWith("https://"))) {
          throw new Error(`Invalid URL for menu item "${sanitizedTitle}". Must start with http:// or https://`);
        }
        return {
          type: "web_url",
          title: sanitizedTitle,
          url: url
        };
      } else if (item.type === "postback") {
        const payload = (item.payload || "").trim();
        if (!payload) {
          throw new Error(`Menu item "${sanitizedTitle}" is missing its postback payload.`);
        }
        return {
          type: "postback",
          title: sanitizedTitle,
          payload: payload
        };
      } else {
        throw new Error(`Unsupported menu item type "${item.type}"`);
      }
    });

    // 2. Publish to Meta API
    console.log("[Persistent Menu] Publishing to Meta API…", JSON.stringify(callToActions));
    const metaRes = await fetch(`${IG_API_BASE}/me/messenger_profile?access_token=${igAccessToken}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        platform: "instagram",
        persistent_menu: [
          {
            locale: "default",
            call_to_actions: callToActions
          }
        ]
      })
    });

    const metaData = await metaRes.json();
    console.log("[Persistent Menu] Meta API response:", metaData);

    if (!metaRes.ok || metaData.error) {
      const errMsg = metaData.error?.message || "Failed to publish persistent menu to Meta API.";
      console.error("[Persistent Menu] Meta API publish failed:", metaData.error);
      return NextResponse.json({ error: errMsg }, { status: metaRes.status || 400 });
    }

    // 3. Save to Firestore upon successful publishing
    await adminDb.collection("settings").doc(userId).set({
      persistentMenu: items,
      call_to_actions: callToActions
    }, { merge: true });

    return NextResponse.json({ success: true, result: metaData });
  } catch (err) {
    console.error("[Persistent Menu POST Error]", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

/**
 * DELETE /api/instagram/persistent-menu
 * Deletes the persistent menu from Meta API and Firestore for a specific user
 */
export async function DELETE(req) {
  try {
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get("userId");

    if (!userId) {
      return NextResponse.json({ error: "Missing userId parameter" }, { status: 400 });
    }

    const adminDb = getAdminDb();
    const snap = await adminDb.collection("settings").doc(userId).get();
    const settings = snap.data() || {};
    const { igAccessToken } = settings;

    if (!igAccessToken) {
      return NextResponse.json({ error: "Instagram account not connected." }, { status: 400 });
    }

    // 1. Delete from Meta API
    console.log("[Persistent Menu] Deleting from Meta API…");
    const metaRes = await fetch(
      `${IG_API_BASE}/me/messenger_profile?fields=["persistent_menu"]&access_token=${igAccessToken}`,
      { method: "DELETE" }
    );

    const metaData = await metaRes.json();
    console.log("[Persistent Menu] Meta API delete response:", metaData);

    if (!metaRes.ok || metaData.error) {
      const errMsg = metaData.error?.message || "Failed to delete persistent menu from Meta API.";
      console.error("[Persistent Menu] Meta API delete failed:", metaData.error);
      return NextResponse.json({ error: errMsg }, { status: metaRes.status || 400 });
    }

    // 2. Remove from Firestore
    await adminDb.collection("settings").doc(userId).set({
      persistentMenu: null,
      call_to_actions: null
    }, { merge: true });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[Persistent Menu DELETE Error]", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
