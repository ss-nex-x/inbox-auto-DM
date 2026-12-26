"use client";
export const dynamic = "force-dynamic";

import { useEffect, useState, useMemo } from "react";
import { getFirebase } from "@/lib/firebase";
import Sidebar from "@/components/Sidebar";
import { useAuth } from "@/components/AuthGuard";
import {
  FiChevronLeft,
  FiChevronRight,
  FiPlus,
  FiTrash2,
  FiSave,
  FiX,
  FiClock,
  FiFileText,
  FiCheck,
  FiEdit,
  FiInfo,
  FiLayers,
  FiInstagram,
  FiLink,
  FiCalendar
} from "react-icons/fi";

const POST_TYPES = {
  reel: { label: "Reel", color: "#db2777", bg: "rgba(219,39,119,0.1)", icon: "🎬" },
  post: { label: "Feed Post", color: "#059669", bg: "rgba(5,150,105,0.1)", icon: "📷" },
  story: { label: "Story", color: "var(--orange)", bg: "rgba(251,146,60,0.1)", icon: "💫" },
  carousel: { label: "Carousel", color: "#7c3aed", bg: "rgba(124,58,237,0.1)", icon: "🎞️" },
};

const DEFAULT_GRADIENTS = [
  { name: "Neon Sun", value: "linear-gradient(135deg, #FF007A 0%, #F5C400 100%)" },
  { name: "Cyber Purple", value: "linear-gradient(135deg, #7c3aed 0%, #db2777 100%)" },
  { name: "Emerald Glow", value: "linear-gradient(135deg, #059669 0%, #34d399 100%)" },
  { name: "Sunset Orange", value: "linear-gradient(135deg, #fb923c 0%, #ff0055 100%)" },
  { name: "Ocean Mist", value: "linear-gradient(135deg, #06b6d4 0%, #3b82f6 100%)" }
];

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

