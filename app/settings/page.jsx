"use client";
export const dynamic = "force-dynamic";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { getFirebase } from "@/lib/firebase";
import Sidebar from "@/components/Sidebar";
import { useAuth } from "@/components/AuthGuard";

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
  const { user } = useAuth();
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

    if (!user) return;

    getFirebase().then(({ db }) => {
      if (!db) { setLoading(false); return; }
      import("firebase/firestore").then(({ doc, getDoc }) => {
        getDoc(doc(db, "settings", user.uid)).then((d) => {
          if (d.exists()) {
            const data = d.data();
            setSettings((s) => ({ ...s, ...data }));
            if (data.igUsername) setAccount(data);
          }
          setLoading(false);
        });
      });
    });
  }, [searchParams, user]);

  async function saveSettings(e) {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    const { db } = await getFirebase();
    const { doc, setDoc } = await import("firebase/firestore");
    try {
      await setDoc(doc(db, "settings", user.uid), settings, { merge: true });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) { alert("Error: " + err.message); }
    setSaving(false);
  }

  async function handleDisconnect() {
    if (!confirm("Disconnect your Instagram account? Automation will stop.")) return;
    if (!user) return;
    const { db } = await getFirebase();
    const { doc, setDoc } = await import("firebase/firestore");
    await setDoc(doc(db, "settings", user.uid), {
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
                  <TokenStatusBadge />
                </div>

                <div style={{ display: "flex", gap: 10 }}>
                  <a href="/api/auth/instagram" className="btn btn-primary btn-sm">🔄 Reconnect (fix expired token)</a>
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
              <code style={{ background: "rgba(255,255,255,0.1)", padding: "1px 6px", borderRadius: 4 }}>comments</code> and{" "}
              <code style={{ background: "rgba(255,255,255,0.1)", padding: "1px 6px", borderRadius: 4 }}>messages</code> fields.
            </p>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <div style={{
                flex: 1, background: "rgba(0,0,0,0.3)", borderRadius: "var(--radius-sm)",
                padding: "10px 14px", fontFamily: "monospace", fontSize: 12,
                border: "1px solid var(--border)", color: "var(--text-primary)"
              }}>
                {process.env.NEXT_PUBLIC_APP_URL || (typeof window !== "undefined" ? window.location.origin : "https://yourapp.vercel.app")}/api/webhook
              </div>
              <button className="btn btn-primary btn-sm" onClick={copyWebhook}>
                {copied ? "✓ Copied!" : "Copy"}
              </button>
            </div>
            {typeof window !== "undefined" && window.location.hostname === "localhost" && (
              <div style={{
                marginTop: 10, padding: "8px 12px", background: "rgba(245,158,11,0.15)",
                border: "1px solid rgba(245,158,11,0.4)", borderRadius: 8,
                fontSize: 12, color: "#fbbf24"
              }}>
                ⚠️ You&apos;re on localhost — Meta cannot send events here. Deploy to Vercel and use that URL above.
                The URL above shows your <code>NEXT_PUBLIC_APP_URL</code> which is correct to use in Meta.
              </div>
            )}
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

          {/* ── Fix Token Card ────────────────────────────────────────────── */}
          <FixTokenCard />

          {/* ── Persistent Menu ───────────────────────────────────────────── */}
          <PersistentMenuCard />

        </div>
      </main>
    </div>
  );
}

function PersistentMenuCard() {
  const { user } = useAuth();
  const [callToActions, setCallToActions] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // 1. Fetch campaigns from Firestore (scoped to user.uid)
  useEffect(() => {
    if (!user) return;
    let unsub = () => {};
    getFirebase().then(({ db }) => {
      if (!db) return;
      import("firebase/firestore").then(({ collection, onSnapshot, query, orderBy, where }) => {
        const q = query(
          collection(db, "campaigns"),
          where("ownerId", "==", user.uid),
          orderBy("createdAt", "desc")
        );
        unsub = onSnapshot(q, (snap) => {
          setCampaigns(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        });
      });
    });
    return () => unsub();
  }, [user]);

  // 2. Fetch current persistent menu setting from API
  useEffect(() => {
    if (!user) return;
    setLoading(true);
    fetch(`/api/settings/persistent-menu?userId=${user.uid}`)
      .then(res => res.json())
      .then(data => {
        if (data.call_to_actions) {
          setCallToActions(data.call_to_actions);
        }
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  }, [user]);

  // 3. Handlers
  function handleAddItem() {
    if (callToActions.length >= 10) return;
    setCallToActions([
      ...callToActions,
      { title: "", type: "postback", payload: "" }
    ]);
  }

  function handleRemoveItem(index) {
    const updated = [...callToActions];
    updated.splice(index, 1);
    setCallToActions(updated);
  }

  function handleChangeItem(index, key, value) {
    const updated = [...callToActions];
    updated[index] = { ...updated[index], [key]: value };

    // Automatically set default empty field if switching type
    if (key === "type") {
      if (value === "postback") {
        delete updated[index].url;
        updated[index].payload = "";
      } else if (value === "web_url") {
        delete updated[index].payload;
        updated[index].url = "";
      }
    }

    setCallToActions(updated);
  }

  function handleMoveUp(index) {
    if (index === 0) return;
    const updated = [...callToActions];
    const temp = updated[index];
    updated[index] = updated[index - 1];
    updated[index - 1] = temp;
    setCallToActions(updated);
  }

  function handleMoveDown(index) {
    if (index === callToActions.length - 1) return;
    const updated = [...callToActions];
    const temp = updated[index];
    updated[index] = updated[index + 1];
    updated[index + 1] = temp;
    setCallToActions(updated);
  }

  async function handleSync() {
    if (!user) return;
    setSyncing(true);
    setErrorMsg("");
    setSuccessMsg("");
    try {
      const res = await fetch(`/api/settings/persistent-menu?userId=${user.uid}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ call_to_actions: callToActions })
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        setErrorMsg(data.error || "Failed to sync persistent menu.");
      } else {
        setSuccessMsg("🎉 Persistent Menu successfully synced and active on Instagram!");
        setTimeout(() => setSuccessMsg(""), 5000);
      }
    } catch (err) {
      setErrorMsg(err.message || "An unexpected error occurred.");
    }
    setSyncing(false);
  }

  return (
    <div className="card" style={{ position: "relative" }}>
      <div style={{ fontWeight: 700, marginBottom: 10, fontSize: 15, display: "flex", alignItems: "center", gap: 8 }}>
        <span>📋</span> Persistent Menu
      </div>
      <p style={{ color: "var(--text-secondary)", fontSize: 13, marginBottom: 16 }}>
        Give users quick access to standard actions and links next to the composer text field.
        You can configure up to <strong>10 menu items</strong>.
      </p>

      {loading ? (
        <div style={{ display: "flex", justifyContent: "center", padding: "20px 0" }}>
          <span className="spinner" />
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {callToActions.length === 0 ? (
            <div style={{
              textAlign: "center", padding: "24px", background: "rgba(0,0,0,0.1)",
              borderRadius: "var(--radius-md)", border: "1px dashed var(--border-subtle)",
              color: "var(--text-muted)"
            }}>
              No menu items configured. Click the button below to add one.
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {callToActions.map((item, idx) => (
                <div key={idx} style={{
                  background: "rgba(0,0,0,0.15)", border: "1px solid var(--border)",
                  borderRadius: "var(--radius-md)", padding: 14, display: "flex",
                  flexDirection: "column", gap: 10, position: "relative"
                }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: "var(--accent)" }}>
                      Menu Item #{idx + 1}
                    </div>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button
                        className="btn btn-ghost btn-sm"
                        style={{ padding: "3px 8px", fontSize: 11 }}
                        disabled={idx === 0}
                        onClick={() => handleMoveUp(idx)}
                        title="Move Up"
                      >
                        ▲
                      </button>
                      <button
                        className="btn btn-ghost btn-sm"
                        style={{ padding: "3px 8px", fontSize: 11 }}
                        disabled={idx === callToActions.length - 1}
                        onClick={() => handleMoveDown(idx)}
                        title="Move Down"
                      >
                        ▼
                      </button>
                      <button
                        className="btn btn-danger btn-sm"
                        style={{ padding: "3px 8px", fontSize: 11 }}
                        onClick={() => handleRemoveItem(idx)}
                        title="Delete Item"
                      >
                        🗑️ Remove
                      </button>
                    </div>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                    <div>
                      <label className="form-label" style={{ fontSize: 11, marginBottom: 4 }}>Button Title</label>
                      <div style={{ position: "relative" }}>
                        <input
                          type="text"
                          className="form-input"
                          maxLength={30}
                          placeholder="e.g. Contact Support"
                          value={item.title || ""}
                          onChange={e => handleChangeItem(idx, "title", e.target.value)}
                        />
                        <span style={{
                          position: "absolute", right: 8, bottom: 8, fontSize: 10,
                          color: (item.title || "").length > 25 ? "var(--red)" : "var(--text-muted)"
                        }}>
                          {(item.title || "").length}/30
                        </span>
                      </div>
                    </div>

                    <div>
                      <label className="form-label" style={{ fontSize: 11, marginBottom: 4 }}>Action Type</label>
                      <select
                        className="form-select"
                        value={item.type || "postback"}
                        onChange={e => handleChangeItem(idx, "type", e.target.value)}
                      >
                        <option value="postback">Trigger Automation</option>
                        <option value="web_url">Open Web Link</option>
                      </select>
                    </div>
                  </div>

                  {item.type === "postback" ? (
                    <div>
                      <label className="form-label" style={{ fontSize: 11, marginBottom: 4 }}>Select Automation / Campaign</label>
                      <select
                        className="form-select"
                        value={item.payload ? item.payload.replace("PERSISTENT_MENU_", "") : ""}
                        onChange={e => handleChangeItem(idx, "payload", `PERSISTENT_MENU_${e.target.value}`)}
                      >
                        <option value="">-- Choose Campaign --</option>
                        {campaigns.map(camp => (
                          <option key={camp.id} value={camp.id}>
                            {camp.name || "Untitled"} ({camp.trigger || "comment"})
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div>
                      <label className="form-label" style={{ fontSize: 11, marginBottom: 4 }}>Redirect URL</label>
                      <input
                        type="url"
                        className="form-input"
                        placeholder="https://example.com/support"
                        value={item.url || ""}
                        onChange={e => handleChangeItem(idx, "url", e.target.value)}
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 8 }}>
            <button
              className="btn btn-ghost"
              onClick={handleAddItem}
              disabled={callToActions.length >= 10}
            >
              ➕ Add Menu Item ({callToActions.length}/10)
            </button>

            <button
              className="btn btn-primary"
              onClick={handleSync}
              disabled={syncing}
            >
              {syncing ? (
                <>
                  <span className="spinner" style={{ width: 12, height: 12 }} /> Syncing…
                </>
              ) : (
                "⚡ Sync with Instagram"
              )}
            </button>
          </div>
        </div>
      )}

      {errorMsg && (
        <div style={{
          marginTop: 14, padding: "10px 14px", borderRadius: 8, fontSize: 13,
          background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)",
          color: "#ef4444"
        }}>
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div style={{
          marginTop: 14, padding: "10px 14px", borderRadius: 8, fontSize: 13,
          background: "rgba(34,211,165,0.1)", border: "1px solid rgba(34,211,165,0.3)",
          color: "#22d3a5"
        }}>
          {successMsg}
        </div>
      )}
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

function FixTokenCard() {
  const { user } = useAuth();
  const [token, setToken]         = useState("");
  const [show, setShow]           = useState(false);
  const [saving, setSaving]       = useState(false);
  const [msg, setMsg]             = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  async function handleSaveToken(e) {
    e.preventDefault();
    if (!token.trim() || !user) return;
    setSaving(true); setMsg(null);
    try {
      const { getFirebase } = await import("@/lib/firebase");
      const { db } = await getFirebase();
      const { doc, setDoc } = await import("firebase/firestore");
      await setDoc(doc(db, "settings", user.uid), { igAccessToken: token.trim() }, { merge: true });
      setMsg({ type: "ok", text: "✅ Token saved! Reload the page to verify." });
      setToken("");
    } catch (err) {
      setMsg({ type: "err", text: "❌ Error: " + err.message });
    }
    setSaving(false);
  }

  async function handleRefresh() {
    if (!user) return;
    setRefreshing(true); setMsg(null);
    try {
      const r = await fetch(`/api/auth/refresh-token?userId=${user.uid}`);
      const d = await r.json();
      if (d.ok) {
        setMsg({ type: "ok", text: `✅ Token refreshed! Expires in ${d.expiresIn}.` });
        // Refresh the badge
        window.location.reload();
      } else {
        setMsg({ type: "err", text: `❌ ${d.error || "Refresh failed"} — ${d.hint || ""}` });
      }
    } catch (err) {
      setMsg({ type: "err", text: "❌ " + err.message });
    }
    setRefreshing(false);
  }

  return (
    <div className="card" style={{ borderColor: "rgba(245,158,11,0.3)", background: "rgba(245,158,11,0.05)" }}>
      <div style={{ fontWeight: 700, marginBottom: 4, fontSize: 15 }}>🔑 Fix Expired Token</div>
      <div style={{ color: "var(--text-secondary)", fontSize: 13, marginBottom: 16 }}>
        Your token expired. Either auto-refresh it (if it recently expired) or paste a fresh one from{" "}
        <a href="https://developers.facebook.com/tools/explorer/" target="_blank" rel="noreferrer"
          style={{ color: "var(--accent-light)" }}>Meta Graph API Explorer →</a>
      </div>

      <div style={{ display: "flex", gap: 10, marginBottom: 16, flexWrap: "wrap" }}>
        <button className="btn btn-primary btn-sm" onClick={handleRefresh} disabled={refreshing}>
          {refreshing ? <><span className="spinner" style={{ width: 12, height: 12 }} /> Refreshing…</> : "🔄 Auto-Refresh Token"}
        </button>
        <button className="btn btn-ghost btn-sm" onClick={() => setShow(s => !s)}>
          {show ? "Hide" : "📋 Paste Token Manually"}
        </button>
      </div>

      {show && (
        <form onSubmit={handleSaveToken} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div>
            <label className="form-label">
              Long-lived Token from Graph API Explorer
              <span style={{ color: "var(--text-muted)", fontWeight: 400, marginLeft: 8, fontSize: 11 }}>
                (starts with EAAG… or IGQV…)
              </span>
            </label>
            <input
              className="form-input"
              type="text"
              placeholder="EAAG… or IGQV…"
              value={token}
              onChange={e => setToken(e.target.value)}
              style={{ fontFamily: "monospace", fontSize: 12 }}
            />
            <div className="form-hint" style={{ marginTop: 6 }}>
              In Graph API Explorer: select your page, click &ldquo;Generate Token&rdquo;, then exchange for long-lived at{" "}
              <code>/oauth/access_token?grant_type=fb_exchange_token</code>
            </div>
          </div>
          <button type="submit" className="btn btn-primary btn-sm" style={{ width: "fit-content" }} disabled={saving}>
            {saving ? <span className="spinner" style={{ width: 12, height: 12 }} /> : "💾 Save Token"}
          </button>
        </form>
      )}

      {msg && (
        <div style={{
          marginTop: 12, padding: "10px 14px", borderRadius: 8, fontSize: 13,
          background: msg.type === "ok" ? "rgba(34,211,165,0.1)" : "rgba(239,68,68,0.1)",
          border: `1px solid ${msg.type === "ok" ? "rgba(34,211,165,0.3)" : "rgba(239,68,68,0.3)"}`,
          color: msg.type === "ok" ? "#22d3a5" : "#ef4444",
        }}>
          {msg.text}
        </div>
      )}
    </div>
  );
}



function TokenStatusBadge() {
  const { user } = useAuth();
  const [status, setStatus] = useState("checking"); // "checking" | "ok" | "error"
  const [detail, setDetail] = useState("");

  useEffect(() => {
    if (!user) return;
    fetch(`/api/test-webhook?userId=${user.uid}`)
      .then(r => r.json())
      .then(data => {
        const s = data?.settings?.tokenStatus || "";
        if (s.includes("✅") || s.includes("Valid")) {
          setStatus("ok");
          setDetail(s);
        } else {
          setStatus("error");
          setDetail(s);
        }
      })
      .catch(() => { setStatus("error"); setDetail("Could not check token"); });
  }, []);

  if (status === "checking") {
    return <span className="badge" style={{ background: "rgba(255,255,255,0.1)", color: "var(--text-muted)" }}>⏳ Checking token…</span>;
  }
  if (status === "ok") {
    return <span className="badge badge-green" title={detail}>✓ Token Valid</span>;
  }
  return (
    <span className="badge badge-red" title={detail} style={{ cursor: "pointer" }}>
      ⚠️ Token Expired — Reconnect!
    </span>
  );
}

