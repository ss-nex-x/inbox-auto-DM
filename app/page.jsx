"use client";
export const dynamic = "force-dynamic";

import { useEffect, useState, useRef } from "react";
import { getFirebase } from "@/lib/firebase";
import Link from "next/link";
import Sidebar from "@/components/Sidebar";
import { useAuth } from "@/components/AuthGuard";
import { FiSend, FiZap, FiUsers, FiClock } from "react-icons/fi";

/* -- Animated counter hook ------------------------------------------ */
function useCountUp(target, duration = 1200, trigger = true) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!trigger || target === 0) { setValue(target); return; }
    let start = null;
    const step = (ts) => {
      if (!start) start = ts;
      const p = Math.min((ts - start) / duration, 1);
      const ease = 1 - Math.pow(1 - p, 3);
      setValue(Math.floor(ease * target));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, [target, trigger]);
  return value;
}

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState({ totalDMs: 0, activeCampaigns: 0, totalLeads: 0, todayDMs: 0 });
  const [recentLeads, setRecentLeads] = useState([]);
  const [loading, setLoading]       = useState(true);
  const [loadError, setLoadError]   = useState(false);
  const [igAccount, setIgAccount]   = useState(null);
  const [igLoading, setIgLoading]   = useState(true);
  const [statsVisible, setStatsVisible] = useState(false);
  const statsRef = useRef(null);

  /* -- Intersection observer to trigger count-up --- */
  useEffect(() => {
    const obs = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) setStatsVisible(true); },
      { threshold: 0.3 }
    );
    if (statsRef.current) obs.observe(statsRef.current);
    return () => obs.disconnect();
  }, []);

  /* -- Firebase data ----------------------------------------------- */
  useEffect(() => {
    if (!user) return;
    let unsubLeads = () => {}, unsubAllLeads = () => {}, unsubCamp = () => {};

    getFirebase().then(({ db }) => {
      if (!db) { setIgLoading(false); return; }
      const onError = (err) => {
        console.error("Dashboard load failed:", err);
        setLoadError(true);
        setLoading(false);
        setIgLoading(false);
      };

      import("firebase/firestore").then(
        ({ collection, onSnapshot, query, where, orderBy, limit, doc, getDoc }) => {
          getDoc(doc(db, "settings", user.uid)).then((d) => {
            if (d.exists() && d.data().igUsername) setIgAccount(d.data());
            setIgLoading(false);
          }).catch(onError);

          const leadsQ = query(
            collection(db, "leads"),
            where("ownerId", "==", user.uid),
            orderBy("timestamp", "desc"),
            limit(8)
          );
          unsubLeads = onSnapshot(leadsQ, (snap) => {
            setRecentLeads(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
            setLoading(false);
          }, onError);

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
          }, onError);

          const campQ = query(
            collection(db, "campaigns"),
            where("ownerId", "==", user.uid)
          );
          unsubCamp = onSnapshot(campQ, (snap) => {
            const active = snap.docs.filter((d) => d.data().active).length;
            const total  = snap.docs.reduce((acc, d) => acc + (d.data().totalDMs || 0), 0);
            setStats((s) => ({ ...s, activeCampaigns: active, totalDMs: total }));
          }, onError);
        }
      );
    });

    return () => { unsubLeads(); unsubAllLeads(); unsubCamp(); };
  }, [user]);

  const c1 = useCountUp(stats.totalDMs,        1200, statsVisible);
  const c2 = useCountUp(stats.activeCampaigns,  1200, statsVisible);
  const c3 = useCountUp(stats.totalLeads,        1200, statsVisible);
  const c4 = useCountUp(stats.todayDMs,          1200, statsVisible);

  const STATS = [
    { label: "DMs sent",   value: c1, icon: <FiSend />, color: "purple" },
    { label: "Active automations", value: c2, icon: <FiZap />, color: "pink"   },
    { label: "Leads",      value: c3, icon: <FiUsers />, color: "green"  },
    { label: "DMs today",        value: c4, icon: <FiClock />,       color: "orange" },
  ];

  return (
    <div className="app-shell">
      <Sidebar />
      <main className="page-content">
        <div className="page-header">
          <div>
            <h1 className="page-title">Home</h1>
            <p className="page-sub">How your auto-replies are doing.</p>
          </div>
          <Link href="/campaigns" className="btn btn-primary">Create automation</Link>
        </div>

        {loadError && (
          <div className="load-error" role="alert">Your latest numbers could not be loaded. Check your connection and refresh the page.</div>
        )}

        {/* Connect Instagram Banner */}
        {!igLoading && !igAccount && (
          <div className="dash-connect-banner">
            <div className="dash-connect-ig-icon">
              <svg viewBox="0 0 24 24" fill="none" width="28" height="28">
                <defs>
                  <linearGradient id="igGrad" x1="0" y1="24" x2="24" y2="0" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#f09433"/>
                    <stop offset="0.25" stopColor="#e6683c"/>
                    <stop offset="0.5" stopColor="#dc2743"/>
                    <stop offset="0.75" stopColor="#cc2366"/>
                    <stop offset="1" stopColor="#bc1888"/>
                  </linearGradient>
                </defs>
                <rect x="2" y="2" width="20" height="20" rx="6" stroke="url(#igGrad)" strokeWidth="2"/>
                <circle cx="12" cy="12" r="4" stroke="url(#igGrad)" strokeWidth="2"/>
                <circle cx="17.5" cy="6.5" r="1.5" fill="url(#igGrad)"/>
              </svg>
            </div>
            <div style={{ flex: 1 }}>
              <div className="dash-connect-title">Connect Instagram to start sending auto-replies</div>
              <div className="dash-connect-sub">You sign in on Instagram. We never see your password.</div>
            </div>
            <a href="/connect-instagram" id="dashboard-connect-instagram-btn" className="dash-connect-btn">
              Connect Instagram
            </a>
          </div>
        )}

        {/* Connected Account Pill */}
        {!igLoading && igAccount?.igUsername && (
          <div className="dash-connected-pill">
            <span className="dash-connected-dot" />
            @{igAccount.igUsername} &middot; Automation Active
          </div>
        )}

       

        {/* STATS GRID */}
        <div className="stats-grid" ref={statsRef}>
          {STATS.map((s) => (
            <div key={s.label} className={`stat-card ${s.color}`}>
              <div className={`stat-icon ${s.color}`}>{s.icon}</div>
              <div className="stat-value">
                {loading ? <span className="spinner" style={{ width: 20, height: 20 }} /> : loadError ? "–" : s.value}
              </div>
              <div className="stat-label">{s.label}</div>
            </div>
          ))}
        </div>

    
        {/* RECENT LEADS */}
        <div className="card">
          <div className="dash-table-header">
            <div>
              <span className="dash-table-title">Recent leads</span>
              <span className="dash-table-count">{recentLeads.length} shown</span>
            </div>
            <a href="/leads" className="btn btn-ghost btn-sm" id="view-all-leads-btn">View all</a>
          </div>

          {loading ? (
            <div style={{ textAlign: "center", padding: "40px 0" }}><span className="spinner" /></div>
          ) : loadError ? null : recentLeads.length === 0 ? (
            <div className="dash-empty-state">
              <div className="dash-empty-title">No leads yet</div>
              <div className="dash-empty-sub">Create an automation, then ask viewers to comment your keyword on a Reel.</div>
              <a href="/campaigns" className="btn btn-primary" style={{ marginTop: 16 }} id="empty-state-create-campaign">
                Create automation
              </a>
            </div>
          ) : (
            <div className="table-wrap table-stack">
              <table>
                <thead>
                  <tr>
                    <th>User</th><th>Comment</th><th>Automation</th><th>Status</th><th>Time</th>
                  </tr>
                </thead>
                <tbody>
                  {recentLeads.map((lead) => (
                    <tr key={lead.id}>
                      <td data-label="User" style={{ fontSize: 13 }}>
                        <span className="dash-user-pill">{lead.userId?.slice(0, 10)}&hellip;</span>
                      </td>
                      <td className="cell-main" style={{ maxWidth: 200, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        &ldquo;{lead.commentText}&rdquo;
                      </td>
                      <td data-label="Automation"><span className="badge badge-purple">{lead.campaign || "—"}</span></td>
                      <td data-label="DM">
                        {lead.dmSent
                          ? <span className="badge badge-green">&#10003; DM Sent</span>
                          : <span className="badge badge-red">&#10007; Failed</span>}
                      </td>
                      <td data-label="Time" style={{ fontSize: 13, color: "var(--text-muted)" }}>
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
