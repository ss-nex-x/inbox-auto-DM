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
      console.log("No FIREBASE_SERVICE_ACCOUNT in .env.local");
      return;
    }

    if (!getApps().length) {
      initializeApp({
        credential: cert(serviceAccount)
      });
    }

    const db = getFirestore();
    
    // Check webhook errors
    console.log("--- WEBHOOK ERRORS ---");
    const errsSnap = await db.collection("webhook_errors").orderBy("timestamp", "desc").limit(5).get();
    errsSnap.forEach(doc => {
      console.log(doc.id, JSON.stringify(doc.data(), null, 2));
    });

    const settingsDoc = await db.collection("settings").doc("IxftF7tE1Ocj5Dua8CB0CIZfGJG2").get();
    const token = settingsDoc.data().igAccessToken;
    console.log("\nToken available:", !!token, token ? token.substring(0, 10) + "..." : "");

    if (token) {
      console.log("Testing IG API directly...");
      
      const res = await fetch(`https://graph.instagram.com/v21.0/me/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipient: { comment_id: "18450004138138290" },
          message: {
            attachment: {
              type: "template",
              payload: {
                template_type: "generic",
                elements: [
                  {
                    title: "Here is your link!",
                    buttons: [
                      {
                        type: "web_url",
                        url: "htttps://nexxspark.com",
                        title: "Bus website"
                      }
                    ]
                  }
                ]
              }
            }
          },
          access_token: token,
        }),
      });
      const data = await res.json();
      console.log("IG API Response:", JSON.stringify(data, null, 2));
    }

  } catch (err) {
    console.error("Script Error:", err);
  }
}

check();
