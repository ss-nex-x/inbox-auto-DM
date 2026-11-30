"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/components/AuthGuard";

import { 
  FiLayout, 
  FiTrendingUp, 
  FiTarget, 
  FiList, 
  FiUsers, 
  FiInstagram, 
  FiSettings,
  FiFilm,
  FiZap,
  FiBookOpen,
  FiCalendar
} from "react-icons/fi";

const NAV = [
  { href: "/",                   icon: FiLayout,     label: "Dashboard" },
  { href: "/ai-agent",           icon: FiZap,        label: "AI Agent" },
  { href: "/knowledge-base",     icon: FiBookOpen,   label: "Knowledge Base" },
  { href: "/analytics",          icon: FiTrendingUp, label: "Analytics" },
  { href: "/reel-analytics",     icon: FiFilm,       label: "Reel Analytics" },
  { href: "/campaigns",          icon: FiTarget,     label: "Campaigns" },
  { href: "/calendar",           icon: FiCalendar,   label: "Content Calendar" },
  { href: "/persistent-menu",    icon: FiList,       label: "Persistent Menu" },
  { href: "/leads",              icon: FiUsers,      label: "Leads" },
  { href: "/connect-instagram",  icon: FiInstagram,  label: "Connect Instagram" },
  { href: "/settings",           icon: FiSettings,   label: "Settings" },
];

export default function Sidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      {/* Mobile Top Navbar */}
      <div className="mobile-header">
        <button 
          className="mobile-menu-btn" 
          onClick={() => setIsOpen(true)}
          aria-label="Open navigation menu"
        >
          ☰
        </button>
        <div className="mobile-logo">
          <img src="/assets/logo.png" alt="Inbox Automation DM" className="mobile-logo-img" />
          <span className="mobile-logo-text">Inbox Automation DM</span>
        </div>
        <div style={{ width: 36 }} /> {/* spacer to center the logo */}
      </div>

      {/* Sidebar Backdrop Overlay on Mobile */}
      {isOpen && (
        <div 
          className="sidebar-overlay" 
          onClick={() => setIsOpen(false)} 
        />
      )}

      <aside className={`sidebar ${isOpen ? "open" : ""}`} style={{ display: "flex", flexDirection: "column", height: "100vh" }}>
        {/* Logo */}
        <div className="sidebar-logo" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div className="sidebar-logo-icon">
              <img src="/assets/logo.png" alt="Inbox Automation DM Logo" className="sidebar-logo-img" />
            </div>
            <div>
              <div className="sidebar-logo-text">Inbox Automation DM</div>
              <div className="sidebar-logo-sub">Auto-DM Platform</div>
            </div>
          </div>
          <button 
            className="sidebar-close-btn" 
            onClick={() => setIsOpen(false)}
            aria-label="Close navigation menu"
          >
            ✕
          </button>
        </div>

        {/* Nav */}
        <nav className="sidebar-nav" style={{ flex: 1 }}>
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`nav-item ${pathname === item.href ? "active" : ""}`}
              onClick={() => setIsOpen(false)}
            >
              <span className="nav-icon"><item.icon size={18} /></span>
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
    </>
  );
}
