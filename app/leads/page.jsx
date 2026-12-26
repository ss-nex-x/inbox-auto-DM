"use client";
export const dynamic = "force-dynamic";

import { useEffect, useState } from "react";
import { getFirebase } from "@/lib/firebase";
import Sidebar from "@/components/Sidebar";
import { useAuth } from "@/components/AuthGuard";

export default function LeadsPage() {
  const { user } = useAuth();
  const [leads,   setLeads]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter,  setFilter]  = useState("all");
  const [search,  setSearch]  = useState("");
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    if (!user) return;
    let unsub = () => {};
    getFirebase().then(({ db }) => {
      if (!db) return;
      import("firebase/firestore").then(({ collection, onSnapshot, query, orderBy, where }) => {
        const q = query(
          collection(db, "leads"),
          where("ownerId", "==", user.uid),
          orderBy("timestamp", "desc")
        );
        unsub = onSnapshot(q, (snap) => {
          setLeads(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
          setLoading(false);
        }, (err) => {
          console.error("Error fetching leads:", err);
          setLoadError(true);
          setLoading(false);
        });
      });
    });
    return () => unsub();
  }, [user]);

  async function deleteLead(id) {
    if (!confirm("Delete this lead? This can't be undone.")) return;
    const { db } = await getFirebase();
    const { doc, deleteDoc } = await import("firebase/firestore");
    await deleteDoc(doc(db, "leads", id));
  }

  const filtered = leads.filter((l) => {
    const matchFilter =
      filter === "all"    ? true :
      filter === "sent"   ? l.dmSent :
      filter === "failed" ? !l.dmSent : true;
    const matchSearch = search
      ? l.commentText?.toLowerCase().includes(search.toLowerCase()) ||
        l.campaign?.toLowerCase().includes(search.toLowerCase()) ||
        l.userId?.includes(search)
      : true;
    return matchFilter && matchSearch;
  });

  const sentCount   = leads.filter((l) => l.dmSent).length;
  const failedCount = leads.filter((l) => !l.dmSent).length;

  return (
    <div className="app-shell">
      <Sidebar />
      <main className="page-content">
        <div className="page-header">
          <div>
            <h1 className="page-title">Leads</h1>
            <p className="page-sub">People who commented one of your keywords, and whether their DM was sent.</p>
          </div>
          <div style={{ display:"flex", gap:8 }}>
            <span className="badge badge-green">✓ {sentCount} sent</span>
            {failedCount > 0 && <span className="badge badge-red">✗ {failedCount} failed</span>}
          </div>
        </div>

        <div style={{ display:"flex", gap:12, marginBottom:20, flexWrap:"wrap" }}>
          <input className="form-input" type="search" aria-label="Search leads" style={{ maxWidth:320 }}
            placeholder="Search leads"
            value={search} onChange={(e) => setSearch(e.target.value)} />
          <div style={{ display:"flex", gap:6 }}>
            {[["all","All"],["sent","DM Sent"],["failed","Failed"]].map(([val, label]) => (
              <button key={val}
                className={`btn ${filter === val ? "btn-primary" : "btn-ghost"} btn-sm`}
                onClick={() => setFilter(val)}>
                {label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div style={{ textAlign:"center", padding:"60px 0" }}><span className="spinner" /></div>
        ) : loadError ? (
          <div className="load-error" role="alert">Your leads could not be loaded. Check your connection and refresh the page.</div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">📭</div>
            <div className="empty-state-text">
              {search || filter !== "all"
                ? "No leads match your filter."
                : "No leads yet. Once someone comments a keyword, they'll appear here."}
            </div>
          </div>
        ) : (
          <div className="table-wrap table-stack">
            <table>
              <thead>
                <tr>
                  <th>#</th><th>User ID</th><th>Comment</th>
                  <th>Automation</th><th>DM</th><th>Time</th><th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((lead, idx) => (
                  <tr key={lead.id}>
                    <td className="cell-skip" style={{ color:"var(--text-muted)", fontSize:12 }}>{idx + 1}</td>
                    <td data-label="User ID">
                      <span style={{ fontSize:13, overflowWrap:"anywhere", background:"var(--bg-base)", padding:"2px 6px", borderRadius:4 }}>
                        {lead.userId || "—"}
                      </span>
                    </td>
                    <td className="cell-main" style={{ maxWidth:220 }}>
                      <span style={{ display:"block", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap", color:"var(--text-primary)" }}>
                        &quot;{lead.commentText || "—"}&quot;
                      </span>
                    </td>
                    <td data-label="Automation"><span className="badge badge-purple">{lead.campaign || "—"}</span></td>
                    <td data-label="DM">
                      {lead.dmSent
                        ? <span className="badge badge-green">✓ Sent</span>
                        : <span title={lead.error} className="badge badge-red">✗ Failed</span>}
                    </td>
                    <td data-label="Time" style={{ fontSize:13, color:"var(--text-muted)", whiteSpace:"nowrap" }}>
                      {lead.timestamp ? new Date(lead.timestamp).toLocaleString() : "—"}
                    </td>
                    <td className="cell-actions">
                      <button className="btn btn-danger btn-sm" onClick={() => deleteLead(lead.id)}>Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
