"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = [
  { href: "/",                   icon: "📊", label: "Dashboard" },
  { href: "/analytics",          icon: "📈", label: "Analytics" },
  { href: "/campaigns",          icon: "🎯", label: "Campaigns" },
  { href: "/leads",              icon: "📥", label: "Leads" },
  { href: "/connect-instagram",  icon: "📷", label: "Connect Instagram" },
  { href: "/settings",           icon: "⚙️",  label: "Settings" },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="sidebar">
      {/* Logo */}
      <div className="sidebar-logo">
        <div className="sidebar-logo-icon">⚡</div>
        <div>
          <div className="sidebar-logo-text">InstaReach</div>
          <div className="sidebar-logo-sub">Auto-DM Platform</div>
        </div>
      </div>

      {/* Nav */}
      <nav className="sidebar-nav">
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

      {/* Footer */}
      <div className="sidebar-footer">
        <div className="status-badge">
          <span className="status-dot" />
          Webhook Active
        </div>
      </div>
    </aside>
  );
}
