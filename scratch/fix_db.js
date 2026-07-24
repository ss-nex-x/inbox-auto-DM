import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function fix() {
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
    const campRef = db.collection("campaigns").doc("TLtif7g3pJ18YsmqqYRu");
    const doc = await campRef.get();
    
    if (doc.exists) {
      const data = doc.data();
      let changed = false;
      
      if (data.nodeCfgs) {
        for (const [key, cfg] of Object.entries(data.nodeCfgs)) {
          if (cfg.linkUrl && cfg.linkUrl.startsWith("htttps://")) {
            cfg.linkUrl = cfg.linkUrl.replace("htttps://", "https://");
            changed = true;
          }
        }
      }
      
      if (changed) {
        await campRef.update({ nodeCfgs: data.nodeCfgs });
        console.log("Fixed campaign typo!");
      } else {
        console.log("No typo found.");
      }
    }
  } catch (err) {
    console.error("Script Error:", err);
  }
}

fix();
