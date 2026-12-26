"use client";
export const dynamic = "force-dynamic";

import { useEffect, useState, useMemo } from "react";
import { getFirebase } from "@/lib/firebase";
import Sidebar from "@/components/Sidebar";
import { useAuth } from "@/components/AuthGuard";
import Link from "next/link";
import {
  FiFilm, FiRefreshCw, FiEye, FiHeart, FiMessageCircle,
  FiShare2, FiBookmark, FiUsers, FiTrendingUp, FiUserPlus,
  FiExternalLink, FiAlertCircle, FiInstagram
} from "react-icons/fi";

export default function ReelAnalyticsPage() {
  const { user } = useAuth();
  const [reels, setReels] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [lastFetched, setLastFetched] = useState(null);
  const [isConnected, setIsConnected] = useState(null); // null = checking
  const [igUsername, setIgUsername] = useState("");
  const [sortBy, setSortBy] = useState("date");

  // Load cached reels from localStorage on mount/user change
  useEffect(() => {
    if (!user) return;
    try {
      const cacheKey = `nex_reels_cache_${user.uid}`;
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        const { reels: cachedReels, lastFetched: cachedTime } = JSON.parse(cached);
        if (cachedReels && Array.isArray(cachedReels)) {
          setReels(cachedReels);
        }
        if (cachedTime) {
          setLastFetched(new Date(cachedTime));
        }
      }
    } catch (e) {
      console.error("Error loading cached reels", e);
    }
  }, [user]);

  // Check if Instagram is connected
  useEffect(() => {
    if (!user) return;
    getFirebase().then(({ db }) => {
      if (!db) { setIsConnected(false); return; }
      import("firebase/firestore").then(({ doc, getDoc }) => {
        getDoc(doc(db, "settings", user.uid)).then(snap => {
          const data = snap.data() || {};
          if (data.igAccessToken && data.igUserId) {
            setIsConnected(true);
            setIgUsername(data.igUsername || "");
          } else {
            setIsConnected(false);
          }
        });
      });
    });
  }, [user]);

  // Fetch reels from Instagram API
  const fetchReels = async () => {
    if (!user) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/instagram/reel-insights?userId=${user.uid}`);
      const data = await res.json();
      if (data.error) {
        setError(data.error);
        // Keep existing cached reels on error for a better UX
      } else {
        const reelsList = data.reels || [];
        setReels(reelsList);
        const now = new Date();
        setLastFetched(now);
        try {
          const cacheKey = `nex_reels_cache_${user.uid}`;
          localStorage.setItem(cacheKey, JSON.stringify({
            reels: reelsList,
            lastFetched: now.toISOString()
          }));
        } catch (e) {
          console.error("Failed to write reels to cache", e);
        }
      }
    } catch (err) {
      setError("Network error: " + err.message);
    }
    setLoading(false);
  };

  // Auto-fetch on load if connected and no fresh cache is present
  useEffect(() => {
    if (isConnected !== true || !user) return;

    let hasFreshCache = false;
    try {
      const cacheKey = `nex_reels_cache_${user.uid}`;
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        const { lastFetched: cachedTime } = JSON.parse(cached);
        if (cachedTime) {
          const ageInMs = Date.now() - new Date(cachedTime).getTime();
          const cacheExpiry = 15 * 60 * 1000; // 15 minutes cache lifetime
          if (ageInMs < cacheExpiry) {
            hasFreshCache = true;
          }
        }
      }
    } catch (e) {
      console.error("Error reading cache for auto-fetch", e);
    }

    if (!hasFreshCache) {
      fetchReels();
    }
  }, [isConnected, user]);

  const sorted = useMemo(() => {
    const arr = [...reels];
    if (sortBy === "date") return arr.sort((a, b) => b.datePosted.localeCompare(a.datePosted));
    if (sortBy === "views") return arr.sort((a, b) => (b.views || 0) - (a.views || 0));
    if (sortBy === "followers") return arr.sort((a, b) => (b.newFollowers || 0) - (a.newFollowers || 0));
    if (sortBy === "reach") return arr.sort((a, b) => {
      const ra = a.reach > 0 ? ((a.reach - (a.followerReach || 0)) / a.reach) * 100 : 0;
      const rb = b.reach > 0 ? ((b.reach - (b.followerReach || 0)) / b.reach) * 100 : 0;
      return rb - ra;
    });
    return arr;
  }, [reels, sortBy]);

  const stats = useMemo(() => {
    if (!reels.length) return { totalViews: 0, avgNonFollowerPct: 0, totalNewFollowers: 0, bestReel: null, totalLikes: 0, playsZero: false };
    const totalViews = reels.reduce((s, r) => s + (r.views || 0), 0);
    const totalNewFollowers = reels.reduce((s, r) => s + (r.newFollowers || 0), 0);
    const totalLikes = reels.reduce((s, r) => s + (r.likes || 0), 0);
    const avgNonFollowerPct = reels.reduce((s, r) => {
      const pct = r.reach > 0 ? ((r.reach - (r.followerReach || 0)) / r.reach) * 100 : 0;
      return s + pct;
    }, 0) / reels.length;
    const bestReel = reels.reduce((best, r) => (!best || (r.views || 0) > (best.views || 0)) ? r : best, null);
    const playsZero = totalViews === 0 && reels.length > 0;
    return { totalViews, avgNonFollowerPct: avgNonFollowerPct.toFixed(1), totalNewFollowers, bestReel, totalLikes, playsZero };
  }, [reels]);

  const fmtNum = n => {
    const num = Number(n) || 0;
    if (num >= 1000000) return (num / 1000000).toFixed(1) + "M";
    if (num >= 1000) return (num / 1000).toFixed(1) + "K";
    return String(num);
  };

  // ── Not Connected State ──
  if (isConnected === false) {
    return (
      <div className="app-shell">
        <Sidebar />
        <main className="page-content">
          <div className="page-header">
            <div>
              <h1 className="page-title">Reel analytics</h1>
              <p className="page-sub">Auto-fetch reach, views & growth data from your reels</p>
            </div>
          </div>
          <div className="card" style={{ textAlign: "center", padding: "80px 40px" }}>
            <div style={{ fontSize: 56, marginBottom: 20 }}>📡</div>
            <div style={{ fontWeight: 700, fontSize: 22, marginBottom: 10 }}>Instagram Not Connected</div>
            <p style={{ color: "var(--text-muted)", marginBottom: 28, maxWidth: 400, margin: "0 auto 28px" }}>
              Connect your Instagram Business account to automatically fetch reel analytics — reach, views, follower vs non-follower breakdown, and growth data.
            </p>
            <Link href="/connect-instagram" className="btn btn-primary" style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
              <FiInstagram /> Connect Instagram Account
            </Link>
          </div>
        </main>
      </div>
    );
  }

  // ── Connected State ──
  return (
    <div className="app-shell">
      <Sidebar />
      <main className="page-content">

        {/* Header */}
        <div className="page-header">
          <div>
            <h1 className="page-title">Reel analytics</h1>
            <p className="page-sub">
              {igUsername ? `@${igUsername} · ` : ""}Auto-fetched from Instagram · {reels.length} reels tracked
            </p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {lastFetched && (
              <span style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 600 }}>
                Updated {lastFetched.toLocaleTimeString()}
              </span>
            )}
            <button
              className="btn btn-primary"
              onClick={fetchReels}
              disabled={loading}
              id="reel-fetch-btn"
              style={{ display: "flex", alignItems: "center", gap: 8 }}
            >
              <FiRefreshCw size={15} style={{ animation: loading ? "spin 1s linear infinite" : "none" }} />
              {loading ? "Fetching..." : "Fetch Latest"}
            </button>
          </div>
        </div>

        {/* Error Banner */}
        {error && (
          <div style={{ background: "rgba(239,68,68,0.1)", border: "2px solid #ef4444", borderRadius: 10, padding: "14px 18px", marginBottom: 20, display: "flex", gap: 12, alignItems: "flex-start" }}>
            <FiAlertCircle size={20} color="#ef4444" style={{ flexShrink: 0, marginTop: 1 }} />
            <div>
              <div style={{ fontWeight: 700, fontSize: 14, color: "#ef4444", marginBottom: 4 }}>Failed to fetch reel data</div>
              <div style={{ fontSize: 13, color: "var(--text-muted)" }}>{error}</div>
              {error.includes("connect") && (
                <Link href="/connect-instagram" style={{ fontSize: 12, fontWeight: 700, color: "var(--accent)", marginTop: 6, display: "inline-block" }}>
                  → Reconnect Instagram
                </Link>
              )}
            </div>
          </div>
        )}

        {/* Loading State */}
        {loading && reels.length === 0 && (
          <div className="card" style={{ textAlign: "center", padding: 80 }}>
            <span className="spinner" />
            <div style={{ marginTop: 16, color: "var(--text-muted)", fontWeight: 600 }}>Fetching reels from Instagram...</div>
            <div style={{ marginTop: 8, fontSize: 12, color: "var(--text-muted)" }}>This may take a moment while we load insights for each reel</div>
          </div>
        )}

        {!loading && (
          <>
            {/* Permissions warning when plays are all 0 */}
            {stats.playsZero && (
              <div style={{ background: "rgba(251,146,60,0.1)", border: "2px solid #fb923c", borderRadius: 10, padding: "14px 18px", marginBottom: 20, display: "flex", gap: 12, alignItems: "flex-start" }}>
                <span style={{ fontSize: 20, flexShrink: 0 }}>⚠️</span>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 13, color: "var(--orange)", marginBottom: 4 }}>Plays showing 0 — Limited API permissions</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)", lineHeight: 1.6 }}>
                    Instagram's <strong>plays / video views</strong> metric requires the <code>instagram_manage_insights</code> permission scope, which is only available on <strong>Business or Creator accounts</strong> linked to a Facebook Page. Your account's likes and comments are working correctly. To unlock full insights, reconnect via a Business account.
                  </div>
                </div>
              </div>
            )}
            <div className="stats-grid" style={{ marginBottom: 24 }}>
              <div className="stat-card purple">
                <div className="stat-icon purple"><FiEye /></div>
                <div className="stat-value">{fmtNum(stats.totalViews)}</div>
                <div className="stat-label">Total Plays</div>
              </div>
              <div className="stat-card pink">
                <div className="stat-icon pink"><FiUsers /></div>
                <div className="stat-value">{stats.avgNonFollowerPct}%</div>
                <div className="stat-label">Avg Non-Follower Reach</div>
              </div>
              <div className="stat-card green">
                <div className="stat-icon green"><FiUserPlus /></div>
                <div className="stat-value">{fmtNum(stats.totalNewFollowers)}</div>
                <div className="stat-label">New Followers Gained</div>
              </div>
              <div className="stat-card orange">
                <div className="stat-icon orange"><FiHeart /></div>
                <div className="stat-value">{fmtNum(stats.totalLikes)}</div>
                <div className="stat-label">Total Likes</div>
              </div>
            </div>

            {/* Best Reel Banner */}
            {stats.bestReel && (
              <div className="card" style={{ marginBottom: 20, padding: "14px 20px", display: "flex", alignItems: "center", gap: 16, borderLeft: "4px solid var(--accent)" }}>
                <div style={{ width: 52, height: 52, borderRadius: 10, overflow: "hidden", flexShrink: 0, border: "1px solid var(--border)", background: "#222" }}>
                  {stats.bestReel.thumbnail ? (
                    <img src={stats.bestReel.thumbnail} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  ) : (
                    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22 }}>🎬</div>
                  )}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "var(--accent)", letterSpacing: "0.08em", marginBottom: 2 }}>🏆 BEST PERFORMING REEL</div>
                  <div style={{ fontWeight: 700, fontSize: 15 }}>{stats.bestReel.title}</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>
                    {fmtNum(stats.bestReel.views)} plays · {stats.bestReel.newFollowers || 0} new followers · {stats.bestReel.datePosted}
                  </div>
                </div>
                {stats.bestReel.permalink && (
                  <a href={stats.bestReel.permalink} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <FiExternalLink size={13} /> View Reel
                  </a>
                )}
              </div>
            )}

            {/* Sort Controls */}
            {reels.length > 0 && (
              <div className="card" style={{ padding: "12px 16px", marginBottom: 20, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: "var(--text-muted)" }}>SORT BY:</span>
                {[["date","📅 Date"],["views","▶️ Plays"],["followers","👥 New Followers"],["reach","📡 Non-Follower %"]].map(([val, label]) => (
                  <button key={val} onClick={() => setSortBy(val)} className="btn btn-ghost btn-sm"
                    style={{ fontWeight: sortBy === val ? 800 : 600, background: sortBy === val ? "var(--accent)" : "transparent", color: sortBy === val ? "#000" : "var(--text-secondary)", border: sortBy === val ? "var(--border-width) solid #000" : "var(--border-width) solid var(--border)" }}>
                    {label}
                  </button>
                ))}
              </div>
            )}

            {/* Empty */}
            {reels.length === 0 && !error && (
              <div className="card" style={{ textAlign: "center", padding: 80 }}>
                <div style={{ fontSize: 48, marginBottom: 16 }}>🎬</div>
                <div style={{ fontWeight: 700, fontSize: 18, marginBottom: 8 }}>No Reels Found</div>
                <p style={{ color: "var(--text-muted)", marginBottom: 20 }}>
                  No reels were found on your connected Instagram account, or your token may have expired.
                </p>
                <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
                  <button className="btn btn-primary" onClick={fetchReels}>Try Again</button>
                  <Link href="/connect-instagram" className="btn btn-ghost">Reconnect Account</Link>
                </div>
              </div>
            )}

            {/* Reel Cards */}
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {sorted.map(reel => {
                const nonFollowerReach = reel.nonFollowerReach || Math.max(0, (reel.reach || 0) - (reel.followerReach || 0));
                const followerPct = reel.reach > 0 ? ((reel.followerReach || 0) / reel.reach * 100) : 0;
                const nonFollowerPct = reel.reach > 0 ? (nonFollowerReach / reel.reach * 100) : 0;
                const growthScore = reel.views > 0 ? ((reel.newFollowers || 0) / reel.views * 1000).toFixed(2) : "0.00";

                return (
                  <div key={reel.id} className="card" style={{ padding: 20 }}>
                    <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>

                      {/* Thumbnail */}
                      <div style={{ width: 80, height: 80, borderRadius: 12, overflow: "hidden", flexShrink: 0, border: "1px solid var(--border)", background: "#222", display: "flex", alignItems: "center", justifyContent: "center" }}>
                        {reel.thumbnail ? (
                          <img src={reel.thumbnail} alt={reel.title} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                        ) : (
                          <span style={{ fontSize: 28 }}>🎬</span>
                        )}
                      </div>

                      {/* Main Info */}
                      <div style={{ flex: 1, minWidth: 220 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
                          <div>
                            <div style={{ fontWeight: 700, fontSize: 15, lineHeight: 1.3 }}>{reel.title}</div>
                            <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 3 }}>Posted: {reel.datePosted || "—"}</div>
                          </div>
                          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                            <span style={{ background: "rgba(245,196,0,0.15)", border: "1.5px solid var(--accent)", borderRadius: 6, padding: "3px 10px", fontSize: 11, fontWeight: 700, color: "#000" }}>
                              📈 Growth Score: {growthScore}
                            </span>
                            {reel.permalink && (
                              <a href={reel.permalink} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm" style={{ padding: "4px 10px", fontSize: 11, display: "flex", alignItems: "center", gap: 4 }}>
                                <FiExternalLink size={12} /> Instagram
                              </a>
                            )}
                          </div>
                        </div>

                        {/* Metrics Row */}
                        <div style={{ display: "flex", gap: 20, flexWrap: "wrap", marginBottom: 14 }}>
                          {[
                            { icon: <FiEye size={13} />, label: "Plays", val: fmtNum(reel.views), color: "var(--accent)" },
                            { icon: <FiHeart size={13} />, label: "Likes", val: fmtNum(reel.likes), color: "#db2777" },
                            { icon: <FiMessageCircle size={13} />, label: "Comments", val: fmtNum(reel.comments), color: "#7c3aed" },
                            { icon: <FiShare2 size={13} />, label: "Shares", val: fmtNum(reel.shares), color: "#059669" },
                            { icon: <FiBookmark size={13} />, label: "Saves", val: fmtNum(reel.saves), color: "var(--orange)" },
                            { icon: <FiUserPlus size={13} />, label: "New Followers", val: reel.newFollowers || 0, color: "#06b6d4" },
                          ].map(m => (
                            <div key={m.label} style={{ display: "flex", flexDirection: "column", alignItems: "center", minWidth: 58 }}>
                              <div style={{ display: "flex", alignItems: "center", gap: 4, color: m.color, fontWeight: 700, fontSize: 14 }}>
                                {m.icon} {m.val}
                              </div>
                              <div style={{ fontSize: 10, color: "var(--text-muted)", fontWeight: 600 }}>{m.label}</div>
                            </div>
                          ))}
                        </div>

                        {/* Reach Breakdown */}
                        {reel.reach > 0 ? (
                          <div>
                            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6, fontSize: 11, fontWeight: 700 }}>
                              <span>📡 Reach Breakdown ({fmtNum(reel.reach)} total)</span>
                              <span style={{ color: "var(--text-muted)" }}>
                                <span style={{ color: "#7c3aed" }}>■ Followers {followerPct.toFixed(0)}%</span>
                                {" · "}
                                <span style={{ color: "#059669" }}>■ Non-Followers {nonFollowerPct.toFixed(0)}%</span>
                              </span>
                            </div>
                            <div style={{ height: 14, borderRadius: 7, overflow: "hidden", border: "1px solid var(--border)", display: "flex", boxShadow: "var(--shadow-sm)" }}>
                              <div
                                style={{ width: `${Math.max(followerPct, followerPct > 0 ? 2 : 0)}%`, background: "#7c3aed", transition: "width 0.6s ease" }}
                                title={`Followers: ${fmtNum(reel.followerReach || 0)} (${followerPct.toFixed(0)}%)`}
                              />
                              <div
                                style={{ width: `${nonFollowerPct}%`, background: "#059669", transition: "width 0.6s ease" }}
                                title={`Non-Followers: ${fmtNum(nonFollowerReach)} (${nonFollowerPct.toFixed(0)}%)`}
                              />
                            </div>
                            <div style={{ display: "flex", gap: 16, marginTop: 6, fontSize: 11, color: "var(--text-muted)" }}>
                              <span>👥 Followers: {fmtNum(reel.followerReach || 0)}</span>
                              <span>🌐 Non-Followers: {fmtNum(nonFollowerReach)}</span>
                              {nonFollowerPct > 50 && <span style={{ color: "#059669", fontWeight: 700 }}>🚀 Viral reach!</span>}
                              {followerPct > 70 && reel.reach > 100 && <span style={{ color: "var(--orange)", fontWeight: 700 }}>⚠️ Low discovery</span>}
                            </div>
                          </div>
                        ) : (
                          <div style={{ fontSize: 12, color: "var(--text-muted)", fontStyle: "italic", padding: "8px 12px", background: "var(--bg-base)", borderRadius: 6, border: "1px solid var(--border)" }}>
                            ℹ️ Reach data not available — Instagram may require a Professional account or the metric may not be ready yet.
                          </div>
                        )}

                        {reel.insightError && (
                          <div style={{ marginTop: 8, fontSize: 11, color: "var(--orange)" }}>⚠️ Partial data: {reel.insightError}</div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        <style jsx global>{`
          @keyframes spin { to { transform: rotate(360deg); } }
        `}</style>

      </main>
    </div>
  );
}
