"use client";
export const dynamic = "force-dynamic";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { getFirebase } from "@/lib/firebase";
import Sidebar from "@/components/Sidebar";
import { useAuth } from "@/components/AuthGuard";
import Link from "next/link";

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
  const [copied, setCopied] = useState(false);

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
        }).catch((err) => {
          console.error("Error fetching settings:", err);
          setAccount(null);
          setLoading(false);
        });
      }).catch((err) => {
        console.error("Error importing firestore:", err);
        setLoading(false);
      });
    }).catch((err) => {
      console.error("Error loading firebase:", err);
      setLoading(false);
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

  const redirectUri = typeof window !== "undefined"
    ? `${window.location.origin}/api/auth/instagram/callback`
    : "https://inbox-auto-dm.vercel.app/api/auth/instagram/callback";

  function handleCopy() {
    navigator.clipboard.writeText(redirectUri);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="app-shell">
      <Sidebar />
      <main className="page-content">
        <div className="connect-container">
          
          {/* Header */}
          <div className="connect-header">
            <div>
              <h1 style={{ fontSize: "28px", fontWeight: 800, letterSpacing: "-0.02em", textTransform: "uppercase", margin: 0 }}>
                Instagram Channel Link
              </h1>
              <p style={{ color: "var(--text-muted)", fontWeight: 600, fontSize: "14px", margin: "4px 0 0 0" }}>
                Connect your business profile to configure automation flows and receive direct messages.
              </p>
            </div>
            <div className="meta-badge-header">
              <img src="/assets/meta_logo.png" alt="Meta Logo" className="meta-logo-header-img" />
              <span>Meta Partner API</span>
            </div>
          </div>

          {/* Success Banner */}
          {successMsg && (
            <div style={{
              background: "var(--green-dim)",
              border: "var(--border-width) solid var(--green)",
              borderRadius: "var(--radius-md)",
              padding: "16px 20px",
              color: "var(--green)",
              fontWeight: 800,
              fontSize: "14px",
              textAlign: "center",
              boxShadow: "4px 4px 0px 0px var(--border)",
              animation: "slideUp 0.3s ease"
            }}>
              {successMsg}
            </div>
          )}

          {/* Error Banner with Guided Steps */}
          {errorMsg && (
            <div style={{
              background: "var(--red-dim)",
              border: "var(--border-width) solid var(--red)",
              borderRadius: "var(--radius-md)",
              padding: "24px",
              color: "var(--text-primary)",
              fontSize: "13px",
              lineHeight: "1.6",
              boxShadow: "4px 4px 0px 0px var(--border)",
              animation: "slideUp 0.3s ease"
            }}>
              <div style={{ fontWeight: 800, fontSize: "16px", marginBottom: "12px", display: "flex", alignItems: "center", gap: "8px", color: "var(--red)" }}>
                <span>⚠️ Connection Refused</span>
              </div>
              <p style={{ margin: "0 0 16px 0", color: "var(--text-secondary)", fontWeight: 700 }}>
                {errorMsg}
              </p>
              <div style={{ borderTop: "var(--border-width) dashed var(--border)", paddingTop: "16px" }}>
                <span style={{ fontWeight: 800, color: "var(--text-primary)", display: "block", marginBottom: "8px", fontSize: "12px", textTransform: "uppercase" }}>
                  Troubleshooting Checklist:
                </span>
                <ol style={{ paddingLeft: "20px", margin: 0, display: "flex", flexDirection: "column", gap: "8px", color: "var(--text-secondary)", fontWeight: 600 }}>
                  <li>Confirm you connected the <strong>Instagram App ID</strong> from the <em>Instagram Login for Business</em> settings, not Facebook ID.</li>
                  <li>Verify <strong>Instagram Login for Business</strong> is added as a product in Meta Developer Console.</li>
                  <li>Ensure the redirect callback URL matches exactly.</li>
                </ol>
              </div>
            </div>
          )}

          {/* Grid Layout */}
          <div className="connect-grid">
            
            {/* Left Column: Account Connection Card */}
            <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
              
              <div style={{
                background: "var(--bg-surface)",
                borderRadius: "var(--radius-lg)",
                border: "var(--border-width) solid var(--border)",
                boxShadow: "6px 6px 0px 0px var(--border)",
                overflow: "hidden"
              }}>
                {/* Card Header */}
                <div style={{
                  padding: "24px 28px",
                  background: "var(--bg-base)",
                  borderBottom: "var(--border-width) solid var(--border)",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center"
                }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <div style={{
                      width: "28px", height: "28px", borderRadius: "50%",
                      background: "linear-gradient(45deg, #f09433, #e6683c, #dc2743, #cc2366, #bc1888)",
                      display: "flex", alignItems: "center", justifyContent: "center"
                    }}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                        <rect x="2" y="2" width="20" height="20" rx="5.5" stroke="white" strokeWidth="2.5"/>
                        <circle cx="12" cy="12" r="4.5" stroke="white" strokeWidth="2.5"/>
                        <circle cx="17.5" cy="6.5" r="1.5" fill="white"/>
                      </svg>
                    </div>
                    <span style={{ fontWeight: 800, fontSize: "14px", letterSpacing: "0.03em" }}>
                      AUTHORIZATION STATUS
                    </span>
                  </div>

                  <span style={{
                    fontSize: "11px",
                    fontWeight: 800,
                    color: account?.igUsername ? "var(--green)" : "var(--text-muted)",
                    background: account?.igUsername ? "var(--green-dim)" : "var(--bg-surface)",
                    border: "var(--border-width) solid currentColor",
                    padding: "4px 8px",
                    borderRadius: "var(--radius-sm)"
                  }}>
                    {account?.igUsername ? "CONNECTED" : "DISCONNECTED"}
                  </span>
                </div>

                {/* Card Content */}
                {loading ? (
                  <div style={{ padding: "48px 32px", textAlign: "center" }}>
                    <span className="spinner" style={{ width: "32px", height: "32px" }} />
                  </div>
                ) : account?.igUsername ? (
                  /* Connected State */
                  <div style={{ padding: "28px" }}>
                    <div style={{
                      background: "var(--bg-base)",
                      border: "var(--border-width) solid var(--border)",
                      borderRadius: "var(--radius-md)",
                      padding: "20px",
                      marginBottom: "24px",
                      display: "flex",
                      alignItems: "center",
                      gap: "16px",
                      boxShadow: "3px 3px 0px 0px var(--border)"
                    }}>
                      {account.igProfilePic ? (
                        <img src={account.igProfilePic} alt="Profile" style={{
                          width: "56px", height: "56px",
                          borderRadius: "50%",
                          objectFit: "cover",
                          border: "var(--border-width) solid var(--border)"
                        }} />
                      ) : (
                        <div style={{
                          width: "56px", height: "56px", borderRadius: "50%",
                          background: "linear-gradient(135deg, #f09433, #e6683c, #dc2743, #cc2366, #bc1888)",
                          border: "var(--border-width) solid var(--border)",
                          display: "flex", alignItems: "center", justifyContent: "center",
                          fontSize: "24px", color: "#fff"
                        }}>📷</div>
                      )}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 800, fontSize: "18px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          @{account.igUsername}
                        </div>
                        <div style={{ fontSize: "12px", color: "var(--green)", fontWeight: 700, marginTop: "2px", display: "flex", alignItems: "center", gap: "6px" }}>
                          <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "var(--green)", display: "inline-block" }} />
                          Channel online and listening
                        </div>
                        {account.igConnectedAt && (
                          <div style={{ fontSize: "11px", color: "var(--text-muted)", marginTop: "2px", fontWeight: 600 }}>
                            Linked on {new Date(account.igConnectedAt).toLocaleDateString()}
                          </div>
                        )}
                      </div>
                    </div>

                    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                      <a href="/campaigns" className="btn btn-primary" style={{
                        display: "flex", alignItems: "center", justifyContent: "center", gap: "8px",
                        padding: "14px 20px", fontSize: "14px", fontWeight: 800,
                        boxShadow: "3px 3px 0px 0px var(--border)", width: "100%", textDecoration: "none"
                      }}>
                        🎯 Configure Responses &amp; Flows →
                      </a>
                      
                      <div style={{ display: "flex", gap: "12px" }}>
                        <button
                          onClick={handleLogin}
                          disabled={connecting}
                          className="btn btn-ghost"
                          style={{
                            flex: 1,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: "6px",
                            padding: "12px 14px",
                            fontSize: "13px",
                            boxShadow: "3px 3px 0px 0px var(--border)",
                          }}
                        >
                          {connecting ? "…" : "🔄 Re-authorize"}
                        </button>
                        <button
                          onClick={handleDisconnect}
                          disabled={disconnecting}
                          className="btn btn-danger"
                          style={{
                            flex: 1,
                            padding: "12px 14px",
                            fontSize: "13px",
                            boxShadow: "3px 3px 0px 0px var(--border)",
                          }}
                        >
                          {disconnecting ? "Disconnecting…" : "Disconnect"}
                        </button>
                      </div>
                    </div>

                    <div className="meta-badge-trust">
                      <img src="/assets/meta_logo.png" alt="Meta Logo" className="meta-logo-trust-img" />
                      <span>Official &amp; Secure Meta API Authorization</span>
                    </div>
                  </div>
                ) : (
                  /* Disconnected State */
                  <div style={{ padding: "32px", textAlign: "center" }}>
                    <p style={{ fontWeight: 600, color: "var(--text-secondary)", marginBottom: "24px", fontSize: "14px", lineHeight: "1.5" }}>
                      Authorize your account to enable lead capture, auto-replies, and AI agents on your Instagram posts and DMs.
                    </p>
                    <button
                      id="connect-instagram-btn"
                      onClick={handleLogin}
                      disabled={connecting}
                      style={{
                        width: "100%",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "12px",
                        background: "var(--accent)",
                        color: "var(--text-primary)",
                        border: "var(--border-width) solid var(--border)",
                        borderRadius: "var(--radius-md)",
                        padding: "18px 24px",
                        fontWeight: 800,
                        fontSize: "15px",
                        cursor: connecting ? "not-allowed" : "pointer",
                        boxShadow: "4px 4px 0px 0px var(--border)",
                        transition: "transform 0.1s ease, box-shadow 0.1s ease",
                        opacity: connecting ? 0.8 : 1
                      }}
                      onMouseEnter={e => { 
                        if (!connecting) { 
                          e.currentTarget.style.transform = "translate(-2px, -2px)"; 
                          e.currentTarget.style.boxShadow = "6px 6px 0px 0px var(--border)"; 
                        }
                      }}
                      onMouseLeave={e => { 
                        e.currentTarget.style.transform = ""; 
                        e.currentTarget.style.boxShadow = "4px 4px 0px 0px var(--border)"; 
                      }}
                    >
                      {connecting ? (
                        <>
                          <span className="spinner" style={{ width: 18, height: 18 }} /> Establishing Hook…
                        </>
                      ) : (
                        <>
                          <InstagramIcon />
                          AUTHORIZE INSTAGRAM CHANNEL
                        </>
                      )}
                    </button>
                    <div className="meta-badge-trust">
                      <img src="/assets/meta_logo.png" alt="Meta Logo" className="meta-logo-trust-img" />
                      <span>Official &amp; Secure Meta API Authorization</span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Developer Config & Checklist */}
            <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>


              {/* Step-by-Step Meta Checklist */}
              <div style={{
                background: "var(--bg-surface)",
                borderRadius: "var(--radius-lg)",
                border: "var(--border-width) solid var(--border)",
                boxShadow: "6px 6px 0px 0px var(--border)",
                padding: "24px"
              }}>
               
 
                  <div style={{ display: "flex", gap: "12px" }}>
                    <div style={{
                      width: "24px", height: "24px", borderRadius: "50%",
                      border: "var(--border-width) solid var(--border)",
                      background: "var(--accent-dim)",
                      display: "flex", alignItems: "center", justifyContent: "center",
                      fontWeight: 800, fontSize: "11px", flexShrink: 0
                    }}>1</div>
                    <div>
                      <h4 style={{ fontSize: "13px", fontWeight: 800, margin: 0 }}>Check Page Connections</h4>
                      <p style={{ fontSize: "12px", color: "var(--text-muted)", margin: "4px 0 0 0", fontWeight: 600 }}>
                        Ensure your Instagram Business Account is linked to a Facebook Page, and that Page is connected to your Meta App.
                      </p>
                    </div>
                  </div>

              </div>

              {/* Status Stats Panel */}
              <div style={{
                background: "var(--bg-surface)",
                borderRadius: "var(--radius-lg)",
                border: "var(--border-width) solid var(--border)",
                boxShadow: "6px 6px 0px 0px var(--border)",
                padding: "20px 24px"
              }}>
                <h3 style={{ fontSize: "14px", fontWeight: 800, textTransform: "uppercase", marginBottom: "16px", letterSpacing: "0.03em" }}>
                  ⚙️ System Integration Details
                </h3>
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px dashed var(--border-subtle)", paddingBottom: "8px" }}>
                    <span style={{ fontSize: "12px", fontWeight: 700, color: "var(--text-muted)" }}>Platform API Mode</span>
                    <span style={{ fontSize: "12px", fontWeight: 800 }}>Meta Graph v20.0</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px dashed var(--border-subtle)", paddingBottom: "8px" }}>
                    <span style={{ fontSize: "12px", fontWeight: 700, color: "var(--text-muted)" }}>Allowed Scope</span>
                    <span style={{ fontSize: "12px", fontWeight: 800, color: "var(--pink)" }}>Business / Creator</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px dashed var(--border-subtle)", paddingBottom: "8px" }}>
                    <span style={{ fontSize: "12px", fontWeight: 700, color: "var(--text-muted)" }}>Webhook Health</span>
                    <span style={{ fontSize: "12px", fontWeight: 800, color: "var(--green)" }}>Operational 🟢</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", paddingBottom: "4px" }}>
                    <span style={{ fontSize: "12px", fontWeight: 700, color: "var(--text-muted)" }}>Encryption</span>
                    <span style={{ fontSize: "12px", fontWeight: 800 }}>AES-256 SSL</span>
                  </div>
                </div>
              </div>

            </div>

          </div>

          {/* Footer Agreement links */}
          <div className="connect-footer">
            <div className="meta-badge-trust footer-trust">
              <img src="/assets/meta_logo.png" alt="Meta Logo" className="meta-logo-trust-img" />
              <span style={{ fontSize: "11px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.02em" }}>Verified Meta Integration Partner</span>
            </div>
            <div>
              Protected by Meta Partner policies. By linking, you agree to our{" "}
              <Link href="/terms-of-service" style={{ color: "var(--pink)", fontWeight: 700, textDecoration: "underline" }}>Terms of Service</Link> and{" "}
              <Link href="/privacy-policy" style={{ color: "var(--pink)", fontWeight: 700, textDecoration: "underline" }}>Privacy Policy</Link>.
            </div>
          </div>

        </div>
      </main>
    </div>
  );
}

function InstagramIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="20" height="20" rx="5" stroke="currentColor" strokeWidth="2.5"/>
      <circle cx="12" cy="12" r="4.5" stroke="currentColor" strokeWidth="2.5"/>
      <circle cx="17.5" cy="6.5" r="1.5" fill="currentColor"/>
    </svg>
  );
}
