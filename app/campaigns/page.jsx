"use client";
export const dynamic = "force-dynamic";

import { useEffect, useState, useCallback } from "react";
import { getFirebase } from "@/lib/firebase";
import Sidebar from "@/components/Sidebar";

const EMPTY_FORM = { name: "", keyword: "", replyMessage: "", active: true };

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing,   setEditing]   = useState(null);
  const [form,      setForm]      = useState(EMPTY_FORM);
  const [saving,    setSaving]    = useState(false);

  useEffect(() => {
    let unsub = () => {};
    getFirebase().then(({ db }) => {
      if (!db) return;
      import("firebase/firestore").then(({ collection, onSnapshot, query, orderBy }) => {
        const q = query(collection(db, "campaigns"), orderBy("createdAt", "desc"));
        unsub = onSnapshot(q, (snap) => {
          setCampaigns(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
          setLoading(false);
        });
      });
    });
    return () => unsub();
  }, []);

  function openCreate() { setEditing(null); setForm(EMPTY_FORM); setShowModal(true); }
  function openEdit(c)  {
    setEditing(c.id);
    setForm({ name: c.name||"", keyword: c.keyword||"", replyMessage: c.replyMessage||"", active: c.active??true });
    setShowModal(true);
  }

  async function saveCampaign(e) {
    e.preventDefault();
    if (!form.keyword.trim() || !form.replyMessage.trim()) return;
    setSaving(true);
    const { db } = await getFirebase();
    const { collection, addDoc, doc, updateDoc } = await import("firebase/firestore");
    try {
      if (editing) {
        await updateDoc(doc(db, "campaigns", editing), { ...form, updatedAt: new Date().toISOString() });
      } else {
        await addDoc(collection(db, "campaigns"), { ...form, totalDMs: 0, createdAt: new Date().toISOString(), lastTriggered: null });
      }
      setShowModal(false);
    } catch (err) { alert("Error: " + err.message); }
    setSaving(false);
  }

  async function toggleActive(camp) {
    const { db } = await getFirebase();
    const { doc, updateDoc } = await import("firebase/firestore");
    await updateDoc(doc(db, "campaigns", camp.id), { active: !camp.active });
  }

  async function deleteCampaign(id) {
    if (!confirm("Delete this campaign?")) return;
    const { db } = await getFirebase();
    const { doc, deleteDoc } = await import("firebase/firestore");
    await deleteDoc(doc(db, "campaigns", id));
  }

  return (
    <div className="app-shell">
      <Sidebar />
      <main className="page-content">
        <div className="page-header">
          <div>
            <h1 className="page-title">Campaigns</h1>
            <p className="page-sub">
              Set a keyword → anyone who comments it on your Reel gets an instant auto-DM with your link
            </p>
          </div>
          <button className="btn btn-primary" onClick={openCreate}>+ New Campaign</button>
        </div>

        {/* Tips */}
        <div className="card" style={{ marginBottom:24, background:"var(--accent-dim)", borderColor:"var(--border-active)" }}>
          <div style={{ display:"flex", gap:14, alignItems:"flex-start" }}>
            <div style={{ fontSize:24 }}>💡</div>
            <div>
              <div style={{ fontWeight:600, marginBottom:4 }}>Keyword Tips</div>
              <ul style={{ color:"var(--text-secondary)", fontSize:13, paddingLeft:16, lineHeight:1.8 }}>
                <li>Comma-separated keywords: <code style={{background:"rgba(255,255,255,0.08)",padding:"1px 6px",borderRadius:4}}>link, guide, dm me, send it</code></li>
                <li>Include your <strong>link directly in the reply message</strong> — Instagram DMs support plain text + URLs</li>
                <li>Keywords are <strong>case-insensitive</strong></li>
                <li>Works on <strong>Reel comments, photo comments, and story mentions</strong></li>
              </ul>
            </div>
          </div>
        </div>

        {loading ? (
          <div style={{ textAlign:"center", padding:"60px 0" }}><span className="spinner" /></div>
        ) : campaigns.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">🎯</div>
            <div className="empty-state-text">No campaigns yet. Create your first keyword rule!</div>
            <br />
            <button className="btn btn-primary" onClick={openCreate}>Create Campaign</button>
          </div>
        ) : (
          <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
            {campaigns.map((camp) => (
              <div key={camp.id} className="card" style={{ display:"flex", gap:16, alignItems:"flex-start" }}>
                <label className="toggle">
                  <input type="checkbox" checked={camp.active} onChange={() => toggleActive(camp)} />
                  <span className="toggle-slider" />
                </label>
                <div style={{ flex:1 }}>
                  <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:4 }}>
                    <span style={{ fontWeight:700 }}>{camp.name || "Untitled"}</span>
                    <span className={`badge ${camp.active ? "badge-green" : "badge-red"}`}>
                      {camp.active ? "Active" : "Paused"}
                    </span>
                    {camp.totalDMs > 0 && <span className="badge badge-purple">{camp.totalDMs} DMs sent</span>}
                  </div>
                  <div style={{ marginBottom:8 }}>
                    {camp.keyword?.split(",").map((k) => (
                      <span key={k} className="badge badge-purple" style={{ marginRight:4 }}>{k.trim()}</span>
                    ))}
                  </div>
                  <div style={{
                    background:"rgba(255,255,255,0.04)", borderRadius:"var(--radius-sm)",
                    padding:"8px 12px", fontSize:13, color:"var(--text-secondary)",
                    borderLeft:"2px solid var(--accent)", maxWidth:500
                  }}>
                    📨 &quot;{camp.replyMessage}&quot;
                  </div>
                  {camp.lastTriggered && (
                    <div style={{ fontSize:11, color:"var(--text-muted)", marginTop:6 }}>
                      Last triggered: {new Date(camp.lastTriggered).toLocaleString()}
                    </div>
                  )}
                </div>
                <div style={{ display:"flex", gap:8 }}>
                  <button className="btn btn-ghost btn-sm" onClick={() => openEdit(camp)}>Edit</button>
                  <button className="btn btn-danger btn-sm" onClick={() => deleteCampaign(camp.id)}>Delete</button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Modal */}
        {showModal && (
          <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setShowModal(false)}>
            <div className="modal">
              <div className="modal-header">
                <span className="modal-title">{editing ? "Edit Campaign" : "New Campaign"}</span>
                <button className="modal-close" onClick={() => setShowModal(false)}>✕</button>
              </div>
              <form onSubmit={saveCampaign}>
                <div className="form-group">
                  <label className="form-label">Campaign Name</label>
                  <input className="form-input" placeholder="e.g. Free Guide Promo"
                    value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">Trigger Keywords *</label>
                  <input className="form-input" placeholder="guide, link, send it, dm me"
                    value={form.keyword} onChange={(e) => setForm({ ...form, keyword: e.target.value })} required />
                  <div className="form-hint">Comma-separated. Anyone who comments any of these words gets your DM.</div>
                </div>
                <div className="form-group">
                  <label className="form-label">Auto-Reply Message *</label>
                  <textarea className="form-textarea" rows={4} required
                    placeholder={"Hey 👋 Here's your free guide!\n\nhttps://yourlink.com/guide\n\nLet me know if you have questions!"}
                    value={form.replyMessage} onChange={(e) => setForm({ ...form, replyMessage: e.target.value })} />
                  <div className="form-hint">Include your link directly — Instagram supports plain text + URLs in DMs.</div>
                </div>
                <div className="form-group">
                  <label className="toggle-wrap">
                    <label className="toggle">
                      <input type="checkbox" checked={form.active}
                        onChange={(e) => setForm({ ...form, active: e.target.checked })} />
                      <span className="toggle-slider" />
                    </label>
                    <span style={{ fontSize:13, color:"var(--text-secondary)" }}>Active immediately</span>
                  </label>
                </div>
                <div style={{ display:"flex", gap:8, justifyContent:"flex-end", marginTop:20 }}>
                  <button type="button" className="btn btn-ghost" onClick={() => setShowModal(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary" disabled={saving}>
                    {saving ? <span className="spinner" /> : editing ? "Save Changes" : "Create Campaign"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
