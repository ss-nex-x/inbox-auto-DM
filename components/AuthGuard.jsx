"use client";
import React, { createContext, useContext, useEffect, useState } from "react";
import { getFirebase } from "@/lib/firebase";
import { usePathname } from "next/navigation";
import Link from "next/link";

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

  const pathname = usePathname();
  const isPublicRoute = pathname === "/terms-of-service" || pathname === "/privacy-policy";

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
        <div style={{ fontWeight: 700, fontSize: 14, letterSpacing: "0.05em" }}>LOADING NEX-X INSTA REACH...</div>
      </div>
    );
  }

  if (!user && !isPublicRoute) {
    return (
      <div className="lp-container">
        {/* Header */}
        <header className="lp-header">
          <Link href="/" className="lp-logo">
            <div className="lp-logo-icon">
              <img src="/assets/logo.png" alt="Nex-X" className="lp-logo-img" />
            </div>
            <span className="lp-logo-text">Nex-X Insta Reach</span>
          </Link>
          <nav className="lp-nav">
            <a href="#features" className="lp-nav-link">Features</a>
            <a href="#pricing" className="lp-nav-link">Pricing</a>
            <Link href="/terms-of-service" className="lp-nav-link">Terms</Link>
            <Link href="/privacy-policy" className="lp-nav-link">Privacy</Link>
            <button 
              onClick={loginWithGoogle} 
              disabled={signingIn} 
              className="lp-btn lp-btn-primary"
              style={{ padding: "8px 16px", fontSize: "13px" }}
            >
              {signingIn ? "Signing In..." : "Log In"}
            </button>
          </nav>
        </header>

        {/* Hero Section */}
        <section className="lp-hero">
          <div className="lp-hero-content">
            <h1 className="lp-hero-title">
              Instantly Turn Instagram Comments Into <span style={{ color: "var(--pink)" }}>Qualified Leads</span>
            </h1>
            <p className="lp-hero-subtitle">
              Automatically trigger direct messages, resource links, and interactive conversational flows the second someone comments a keyword on your Reels or posts.
            </p>
            <div className="lp-hero-ctas" style={{ display: "flex", flexDirection: "column", gap: "12px", maxWidth: "340px" }}>
              <button
                onClick={loginWithGoogle}
                disabled={signingIn}
                className="lp-btn lp-btn-pink"
                style={{ width: "100%", justifyContent: "center" }}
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
                    <svg width="20" height="20" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" style={{ fill: "currentColor" }}>
                      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="currentColor"/>
                      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="currentColor"/>
                      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="currentColor"/>
                      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="currentColor"/>
                    </svg>
                    Continue with Google
                  </>
                )}
              </button>

              {process.env.NODE_ENV === "development" && (
                <button
                  onClick={() => setUser({ uid: "mock-dev-user-id", email: "dev@instareach.local", displayName: "Local Developer" })}
                  className="lp-btn"
                  style={{
                    width: "100%",
                    background: "var(--accent-dim)",
                    justifyContent: "center",
                    fontSize: "13px",
                    padding: "10px 16px"
                  }}
                >
                  🛠️ Bypass Authentication (Local Dev Mode)
                </button>
              )}
            </div>
          </div>

          <div className="lp-hero-preview">
            <div style={{ display: "flex", alignItems: "center", gap: 10, borderBottom: "var(--border-width) solid var(--border)", paddingBottom: 12 }}>
              <span style={{ fontSize: 16 }}>📱</span>
              <span style={{ fontWeight: 800, fontSize: 13 }}>Instagram DM Automation Demo</span>
              <span style={{ marginLeft: "auto", width: 8, height: 8, borderRadius: "50%", background: "var(--green)" }} />
            </div>
            
            <div className="lp-preview-bubble lp-preview-bubble-user">
              <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)", marginBottom: 4 }}>@user_handle comments on Reel:</div>
              <div style={{ fontWeight: 800, fontSize: 13 }}>"Send me the link to grow my reach!"</div>
            </div>
            
            <div className="lp-preview-arrow">
              ⚡ Triggers Nex-X Insta Reach
            </div>
            
            <div className="lp-preview-bubble lp-preview-bubble-system">
              <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)", marginBottom: 4 }}>Nex-X Insta Reach automatically DMs:</div>
              <div style={{ fontWeight: 800, fontSize: 13, lineHeight: 1.4 }}>
                "Hey there! Thanks for your comment. Here is your exclusive download link: <span style={{ color: "var(--pink)", textDecoration: "underline" }}>nex-x.com/guide</span> 🚀"
              </div>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section id="features" className="lp-features-section">
          <h2 className="lp-section-title">Everything You Need to Scale Your Reach</h2>
          
          <div className="lp-features-grid">
            <div className="lp-feature-card">
              <div className="lp-feature-icon">🎯</div>
              <h3 style={{ fontSize: 18, fontWeight: 800, marginBottom: 12 }}>Keyword DM Triggers</h3>
              <p style={{ color: "var(--text-secondary)", fontWeight: 500, lineHeight: 1.5 }}>
                Monitor comments on your Reels and posts in real-time. Automatically send DMs containing links, guides, or discount codes when users type specific words.
              </p>
            </div>
            
            <div className="lp-feature-card">
              <div className="lp-feature-icon">📊</div>
              <h3 style={{ fontSize: 18, fontWeight: 800, marginBottom: 12 }}>Lead CRM Board</h3>
              <p style={{ color: "var(--text-secondary)", fontWeight: 500, lineHeight: 1.5 }}>
                Automatically store engaged users in a visual, interactive Kanban board. Move leads from comment triggers, to chat conversations, to successful deals.
              </p>
            </div>
            
            <div className="lp-feature-card">
              <div className="lp-feature-icon">🔗</div>
              <h3 style={{ fontSize: 18, fontWeight: 800, marginBottom: 12 }}>Meta Official APIs</h3>
              <p style={{ color: "var(--text-secondary)", fontWeight: 500, lineHeight: 1.5 }}>
                Stay 100% compliant and secure. Our platform integrates directly via official Meta Partner APIs, ensuring your account is never flagged or at risk.
              </p>
            </div>
          </div>
        </section>

        {/* Pricing Section */}
        <section id="pricing" className="lp-pricing-section">
          <h2 className="lp-section-title">Simple, Direct Pricing</h2>
          
          <div className="lp-pricing-card">
            <span style={{
              background: "var(--accent)", border: "var(--border-width) solid var(--border)",
              borderRadius: "var(--radius-sm)", padding: "4px 12px", fontSize: 12, fontWeight: 800,
              textTransform: "uppercase"
            }}>
              Beta Creator Tier
            </span>
            <div className="lp-pricing-price">$0</div>
            <p style={{ color: "var(--text-muted)", fontWeight: 700, fontSize: 14 }}>Free during our initial Beta launch!</p>
            
            <ul className="lp-pricing-features">
              <li><span>✓</span> Unlimited Campaign Triggers</li>
              <li><span>✓</span> Real-Time Auto-DM Execution</li>
              <li><span>✓</span> Interactive Lead CRM Board</li>
              <li><span>✓</span> Meta Approved SSL Encryption</li>
              <li><span>✓</span> Dedicated Creator Support</li>
            </ul>
            
            <button onClick={loginWithGoogle} disabled={signingIn} className="lp-btn lp-btn-pink" style={{ width: "100%" }}>
              Get Started Now
            </button>
          </div>
        </section>

        {/* Footer */}
        <footer className="lp-footer">
          <div className="lp-footer-logo">
            <div className="lp-logo-icon">
              <img src="/assets/logo.png" alt="Nex-X" className="lp-logo-img" />
            </div>
            <span>Nex-X Insta Reach</span>
          </div>
          <div className="lp-footer-links">
            <Link href="/terms-of-service" className="lp-footer-link">Terms of Service</Link>
            <Link href="/privacy-policy" className="lp-footer-link">Privacy Policy</Link>
          </div>
          <div style={{ fontSize: "12px", color: "var(--text-muted)", fontWeight: 600 }}>
            &copy; {new Date().getFullYear()} Nex-X Insta Reach. All rights reserved.
          </div>
        </footer>
      </div>
    );
  }

  return (
    <AuthContext.Provider value={{ user, loading, loginWithGoogle, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

