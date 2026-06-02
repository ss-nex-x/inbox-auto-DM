"use client";
export const dynamic = "force-dynamic";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { getFirebase } from "@/lib/firebase";
import Sidebar from "@/components/Sidebar";
import { useAuth } from "@/components/AuthGuard";

// Wrap in Suspense — required by Next.js when using useSearchParams()
export default function ConnectInstagramPage() {
  return (
    <Suspense fallback={
      <div className="app-shell">
        <Sidebar />
        <main className="page-content" style={{ display:"flex", alignItems:"center", justifyContent:"center" }}>
          <span className="spinner" />
        </main>
      </div>
    }>
      <ConnectInstagramContent />
    </Suspense>
  );
}

function ConnectInstagramContent() {
  const searchParams  = useSearchParams();
  const [account, setAccount]   = useState(null);
  const [loading, setLoading]   = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg]     = useState("");

  const { user } = useAuth();

  /* ── Load connected account from Firestore ── */
  useEffect(() => {
    const msg = searchParams.get("connected");
    if (msg === "true") setSuccessMsg("🎉 Instagram account connected successfully!");

    const err = searchParams.get("error");
    if (err) setErrorMsg(decodeURIComponent(err));

    if (!user) return;

    getFirebase().then(({ db }) => {
      if (!db) { setLoading(false); return; }
      import("firebase/firestore").then(({ doc, getDoc }) => {
        getDoc(doc(db, "settings", user.uid)).then((d) => {
          if (d.exists() && d.data().igUsername) {
            setAccount(d.data());
          } else {
            setAccount(null);
          }
          setLoading(false);
        });
      });
    });
  }, [searchParams, user]);

  /* ── Start OAuth flow ── */
  function handleLogin() {
    if (!user) return;
    setConnecting(true);
    window.location.href = `/api/auth/instagram?userId=${user.uid}`;
  }

  /* ── Disconnect account ── */
  async function handleDisconnect() {
    if (!confirm("Disconnect your Instagram account? Automation will stop.")) return;
    if (!user) return;
    setDisconnecting(true);
    const { db } = await getFirebase();
    const { doc, setDoc } = await import("firebase/firestore");
    await setDoc(doc(db, "settings", user.uid), {
      igAccessToken: null,
      igUserId: null,
      igUsername: null,
      igProfilePic: null,
      igConnectedAt: null,
    }, { merge: true });
    setAccount(null);
    setDisconnecting(false);
    setSuccessMsg("");
  }

  const FEATURES = [
    { icon: "✅", color: "#22d3a5", label: "OFFICIAL META OAUTH 🎮" },
    { icon: "✅", color: "#8352fd", label: "BANK-LEVEL SECURITY 🔵" },
    { icon: "✅", color: "#f87171", label: "1000+ CREATORS TRUST US 🚀" },
  ];

  return (
    <div className="app-shell">
      <Sidebar />
      <main className="page-content" style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh" }}>
        <div style={{ width: "100%", maxWidth: 460 }}>

          {/* Success Banner */}
          {successMsg && (
            <div style={{
              background: "rgba(34,211,165,0.12)", border: "1px solid rgba(34,211,165,0.3)",
              borderRadius: 12, padding: "14px 20px", marginBottom: 20,
              color: "#22d3a5", fontWeight: 600, fontSize: 14, textAlign: "center",
              animation: "slideUp 0.3s ease"
            }}>
              {successMsg}
            </div>
          )}

          {/* Error Banner with Guided Steps */}
          {errorMsg && (
            <div style={{
              background: "rgba(248,113,113,0.08)", border: "1px solid rgba(248,113,113,0.25)",
              borderRadius: 16, padding: "20px", marginBottom: 20,
              color: "#f87171", fontSize: 13, lineHeight: "1.6",
              boxShadow: "0 4px 20px rgba(0,0,0,0.15)",
              animation: "slideUp 0.3s ease"
            }}>
              <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 12, display: "flex", alignItems: "center", gap: 8 }}>
                <span>⚠️ Connection Error Details</span>
              </div>
              <p style={{ margin: "0 0 16px 0", color: "#ecc9c9", fontWeight: 500 }}>
                {errorMsg}
              </p>

              <div style={{ borderTop: "1px solid rgba(248,113,113,0.15)", paddingTop: "14px" }}>
                <span style={{ fontWeight: 700, color: "#fff", display: "block", marginBottom: 10, fontSize: 12, textTransform: "uppercase", letterSpacing: "0.05em" }}>
                  How to Fix This:
                </span>
                
                <ol style={{ paddingLeft: 20, margin: 0, display: "flex", flexDirection: "column", gap: 10, color: "#fca5a5" }}>
                  <li>
                    <strong>Check App ID/Secret:</strong> Ensure you are using the specific <strong>Instagram App ID</strong> (from the <em>Instagram Login for Business</em> product settings), NOT your main Facebook App ID.
                  </li>
                  <li>
                    <strong>Add the Product:</strong> In your Meta App Dashboard, click <strong>Add Product</strong> in the left sidebar and set up <strong>Instagram Login for Business</strong>.
                  </li>
                  <li>
                    <strong>Register Redirect URL:</strong> Under your Instagram Login for Business settings, add:<br />
                    <code style={{ background: "rgba(0,0,0,0.3)", padding: "2px 6px", borderRadius: 4, display: "inline-block", marginTop: 4, wordBreak: "break-all", color: "#fff" }}>
                      https://inbox-auto-dm.vercel.app/api/auth/instagram/callback
                    </code>
                  </li>
                  <li>
                    <strong>Add Tester Account:</strong> If your app is in <em>Development Mode</em>, go to <strong>Roles &gt; App Roles</strong>, add your Instagram account as an <strong>Instagram Tester</strong>, and accept the invitation in Instagram's settings (Settings &gt; Apps and Websites &gt; Tester Invites).
                  </li>
                </ol>
              </div>
            </div>
          )}

          {/* Main Card */}
          <div style={{
            background: "#fff", borderRadius: 20,
            overflow: "hidden", boxShadow: "0 32px 80px rgba(0,0,0,0.5)",
            border: "1px solid rgba(255,255,255,0.1)"
          }}>

            {/* Header */}
            <div style={{ padding: "28px 28px 24px", background: "#fff", textAlign: "center" }}>

              {/* Instagram Verified Badge */}
              <div style={{
                display: "inline-flex", alignItems: "center", gap: 8,
                background: "#f0f2f5", borderRadius: 99, padding: "6px 14px",
                marginBottom: 20, border: "1px solid #ddd"
              }}>
                <div style={{
                  width: 26, height: 26, borderRadius: "50%",
                  background: "linear-gradient(45deg, #f09433, #e6683c, #dc2743, #cc2366, #bc1888)",
                  display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0
                }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                    <rect x="2" y="2" width="20" height="20" rx="5.5" stroke="white" strokeWidth="2.2"/>
                    <circle cx="12" cy="12" r="4.5" stroke="white" strokeWidth="2.2"/>
                    <circle cx="17.5" cy="6.5" r="1.3" fill="white"/>
                  </svg>
                </div>
                <span style={{ fontSize: 12, fontWeight: 700, color: "#1c1e21", letterSpacing: "0.03em" }}>
                  INSTAGRAM VERIFIED ✓
                </span>
              </div>

              <h1 style={{ fontSize: 26, fontWeight: 800, color: "#1c1e21", marginBottom: 12, lineHeight: 1.2 }}>
                100% SECURE & OFFICIAL 🔒
              </h1>
              <p style={{ fontSize: 13, color: "#606770", lineHeight: 1.6 }}>
                Official Instagram APIs only. Your account stays secure under <strong style={{ color: "#1c1e21" }}>YOUR control</strong> 💪
              </p>
            </div>

            {/* Feature Badges */}
            <div style={{ padding: "0 28px 24px", background: "#fff", display: "flex", flexDirection: "column", gap: 10 }}>
              {FEATURES.map((f, i) => (
                <div key={i} style={{
                  display: "flex", alignItems: "center", gap: 12,
                  border: `2px solid ${i === 0 ? "#22d3a5" : i === 1 ? "#8352fd" : "#f87171"}`,
                  borderRadius: 10, padding: "12px 16px",
                  background: i === 0 ? "rgba(34,211,165,0.06)" : i === 1 ? "rgba(131,82,253,0.06)" : "rgba(248,113,113,0.06)"
                }}>
                  <div style={{
                    width: 26, height: 26, borderRadius: 6, flexShrink: 0,
                    background: i === 0 ? "#22d3a5" : i === 1 ? "#8352fd" : "#f87171",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: 14
                  }}>✓</div>
                  <span style={{ fontSize: 13, fontWeight: 700, color: "#1c1e21", letterSpacing: "0.04em" }}>
                    {f.label}
                  </span>
                </div>
              ))}
            </div>

            {/* Connected Account OR Login Button */}
            {loading ? (
              <div style={{ padding: "24px 28px 28px", background: "#fff", textAlign: "center" }}>
                <div style={{
                  width: 28, height: 28, border: "3px solid rgba(131,82,253,0.2)",
                  borderTopColor: "#8352fd", borderRadius: "50%",
                  animation: "spin 0.7s linear infinite", margin: "0 auto"
                }} />
              </div>
            ) : account?.igUsername ? (
              /* ── Connected State ── */
              <div style={{ padding: "0 28px 28px", background: "#fff" }}>
                <div style={{
                  background: "rgba(34,211,165,0.08)", border: "1px solid rgba(34,211,165,0.3)",
                  borderRadius: 14, padding: "16px 20px", marginBottom: 16,
                  display: "flex", alignItems: "center", gap: 14
                }}>
                  {account.igProfilePic ? (
                    <img src={account.igProfilePic} alt="Profile" style={{
                      width: 52, height: 52, borderRadius: "50%", objectFit: "cover",
                      border: "2px solid #22d3a5"
                    }} />
                  ) : (
                    <div style={{
                      width: 52, height: 52, borderRadius: "50%",
                      background: "linear-gradient(135deg, #f09433, #e6683c, #dc2743, #cc2366, #bc1888)",
                      display: "flex", alignItems: "center", justifyContent: "center",
                      fontSize: 22, color: "#fff"
                    }}>📷</div>
                  )}
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 800, fontSize: 16, color: "#1c1e21" }}>
                      @{account.igUsername}
                    </div>
                    <div style={{ fontSize: 12, color: "#606770", marginTop: 2 }}>
                      ✓ Connected • Automation Active
                    </div>
                    {account.igConnectedAt && (
                      <div style={{ fontSize: 11, color: "#aaa", marginTop: 2 }}>
                        Since {new Date(account.igConnectedAt).toLocaleDateString()}
                      </div>
                    )}
                  </div>
                  <div style={{
                    background: "rgba(34,211,165,0.15)", color: "#22d3a5",
                    borderRadius: 99, padding: "4px 12px", fontSize: 12, fontWeight: 700
                  }}>LIVE</div>
                </div>

                 <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  <a href="/campaigns" style={{
                    display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                    background: "linear-gradient(135deg, #8352fd, #f471b5)",
                    color: "#fff", borderRadius: 12, padding: "14px 20px",
                    fontWeight: 700, fontSize: 14, textDecoration: "none",
                    boxShadow: "0 8px 24px rgba(131,82,253,0.35)", border: "none", cursor: "pointer",
                    textAlign: "center"
                  }}>
                    🎯 Set Up Automation →
                  </a>
                  
                  <div style={{ display: "flex", gap: 10 }}>
                    <button
                      onClick={handleLogin}
                      disabled={connecting}
                      style={{
                        flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
                        background: "rgba(131,82,253,0.1)", color: "#8352fd",
                        border: "1px solid rgba(131,82,253,0.3)", borderRadius: 12,
                        padding: "12px 14px", fontWeight: 600, fontSize: 13, cursor: "pointer"
                      }}
                    >
                      {connecting ? "…" : "🔄 Re-authorize"}
                    </button>
                    <button
                      onClick={handleDisconnect}
                      disabled={disconnecting}
                      style={{
                        background: "rgba(248,113,113,0.1)", color: "#f87171",
                        border: "1px solid rgba(248,113,113,0.3)", borderRadius: 12,
                        padding: "12px 14px", fontWeight: 600, fontSize: 13, cursor: "pointer"
                      }}
                    >
                      {disconnecting ? "…" : "Disconnect"}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              /* ── Not Connected ── */
              <div style={{ padding: "0 28px 28px", background: "#fff" }}>
                <button
                  id="connect-instagram-btn"
                  onClick={handleLogin}
                  disabled={connecting}
                  style={{
                    width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 12,
                    background: "linear-gradient(135deg, #f09433 0%, #e6683c 25%, #dc2743 50%, #cc2366 75%, #8352fd 100%)",
                    color: "#fff", border: "none", borderRadius: 14, padding: "18px 24px",
                    fontWeight: 800, fontSize: 17, cursor: connecting ? "not-allowed" : "pointer",
                    boxShadow: "0 8px 32px rgba(220,39,67,0.35)",
                    transition: "transform 0.2s, box-shadow 0.2s",
                    opacity: connecting ? 0.8 : 1
                  }}
                  onMouseEnter={e => { if (!connecting) { e.target.style.transform = "translateY(-2px)"; e.target.style.boxShadow = "0 12px 40px rgba(220,39,67,0.5)"; }}}
                  onMouseLeave={e => { e.target.style.transform = ""; e.target.style.boxShadow = "0 8px 32px rgba(220,39,67,0.35)"; }}
                >
                  {connecting ? (
                    <><div style={{ width: 20, height: 20, border: "2px solid rgba(255,255,255,0.3)", borderTopColor: "#fff", borderRadius: "50%", animation: "spin 0.7s linear infinite" }} /> Connecting…</>
                  ) : (
                    <><InstagramIcon /> LOGIN WITH INSTAGRAM →</>
                  )}
                </button>
              </div>
            )}

            {/* Footer */}
            <div style={{
              padding: "14px 28px 20px", background: "#f7f8fa",
              borderTop: "1px solid #e4e6ea", textAlign: "center",
              fontSize: 12, color: "#8a8d91"
            }}>
              By continuing, you agree to our{" "}
              <a href="#" style={{ color: "#dc2743" }}>Terms</a> and{" "}
              <a href="#" style={{ color: "#dc2743" }}>Privacy Policy</a>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

function InstagramIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="20" height="20" rx="5.5" stroke="white" strokeWidth="2"/>
      <circle cx="12" cy="12" r="4.5" stroke="white" strokeWidth="2"/>
      <circle cx="17.5" cy="6.5" r="1.2" fill="white"/>
    </svg>
  );
}
