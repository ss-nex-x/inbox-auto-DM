"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/components/AuthGuard";

import {
  FiHome,
  FiTrendingUp,
  FiZap,
  FiList,
  FiUsers,
  FiInstagram,
  FiSettings,
  FiFilm,
  FiMessageCircle,
  FiBookOpen,
  FiCalendar,
  FiSend,
  FiMenu,
  FiX
} from "react-icons/fi";

const NAV_GROUPS = [
  { items: [
    { href: "/",                  icon: FiHome,          label: "Home" },
    { href: "/campaigns",         icon: FiZap,           label: "Automations" },
    { href: "/leads",             icon: FiUsers,         label: "Leads" },
    { href: "/calendar",          icon: FiCalendar,      label: "Calendar" },
  ] },
  { title: "Replies", items: [
    { href: "/resend",            icon: FiSend,          label: "Resend links" },
    { href: "/ai-agent",          icon: FiMessageCircle, label: "AI setup assistant" },
    { href: "/knowledge-base",    icon: FiBookOpen,      label: "Knowledge base" },
    { href: "/persistent-menu",   icon: FiList,          label: "DM menu" },
  ] },
  { title: "Results", items: [
    { href: "/analytics",         icon: FiTrendingUp,    label: "Analytics" },
    { href: "/reel-analytics",    icon: FiFilm,          label: "Reel analytics" },
  ] },
  { title: "Account", items: [
    { href: "/connect-instagram", icon: FiInstagram,     label: "Instagram account" },
    { href: "/settings",          icon: FiSettings,      label: "Settings" },
  ] },
];
const TABS = NAV_GROUPS[0].items;

export default function Sidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      {/* Mobile Top Navbar */}
      <div className="mobile-header">
        <div className="mobile-logo">
          <img src="/assets/logo.png" alt="Inbox Automation DM" className="mobile-logo-img" />
          <span className="mobile-logo-text">Inbox Automation DM</span>
        </div>
      </div>

      {/* Phone tabs: the four everyday screens, everything else under More */}
      <nav className="bottom-nav" aria-label="Main">
        {TABS.map((item) => (
          <Link key={item.href} href={item.href} className={pathname === item.href ? "active" : ""}
            aria-current={pathname === item.href ? "page" : undefined}>
            <span className="tab-icon"><item.icon size={20} /></span>
            {item.label}
          </Link>
        ))}
        <button type="button" onClick={() => setIsOpen(true)} aria-expanded={isOpen}
          className={TABS.some((t) => t.href === pathname) ? "" : "active"}>
          <span className="tab-icon"><FiMenu size={20} /></span>
          More
        </button>
      </nav>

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
              <div className="sidebar-logo-sub">Instagram auto-replies</div>
            </div>
          </div>
          <button 
            className="sidebar-close-btn" 
            onClick={() => setIsOpen(false)}
            aria-label="Close navigation menu"
          >
            <FiX size={20} />
          </button>
        </div>

        {/* Nav */}
        <nav className="sidebar-nav" style={{ flex: 1 }}>
          {NAV_GROUPS.map((group) => (
            <div key={group.title || "main"}>
              {group.title && <div className="nav-group-title">{group.title}</div>}
              {group.items.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`nav-item ${pathname === item.href ? "active" : ""}`}
                  aria-current={pathname === item.href ? "page" : undefined}
                  onClick={() => setIsOpen(false)}
                >
                  <span className="nav-icon"><item.icon size={18} /></span>
                  {item.label}
                </Link>
              ))}
            </div>
          ))}
        </nav>

      {/* Footer / User Profile & Logout */}
      <div className="sidebar-footer" style={{
        padding: "14px 16px",
        borderTop: "var(--border-width) solid var(--border)",
        background: "var(--bg-surface)"
      }}>
        {user && (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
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
                  {user.displayName || "Signed in"}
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
              className="btn btn-ghost btn-sm"
            >
              Sign out
            </button>
          </div>
        )}

      </div>
    </aside>
    </>
  );
}
