"use client";
export const dynamic = "force-dynamic";

import { Suspense, useEffect, useState } from "react";
import Sidebar from "@/components/Sidebar";
import { useAuth } from "@/components/AuthGuard";
import { getFirebase } from "@/lib/firebase";

export default function PersistentMenuPage() {
  return (
    <Suspense fallback={
      <div className="app-shell">
        <Sidebar />
        <main className="page-content" style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
          <span className="spinner" />
        </main>
      </div>
    }>
      <PersistentMenuContent />
    </Suspense>
  );
}

function PersistentMenuContent() {
  const { user } = useAuth();
  const [callToActions, setCallToActions] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [igAccount, setIgAccount] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // 1. Fetch connection status and account details from Firestore
  useEffect(() => {
    if (!user) return;
    getFirebase().then(({ db }) => {
      if (!db) return;
      import("firebase/firestore").then(({ doc, getDoc }) => {
        getDoc(doc(db, "settings", user.uid)).then((docSnap) => {
          if (docSnap.exists()) {
            const data = docSnap.data();
            if (data.igAccessToken && data.igUsername) {
              setIsConnected(true);
              setIgAccount(data);
            }
          }
        });
      });
    });
  }, [user]);

  // 2. Fetch campaigns scoped to this user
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

  // 3. Fetch persistent menu configuration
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
        console.error("Error loading persistent menu:", err);
        setLoading(false);
      });
  }, [user]);

  // Handlers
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

    // Automatically set default fields if switching action type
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

  if (loading) {
    return (
      <div className="app-shell">
        <Sidebar />
        <main className="page-content" style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
          <span className="spinner" />
        </main>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <Sidebar />
      <main className="page-content">
        {/* Header */}
        <div className="page-header">
          <div>
            <h1 className="page-title">Persistent Menu</h1>
            <p className="page-sub">Configure the permanent quick-access actions next to the chat composer</p>
          </div>
          {igAccount?.igUsername && (
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span className="badge badge-green">✓ Active</span>
              <span style={{ fontSize: 13, color: "var(--text-muted)", fontWeight: 700 }}>
                @{igAccount.igUsername}
              </span>
            </div>
          )}
        </div>

        <div style={{ maxWidth: 720, display: "flex", flexDirection: "column", gap: 20 }}>
          
          {/* Warn if Instagram not connected */}
          {!isConnected && (
            <div className="card" style={{
              borderColor: "rgba(239,68,68,0.3)",
              background: "rgba(239,68,68,0.06)",
              display: "flex",
              flexDirection: "column",
              gap: 12
            }}>
              <div style={{ fontWeight: 700, fontSize: 15, display: "flex", alignItems: "center", gap: 8, color: "#ef4444" }}>
                <span>⚠️</span> Instagram Not Connected
              </div>
              <p style={{ color: "var(--text-secondary)", fontSize: 13, margin: 0 }}>
                You must link an Instagram Business Account before configuring or syncing the Persistent Menu.
              </p>
              <a href="/connect-instagram" className="btn btn-primary" style={{ width: "fit-content", marginTop: 4 }}>
                Connect Instagram →
              </a>
            </div>
          )}

          {/* Persistent Menu Card */}
          <div className="card">
            <div style={{ fontWeight: 700, marginBottom: 10, fontSize: 16, display: "flex", alignItems: "center", gap: 8 }}>
              <span>📋</span> Menu Configuration
            </div>
            <p style={{ color: "var(--text-secondary)", fontSize: 13, marginBottom: 20 }}>
              Give users quick access to standard actions and links next to the composer text field.
              You can configure up to <strong>10 menu items</strong>.
            </p>

            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {callToActions.length === 0 ? (
                <div style={{
                  textAlign: "center", padding: "32px", background: "rgba(0,0,0,0.1)",
                  borderRadius: "var(--radius-md)", border: "1px dashed var(--border-subtle)",
                  color: "var(--text-muted)"
                }}>
                  No menu items configured yet. Click &ldquo;Add Menu Item&rdquo; below to start.
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                  {callToActions.map((item, idx) => (
                    <div key={idx} style={{
                      background: "var(--bg-surface)",
                      border: "var(--border-width) solid var(--border)",
                      borderRadius: "var(--radius-md)",
                      padding: 16,
                      display: "flex",
                      flexDirection: "column",
                      gap: 12,
                      boxShadow: "2px 2px 0px 0px var(--border)",
                      position: "relative"
                    }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <div style={{ fontSize: 13, fontWeight: 700, color: "var(--accent-light)" }}>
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

                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                        <div>
                          <label className="form-label" style={{ fontSize: 11, marginBottom: 4 }}>Button Title</label>
                          <div style={{ position: "relative" }}>
                            <input
                              type="text"
                              className="form-input"
                              maxLength={30}
                              placeholder="e.g. Visit Support"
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
                            <option value="postback">Trigger Automation Flow</option>
                            <option value="web_url">Open Web Link (URL)</option>
                          </select>
                        </div>
                      </div>

                      {item.type === "postback" ? (
                        <div>
                          <label className="form-label" style={{ fontSize: 11, marginBottom: 4 }}>Connected Campaign Automation</label>
                          <select
                            className="form-select"
                            value={item.payload ? item.payload.replace("PERSISTENT_MENU_", "") : ""}
                            onChange={e => handleChangeItem(idx, "payload", `PERSISTENT_MENU_${e.target.value}`)}
                          >
                            <option value="">-- Select Campaign --</option>
                            {campaigns.map(camp => (
                              <option key={camp.id} value={camp.id}>
                                {camp.name || "Untitled"} ({camp.trigger || "comment"})
                              </option>
                            ))}
                          </select>
                        </div>
                      ) : (
                        <div>
                          <label className="form-label" style={{ fontSize: 11, marginBottom: 4 }}>Link URL (must start with http/https)</label>
                          <input
                            type="url"
                            className="form-input"
                            placeholder="https://mywebsite.com/support"
                            value={item.url || ""}
                            onChange={e => handleChangeItem(idx, "url", e.target.value)}
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 10 }}>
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
                  disabled={syncing || !isConnected}
                  style={{
                    opacity: !isConnected ? 0.6 : 1,
                    cursor: !isConnected ? "not-allowed" : "pointer"
                  }}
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
          </div>

          {/* Notifications */}
          {errorMsg && (
            <div style={{
              padding: "12px 16px", borderRadius: 8, fontSize: 13, fontWeight: 600,
              background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)",
              color: "#ef4444", animation: "slideUp 0.2s ease"
            }}>
              {errorMsg}
            </div>
          )}

          {successMsg && (
            <div style={{
              padding: "12px 16px", borderRadius: 8, fontSize: 13, fontWeight: 600,
              background: "rgba(34,211,165,0.1)", border: "1px solid rgba(34,211,165,0.3)",
              color: "#22d3a5", animation: "slideUp 0.2s ease"
            }}>
              {successMsg}
            </div>
          )}

        </div>
      </main>
    </div>
  );
}
