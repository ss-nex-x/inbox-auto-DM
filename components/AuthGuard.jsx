"use client";
import React, { createContext, useContext, useEffect, useState } from "react";
import { getFirebase } from "@/lib/firebase";

const AuthContext = createContext({
  user: null,
  loading: true,
  loginWithGoogle: async () => {},
  logout: async () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}

export default function AuthGuard({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authInstance, setAuthInstance] = useState(null);
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    let unsub = () => {};

    getFirebase().then(async ({ auth }) => {
      if (!auth) {
        setLoading(false);
        return;
      }
      setAuthInstance(auth);

      const { onAuthStateChanged } = await import("firebase/auth");
      unsub = onAuthStateChanged(auth, (usr) => {
        setUser(usr);
        setLoading(false);
      });
    });

    return () => unsub();
  }, []);

  async function loginWithGoogle() {
    if (!authInstance) return;
    setSigningIn(true);
    try {
      const { GoogleAuthProvider, signInWithPopup } = await import("firebase/auth");
      const provider = new GoogleAuthProvider();
      await signInWithPopup(authInstance, provider);
    } catch (err) {
      console.error("Authentication Error:", err);
      alert("Failed to sign in. Please try again.");
    } finally {
      setSigningIn(false);
    }
  }

  async function logout() {
    if (!authInstance) return;
    try {
      const { signOut } = await import("firebase/auth");
      await signOut(authInstance);
    } catch (err) {
      console.error("Logout Error:", err);
    }
  }

  if (loading) {
    return (
      <div style={{
        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
        minHeight: "100vh", background: "var(--bg-base)", color: "var(--text-primary)"
      }}>
        <div style={{
          width: 48, height: 48, border: "4px solid var(--accent-dim)",
          borderTopColor: "var(--accent)", borderRadius: "50%",
          animation: "spin 0.7s linear infinite", marginBottom: 16
        }} />
        <div style={{ fontWeight: 700, fontSize: 14, letterSpacing: "0.05em" }}>LOADING INSTAREACH...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <div style={{
        display: "flex", minHeight: "100vh", background: "var(--bg-base)",
        alignItems: "center", justifyContent: "center", padding: 24,
      }}>
        <div style={{
          width: "100%", maxWidth: 1000, display: "grid", gridTemplateColumns: "1fr 1fr",
          border: "var(--border-width) solid var(--border)", borderRadius: "var(--radius-lg)",
          background: "var(--bg-surface)", overflow: "hidden",
          boxShadow: "8px 8px 0px 0px var(--border)",
        }}>
          {/* Left Side Info Panel */}
          <div style={{
            background: "var(--accent)", padding: 48, display: "flex", flexDirection: "column",
            justifyContent: "space-between", borderRight: "var(--border-width) solid var(--border)"
          }}>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 32 }}>
                <span style={{
                  width: 40, height: 40, background: "var(--bg-surface)",
                  border: "var(--border-width) solid var(--border)", borderRadius: "var(--radius-sm)",
                  display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22
                }}>⚡</span>
                <span style={{ fontSize: 24, fontWeight: 800, letterSpacing: "-0.02em" }}>InstaReach</span>
              </div>
              <h2 style={{ fontSize: 36, fontWeight: 800, lineHeight: 1.2, marginBottom: 16 }}>
                Automate your Instagram Growth instantly.
              </h2>
              <p style={{ fontSize: 16, fontWeight: 500, lineHeight: 1.5, color: "var(--text-secondary)", marginBottom: 32 }}>
                Automatically send customized DMs, resource links, and interactive flows when users comment on your Reels and posts.
              </p>

              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                {[
                  ["🎯", "Keyword DM Triggers", "Track specific words or emojis in Reels comments."],
                  ["📈", "Lead-Gen Metrics", "See conversion rates, total DMs, and active campaigns."],
                  ["🔗", "Neo-Brutalist Flow Builder", "Build complex, high-converting customer journeys."],
                  ["🔐", "Official Meta OAuth API", "Stay 100% compliant and secure, always."]
                ].map(([icon, title, desc]) => (
                  <div key={title} style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                    <span style={{ fontSize: 20 }}>{icon}</span>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14 }}>{title}</div>
                      <div style={{ fontSize: 12, color: "rgba(0,0,0,0.6)", fontWeight: 500 }}>{desc}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div style={{ fontSize: 12, fontWeight: 600, color: "rgba(0,0,0,0.5)", marginTop: 40 }}>
              &copy; {new Date().getFullYear()} InstaReach Inc. All rights reserved.
            </div>
          </div>

          {/* Right Side Login Panel */}
          <div style={{ padding: 48, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", textAlign: "center" }}>
            <div style={{ maxWidth: 360 }}>
              <span style={{
                background: "var(--green-dim)", border: "1.5px solid var(--green)",
                color: "var(--green)", borderRadius: "var(--radius-sm)", padding: "4px 12px",
                fontSize: 12, fontWeight: 700, letterSpacing: "0.05em", textTransform: "uppercase"
              }}>
                Multi-Tenant SaaS Enabled ✓
              </span>
              <h3 style={{ fontSize: 28, fontWeight: 800, marginTop: 16, marginBottom: 8 }}>
                Welcome Back
              </h3>
              <p style={{ fontSize: 14, color: "var(--text-muted)", fontWeight: 500, marginBottom: 32 }}>
                Sign in with Google to manage your unique campaigns, leads, and connected Instagram profiles.
              </p>

              <button
                onClick={loginWithGoogle}
                disabled={signingIn}
                style={{
                  width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 12,
                  background: "var(--bg-surface)", border: "var(--border-width) solid var(--border)",
                  borderRadius: "var(--radius-sm)", padding: "14px 24px", fontWeight: 700, fontSize: 15,
                  cursor: signingIn ? "not-allowed" : "pointer",
                  boxShadow: "4px 4px 0px 0px var(--border)",
                  transition: "transform 0.1s, box-shadow 0.1s",
                  outline: "none"
                }}
                onMouseDown={(e) => {
                  if (!signingIn) {
                    e.currentTarget.style.transform = "translate(2px, 2px)";
                    e.currentTarget.style.boxShadow = "2px 2px 0px 0px var(--border)";
                  }
                }}
                onMouseUp={(e) => {
                  if (!signingIn) {
                    e.currentTarget.style.transform = "";
                    e.currentTarget.style.boxShadow = "4px 4px 0px 0px var(--border)";
                  }
                }}
              >
                {signingIn ? (
                  <>
                    <div style={{
                      width: 18, height: 18, border: "2px solid var(--accent-dim)",
                      borderTopColor: "var(--accent)", borderRadius: "50%",
                      animation: "spin 0.7s linear infinite"
                    }} />
                    Signing in...
                  </>
                ) : (
                  <>
                    <svg width="20" height="20" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05"/>
                      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="#EA4335"/>
                    </svg>
                    Continue with Google
                  </>
                )}
              </button>

              <div style={{ marginTop: 24, fontSize: 11, color: "var(--text-muted)", fontWeight: 500 }}>
                Secure, isolated sandboxing for your campaigns. We will never share or post anything to your social profiles without permission.
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <AuthContext.Provider value={{ user, loading, loginWithGoogle, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
