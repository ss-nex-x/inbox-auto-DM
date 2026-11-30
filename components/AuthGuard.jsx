"use client";
import React, { createContext, useContext, useEffect, useState, useSyncExternalStore } from "react";
import { getFirebase } from "@/lib/firebase";
import { usePathname } from "next/navigation";
import Link from "next/link";
import LandingPage from "@/components/LandingPage";

const AuthContext = createContext({
  user: null,
  loading: true,
  loginWithGoogle: async () => {},
  logout: async () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}

// "Was signed in last time" hint, so returning users see a spinner (not the
// landing page) while Firebase restores their session. Server snapshot = false.
const SIGNED_IN_HINT = "iadm_signed_in";
const subscribeNoop = () => () => {};
function readSignedInHint() {
  try { return localStorage.getItem(SIGNED_IN_HINT) === "1"; } catch { return false; }
}
function writeSignedInHint(on) {
  try { on ? localStorage.setItem(SIGNED_IN_HINT, "1") : localStorage.removeItem(SIGNED_IN_HINT); } catch {}
}

export default function AuthGuard({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authInstance, setAuthInstance] = useState(null);
  const [signingIn, setSigningIn] = useState(false);

  const wasSignedIn = useSyncExternalStore(subscribeNoop, readSignedInHint, () => false);
  const pathname = usePathname();
  const isPublicRoute = pathname === "/terms-of-service" || pathname === "/privacy-policy";

  useEffect(() => {
    let unsub = () => {};
    // Safety net: if Firebase never reports auth state (bad config / network), stop the spinner.
    const giveUp = setTimeout(() => setLoading(false), 5000);

    getFirebase().then(async ({ auth }) => {
      if (!auth) {
        setLoading(false);
        return;
      }
      setAuthInstance(auth);

      const { onAuthStateChanged } = await import("firebase/auth");
      unsub = onAuthStateChanged(auth, (usr) => {
        clearTimeout(giveUp);
        writeSignedInHint(!!usr);
        setUser(usr);
        setLoading(false);
      });
    }).catch((err) => {
      // e.g. invalid/placeholder Firebase config — show the signed-out view instead of spinning forever
      console.error("Firebase init failed:", err);
      setLoading(false);
    });

    return () => { clearTimeout(giveUp); unsub(); };
  }, []);

  async function loginWithGoogle() {
    // Firebase may still be initialising when the visitor clicks — wait for it.
    const auth = authInstance || (await getFirebase().catch(() => ({}))).auth;
    if (!auth) {
      alert("Login isn't set up yet — add the Firebase keys to .env.local (NEXT_PUBLIC_FIREBASE_*).");
      return;
    }
    setSigningIn(true);
    try {
      const { GoogleAuthProvider, signInWithPopup } = await import("firebase/auth");
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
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

  // Signed-out visitors on the home page get the landing page right away —
  // no waiting on Firebase (returning users get the spinner while their session restores).
  if (!user && pathname === "/" && !(loading && wasSignedIn)) {
    return (
      <LandingPage
        onLogin={loginWithGoogle}
        signingIn={signingIn}
        onDevBypass={
          process.env.NODE_ENV === "development"
            ? () => setUser({ uid: "mock-dev-user-id", email: "dev@instareach.local", displayName: "Local Developer" })
            : undefined
        }
      />
    );
  }

  // Privacy policy / terms never need auth.
  if (loading && isPublicRoute) {
    return (
      <AuthContext.Provider value={{ user, loading, loginWithGoogle, logout }}>
        {children}
      </AuthContext.Provider>
    );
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
        <div style={{ fontWeight: 700, fontSize: 14, letterSpacing: "0.05em" }}>LOADING INBOX AUTOMATION DM...</div>
      </div>
    );
  }

  if (!user && !isPublicRoute) {
    return (
      <div style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        minHeight: "100vh",
        background: "var(--bg-base)",
        padding: "24px",
      }}>
        {/* Glow orbs */}
        <div style={{
          position: "fixed", top: "20%", left: "30%",
          width: 400, height: 400, borderRadius: "50%",
          background: "radial-gradient(circle, rgba(168,85,247,0.12) 0%, transparent 70%)",
          pointerEvents: "none", filter: "blur(40px)",
        }} />
        <div style={{
          position: "fixed", bottom: "20%", right: "25%",
          width: 350, height: 350, borderRadius: "50%",
          background: "radial-gradient(circle, rgba(236,72,153,0.10) 0%, transparent 70%)",
          pointerEvents: "none", filter: "blur(40px)",
        }} />

        {/* Login card */}
        <div style={{
          position: "relative",
          background: "var(--bg-card)",
          border: "1.5px solid var(--border)",
          borderRadius: "20px",
          padding: "48px 40px",
          width: "100%",
          maxWidth: "420px",
          textAlign: "center",
          boxShadow: "0 20px 60px rgba(0,0,0,0.4)",
        }}>
          {/* Logo */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 12, marginBottom: 28 }}>
            <div style={{
              width: 52, height: 52, borderRadius: 14,
              background: "var(--accent-dim)",
              border: "2px solid var(--accent)",
              display: "flex", alignItems: "center", justifyContent: "center",
              overflow: "hidden",
            }}>
              <img src="/assets/logo.png" alt="Inbox Automation DM" style={{ width: 36, height: 36, objectFit: "contain" }} />
            </div>
            <div style={{ textAlign: "left" }}>
              <div style={{ fontWeight: 900, fontSize: 18, letterSpacing: "-0.02em", color: "var(--text-primary)" }}>Inbox Automation</div>
              <div style={{ fontWeight: 600, fontSize: 12, color: "var(--text-muted)", letterSpacing: "0.04em" }}>DM PLATFORM</div>
            </div>
          </div>

          {/* Headline */}
          <h1 style={{
            fontWeight: 900, fontSize: 26, lineHeight: 1.2,
            letterSpacing: "-0.03em", color: "var(--text-primary)",
            marginBottom: 10,
          }}>
            Welcome Back
          </h1>
          <p style={{
            fontSize: 14, color: "var(--text-muted)", fontWeight: 500,
            lineHeight: 1.6, marginBottom: 32,
          }}>
            Sign in to access your Instagram DM automation dashboard.
          </p>

          {/* Google Sign-In Button */}
          <button
            id="login-google-btn"
            onClick={loginWithGoogle}
            disabled={signingIn}
            style={{
              display: "flex", alignItems: "center", justifyContent: "center",
              gap: 10, width: "100%", padding: "14px 20px",
              background: signingIn ? "var(--accent-dim)" : "var(--accent)",
              color: "#fff", border: "none", borderRadius: 12,
              fontWeight: 800, fontSize: 15, cursor: signingIn ? "not-allowed" : "pointer",
              letterSpacing: "-0.01em", transition: "all 0.2s ease",
              opacity: signingIn ? 0.7 : 1,
            }}
          >
            {signingIn ? (
              <>
                <div style={{
                  width: 18, height: 18, border: "2px solid rgba(255,255,255,0.3)",
                  borderTopColor: "#fff", borderRadius: "50%",
                  animation: "spin 0.7s linear infinite",
                }} />
                Signing in...
              </>
            ) : (
              <>
                <svg width="20" height="20" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="currentColor"/>
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="currentColor"/>
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="currentColor"/>
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="currentColor"/>
                </svg>
                Continue with Google
              </>
            )}
          </button>

          {/* Dev bypass */}
          {process.env.NODE_ENV === "development" && (
            <button
              onClick={() => setUser({ uid: "mock-dev-user-id", email: "dev@instareach.local", displayName: "Local Developer" })}
              style={{
                marginTop: 12, width: "100%", padding: "11px 20px",
                background: "transparent", color: "var(--text-muted)",
                border: "1.5px dashed var(--border)", borderRadius: 12,
                fontWeight: 700, fontSize: 13, cursor: "pointer",
                transition: "all 0.2s ease",
              }}
            >
              🛠️ Bypass Auth (Dev Only)
            </button>
          )}

          {/* Footer links */}
          <div style={{ marginTop: 28, display: "flex", justifyContent: "center", gap: 20 }}>
            <Link href="/terms-of-service" style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 600, textDecoration: "none" }}>
              Terms of Service
            </Link>
            <Link href="/privacy-policy" style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 600, textDecoration: "none" }}>
              Privacy Policy
            </Link>
          </div>
        </div>

        {/* Bottom badge */}
        <div style={{
          marginTop: 24, fontSize: 12, color: "var(--text-muted)",
          fontWeight: 600, letterSpacing: "0.02em",
        }}>
          © {new Date().getFullYear()} Inbox Automation DM · Secured via Google OAuth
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

