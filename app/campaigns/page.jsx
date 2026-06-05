"use client";
export const dynamic = "force-dynamic";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getFirebase } from "@/lib/firebase";
import Sidebar from "@/components/Sidebar";

import { useAuth } from "@/components/AuthGuard";
import { CAMPAIGN_TEMPLATES } from "@/lib/templates";

const TRIGGER_LABELS = {
  comment:         { label:"Comment",        color:"#8352fd", bg:"rgba(131,82,253,0.15)"  },
  dm:              { label:"DM",             color:"#22d3a5", bg:"rgba(34,211,165,0.12)"  },
  story_reply:     { label:"Story Reply",    color:"#f471b5", bg:"rgba(244,113,181,0.12)" },
  persistent_menu: { label:"Persistent Menu",color:"#fb923c", bg:"rgba(251,146,60,0.12)"  },
  ice_breaker:     { label:"Ice Breaker",    color:"#60a5fa", bg:"rgba(96,165,250,0.12)"  },
  shared_media:    { label:"Shared Media",   color:"#a78bfa", bg:"rgba(167,139,250,0.12)" },
};

export default function CampaignsPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [campaigns, setCampaigns] = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [showModal, setShowModal] = useState(false);

  useEffect(() => {
    if (!user) return;
    let unsub = () => {};
    getFirebase().then(({ db }) => {
      if (!db) return;
      import("firebase/firestore").then(({ collection, onSnapshot, query, where, orderBy }) => {
        const q = query(
          collection(db, "campaigns"),
          where("ownerId", "==", user.uid),
          orderBy("createdAt", "desc")
        );
        unsub = onSnapshot(q, (snap) => {
          setCampaigns(snap.docs.map(d => ({ id: d.id, ...d.data() })));
          setLoading(false);
        });
      });
    });
    return () => unsub();
  }, [user]);

  async function toggleActive(camp, e) {
    e.stopPropagation();
    const { db } = await getFirebase();
    const { doc, updateDoc } = await import("firebase/firestore");
    await updateDoc(doc(db, "campaigns", camp.id), { active: !camp.active });
  }

  async function deleteCampaign(id, e) {
    e.stopPropagation();
    if (!confirm("Delete this automation?")) return;
    const { db } = await getFirebase();
    const { doc, deleteDoc } = await import("firebase/firestore");
    await deleteDoc(doc(db, "campaigns", id));
  }

  return (
    <div className="app-shell">
      <Sidebar />
      <main className="page-content">
        {/* Header */}
        <div className="page-header">
          <div>
            <h1 className="page-title">Your Automations</h1>
            <p className="page-sub">Manage and monitor your Instagram automations</p>
          </div>
          <button className="btn btn-primary" onClick={() => setShowModal(true)}>
            + Create Automation
          </button>
        </div>

        {/* Table */}
        {loading ? (
          <div style={{ textAlign:"center", padding:"60px 0" }}><span className="spinner" /></div>
        ) : campaigns.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">⚡</div>
            <div className="empty-state-text">No automations yet — create your first one!</div>
            <br />
            <button className="btn btn-primary" onClick={() => setShowModal(true)}>
              + Create Automation
            </button>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>AUTOMATION NAME</th>
                  <th>TRIGGER</th>
                  <th>STATUS</th>
                  <th>LAST UPDATED</th>
                  <th>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {campaigns.map(camp => {
                  const trig = TRIGGER_LABELS[camp.trigger] || TRIGGER_LABELS.comment;
                  const updated = camp.updatedAt || camp.createdAt;
                  return (
                    <tr key={camp.id} style={{ cursor:"pointer" }}
                      onClick={() => router.push(`/campaigns/${camp.id}`)}>
                      <td style={{ color:"var(--text-primary)", fontWeight:600 }}>
                        {camp.name || "Untitled"}
                      </td>
                      <td>
                        <span style={{
                          display:"inline-flex", alignItems:"center", gap:5,
                          padding:"3px 10px", borderRadius:99, fontSize:11, fontWeight:700,
                          background: trig.bg, color: trig.color,
                          border: `1px solid ${trig.color}44`,
                        }}>
                          {trig.label}
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${camp.active ? "badge-green" : "badge-red"}`}>
                          {camp.active ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td style={{ fontSize:12 }}>
                        {updated ? new Date(updated).toLocaleString("en-IN", { dateStyle:"medium", timeStyle:"short" }) : "—"}
                      </td>
                      <td onClick={e => e.stopPropagation()}>
                        <div style={{ display:"flex", gap:6, alignItems:"center" }}>
                          <label className="toggle" title={camp.active ? "Pause" : "Activate"}>
                            <input type="checkbox" checked={camp.active ?? false}
                              onChange={e => toggleActive(camp, e)} />
                            <span className="toggle-slider" />
                          </label>
                          <button className="btn btn-ghost btn-sm"
                            onClick={() => router.push(`/campaigns/${camp.id}`)}>Edit</button>
                          <button className="btn btn-danger btn-sm"
                            onClick={e => deleteCampaign(camp.id, e)}>Delete</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </main>

      {/* Template Gallery Modal */}
      {showModal && (
        <div className="tpl-modal-overlay" onClick={() => setShowModal(false)}>
          <div className="tpl-modal-content" onClick={e => e.stopPropagation()}>
            <div className="tpl-modal-header">
              <div className="tpl-modal-title-wrap">
                <h2 className="tpl-modal-title">⚡ Select a Campaign Template</h2>
                <p className="tpl-modal-sub">Choose a preset structure to start quickly or build from scratch</p>
              </div>
              <button className="tpl-modal-close" onClick={() => setShowModal(false)}>✕</button>
            </div>
            <div className="tpl-modal-body">
              <div className="tpl-grid">
                {/* Blank Template Card */}
                <div 
                  className="tpl-card" 
                  onClick={() => {
                    setShowModal(false);
                    router.push("/campaigns/new");
                  }}
                >
                  <div className="tpl-card-top">
                    <div className="tpl-card-icon" style={{ background: "rgba(107,114,128,0.12)", color: "#4b5563", borderColor: "#4b5563" }}>
                      ⚡
                    </div>
                    <div className="tpl-card-name">Blank Automation</div>
                  </div>
                  <p className="tpl-card-desc">
                    Start from scratch and design your own custom automation flow.
                  </p>
                  <div className="tpl-card-footer">
                    <span className="tpl-badge" style={{ background: "rgba(107,114,128,0.12)", color: "#4b5563", border: "1px solid #4b5563" }}>
                      custom
                    </span>
                  </div>
                </div>

                {/* Predefined Templates */}
                {CAMPAIGN_TEMPLATES.map(tpl => (
                  <div 
                    key={tpl.id}
                    className="tpl-card"
                    onClick={() => {
                      setShowModal(false);
                      router.push(`/campaigns/new?template=${tpl.id}`);
                    }}
                  >
                    <div className="tpl-card-top">
                      <div className="tpl-card-icon" style={{ background: tpl.bg, color: tpl.color, borderColor: tpl.color }}>
                        {tpl.icon}
                      </div>
                      <div className="tpl-card-name">{tpl.name}</div>
                    </div>
                    <p className="tpl-card-desc">{tpl.description}</p>
                    <div className="tpl-card-footer">
                      <span className="tpl-badge" style={{ background: tpl.bg, color: tpl.color, border: `1px solid ${tpl.color}` }}>
                        {tpl.trigger.triggerType}
                      </span>
                      {tpl.trigger.keywords?.length > 0 && (
                        <div className="tpl-keyword-list">
                          {tpl.trigger.keywords.slice(0, 3).map(kw => (
                            <span key={kw} className="tpl-keyword">{kw}</span>
                          ))}
                          {tpl.trigger.keywords.length > 3 && (
                            <span className="tpl-keyword">+{tpl.trigger.keywords.length - 3}</span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

