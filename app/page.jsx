"use client";
export const dynamic = "force-dynamic";

import { useEffect, useState, useRef } from "react";
import { getFirebase } from "@/lib/firebase";
import Sidebar from "@/components/Sidebar";
import { useAuth } from "@/components/AuthGuard";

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

/* -- Feature cards data --------------------------------------------- */
const FEATURES = [
  {
    icon: "\u26a1",
    title: "Instant DM Delivery",
    desc: "Reply within seconds of a keyword comment \u2014 while you sleep, travel, or create.",
    color: "#F5C400",
  },
  {
    icon: "\ud83c\udfaf",
    title: "Keyword Precision",
    desc: "Only trigger on the exact words that matter. Zero noise, full control.",
    color: "#db2777",
  },
  {
    icon: "\ud83d\udcc8",
    title: "Grow Your Leads",
    desc: "Every comment becomes a warm lead. Build your list on autopilot.",
    color: "#059669",
  },
  {
    icon: "\ud83d\udd12",
    title: "Official Meta API",
    desc: "Built on the approved Instagram API. No bots \u2014 100% safe and compliant.",
    color: "#7c3aed",
  },
];

/* -- Flow steps ----------------------------------------------------- */
const FLOW_STEPS = [
  { icon: "\ud83d\udcf1", label: "Post a Reel", sub: "Share your content" },
  { icon: "\ud83d\udcac", label: "Gets a Comment", sub: "Audience engages" },
  { icon: "\ud83d\udd0d", label: "Keyword Matched", sub: "AI scans instantly" },
  { icon: "\ud83d\udce8", label: "DM Auto-Sent", sub: "Within seconds" },
  { icon: "\ud83d\udd17", label: "Link Delivered", sub: "Lead captured!" },
];

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState({ totalDMs: 0, activeCampaigns: 0, totalLeads: 0, todayDMs: 0 });
  const [recentLeads, setRecentLeads] = useState([]);
  const [loading, setLoading]       = useState(true);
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

      import("firebase/firestore").then(
        ({ collection, onSnapshot, query, where, orderBy, limit, doc, getDoc }) => {
          getDoc(doc(db, "settings", user.uid)).then((d) => {
            if (d.exists() && d.data().igUsername) setIgAccount(d.data());
            setIgLoading(false);
          });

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

  const c1 = useCountUp(stats.totalDMs,        1200, statsVisible);
  const c2 = useCountUp(stats.activeCampaigns,  1200, statsVisible);
  const c3 = useCountUp(stats.totalLeads,        1200, statsVisible);
  const c4 = useCountUp(stats.todayDMs,          1200, statsVisible);

  const STATS = [
    { label: "Total DMs Sent",   value: c1, icon: "\ud83d\udcac", color: "purple" },
    { label: "Active Campaigns", value: c2, icon: "\ud83c\udfaf", color: "pink"   },
    { label: "Total Leads",      value: c3, icon: "\ud83d\udc65", color: "green"  },
    { label: "DMs Today",        value: c4, icon: "\u26a1",       color: "orange" },
  ];

  return (
    <div className="app-shell">
      <Sidebar />
      <main className="page-content">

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
              <div className="dash-connect-title">Connect your Instagram to start automating</div>
              <div className="dash-connect-sub">Link via official Meta OAuth &mdash; secure, approved, instant.</div>
            </div>
            <a href="/connect-instagram" id="dashboard-connect-instagram-btn" className="dash-connect-btn">
              Connect Instagram &rarr;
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

        {/* HERO SECTION */}
        <div className="dash-hero">
          <div className="dash-hero-left">
            <div className="dash-hero-badge">
              <span className="dash-hero-badge-dot" />
              Instagram Automation Platform
            </div>
            <h1 className="dash-hero-title">
              Turn Every<br />
              <span className="dash-hero-accent">Comment</span> Into<br />
              a DM Lead
            </h1>
            <p className="dash-hero-sub">
              Someone comments a keyword on your Reel &rarr; they get your link in their DMs. Instantly. Automatically. 24/7.
            </p>
            <div className="dash-hero-actions">
              <a href="/campaigns" className="dash-hero-btn-primary" id="hero-new-campaign-btn">
                Launch Campaign
              </a>
              <a href="/leads" className="dash-hero-btn-ghost" id="hero-view-leads-btn">
                View Leads &rarr;
              </a>
            </div>
          </div>

          {/* Animated phone mockup */}
          <div className="dash-hero-right" aria-hidden="true">
            <div className="dash-phone-wrap">
              <div className="dash-phone">
                <div className="dash-phone-notch" />
                <div className="dash-phone-screen">
                  <div className="dash-phone-reel">
                    <div className="dash-phone-reel-overlay">
                      <div className="dash-phone-reel-tag">Your Reel</div>
                    </div>
                    <div className="dash-phone-comment-bubble dash-anim-1">
                      &ldquo;link please!&rdquo;
                    </div>
                    <div className="dash-phone-dm-bubble dash-anim-2">
                      DM sent instantly!
                    </div>
                    <div className="dash-phone-comment-bubble dash-anim-3" style={{ animationDelay: "2.2s" }}>
                      &ldquo;Send me the info&rdquo;
                    </div>
                    <div className="dash-phone-dm-bubble dash-anim-4" style={{ animationDelay: "2.8s" }}>
                      Link delivered!
                    </div>
                  </div>
                </div>
              </div>

              {/* Floating badges */}
              <div className="dash-float-badge dash-float-1">
                <span style={{ fontSize: 16 }}>&#9889;</span>
                <div>
                  <div style={{ fontWeight: 800, fontSize: 12 }}>2s Response</div>
                  <div style={{ fontSize: 10, opacity: 0.7 }}>Auto-DM speed</div>
                </div>
              </div>
              <div className="dash-float-badge dash-float-2">
                <span style={{ fontSize: 16 }}>+1</span>
                <div>
                  <div style={{ fontWeight: 800, fontSize: 12 }}>Lead Captured!</div>
                  <div style={{ fontSize: 10, opacity: 0.7 }}>Just now</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* STATS GRID */}
        <div className="stats-grid" ref={statsRef}>
          {STATS.map((s) => (
            <div key={s.label} className={`stat-card ${s.color}`}>
              <div className={`stat-icon ${s.color}`}>{s.icon}</div>
              <div className="stat-value">
                {loading ? <span className="spinner" style={{ width: 20, height: 20 }} /> : s.value}
              </div>
              <div className="stat-label">{s.label}</div>
            </div>
          ))}
        </div>

        {/* HOW IT WORKS */}
        <div className="card dash-flow-card">
          <div className="dash-section-header">
            <div className="dash-section-badge">Automation Flow</div>
            <h2 className="dash-section-title">How It Works</h2>
            <p className="dash-section-sub">From comment to lead in under 3 seconds</p>
          </div>

          <div className="dash-flow-steps">
            {FLOW_STEPS.map((step, i) => (
              <div key={step.label} className="dash-flow-item" style={{ animationDelay: `${i * 0.12}s` }}>
                <div className="dash-flow-step">
                  <div className="dash-flow-icon">{step.icon}</div>
                  <div className="dash-flow-label">{step.label}</div>
                  <div className="dash-flow-sub">{step.sub}</div>
                </div>
                {i < FLOW_STEPS.length - 1 && (
                  <div className="dash-flow-arrow">
                    <div className="dash-flow-arrow-line" />
                    <div className="dash-flow-arrow-head">&rsaquo;</div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* WHY AUTOMATE */}
        <div className="dash-features-section">
          <div className="dash-section-header" style={{ marginBottom: 20 }}>
            <div className="dash-section-badge">Why Automate?</div>
            <h2 className="dash-section-title">Built to Grow Your Audience</h2>
          </div>

          <div className="dash-features-grid">
            {FEATURES.map((f) => (
              <div key={f.title} className="dash-feature-card">
                <div className="dash-feature-icon" style={{ background: `${f.color}18`, border: `2px solid ${f.color}` }}>
                  {f.icon}
                </div>
                <div className="dash-feature-content">
                  <div className="dash-feature-title">{f.title}</div>
                  <div className="dash-feature-desc">{f.desc}</div>
                </div>
                <div className="dash-feature-accent" style={{ background: f.color }} />
              </div>
            ))}
          </div>
        </div>

        {/* RECENT LEADS */}
        <div className="card">
          <div className="dash-table-header">
            <div>
              <span className="dash-table-title">Recent Leads</span>
              <span className="dash-table-count">{recentLeads.length} shown</span>
            </div>
            <a href="/leads" className="btn btn-ghost btn-sm" id="view-all-leads-btn">View all &rarr;</a>
          </div>

          {loading ? (
            <div style={{ textAlign: "center", padding: "40px 0" }}><span className="spinner" /></div>
          ) : recentLeads.length === 0 ? (
            <div className="dash-empty-state">
              <div className="dash-empty-icon">&#128237;</div>
              <div className="dash-empty-title">No leads yet</div>
              <div className="dash-empty-sub">Create a campaign and share your Reel to start collecting leads automatically.</div>
              <a href="/campaigns" className="btn btn-primary" style={{ marginTop: 16 }} id="empty-state-create-campaign">
                + Create First Campaign
              </a>
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>User</th><th>Comment</th><th>Campaign</th><th>Status</th><th>Time</th>
                  </tr>
                </thead>
                <tbody>
                  {recentLeads.map((lead) => (
                    <tr key={lead.id}>
                      <td style={{ fontFamily: "monospace", fontSize: 11 }}>
                        <span className="dash-user-pill">{lead.userId?.slice(0, 10)}&hellip;</span>
                      </td>
                      <td style={{ maxWidth: 200, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        &ldquo;{lead.commentText}&rdquo;
                      </td>
                      <td><span className="badge badge-purple">{lead.campaign || "&mdash;"}</span></td>
                      <td>
                        {lead.dmSent
                          ? <span className="badge badge-green">&#10003; DM Sent</span>
                          : <span className="badge badge-red">&#10007; Failed</span>}
                      </td>
                      <td style={{ fontSize: 11, color: "var(--text-muted)" }}>
                        {lead.timestamp ? new Date(lead.timestamp).toLocaleString() : "&mdash;"}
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