export default function CalendarPage() {
  const { user } = useAuth();
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth());
  const [posts, setPosts] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);

  const [loadError, setLoadError] = useState(false);

  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [editingPost, setEditingPost] = useState(null);
  
  // Form State
  const [formData, setFormData] = useState({
    title: "",
    caption: "",
    postType: "reel",
    scheduledDate: "",
    scheduledTime: "12:00",
    status: "scheduled",
    campaignId: "",
    mediaUrl: "",
    gradientIndex: 0
  });

  /* -- Load Data from Firestore -- */
  useEffect(() => {
    if (!user) return;
    let unsubPosts = () => {};
    let unsubCampaigns = () => {};

    getFirebase().then(({ db }) => {
      if (!db) { setLoading(false); return; }

      import("firebase/firestore").then(({ collection, onSnapshot, query, where, orderBy }) => {
        // Fetch Scheduled Posts
        const postsQ = query(
          collection(db, "scheduled_posts"),
          where("ownerId", "==", user.uid)
        );
        unsubPosts = onSnapshot(postsQ, (snap) => {
          setPosts(snap.docs.map(d => ({ id: d.id, ...d.data() })));
          setLoading(false);
        }, (err) => {
          console.error("Error fetching scheduled posts:", err);
          setLoadError(true);
          setLoading(false);
        });

        // Fetch Campaigns to Link
        const campaignsQ = query(
          collection(db, "campaigns"),
          where("ownerId", "==", user.uid)
        );
        unsubCampaigns = onSnapshot(campaignsQ, (snap) => {
          setCampaigns(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        }, (err) => console.error("Error fetching automations:", err));
      });
    });

    return () => {
      unsubPosts();
      unsubCampaigns();
    };
  }, [user]);

  // Map campaigns for quick access
  const campaignMap = useMemo(() => {
    const map = {};
    campaigns.forEach(c => {
      map[c.id] = c;
    });
    return map;
  }, [campaigns]);

  // Group posts by date string (YYYY-MM-DD)
  const postsByDate = useMemo(() => {
    const map = {};
    posts.forEach(post => {
      const dateKey = post.scheduledDate;
      if (!map[dateKey]) map[dateKey] = [];
      map[dateKey].push(post);
    });
    // Sort posts on the same day by scheduledTime
    Object.keys(map).forEach(key => {
      map[key].sort((a, b) => (a.scheduledTime || "00:00").localeCompare(b.scheduledTime || "00:00"));
    });
    return map;
  }, [posts]);

  // Compute Calendar Stats
  const stats = useMemo(() => {
    const result = {
      total: 0,
      reels: 0,
      linked: 0,
      published: 0,
      drafts: 0
    };
    posts.forEach(p => {
      result.total++;
      if (p.postType === "reel") result.reels++;
      if (p.campaignId) result.linked++;
      if (p.status === "published") result.published++;
      if (p.status === "draft") result.drafts++;
    });
    return result;
  }, [posts]);

  /* -- Calendar Navigation Helper -- */
  const nextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear(y => y + 1);
    } else {
      setCurrentMonth(m => m + 1);
    }
  };

  const prevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear(y => y - 1);
    } else {
      setCurrentMonth(m => m - 1);
    }
  };

  const setToday = () => {
    const today = new Date();
    setCurrentYear(today.getFullYear());
    setCurrentMonth(today.getMonth());
  };

  /* -- Calendar Cell Generator -- */
  const calendarCells = useMemo(() => {
    const cells = [];
    
    // Day index of first day of current month (0-6)
    const firstDayIndex = new Date(currentYear, currentMonth, 1).getDay();
    // Number of days in current month
    const numDays = new Date(currentYear, currentMonth + 1, 0).getDate();
    // Number of days in previous month
    const prevMonthNumDays = new Date(currentYear, currentMonth, 0).getDate();

    // 1. Add trailing days of previous month
    const prevMonthYear = currentMonth === 0 ? currentYear - 1 : currentYear;
    const prevMonthIdx = currentMonth === 0 ? 11 : currentMonth - 1;
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const d = prevMonthNumDays - i;
      const dateStr = `${prevMonthYear}-${String(prevMonthIdx + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      cells.push({
        day: d,
        isCurrentMonth: false,
        dateStr
      });
    }

    // 2. Add current month days
    for (let d = 1; d <= numDays; d++) {
      const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      cells.push({
        day: d,
        isCurrentMonth: true,
        dateStr
      });
    }

    // 3. Add leading days of next month to complete the grid (usually 35 or 42 cells)
    const totalCells = cells.length <= 35 ? 35 : 42;
    const nextMonthYear = currentMonth === 11 ? currentYear + 1 : currentYear;
    const nextMonthIdx = currentMonth === 11 ? 0 : currentMonth + 1;
    const nextDaysNeeded = totalCells - cells.length;
    for (let d = 1; d <= nextDaysNeeded; d++) {
      const dateStr = `${nextMonthYear}-${String(nextMonthIdx + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      cells.push({
        day: d,
        isCurrentMonth: false,
        dateStr
      });
    }

    return cells;
  }, [currentYear, currentMonth]);

  /* -- Modal Handlers -- */
  const openCreateModal = (dateStr) => {
    setEditingPost(null);
    setFormData({
      title: "",
      caption: "",
      postType: "reel",
      scheduledDate: dateStr || new Date().toISOString().split("T")[0],
      scheduledTime: "12:00",
      status: "scheduled",
      campaignId: "",
      mediaUrl: "",
      gradientIndex: Math.floor(Math.random() * DEFAULT_GRADIENTS.length)
    });
    setShowModal(true);
  };

  const openEditModal = (post, e) => {
    e.stopPropagation();
    setEditingPost(post);
    setFormData({
      title: post.title || "",
      caption: post.caption || "",
      postType: post.postType || "reel",
      scheduledDate: post.scheduledDate || "",
      scheduledTime: post.scheduledTime || "12:00",
      status: post.status || "scheduled",
      campaignId: post.campaignId || "",
      mediaUrl: post.mediaUrl || "",
      gradientIndex: post.gradientIndex !== undefined ? post.gradientIndex : 0
    });
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!user) return;
    if (!formData.title.trim()) {
      alert("Please enter a title.");
      return;
    }

    const { db } = await getFirebase();
    const { collection, doc, setDoc, addDoc } = await import("firebase/firestore");

    const postData = {
      ownerId: user.uid,
      title: formData.title.trim(),
      caption: formData.caption.trim(),
      postType: formData.postType,
      scheduledDate: formData.scheduledDate,
      scheduledTime: formData.scheduledTime,
      status: formData.status,
      campaignId: formData.campaignId || null,
      mediaUrl: formData.mediaUrl || "",
      gradientIndex: Number(formData.gradientIndex),
      updatedAt: new Date().toISOString()
    };

    try {
      if (editingPost) {
        // Update
        await setDoc(doc(db, "scheduled_posts", editingPost.id), postData, { merge: true });
      } else {
        // Create
        postData.createdAt = new Date().toISOString();
        await addDoc(collection(db, "scheduled_posts"), postData);
      }
      setShowModal(false);
    } catch (err) {
      alert("Error saving: " + err.message);
    }
  };

  const handleDelete = async () => {
    if (!editingPost || !user) return;
    if (!confirm("Are you sure you want to delete this scheduled post?")) return;

    const { db } = await getFirebase();
    const { doc, deleteDoc } = await import("firebase/firestore");

    try {
      await deleteDoc(doc(db, "scheduled_posts", editingPost.id));
      setShowModal(false);
    } catch (err) {
      alert("Error deleting: " + err.message);
    }
  };

  const isToday = (dateStr) => {
    const today = new Date();
    const current = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    return dateStr === current;
  };

  const monthPrefix = `${currentYear}-${String(currentMonth + 1).padStart(2, "0")}`;
  const monthPosts = Object.keys(postsByDate)
    .filter(date => date.startsWith(monthPrefix))
    .sort()
    .flatMap(date => postsByDate[date]);

  return (
    <div className="app-shell">
      <Sidebar />
      <main className="page-content">
        
        {/* Page Header */}
        <div className="page-header">
          <div>
            <h1 className="page-title">Calendar</h1>
            <p className="page-sub">Plan your content, schedule Reels and posts, and link them to Auto-DMs.</p>
          </div>
          <button className="btn btn-primary" onClick={() => openCreateModal()} id="calendar-create-post-btn">
            <FiPlus style={{ marginRight: 6, strokeWidth: 3 }} /> Schedule Post
          </button>
        </div>

        {loadError && (
          <div className="load-error" role="alert">Your scheduled posts could not be loaded. Check your connection and refresh the page.</div>
        )}

        {/* Stats Grid */}
        <div className="stats-grid" style={{ marginBottom: 24 }}>
          <div className="stat-card purple">
            <div className="stat-icon purple"><FiCalendar /></div>
            <div className="stat-value">{loading ? "..." : stats.total}</div>
            <div className="stat-label">Total Scheduled</div>
          </div>
          <div className="stat-card pink">
            <div className="stat-icon pink">🎬</div>
            <div className="stat-value">{loading ? "..." : stats.reels}</div>
            <div className="stat-label">Reels Scheduled</div>
          </div>
          <div className="stat-card green">
            <div className="stat-icon green"><FiLink /></div>
            <div className="stat-value">{loading ? "..." : stats.linked}</div>
            <div className="stat-label">Linked to Auto-DMs</div>
          </div>
          <div className="stat-card orange">
            <div className="stat-icon orange"><FiClock /></div>
            <div className="stat-value">{loading ? "..." : stats.drafts}</div>
            <div className="stat-label">Draft Posts</div>
          </div>
        </div>

        {/* Calendar Control Area */}
        <div className="card" style={{ padding: 16, marginBottom: 20, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
            <h2 style={{ fontSize: 20, fontWeight: 700, minWidth: 160 }} id="calendar-month-label">
              {MONTH_NAMES[currentMonth]} {currentYear}
            </h2>
            <div style={{ display: "flex", gap: 6 }}>
              <button className="btn btn-ghost btn-sm" onClick={prevMonth} aria-label="Previous Month" id="calendar-prev-month">
                <FiChevronLeft size={18} />
              </button>
              <button className="btn btn-ghost btn-sm" onClick={setToday} id="calendar-today-btn">
                Today
              </button>
              <button className="btn btn-ghost btn-sm" onClick={nextMonth} aria-label="Next Month" id="calendar-next-month">
                <FiChevronRight size={18} />
              </button>
            </div>
          </div>

          <div style={{ display: "flex", gap: 14, fontSize: 12, fontWeight: 600, flexWrap: "wrap" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ width: 10, height: 10, borderRadius: "50%", background: POST_TYPES.reel.color }} />
              Reel
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ width: 10, height: 10, borderRadius: "50%", background: POST_TYPES.post.color }} />
              Feed Post
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ width: 10, height: 10, borderRadius: "50%", background: POST_TYPES.story.color }} />
              Story
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ width: 10, height: 10, borderRadius: "50%", background: POST_TYPES.carousel.color }} />
              Carousel
            </div>
          </div>
        </div>

        {/* Grid Wrapper */}
        <div className="card" style={{ padding: 0, overflow: "hidden" }}>
          {/* Weekday Header */}
          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
            borderBottom: "var(--border-width) solid var(--border)",
            background: "var(--bg-base)",
            color: "var(--text-muted)",
            fontWeight: 700,
           
            fontSize: 11,
            letterSpacing: "0.05em",
            textAlign: "center"
          }}>
            {WEEKDAYS.map(w => (
              <div key={w} style={{ padding: "10px 0" }}>{w}</div>
            ))}
          </div>

          {/* Day Grid */}
          {loading ? (
            <div style={{ display: "flex", justifyContent: "center", alignItems: "center", height: 400 }}>
              <span className="spinner" />
            </div>
          ) : (
            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
              background: "var(--border)"
            }}>
              {calendarCells.map((cell, idx) => {
                const dayPosts = postsByDate[cell.dateStr] || [];
                const cellIsToday = isToday(cell.dateStr);

                return (
                  <div
                    key={idx}
                    onClick={() => openCreateModal(cell.dateStr)}
                    className="calendar-cell"
                    style={{
                      background: cell.isCurrentMonth 
                        ? (cellIsToday ? "#fffbeb" : "var(--bg-surface)") 
                        : "#f3f4f6",
                      minHeight: 120,
                      padding: 8,
                      position: "relative",
                      display: "flex",
                      flexDirection: "column",
                      cursor: "pointer",
                      borderBottom: "var(--border-width) solid var(--border)",
                      borderRight: (idx + 1) % 7 !== 0 ? "var(--border-width) solid var(--border)" : "none",
                      transition: "background 0.2s ease"
                    }}
                  >
                    {/* Header */}
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                      <span style={{
                        fontSize: 13,
                        fontWeight: cellIsToday || cell.isCurrentMonth ? 800 : 500,
                        color: cell.isCurrentMonth 
                          ? (cellIsToday ? "var(--accent-light)" : "var(--text-primary)")
                          : "var(--text-muted)",
                        background: cellIsToday ? "#000" : "transparent",
                        color: cellIsToday ? "#fff" : "inherit",
                        borderRadius: cellIsToday ? "4px" : "0",
                        padding: cellIsToday ? "2px 6px" : "0",
                      }}>
                        {cell.day}
                      </span>
                      {/* Plus icon on hover (styled in JSX styles below) */}
                      <span className="cell-plus-btn">
                        <FiPlus size={12} />
                      </span>
                    </div>

                    {/* Posts List */}
                    <div style={{ display: "flex", flexDirection: "column", gap: 4, flex: 1, overflowY: "auto", maxHeight: 90 }}>
                      {dayPosts.map(post => {
                        const typeInfo = POST_TYPES[post.postType] || POST_TYPES.post;
                        const hasCampaign = !!post.campaignId;
                        return (
                          <div
                            key={post.id}
                            onClick={(e) => openEditModal(post, e)}
                            className="post-pill"
                            style={{
                              border: `1.5px solid ${typeInfo.color}`,
                              background: typeInfo.bg,
                              borderRadius: 4,
                              padding: "2px 6px",
                              fontSize: 10,
                              fontWeight: 700,
                              color: "#000",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: 4,
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              transition: "all 0.15s ease",
                              boxShadow: "var(--shadow-sm)"
                            }}
                            title={`${post.title} (${post.scheduledTime})`}
                          >
                            <span style={{ overflow: "hidden", textOverflow: "ellipsis", display: "flex", alignItems: "center", gap: 3 }}>
                              <span>{typeInfo.icon}</span>
                              <span style={{ textDecoration: post.status === "draft" ? "underline" : "none" }}>
                                {post.title}
                              </span>
                            </span>
                            <span style={{ fontSize: 9, opacity: 0.8, flexShrink: 0, display: "flex", alignItems: "center", gap: 2 }}>
                              {post.scheduledTime}
                              {hasCampaign && <span title="Linked to campaign">🔗</span>}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Phone-only list: day cells are too small to read or tap individual posts */}
        {!loading && (
          <section className="cal-agenda">
            <h2>Scheduled in {MONTH_NAMES[currentMonth]}</h2>
            {monthPosts.length === 0 ? (
              <p style={{ color: "var(--text-muted)" }}>Nothing scheduled yet. Tap a day to add a post.</p>
            ) : monthPosts.map(post => {
              const typeInfo = POST_TYPES[post.postType] || POST_TYPES.post;
              return (
                <button key={post.id} type="button" onClick={(e) => openEditModal(post, e)}>
                  <span className="dot" style={{ background: typeInfo.color }} />
                  <span>
                    <span className="title">{post.title}</span>
                    <br />
                    <span className="when">
                      {Number(post.scheduledDate.slice(8, 10))} {MONTH_NAMES[currentMonth]}, {post.scheduledTime} ({typeInfo.label}{post.status === "draft" ? ", draft" : ""})
                    </span>
                  </span>
                </button>
              );
            })}
          </section>
        )}

        {/* Modal Dialog */}
        {showModal && (
          <div style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0,0,0,0.5)",
            zIndex: 1000,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16
          }} onClick={() => setShowModal(false)}>
            <div 
              style={{
                background: "var(--bg-surface)",
                border: "var(--border-width) solid var(--border)",
                borderRadius: "var(--radius-md)",
                boxShadow: "var(--shadow-sm)",
                width: "100%",
                maxWidth: 580,
                display: "flex",
                flexDirection: "column",
                overflow: "hidden",
                animation: "scaleIn 0.2s cubic-bezier(0.16, 1, 0.3, 1)"
              }} 
              onClick={(e) => e.stopPropagation()}
            >
              
              {/* Modal Header */}
              <div style={{
                padding: "16px 20px",
                borderBottom: "var(--border-width) solid var(--border)",
                background: "var(--primary-brand)",
                color: "#000",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center"
              }}>
                <h3 style={{ fontSize: 18, fontWeight: 700, display: "flex", alignItems: "center", gap: 8 }}>
                  <FiCalendar />
                  {editingPost ? "Edit Scheduled Post" : "Schedule New Post"}
                </h3>
                <button 
                  onClick={() => setShowModal(false)}
                  style={{
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: 4
                  }}
                  aria-label="Close modal"
                >
                  <FiX size={20} strokeWidth={3} />
                </button>
              </div>

              {/* Modal Form */}
              <form onSubmit={handleSave} style={{ padding: 20, display: "flex", flexDirection: "column", gap: 16, overflowY: "auto", maxHeight: "calc(100vh - 180px)" }}>
                
                {/* Title */}
                <div>
                  <label className="form-label">Post Title *</label>
                  <input
                    type="text"
                    required
                    className="form-input"
                    placeholder="e.g. Course Registration Launch"
                    value={formData.title}
                    onChange={e => setFormData({ ...formData, title: e.target.value })}
                  />
                </div>

                {/* Grid Split */}
                <div className="form-row">
                  {/* Post Type */}
                  <div>
                    <label className="form-label">Post Type</label>
                    <select
                      className="form-input"
                      value={formData.postType}
                      onChange={e => setFormData({ ...formData, postType: e.target.value })}
                    >
                      <option value="reel">🎬 Reel</option>
                      <option value="post">📷 Feed Post</option>
                      <option value="story">💫 Story</option>
                      <option value="carousel">🎞️ Carousel</option>
                    </select>
                  </div>

                  {/* Status */}
                  <div>
                    <label className="form-label">Status</label>
                    <select
                      className="form-input"
                      value={formData.status}
                      onChange={e => setFormData({ ...formData, status: e.target.value })}
                    >
                      <option value="draft">📁 Draft (Internal Plan)</option>
                      <option value="scheduled">⏰ Scheduled (Active)</option>
                      <option value="published">✅ Published</option>
                    </select>
                  </div>
                </div>

                {/* Date & Time */}
                <div className="form-row">
                  <div>
                    <label className="form-label">Date</label>
                    <input
                      type="date"
                      required
                      className="form-input"
                      value={formData.scheduledDate}
                      onChange={e => setFormData({ ...formData, scheduledDate: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="form-label">Time</label>
                    <input
                      type="time"
                      required
                      className="form-input"
                      value={formData.scheduledTime}
                      onChange={e => setFormData({ ...formData, scheduledTime: e.target.value })}
                    />
                  </div>
                </div>

                {/* Linked Campaign */}
                <div>
                  <label className="form-label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <FiLink /> Link Auto-DM Campaign (Optional)
                  </label>
                  <select
                    className="form-input"
                    value={formData.campaignId}
                    onChange={e => setFormData({ ...formData, campaignId: e.target.value })}
                  >
                    <option value="">-- No automation (Post only) --</option>
                    {campaigns.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.name} {c.triggerKeywords ? `(Triggers on: ${c.triggerKeywords.join(", ")})` : ""}
                      </option>
                    ))}
                  </select>
                  <div className="form-hint" style={{ marginTop: 4 }}>
                    Link to a campaign so that users who comment on this post will automatically trigger its DM flow.
                  </div>
                </div>

                {/* Caption */}
                <div>
                  <label className="form-label">Caption / Description</label>
                  <textarea
                    rows={3}
                    className="form-input"
                    placeholder="Write your Instagram caption here..."
                    value={formData.caption}
                    onChange={e => setFormData({ ...formData, caption: e.target.value })}
                    style={{ resize: "vertical" }}
                  />
                </div>

                {/* Visual Thumbnail Gradient (Mock Media) */}
                <div>
                  <label className="form-label">Post Thumbnail / Theme</label>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
                    {DEFAULT_GRADIENTS.map((grad, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setFormData({ ...formData, gradientIndex: i })}
                        style={{
                          width: 38,
                          height: 38,
                          borderRadius: 8,
                          background: grad.value,
                          border: formData.gradientIndex === i ? "1px solid var(--border)" : "1.5px solid var(--border-subtle)",
                          cursor: "pointer",
                          transition: "transform 0.15s ease",
                          transform: formData.gradientIndex === i ? "scale(1.08)" : "none"
                        }}
                        title={grad.name}
                      />
                    ))}
                  </div>
                  
                  {/* Media Preview Box */}
                  <div style={{
                    height: 120,
                    borderRadius: 12,
                    background: DEFAULT_GRADIENTS[formData.gradientIndex]?.value || DEFAULT_GRADIENTS[0].value,
                    border: "1px solid var(--border)",
                    position: "relative",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#fff",
                    fontWeight: 700,
                    fontSize: 16,
                    textShadow: "0 2px 4px rgba(0,0,0,0.5)",
                    overflow: "hidden"
                  }}>
                    {/* Overlay badge */}
                    <div style={{
                      position: "absolute",
                      top: 10,
                      left: 10,
                      background: "rgba(0,0,0,0.75)",
                      color: "#fff",
                      fontSize: 10,
                      fontWeight: 700,
                      padding: "3px 8px",
                      borderRadius: 4,
                      border: "1px solid rgba(255,255,255,0.2)"
                    }}>
                      {POST_TYPES[formData.postType]?.icon} {POST_TYPES[formData.postType]?.label}
                    </div>

                    <div style={{ textAlign: "center", padding: "0 20px" }}>
                      <div>{formData.title || "Post Preview Title"}</div>
                      {formData.scheduledDate && (
                        <div style={{ fontSize: 10, opacity: 0.9, marginTop: 4, fontWeight: 400 }}>
                          Scheduled: {formData.scheduledDate} @ {formData.scheduledTime}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div style={{
                  display: "flex",
                  justifyContent: "space-between",
                  marginTop: 10,
                  borderTop: "1.5px solid var(--border-subtle)",
                  paddingTop: 16
                }}>
                  {editingPost ? (
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={handleDelete}
                      id="calendar-delete-post-btn"
                    >
                      <FiTrash2 style={{ marginRight: 6 }} /> Delete Post
                    </button>
                  ) : (
                    <div />
                  )}

                  <div style={{ display: "flex", gap: 10 }}>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => setShowModal(false)}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="btn btn-primary"
                      id="calendar-save-post-btn"
                    >
                      <FiSave style={{ marginRight: 6 }} /> Save Post
                    </button>
                  </div>
                </div>

              </form>

            </div>
          </div>
        )}

        {/* Calendar Styles Injection */}
        <style jsx global>{`
          .calendar-cell:hover {
            background: rgba(245, 196, 0, 0.04) !important;
          }
          .calendar-cell:hover .cell-plus-btn {
            opacity: 1;
            transform: scale(1);
          }
          .cell-plus-btn {
            opacity: 0;
            transform: scale(0.8);
            transition: all 0.2s ease;
            width: 18px;
            height: 18px;
            border-radius: 4px;
            background: #000;
            color: #fff;
            display: flex;
            align-items: center;
            justify-content: center;
          }
          .post-pill:hover {
            transform: translate(-1px, -1px);
            box-shadow: 2px 2px 0px 0px #000 !important;
            filter: brightness(0.96);
          }
        `}</style>

      </main>
    </div>
  );
}
