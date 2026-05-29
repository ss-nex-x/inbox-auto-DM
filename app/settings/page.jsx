"use client";
export const dynamic = "force-dynamic";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { getFirebase } from "@/lib/firebase";
import Sidebar from "@/components/Sidebar";

// Wrap in Suspense — required by Next.js when using useSearchParams()
export default function SettingsPage() {
  return (
    <Suspense fallback={
      <div className="app-shell">
        <Sidebar />
        <main className="page-content" style={{ display:"flex", alignItems:"center", justifyContent:"center" }}>
          <span className="spinner" />
        </main>
      </div>
    }>
      <SettingsContent />
    </Suspense>
  );
}

function SettingsContent() {
  const searchParams = useSearchParams();
  const [settings, setSettings] = useState({ instagramToken: "", verifyToken: "", pageId: "" });
  const [account,  setAccount]  = useState(null);
  const [saving,   setSaving]   = useState(false);
  const [saved,    setSaved]    = useState(false);
  const [loading,  setLoading]  = useState(true);
  const [copied,   setCopied]   = useState(false);
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    if (searchParams.get("connected") === "true") {
      setSuccessMsg("🎉 Instagram account connected successfully!");
    }

    getFirebase().then(({ db }) => {
      if (!db) { setLoading(false); return; }
      import("firebase/firestore").then(({ doc, getDoc }) => {
        getDoc(doc(db, "settings", "main")).then((d) => {
          if (d.exists()) {
            const data = d.data();
            setSettings((s) => ({ ...s, ...data }));
            if (data.igUsername) setAccount(data);
          }
          setLoading(false);
        });
      });
    });
  }, [searchParams]);

  async function saveSettings(e) {
    e.preventDefault();
    setSaving(true);
    const { db } = await getFirebase();
    const { doc, setDoc } = await import("firebase/firestore");
    try {
      await setDoc(doc(db, "settings", "main"), settings, { merge: true });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) { alert("Error: " + err.message); }
    setSaving(false);
  }

  async function handleDisconnect() {
    if (!confirm("Disconnect your Instagram account? Automation will stop.")) return;
    const { db } = await getFirebase();
    const { doc, setDoc } = await import("firebase/firestore");
    await setDoc(doc(db, "settings", "main"), {
      igAccessToken: null, igUserId: null, igUsername: null,
      igProfilePic: null,  igConnectedAt: null,
    }, { merge: true });
    setAccount(null);
    setSuccessMsg("");
  }

  function copyWebhook() {
    navigator.clipboard.writeText(window.location.origin + "/api/webhook");
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (loading) return (
    <div className="app-shell">
      <Sidebar />
      <main className="page-content" style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
        <span className="spinner" />
      </main>
    </div>
  );

  return (
    <div className="app-shell">
      <Sidebar />
      <main className="page-content">
        <div className="page-header">
          <div>
            <h1 className="page-title">Settings</h1>
            <p className="page-sub">Connect your Instagram account and configure automation</p>
          </div>
        </div>

        <div style={{ maxWidth: 620, display: "flex", flexDirection: "column", gap: 20 }}>

          {/* Success banner */}
          {successMsg && (
            <div style={{
              background: "rgba(34,211,165,0.1)", border: "1px solid rgba(34,211,165,0.3)",
              borderRadius: 12, padding: "14px 20px", color: "#22d3a5",
              fontWeight: 600, fontSize: 14, animation: "slideUp 0.3s ease"
            }}>
              {successMsg}
            </div>
          )}

          {/* ── Connected Instagram Account ─────────────────────────────── */}
          <div className="card" style={{
            background: account?.igUsername ? "rgba(34,211,165,0.06)" : "var(--accent-dim)",
            borderColor: account?.igUsername ? "rgba(34,211,165,0.25)" : "var(--border-active)"
          }}>
            <div style={{ fontWeight: 700, marginBottom: 14, fontSize: 15, display: "flex", alignItems: "center", gap: 8 }}>
              <span>📱</span> Instagram Account
            </div>

            {account?.igUsername ? (
              /* Connected */
              <div>
                <div style={{
                  display: "flex", alignItems: "center", gap: 14,
                  background: "rgba(34,211,165,0.08)", borderRadius: 12,
                  padding: "14px 16px", marginBottom: 16,
                  border: "1px solid rgba(34,211,165,0.2)"
                }}>
                  {account.igProfilePic ? (
                    <img src={account.igProfilePic} alt={account.igUsername} style={{
                      width: 48, height: 48, borderRadius: "50%", objectFit: "cover",
                      border: "2px solid #22d3a5"
                    }} />
                  ) : (
                    <div style={{
                      width: 48, height: 48, borderRadius: "50%", flexShrink: 0,
                      background: "linear-gradient(135deg, #f09433, #dc2743, #cc2366, #8352fd)",
                      display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20
                    }}>📷</div>
                  )}
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 700, fontSize: 15 }}>@{account.igUsername}</div>
                    <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>
                      {account.igAccountType || "Business"} Account
                      {account.igFollowers ? ` · ${account.igFollowers.toLocaleString()} followers` : ""}
                    </div>
                    {account.igConnectedAt && (
                      <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 2 }}>
                        Connected {new Date(account.igConnectedAt).toLocaleDateString()}
                      </div>
                    )}
                  </div>
                  <span className="badge badge-green">✓ Active</span>
                </div>

                <div style={{ display: "flex", gap: 10 }}>
                  <a href="/connect-instagram" className="btn btn-ghost btn-sm">Reconnect</a>
                  <button className="btn btn-danger btn-sm" onClick={handleDisconnect}>Disconnect</button>
                </div>
              </div>
            ) : (
              /* Not connected */
              <div>
                <p style={{ color: "var(--text-secondary)", fontSize: 13, marginBottom: 16 }}>
                  Connect your Instagram Business account to start automating DMs.
                  Uses official Meta OAuth — no passwords stored.
                </p>
                <a
                  href="/connect-instagram"
                  id="connect-instagram-settings-btn"
                  style={{
                    display: "inline-flex", alignItems: "center", gap: 10,
                    background: "linear-gradient(135deg, #f09433, #dc2743, #cc2366, #8352fd)",
                    color: "#fff", borderRadius: 10, padding: "12px 20px",
                    fontWeight: 700, fontSize: 14, textDecoration: "none",
                    boxShadow: "0 6px 20px rgba(220,39,67,0.3)"
                  }}
                >
                  <InstagramIcon /> Connect Instagram Account →
                </a>
              </div>
            )}
          </div>

          {/* ── Webhook URL ─────────────────────────────────────────────── */}
          <div className="card" style={{ background: "var(--accent-dim)", borderColor: "var(--border-active)" }}>
            <div style={{ fontWeight: 700, marginBottom: 12, fontSize: 15 }}>📡 Your Webhook URL</div>
            <p style={{ color: "var(--text-secondary)", fontSize: 13, marginBottom: 12 }}>
              Paste into <strong>Meta App Dashboard → Webhooks</strong>. Subscribe to the{" "}
              <code style={{ background: "rgba(255,255,255,0.1)", padding: "1px 6px", borderRadius: 4 }}>comments</code> field.
            </p>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <div style={{
                flex: 1, background: "rgba(0,0,0,0.3)", borderRadius: "var(--radius-sm)",
                padding: "10px 14px", fontFamily: "monospace", fontSize: 12,
                border: "1px solid var(--border)", color: "var(--text-primary)"
              }}>
                {typeof window !== "undefined" ? window.location.origin : "https://yourapp.vercel.app"}/api/webhook
              </div>
              <button className="btn btn-primary btn-sm" onClick={copyWebhook}>
                {copied ? "✓ Copied!" : "Copy"}
              </button>
            </div>
          </div>

          {/* ── Setup Checklist ─────────────────────────────────────────── */}
          <div className="card">
            <div style={{ fontWeight: 700, marginBottom: 14, fontSize: 15 }}>🚀 Setup Checklist</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {[
                ["1", "Create a Meta App at developers.facebook.com", "https://developers.facebook.com/apps"],
                ["2", "Add Instagram Graph API + Messenger products", null],
                ["3", "Add OAuth Redirect URI: <your-domain>/api/auth/instagram/callback", null],
                ["4", "Add META_APP_ID and META_APP_SECRET to .env.local", null],
                ["5", "Click 'Connect Instagram Account' above", null],
                ["6", "Set up Webhooks → Subscribe to 'comments' field", null],
              ].map(([num, text, link]) => (
                <div key={num} style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                  <div style={{
                    width: 22, height: 22, borderRadius: "50%", background: "var(--accent-dim)",
                    border: "1px solid var(--border-active)", display: "flex", alignItems: "center",
                    justifyContent: "center", fontSize: 11, fontWeight: 700,
                    color: "var(--accent-light)", flexShrink: 0
                  }}>{num}</div>
                  <div style={{ fontSize: 13, color: "var(--text-secondary)", paddingTop: 2 }}>
                    {text}
                    {link && <> — <a href={link} target="_blank" rel="noreferrer" style={{ color: "var(--accent-light)" }}>Open →</a></>}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* ── Manual Token Fallback ───────────────────────────────────── */}
          <details>
            <summary style={{
              cursor: "pointer", color: "var(--text-muted)", fontSize: 13,
              userSelect: "none", padding: "8px 0"
            }}>
              ⚙️ Advanced: Manual Token Entry (fallback)
            </summary>
            <div className="card" style={{ marginTop: 12 }}>
              <div style={{ fontWeight: 700, marginBottom: 16, fontSize: 15 }}>🔑 Manual Access Tokens</div>
              <form onSubmit={saveSettings}>
                <div className="form-group">
                  <label className="form-label">Instagram / Page Access Token</label>
                  <input className="form-input" type="password" placeholder="EAAB…"
                    value={settings.instagramToken || ""}
                    onChange={(e) => setSettings({ ...settings, instagramToken: e.target.value })} />
                  <div className="form-hint">Long-lived token from Graph API Explorer. Valid for 60 days.</div>
                </div>
                <div className="form-group">
                  <label className="form-label">Verify Token</label>
                  <input className="form-input" placeholder="mySecretVerifyToken123"
                    value={settings.verifyToken || ""}
                    onChange={(e) => setSettings({ ...settings, verifyToken: e.target.value })} />
                  <div className="form-hint">Must match your <code>VERIFY_TOKEN</code> env var.</div>
                </div>
                <div className="form-group">
                  <label className="form-label">Facebook Page ID</label>
                  <input className="form-input" placeholder="123456789012345"
                    value={settings.pageId || ""}
                    onChange={(e) => setSettings({ ...settings, pageId: e.target.value })} />
                </div>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? <span className="spinner" /> : saved ? "✓ Saved!" : "Save Settings"}
                </button>
              </form>
            </div>
          </details>

        </div>
      </main>
    </div>
  );
}

function InstagramIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <rect x="2" y="2" width="20" height="20" rx="5.5" stroke="white" strokeWidth="2" />
      <circle cx="12" cy="12" r="4.5" stroke="white" strokeWidth="2" />
      <circle cx="17.5" cy="6.5" r="1.2" fill="white" />
    </svg>
  );
}
