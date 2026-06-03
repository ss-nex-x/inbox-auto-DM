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
  console.log(`=== Reading settings for User ID: ${userId} ===`);
  const doc = await db.collection("settings").doc(userId).get();
  if (!doc.exists) {
    console.log("No settings document found for this user!");
  } else {
    const data = doc.data();
    console.log("Document data:");
    console.log(JSON.stringify({
      ...data,
      igAccessToken: data.igAccessToken ? `${data.igAccessToken.slice(0, 10)}... (length: ${data.igAccessToken.length})` : null
    }, null, 2));
  }
}

run().catch(console.error);
