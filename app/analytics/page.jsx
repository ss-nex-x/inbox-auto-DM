"use client";
export const dynamic = "force-dynamic";

import { useEffect, useState, useMemo, useRef } from "react";
import { getFirebase } from "@/lib/firebase";
import Sidebar from "@/components/Sidebar";
import { useAuth } from "@/components/AuthGuard";
import "./analytics.css";

export default function Analytics() {
  const { user } = useAuth();
  const [range, setRange] = useState("7d"); // "7d" | "30d" | "all"
  const [leads, setLeads] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const chartContainerRef = useRef(null);

  useEffect(() => {
    if (!user) return;
    let unsubLeads = () => {};
    let unsubCamp = () => {};

    getFirebase().then(({ db }) => {
      if (!db) {
        setLoading(false);
        return;
      }

      import("firebase/firestore").then(
        ({ collection, onSnapshot, query, orderBy, where }) => {
          // Fetch leads
          const leadsQ = query(
            collection(db, "leads"),
            where("ownerId", "==", user.uid),
            orderBy("timestamp", "desc")
          );
          unsubLeads = onSnapshot(leadsQ, (snap) => {
            setLeads(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
          }, (err) => {
            console.error("Error fetching analytics leads:", err);
          });

          // Fetch campaigns
          const campQ = query(
            collection(db, "campaigns"),
            where("ownerId", "==", user.uid)
          );
          unsubCamp = onSnapshot(campQ, (snap) => {
            setCampaigns(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
            setLoading(false);
          }, (err) => {
            console.error("Error fetching analytics campaigns:", err);
            setLoading(false);
          });
        }
      );
    });

    return () => {
      unsubLeads();
      unsubCamp();
    };
  }, [user]);

  // Filter leads based on selected date range
  const filteredLeads = useMemo(() => {
    const now = new Date();
    return leads.filter((l) => {
      if (!l.timestamp) return false;
      const t = new Date(l.timestamp);
      if (range === "7d") {
        return now.getTime() - t.getTime() <= 7 * 24 * 60 * 60 * 1000;
      }
      if (range === "30d") {
        return now.getTime() - t.getTime() <= 30 * 24 * 60 * 60 * 1000;
      }
      return true; // "all"
    });
  }, [leads, range]);

  // Compute key stats
  const stats = useMemo(() => {
    const totalTriggers = filteredLeads.length;
    const successfulDMs = filteredLeads.filter((l) => l.dmSent).length;
    const failedDMs = totalTriggers - successfulDMs;
    const successRate = totalTriggers > 0 ? ((successfulDMs / totalTriggers) * 100).toFixed(1) : "0.0";
    const uniqueLeads = new Set(filteredLeads.map((l) => l.userId).filter(Boolean)).size;

    return {
      totalTriggers,
      successfulDMs,
      failedDMs,
      successRate,
      uniqueLeads,
    };
  }, [filteredLeads]);

  // Generate list of dates for X-Axis based on date range
  const datesList = useMemo(() => {
    if (range === "7d") {
      const list = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        list.push(d.toISOString().slice(0, 10));
      }
      return list;
    }
    if (range === "30d") {
      const list = [];
      for (let i = 29; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        list.push(d.toISOString().slice(0, 10));
      }
      return list;
    }

    // All time: find earliest timestamp, default to 7 days if none
    if (leads.length === 0) {
      const list = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        list.push(d.toISOString().slice(0, 10));
      }
      return list;
    }

    const sortedTimestamps = leads
      .map((l) => l.timestamp)
      .filter(Boolean)
      .sort();

    if (sortedTimestamps.length === 0) {
      const list = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        list.push(d.toISOString().slice(0, 10));
      }
      return list;
    }

    const start = new Date(sortedTimestamps[0].slice(0, 10));
    const end = new Date();
    const list = [];
    const curr = new Date(start);
    while (curr <= end) {
      list.push(curr.toISOString().slice(0, 10));
      curr.setDate(curr.getDate() + 1);
    }
    // Limit to max 45 days on All Time to keep layout clean
    if (list.length > 45) {
      return list.slice(list.length - 45);
    }
    return list;
  }, [leads, range]);

  // Aggregate daily data
  const dailyData = useMemo(() => {
    return datesList.map((date) => {
      const dayLeads = filteredLeads.filter((l) => l.timestamp?.startsWith(date));
      const triggers = dayLeads.length;
      const dmsSent = dayLeads.filter((l) => l.dmSent).length;
      const dmsFailed = triggers - dmsSent;

      return {
        date,
        label: new Date(date).toLocaleDateString(undefined, { month: "short", day: "numeric" }),
        triggers,
        dmsSent,
        dmsFailed,
      };
    });
  }, [datesList, filteredLeads]);

  // SVG Chart Dimensions
  const svgWidth = 700;
  const svgHeight = 240;
  const paddingLeft = 40;
  const paddingRight = 20;
  const paddingTop = 20;
  const paddingBottom = 40;

  const chartWidth = svgWidth - paddingLeft - paddingRight;
  const chartHeight = svgHeight - paddingTop - paddingBottom;

  // Maximum value for scaling Y axis
  const maxChartValue = useMemo(() => {
    const maxVal = Math.max(
      ...dailyData.map((d) => Math.max(d.triggers, d.dmsSent)),
      5 // Default minimum max value so empty chart scale makes sense
    );
    return Math.ceil(maxVal * 1.1); // Add 10% breathing room
  }, [dailyData]);

  // Compute X and Y coordinates for plotting
  const chartPoints = useMemo(() => {
    if (dailyData.length === 0) return { triggers: [], dmsSent: [] };

    const triggers = [];
    const dmsSent = [];

    dailyData.forEach((day, index) => {
      const x = paddingLeft + (index / Math.max(1, dailyData.length - 1)) * chartWidth;
      const yTriggers = paddingTop + chartHeight - (day.triggers / maxChartValue) * chartHeight;
      const yDms = paddingTop + chartHeight - (day.dmsSent / maxChartValue) * chartHeight;

      triggers.push({ x, y: yTriggers, val: day.triggers });
      dmsSent.push({ x, y: yDms, val: day.dmsSent });
    });

    return { triggers, dmsSent };
  }, [dailyData, chartWidth, chartHeight, maxChartValue]);

  // Generate SVG Path data strings
  const svgPaths = useMemo(() => {
    const { triggers, dmsSent } = chartPoints;
    if (triggers.length === 0) return { trigLine: "", trigArea: "", dmsLine: "", dmsArea: "" };

    const trigLine = triggers.map((p, i) => (i === 0 ? `M ${p.x} ${p.y}` : `L ${p.x} ${p.y}`)).join(" ");
    const trigArea = `${trigLine} L ${triggers[triggers.length - 1].x} ${paddingTop + chartHeight} L ${triggers[0].x} ${paddingTop + chartHeight} Z`;

    const dmsLine = dmsSent.map((p, i) => (i === 0 ? `M ${p.x} ${p.y}` : `L ${p.x} ${p.y}`)).join(" ");
    const dmsArea = `${dmsLine} L ${dmsSent[dmsSent.length - 1].x} ${paddingTop + chartHeight} L ${dmsSent[0].x} ${paddingTop + chartHeight} Z`;

    return { trigLine, trigArea, dmsLine, dmsArea };
  }, [chartPoints, chartHeight]);

  // Interactive mouse tracking
  const handleMouseMove = (e) => {
    if (!chartContainerRef.current) return;
    const rect = chartContainerRef.current.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const ratio = (mouseX - paddingLeft) / chartWidth;
    let idx = Math.round(ratio * (dailyData.length - 1));
    idx = Math.max(0, Math.min(dailyData.length - 1, idx));

    setHoveredIdx(idx);
    setTooltipPos({ x: mouseX + 16, y: Math.max(10, mouseY - 50) });
  };

  const handleMouseLeave = () => {
    setHoveredIdx(null);
  };

  // Group leads for Trigger Source chart (Comment vs DM)
  const triggerSourceData = useMemo(() => {
    const comments = filteredLeads.filter((l) => l.mediaId).length;
    const directDMs = filteredLeads.filter((l) => !l.mediaId).length;
    const total = comments + directDMs;

    const commentPercent = total > 0 ? (comments / total) * 100 : 0;
    const dmPercent = total > 0 ? (directDMs / total) * 100 : 0;

    return {
      comments,
      directDMs,
      total,
      commentPercent,
      dmPercent,
    };
  }, [filteredLeads]);

  // Campaign Leaderboard Stats
  const campaignsPerformance = useMemo(() => {
    return campaigns.map((camp) => {
      const campLeads = filteredLeads.filter((l) => l.campaignId === camp.id || l.campaign === camp.name);
      const totalTriggers = campLeads.length;
      const dmsSent = campLeads.filter((l) => l.dmSent).length;
      const successRate = totalTriggers > 0 ? ((dmsSent / totalTriggers) * 100).toFixed(1) : "0.0";

      return {
        id: camp.id || camp.name,
        name: camp.name || "Untitled Campaign",
        active: camp.active ?? false,
        trigger: camp.trigger || "comment",
        keywords: camp.keywords || [],
        triggers: totalTriggers,
        dmsSent,
        successRate,
        linkClicks: camp.linkClicks || 0,
        linkPeople: camp.linkPeople || 0,
      };
    }).sort((a, b) => b.triggers - a.triggers);
  }, [campaigns, filteredLeads]);

  // Export leads to CSV (Mock)
  const exportToCSV = () => {
    if (filteredLeads.length === 0) return;
    const headers = ["Lead ID", "User ID", "Comment/Message", "Campaign Name", "Status", "Timestamp"];
    const rows = filteredLeads.map((l) => [
      l.id,
      l.userId || "Unknown",
      `"${(l.commentText || "").replace(/"/g, '""')}"`,
      l.campaign || "Unknown",
      l.dmSent ? "Success" : "Failed",
      l.timestamp,
    ]);

    const csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `instareach_analytics_${range}_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="app-shell">
      <Sidebar />
      <main className="page-content">
        <div className="analytics-container">
          
          {/* Header Row */}
          <div className="page-header">
            <div>
              <h1 className="page-title">Analytics</h1>
              <p className="page-sub">How many comments and DMs turned into replies.</p>
            </div>
            
            <div className="actions-row">
              <div className="filter-bar">
                <button
                  className={`filter-btn ${range === "7d" ? "active" : ""}`}
                  onClick={() => setRange("7d")}
                >
                  Last 7 Days
                </button>
                <button
                  className={`filter-btn ${range === "30d" ? "active" : ""}`}
                  onClick={() => setRange("30d")}
                >
                  Last 30 Days
                </button>
                <button
                  className={`filter-btn ${range === "all" ? "active" : ""}`}
                  onClick={() => setRange("all")}
                >
                  All Time
                </button>
              </div>

              <button 
                onClick={exportToCSV}
                disabled={filteredLeads.length === 0}
                className="btn btn-ghost" 
                
              >
                Export CSV
              </button>
            </div>
          </div>

          {loading ? (
            <div style={{ textAlign: "center", padding: "100px 0" }}>
              <span className="spinner" />
              <div style={{ marginTop: 12, color: "var(--text-secondary)" }}>Analyzing data...</div>
            </div>
          ) : (
            <>
              {/* KPIs Grid */}
              <div className="stats-grid">
                <div className="stat-card purple">
                  <div className="stat-icon purple">🎯</div>
                  <div className="stat-value">{stats.totalTriggers}</div>
                  <div className="stat-label">Total Triggers</div>
                </div>
                <div className="stat-card green">
                  <div className="stat-icon green">📨</div>
                  <div className="stat-value">{stats.successfulDMs}</div>
                  <div className="stat-label">DMs Sent</div>
                </div>
                <div className="stat-card orange">
                  <div className="stat-icon orange">⚡</div>
                  <div className="stat-value">{stats.successRate}%</div>
                  <div className="stat-label">Success Rate</div>
                </div>
                <div className="stat-card pink">
                  <div className="stat-icon pink">👥</div>
                  <div className="stat-value">{stats.uniqueLeads}</div>
                  <div className="stat-label">Unique Leads</div>
                </div>
              </div>

              {/* Main Charts Grid */}
              <div className="charts-grid">
                
                {/* Timeline Area/Line Chart */}
                <div 
                  className="chart-card"
                  ref={chartContainerRef}
                  onMouseMove={handleMouseMove}
                  onMouseLeave={handleMouseLeave}
                >
                  <div className="chart-header">
                    <div>
                      <h2 className="chart-title">Automation Timeline</h2>
                      <p className="chart-subtitle">Comments that matched a keyword, and DMs sent, per day</p>
                    </div>
                    <div style={{ display: "flex", gap: 12, fontSize: 11 }}>
                      <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                        <span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--accent)" }} /> Triggers
                      </span>
                      <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                        <span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--green)" }} /> DMs Sent
                      </span>
                    </div>
                  </div>

                  <div className="svg-chart-container">
                    <svg className="svg-chart" viewBox={`0 0 ${svgWidth} ${svgHeight}`}>
                      <defs>
                        <linearGradient id="triggersGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.4" />
                          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
                        </linearGradient>
                        <linearGradient id="dmsGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="var(--green)" stopOpacity="0.4" />
                          <stop offset="100%" stopColor="var(--green)" stopOpacity="0" />
                        </linearGradient>
                      </defs>

                      {/* Y-axis Grid Lines */}
                      {[0, 0.25, 0.5, 0.75, 1].map((val, idx) => {
                        const y = paddingTop + chartHeight - val * chartHeight;
                        const labelVal = Math.round(val * maxChartValue);
                        return (
                          <g key={idx}>
                            <line x1={paddingLeft} y1={y} x2={svgWidth - paddingRight} y2={y} className="grid-line" />
                            <text x={paddingLeft - 8} y={y + 3} textAnchor="end" className="grid-label">
                              {labelVal}
                            </text>
                          </g>
                        );
                      })}

                      {/* X-axis Labels */}
                      {dailyData.length > 0 && dailyData.map((day, idx) => {
                        // Limit dates shown to prevent overlap
                        const showLabel = 
                          dailyData.length <= 10 || 
                          (dailyData.length <= 20 && idx % 2 === 0) || 
                          (dailyData.length <= 40 && idx % 4 === 0) ||
                          idx % 5 === 0;

                        if (!showLabel) return null;

                        const x = paddingLeft + (idx / Math.max(1, dailyData.length - 1)) * chartWidth;
                        return (
                          <text 
                            key={idx} 
                            x={x} 
                            y={svgHeight - 12} 
                            textAnchor="middle" 
                            className="grid-label"
                            style={{ fontSize: 9 }}
                          >
                            {day.label}
                          </text>
                        );
                      })}

                      {dailyData.length > 0 && (
                        <>
                          {/* Paths */}
                          <path d={svgPaths.trigArea} className="chart-area-triggers" />
                          <path d={svgPaths.dmsArea} className="chart-area-dms" />
                          <path d={svgPaths.trigLine} className="chart-line-triggers" />
                          <path d={svgPaths.dmsLine} className="chart-line-dms" />

                          {/* Hover Guide Line & Circles */}
                          {hoveredIdx !== null && chartPoints.triggers[hoveredIdx] && (
                            <g>
                              <line 
                                x1={chartPoints.triggers[hoveredIdx].x} 
                                y1={paddingTop} 
                                x2={chartPoints.triggers[hoveredIdx].x} 
                                y2={paddingTop + chartHeight} 
                                className="chart-guide-line" 
                              />
                              {/* Triggers Circle */}
                              <circle 
                                cx={chartPoints.triggers[hoveredIdx].x} 
                                cy={chartPoints.triggers[hoveredIdx].y} 
                                r="5" 
                                fill="var(--accent)" 
                                stroke="var(--bg-surface)" 
                                strokeWidth="1.5"
                                style={{ filter: "drop-shadow(0 0 4px var(--accent))" }}
                              />
                              {/* DMs Sent Circle */}
                              <circle 
                                cx={chartPoints.dmsSent[hoveredIdx].x} 
                                cy={chartPoints.dmsSent[hoveredIdx].y} 
                                r="5" 
                                fill="var(--green)" 
                                stroke="var(--bg-surface)" 
                                strokeWidth="1.5"
                                style={{ filter: "drop-shadow(0 0 4px var(--green))" }}
                              />
                            </g>
                          )}
                        </>
                      )}
                    </svg>
                  </div>

                  {/* HTML Tooltip overlay */}
                  {hoveredIdx !== null && dailyData[hoveredIdx] && (
                    <div 
                      className="chart-card-tooltip chart-tooltip-box"
                      style={{ 
                        left: `${tooltipPos.x}px`, 
                        top: `${tooltipPos.y}px`,
                        opacity: 1
                      }}
                    >
                      <div className="chart-tooltip-date">{dailyData[hoveredIdx].label}</div>
                      <div className="chart-tooltip-row">
                        <span>
                          <span className="chart-tooltip-dot" style={{ background: "var(--accent)" }} />
                          Triggers:
                        </span>
                        <strong style={{ color: "var(--text-primary)" }}>{dailyData[hoveredIdx].triggers}</strong>
                      </div>
                      <div className="chart-tooltip-row">
                        <span>
                          <span className="chart-tooltip-dot" style={{ background: "var(--green)" }} />
                          DMs Sent:
                        </span>
                        <strong style={{ color: "var(--text-primary)" }}>{dailyData[hoveredIdx].dmsSent}</strong>
                      </div>
                      <div className="chart-tooltip-row">
                        <span>
                          <span className="chart-tooltip-dot" style={{ background: "var(--red)" }} />
                          Failed:
                        </span>
                        <strong style={{ color: "var(--text-primary)" }}>{dailyData[hoveredIdx].dmsFailed}</strong>
                      </div>
                    </div>
                  )}
                </div>

                {/* Donut Chart Trigger Source */}
                <div className="chart-card">
                  <div className="chart-header">
                    <div>
                      <h2 className="chart-title">Trigger Source</h2>
                      <p className="chart-subtitle">Comments compared with direct messages</p>
                    </div>
                  </div>

                  <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: 24 }}>
                    <div className="donut-wrap">
                      <svg width="100%" height="100%" viewBox="0 0 100 100">
                        {/* Underlay / base rings */}
                        <circle cx="50" cy="50" r="38" stroke="var(--border)" strokeWidth="6" fill="transparent" />
                        <circle cx="50" cy="50" r="28" stroke="var(--border)" strokeWidth="6" fill="transparent" />

                        {/* Comments Ring (outer, Radius 38, circumference = 238.76) */}
                        {triggerSourceData.comments > 0 && (
                          <circle 
                            cx="50" 
                            cy="50" 
                            r="38" 
                            stroke="var(--accent)" 
                            strokeWidth="6" 
                            fill="transparent" 
                            strokeDasharray="238.76" 
                            strokeDashoffset={238.76 - (238.76 * triggerSourceData.commentPercent) / 100}
                            strokeLinecap="round"
                            transform="rotate(-90 50 50)"
                            style={{ transition: "stroke-dashoffset 0.5s ease" }}
                          />
                        )}

                        {/* Direct DMs Ring (inner, Radius 28, circumference = 175.93) */}
                        {triggerSourceData.directDMs > 0 && (
                          <circle 
                            cx="50" 
                            cy="50" 
                            r="28" 
                            stroke="var(--pink)" 
                            strokeWidth="6" 
                            fill="transparent" 
                            strokeDasharray="175.93" 
                            strokeDashoffset={175.93 - (175.93 * triggerSourceData.dmPercent) / 100}
                            strokeLinecap="round"
                            transform="rotate(-90 50 50)"
                            style={{ transition: "stroke-dashoffset 0.5s ease" }}
                          />
                        )}
                      </svg>
                      
                      <div className="donut-center">
                        <div className="donut-val">{triggerSourceData.total}</div>
                        <div className="donut-lbl">Events</div>
                      </div>
                    </div>

                    <div className="legend-list">
                      <div className="legend-item">
                        <div className="legend-info">
                          <span className="legend-color" style={{ background: "var(--accent)" }} />
                          <span className="legend-label">Reel Comments</span>
                        </div>
                        <span className="legend-value">
                          {triggerSourceData.comments} ({triggerSourceData.commentPercent.toFixed(0)}%)
                        </span>
                      </div>

                      <div className="legend-item">
                        <div className="legend-info">
                          <span className="legend-color" style={{ background: "var(--pink)" }} />
                          <span className="legend-label">Direct DMs</span>
                        </div>
                        <span className="legend-value">
                          {triggerSourceData.directDMs} ({triggerSourceData.dmPercent.toFixed(0)}%)
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

              </div>

              {/* Campaign Performance Leaderboard */}
              <div className="campaigns-section">
                <div style={{ marginBottom: 18 }}>
                  <h2 className="chart-title">Automations</h2>
                  <p className="chart-subtitle">Results for each automation</p>
                </div>

                {campaignsPerformance.length === 0 ? (
                  <div style={{ textAlign: "center", padding: "30px 0", color: "var(--text-muted)" }}>
                    No automations yet. Create one on the Automations page to see results here.
                  </div>
                ) : (
                  <div className="table-wrap table-stack">
                    <table>
                      <thead>
                        <tr>
                          <th>Name</th>
                          <th>Status</th>
                          <th>Trigger Type</th>
                          <th>Keywords</th>
                          <th style={{ textAlign: "right" }}>Total Triggers</th>
                          <th style={{ textAlign: "right" }}>Successful DMs</th>
                          <th style={{ textAlign: "right" }}>Conversion Rate</th>
                          <th style={{ textAlign: "right" }}>Link clicks (all time)</th>
                          <th style={{ textAlign: "right" }}>People who clicked (all time)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {campaignsPerformance.map((c) => (
                          <tr key={c.id}>
                            <td className="cell-main" style={{ fontWeight: 600, color: "var(--text-primary)" }}>{c.name}</td>
                            <td data-label="Status">
                              {c.active ? (
                                <span className="badge badge-green">Active</span>
                              ) : (
                                <span className="badge badge-red">Inactive</span>
                              )}
                            </td>
                            <td data-label="Starts from">
                              <span className={`badge ${c.trigger === "comment" ? "badge-purple" : "badge-orange"}`}>
                                {c.trigger === "comment" ? "📱 Comment" : "💬 DM"}
                              </span>
                            </td>
                            <td data-label="Keywords" style={{ maxWidth: 200, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                              {c.keywords.length > 0 ? (
                                c.keywords.map((kw) => (
                                  <span 
                                    key={kw} 
                                    style={{ 
                                      fontSize: 11, 
                                      background: "rgba(255,255,255,0.04)", 
                                      border: "1px solid var(--border)", 
                                      borderRadius: 4, 
                                      padding: "2px 6px", 
                                      marginRight: 4 
                                    }}
                                  >
                                    #{kw}
                                  </span>
                                ))
                              ) : (
                                <span style={{ color: "var(--text-muted)", fontSize: 12 }}>All Messages</span>
                              )}
                            </td>
                            <td data-label="Triggers" style={{ textAlign: "right" }}>{c.triggers}</td>
                            <td data-label="DMs sent" style={{ textAlign: "right", color: "var(--green)" }}>{c.dmsSent}</td>
                            <td data-label="Conversion" style={{ textAlign: "right", fontWeight: 700 }}>{c.successRate}%</td>
                            <td data-label="Link clicks (all time)" style={{ textAlign: "right" }}>{c.linkClicks}</td>
                            <td data-label="People who clicked (all time)" style={{ textAlign: "right" }}>{c.linkPeople}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Live Triggers Feed */}
              <div className="card" style={{ marginBottom: 24 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                  <div>
                    <h2 className="chart-title">Latest activity</h2>
                    <p className="chart-subtitle">New comments and DMs, and what was sent back</p>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, color: "var(--green)", fontWeight: 600 }}>
                    <span className="status-dot" style={{ width: 8, height: 8 }} />
                    LIVE
                  </div>
                </div>

                {filteredLeads.length === 0 ? (
                  <div className="empty-state">
                    <div className="empty-state-icon">📭</div>
                    <div className="empty-state-text">No comments or DMs in this period.</div>
                  </div>
                ) : (
                  <div className="activity-feed">
                    {filteredLeads.slice(0, 15).map((l) => (
                      <div className="activity-item" key={l.id}>
                        <div className={`activity-badge ${l.mediaId ? "comment" : "dm"}`}>
                          {l.mediaId ? "📱" : "💬"}
                        </div>
                        <div className="activity-details">
                          <div className="activity-meta">
                            <span className="activity-user">
                              User {l.userId ? `@${l.userId.slice(0, 12)}...` : "Anonymous"}
                            </span>
                            <span className="activity-time">
                              {l.timestamp ? new Date(l.timestamp).toLocaleTimeString() : "—"}
                            </span>
                          </div>
                          <div className="activity-text">
                            {l.mediaId ? "Commented:" : "Messaged:"} &quot;{l.commentText || "—"}&quot;
                          </div>
                          <div className="activity-foot">
                            <span className="activity-camp">Campaign: {l.campaign || "General"}</span>
                            {l.dmSent ? (
                              <span className="badge badge-green" style={{ fontSize: 9 }}>✓ DM Sent</span>
                            ) : (
                              <span className="badge badge-red" style={{ fontSize: 9 }}>✗ Failed</span>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

        </div>
      </main>
    </div>
  );
}
