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
    const envPath = path.join(__dirname, "../.env.local");
    const envContent = fs.readFileSync(envPath, "utf8");
    const keyMatch = envContent.match(/FIREBASE_SERVICE_ACCOUNT=(.+)/);
    if (keyMatch) {
      serviceAccount = JSON.parse(keyMatch[1]);
    } else {
      return;
    }

    if (!getApps().length) {
      initializeApp({ credential: cert(serviceAccount) });
    }

    const db = getFirestore();
    
    console.log("--- WEBHOOK ERRORS ---");
    const errsSnap = await db.collection("webhook_errors").orderBy("timestamp", "desc").limit(5).get();
    errsSnap.forEach(doc => {
      console.log(doc.id, JSON.stringify(doc.data(), null, 2));
    });
    
    console.log("\n--- RECENT LEADS ---");
    const leadsSnap = await db.collection("leads").orderBy("timestamp", "desc").limit(3).get();
    leadsSnap.forEach(doc => {
      console.log(doc.id, JSON.stringify(doc.data(), null, 2));
    });

  } catch (err) {
    console.error("Script Error:", err);
  }
}

check();
