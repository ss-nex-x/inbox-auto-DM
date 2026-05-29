const fs = require('fs');
const path = require('path');
const admin = require('firebase-admin');

// Load environment variables from .env.local
const envPath = path.resolve(__dirname, '../.env.local');
const envContent = fs.readFileSync(envPath, 'utf8');

envContent.split('\n').forEach(line => {
  const match = line.match(/^\s*([^#=]+)\s*=\s*(.*)$/);
  if (match) {
    const key = match[1].trim();
    let val = match[2].trim();
    // remove quotes if present
    if (val.startsWith('"') && val.endsWith('"')) {
      val = val.substring(1, val.length - 1);
    } else if (val.startsWith("'") && val.endsWith("'")) {
      val = val.substring(1, val.length - 1);
    }
    process.env[key] = val;
  }
});

// Initialize Firebase Admin
const serviceAccountStr = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!serviceAccountStr) {
  console.error("FIREBASE_SERVICE_ACCOUNT env var not found");
  process.exit(1);
}

const serviceAccount = JSON.parse(serviceAccountStr);
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

async function run() {
  console.log("=== Active Campaigns ===");
  const campaignsSnap = await db.collection("campaigns").where("active", "==", true).get();
  campaignsSnap.forEach(doc => {
    console.log(`Campaign ID: ${doc.id}`);
    console.log(`Name: ${doc.data().name}`);
    console.log(`Trigger: ${JSON.stringify(doc.data().trigger)}`);
    console.log(`Keywords: ${JSON.stringify(doc.data().keywords)}`);
    console.log(`Nodes: ${JSON.stringify(doc.data().nodes)}`);
    console.log(`NodeCfgs: ${JSON.stringify(doc.data().nodeCfgs)}`);
    console.log("-----------------------------------------");
  });

  console.log("\n=== Latest 5 Webhook Logs ===");
  const webhookLogsSnap = await db.collection("webhook_logs").orderBy("timestamp", "desc").limit(5).get();
  webhookLogsSnap.forEach(doc => {
    console.log(`Timestamp: ${doc.data().timestamp}`);
    console.log(`Payload: ${JSON.stringify(doc.data().payload, null, 2)}`);
    console.log("-----------------------------------------");
  });

  console.log("\n=== Latest 5 Leads ===");
  const leadsSnap = await db.collection("leads").orderBy("timestamp", "desc").limit(5).get();
  leadsSnap.forEach(doc => {
    console.log(`Timestamp: ${doc.data().timestamp}`);
    console.log(`Lead: ${JSON.stringify(doc.data(), null, 2)}`);
    console.log("-----------------------------------------");
  });
}

run().catch(console.error);
