"use client";
export const dynamic = "force-dynamic";

import { useEffect, useState } from "react";
import { getFirebase } from "@/lib/firebase";
import Sidebar from "@/components/Sidebar";
import { useAuth } from "@/components/AuthGuard";

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats]           = useState({ totalDMs: 0, activeCampaigns: 0, totalLeads: 0, todayDMs: 0 });
  const [recentLeads, setRecentLeads] = useState([]);
  const [loading, setLoading]       = useState(true);
  const [igAccount, setIgAccount]   = useState(null);
  const [igLoading, setIgLoading]   = useState(true);

  useEffect(() => {
    if (!user) return;

    let unsubLeads    = () => {};
    let unsubAllLeads = () => {};
    let unsubCamp     = () => {};

    getFirebase().then(({ db }) => {
      if (!db) { setIgLoading(false); return; }

      import("firebase/firestore").then(
        ({ collection, onSnapshot, query, where, orderBy, limit, doc, getDoc }) => {
          // Fetch IG account status (scoped to user.uid)
          getDoc(doc(db, "settings", user.uid)).then((d) => {
            if (d.exists() && d.data().igUsername) setIgAccount(d.data());
            setIgLoading(false);
          });

          // ── Recent 8 leads for the table display ──────────────────────────
          const leadsQ = query(
            collection(db, "leads"),
            where("ownerId", "==", user.uid),
            orderBy("timestamp", "desc"),
            limit(8)
          );
          unsubLeads = onSnapshot(leadsQ, (snap) => {
            setRecentLeads(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
            setLoading(false);
          });

          // ── ALL leads — for correct totalLeads + todayDMs counts ──────────
          const allLeadsQ = query(
            collection(db, "leads"),
            where("ownerId", "==", user.uid),
            orderBy("timestamp", "desc")
          );
          unsubAllLeads = onSnapshot(allLeadsQ, (snap) => {
            const all   = snap.docs.map((d) => d.data());
            const today = new Date().toISOString().slice(0, 10);
            const todayCount = all.filter(
              (l) => l.timestamp?.startsWith(today) && l.dmSent
            ).length;
            setStats((s) => ({ ...s, totalLeads: all.length, todayDMs: todayCount }));
          });

          // ── Campaigns stats ───────────────────────────────────────────────
          const campQ = query(
            collection(db, "campaigns"),
            where("ownerId", "==", user.uid)
          );
          unsubCamp = onSnapshot(campQ, (snap) => {
            const active = snap.docs.filter((d) => d.data().active).length;
            const total  = snap.docs.reduce((acc, d) => acc + (d.data().totalDMs || 0), 0);
            setStats((s) => ({ ...s, activeCampaigns: active, totalDMs: total }));
          });
        }
      );
    });

    return () => { unsubLeads(); unsubAllLeads(); unsubCamp(); };
  }, [user]);

  const STATS = [
    { label: "Total DMs Sent",    value: stats.totalDMs,        icon: "💬", color: "purple" },
    { label: "Active Campaigns",  value: stats.activeCampaigns, icon: "🎯", color: "pink"   },
    { label: "Total Leads",       value: stats.totalLeads,      icon: "👥", color: "green"  },
    { label: "DMs Today",         value: stats.todayDMs,        icon: "⚡", color: "orange" },
  ];

  return (
    <div className="app-shell">
      <Sidebar />
      <main className="page-content">

        {/* Connect Instagram Banner */}
        {!igLoading && !igAccount && (
          <div style={{
            background: "linear-gradient(135deg, rgba(240,148,51,0.15), rgba(220,39,67,0.15), rgba(131,82,253,0.15))",
            border: "1px solid rgba(220,39,67,0.3)",
            borderRadius: 14, padding: "16px 20px", marginBottom: 24,
            display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap",
            animation: "slideUp 0.3s ease"
          }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>
                🔗 Connect your Instagram account to start automating
              </div>
              <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                Link your Instagram Business account using official Meta OAuth to enable comment tracking and DM automation.
              </div>
            </div>
            <a
              href="/connect-instagram"
              id="dashboard-connect-instagram-btn"
              style={{
                display: "inline-flex", alignItems: "center", gap: 8, flexShrink: 0,
                background: "linear-gradient(135deg, #f09433, #dc2743, #cc2366, #8352fd)",
                color: "#fff", borderRadius: 10, padding: "10px 18px",
                fontWeight: 700, fontSize: 13, textDecoration: "none",
                boxShadow: "0 4px 16px rgba(220,39,67,0.3)"
              }}
            >
              Connect Instagram →
            </a>
          </div>
        )}

        {/* Connected account pill */}
        {!igLoading && igAccount?.igUsername && (
          <div style={{
            display: "inline-flex", alignItems: "center", gap: 8,
            background: "rgba(34,211,165,0.1)", border: "1px solid rgba(34,211,165,0.25)",
            borderRadius: 99, padding: "6px 14px", marginBottom: 20, fontSize: 12,
            fontWeight: 600, color: "#22d3a5"
          }}>
            <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#22d3a5", display: "inline-block", boxShadow: "0 0 6px #22d3a5" }} />
            @{igAccount.igUsername} · Automation Active
          </div>
        )}

        <div className="page-header">
          <div>
            <h1 className="page-title">Dashboard</h1>
            <p className="page-sub">Real-time overview of your auto-DM activity</p>
          </div>
          <a href="/campaigns" className="btn btn-primary">+ New Campaign</a>
        </div>

        <div className="stats-grid">
          {STATS.map((s) => (
            <div key={s.label} className={`stat-card ${s.color}`}>
              <div className={`stat-icon ${s.color}`}>{s.icon}</div>
              <div className="stat-value">{loading ? "—" : s.value}</div>
              <div className="stat-label">{s.label}</div>
            </div>
          ))}
        </div>

        {/* Flow */}
        <div className="card" style={{ marginBottom: 24 }}>
          <div style={{ fontWeight: 700, marginBottom: 16, fontSize: 15 }}>How It Works</div>
          <div style={{ display:"flex", alignItems:"center", gap:0, flexWrap:"wrap", rowGap:8 }}>
            {[
              ["📱","Instagram Reel"],
              ["💬","Someone Comments"],
              ["🔍","Keyword Detected"],
              ["📨","Auto-DM Sent"],
              ["🔗","Link Delivered"],
            ].map(([icon, label], i, arr) => (
              <div key={label} style={{ display:"flex", alignItems:"center" }}>
                <div style={{
                  textAlign:"center", padding:"10px 14px",
                  background:"var(--bg-card-hover)", borderRadius:"var(--radius-sm)",
                  border:"1px solid var(--border)"
                }}>
                  <div style={{ fontSize:20 }}>{icon}</div>
                  <div style={{ fontSize:11, color:"var(--text-muted)", marginTop:4 }}>{label}</div>
                </div>
                {i < arr.length - 1 && (
                  <div style={{ color:"var(--accent)", fontWeight:700, margin:"0 6px" }}>→</div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Recent Leads */}
        <div className="card">
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:16 }}>
            <span style={{ fontWeight:700, fontSize:15 }}>Recent Leads</span>
            <a href="/leads" className="btn btn-ghost btn-sm">View all →</a>
          </div>

          {loading ? (
            <div style={{ textAlign:"center", padding:"40px 0" }}><span className="spinner" /></div>
          ) : recentLeads.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">📭</div>
              <div className="empty-state-text">No leads yet. Create a campaign and share your Reel!</div>
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>User ID</th><th>Comment</th><th>Campaign</th><th>Status</th><th>Time</th>
                  </tr>
                </thead>
                <tbody>
                  {recentLeads.map((lead) => (
                    <tr key={lead.id}>
                      <td style={{ fontFamily:"monospace", fontSize:11 }}>{lead.userId?.slice(0,12)}…</td>
                      <td style={{ maxWidth:180, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
                        &quot;{lead.commentText}&quot;
                      </td>
                      <td><span className="badge badge-purple">{lead.campaign || "—"}</span></td>
                      <td>
                        {lead.dmSent
                          ? <span className="badge badge-green">✓ DM Sent</span>
                          : <span className="badge badge-red">✗ Failed</span>}
                      </td>
                      <td style={{ fontSize:11, color:"var(--text-muted)" }}>
                        {lead.timestamp ? new Date(lead.timestamp).toLocaleString() : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
