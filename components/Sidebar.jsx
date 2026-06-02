"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/components/AuthGuard";

const NAV = [
  { href: "/",                   icon: "📊", label: "Dashboard" },
  { href: "/analytics",          icon: "📈", label: "Analytics" },
  { href: "/campaigns",          icon: "🎯", label: "Campaigns" },
  { href: "/persistent-menu",    icon: "📋", label: "Persistent Menu" },
  { href: "/leads",              icon: "📥", label: "Leads" },
  { href: "/connect-instagram",  icon: "📷", label: "Connect Instagram" },
  { href: "/settings",           icon: "⚙️",  label: "Settings" },
];

export default function Sidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();

  return (
    <aside className="sidebar" style={{ display: "flex", flexDirection: "column", height: "100vh" }}>
      {/* Logo */}
      <div className="sidebar-logo">
        <div className="sidebar-logo-icon">⚡</div>
        <div>
          <div className="sidebar-logo-text">InstaReach</div>
          <div className="sidebar-logo-sub">Auto-DM Platform</div>
        </div>
      </div>

      {/* Nav */}
      <nav className="sidebar-nav" style={{ flex: 1 }}>
        {NAV.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`nav-item ${pathname === item.href ? "active" : ""}`}
          >
            <span className="nav-icon">{item.icon}</span>
            {item.label}
          </Link>
        ))}
      </nav>

      {/* Footer / User Profile & Logout */}
      <div className="sidebar-footer" style={{
        padding: "16px 20px 24px",
        borderTop: "var(--border-width) solid var(--border)",
        background: "var(--bg-base)"
      }}>
        {user && (
          <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 14 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || "User"}
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: "50%",
                    border: "var(--border-width) solid var(--border)"
                  }}
                />
              ) : (
                <div style={{
                  width: 32,
                  height: 32,
                  borderRadius: "50%",
                  background: "var(--accent)",
                  border: "var(--border-width) solid var(--border)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontWeight: 700,
                  fontSize: 12
                }}>
                  {(user.displayName || user.email || "U")[0].toUpperCase()}
                </div>
              )}
              <div style={{ overflow: "hidden" }}>
                <div style={{
                  fontWeight: 700,
                  fontSize: 12,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  color: "var(--text-primary)"
                }}>
                  {user.displayName || "Authenticated User"}
                </div>
                <div style={{
                  fontSize: 10,
                  color: "var(--text-muted)",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis"
                }}>
                  {user.email}
                </div>
              </div>
            </div>

            <button
              onClick={logout}
              style={{
                width: "100%",
                background: "var(--bg-surface)",
                border: "var(--border-width) solid var(--border)",
                borderRadius: "var(--radius-sm)",
                padding: "6px 12px",
                fontSize: 12,
                fontWeight: 700,
                cursor: "pointer",
                textAlign: "center",
                boxShadow: "2px 2px 0px 0px var(--border)",
                transition: "all 0.15s ease",
                outline: "none"
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = "translate(-1px, -1px)";
                e.currentTarget.style.boxShadow = "3px 3px 0px 0px var(--border)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = "";
                e.currentTarget.style.boxShadow = "2px 2px 0px 0px var(--border)";
              }}
            >
              🚪 Sign Out
            </button>
          </div>
        )}

        <div className="status-badge" style={{ justifyContent: "center" }}>
          <span className="status-dot" />
          Multi-Tenant Webhook Active
        </div>
      </div>
    </aside>
  );
}
