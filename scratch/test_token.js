const admin = require("firebase-admin");
const path = require("path");
const fs = require("fs");

// Load .env.local manually
const envPath = path.resolve(__dirname, "../.env.local");
if (fs.existsSync(envPath)) {
  const content = fs.readFileSync(envPath, "utf8");
  content.split("\n").forEach(line => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) return;
    const match = trimmed.match(/^([^=]+)=(.*)$/);
    if (match) {
      const key = match[1].trim();
      let val = match[2].trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      process.env[key] = val;
    }
  });
}

const serviceAccountStr = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!serviceAccountStr) {
  console.error("No FIREBASE_SERVICE_ACCOUNT in env.");
  process.exit(1);
}

admin.initializeApp({
  credential: admin.credential.cert(JSON.parse(serviceAccountStr))
});

const db = admin.firestore();

async function run() {
  const userId = "IxftF7tE1Ocj5Dua8CB0CIZfGJG2";
  const doc = await db.collection("settings").doc(userId).get();
  if (!doc.exists) {
    console.error("No settings document found.");
    return;
  }
  const accessToken = doc.data().igAccessToken;
  console.log(`Using token starting with: ${accessToken.slice(0, 15)}...`);

  // Test 1: Fetch me profile info
  try {
    console.log("\n--- Testing GET /me ---");
    const meRes = await fetch(`https://graph.instagram.com/v21.0/me?fields=id,username&access_token=${accessToken}`);
    const meData = await meRes.json();
    console.log("GET /me Status:", meRes.status);
    console.log("GET /me Data:", JSON.stringify(meData, null, 2));
  } catch (err) {
    console.error("GET /me request failed:", err);
  }

  // Test 2: Try persistent menu POST
  try {
    console.log("\n--- Testing POST /me/messenger_profile ---");
    const payload = {
      platform: "instagram",
      persistent_menu: [
        {
          locale: "default",
          call_to_actions: [
            {
              type: "web_url",
              title: "Inbox Automation DM",
              url: "https://inbox-automation-dm.pages.dev/"
            }
          ]
        }
      ]
    };
    const menuRes = await fetch(`https://graph.instagram.com/v21.0/me/messenger_profile?access_token=${accessToken}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const menuData = await menuRes.json();
    console.log("POST /me/messenger_profile Status:", menuRes.status);
    console.log("POST /me/messenger_profile Data:", JSON.stringify(menuData, null, 2));
  } catch (err) {
    console.error("POST /me/messenger_profile request failed:", err);
  }
}

run().catch(console.error);
