import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function check() {
  try {
    let serviceAccount;
    // Look for firebase admin key
    const envPath = path.join(__dirname, "../.env.local");
    const envContent = fs.readFileSync(envPath, "utf8");
    const keyMatch = envContent.match(/FIREBASE_SERVICE_ACCOUNT=(.+)/);
    if (keyMatch) {
      serviceAccount = JSON.parse(keyMatch[1]);
    } else {
      console.log("No FIREBASE_SERVICE_ACCOUNT_KEY in .env.local");
      return;
    }

    if (!getApps().length) {
      initializeApp({
        credential: cert(serviceAccount)
      });
    }

    const db = getFirestore();
    
    // Check webhook logs
    console.log("--- WEBHOOK LOGS ---");
    const logsSnap = await db.collection("webhook_logs").orderBy("timestamp", "desc").limit(2).get();
    logsSnap.forEach(doc => {
      console.log(doc.id, JSON.stringify(doc.data(), null, 2));
    });

    console.log("\n--- LEADS ---");
    const leadsSnap = await db.collection("leads").orderBy("timestamp", "desc").limit(3).get();
    leadsSnap.forEach(doc => {
      console.log(doc.id, JSON.stringify(doc.data(), null, 2));
    });

  } catch (err) {
    console.error("Error:", err);
  }
}

check();
