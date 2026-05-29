// Scratch script to read campaigns and webhook logs from Firestore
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
      // Remove surrounding quotes if any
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
  console.log("=== campaigns ===");
  const campaignsSnap = await db.collection("campaigns").get();
  campaignsSnap.forEach(doc => {
    console.log(`ID: ${doc.id}`);
    console.log(JSON.stringify(doc.data(), null, 2));
    console.log("------------------------");
  });

  console.log("=== latest 10 webhook logs ===");
  const logsSnap = await db.collection("webhook_logs").orderBy("timestamp", "desc").limit(10).get();
  logsSnap.forEach(doc => {
    console.log(`ID: ${doc.id} | Timestamp: ${doc.data().timestamp}`);
    console.log(JSON.stringify(doc.data().payload, null, 2));
    console.log("------------------------");
  });

  console.log("=== latest 10 leads ===");
  const leadsSnap = await db.collection("leads").orderBy("timestamp", "desc").limit(10).get();
  leadsSnap.forEach(doc => {
    console.log(JSON.stringify(doc.data(), null, 2));
    console.log("------------------------");
  });
}

run().catch(console.error);
