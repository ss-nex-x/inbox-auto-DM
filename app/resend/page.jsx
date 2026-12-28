"use client";
export const dynamic = "force-dynamic";

import { useEffect, useRef, useState } from "react";
import { getFirebase } from "@/lib/firebase";
import Sidebar from "@/components/Sidebar";
import { useAuth } from "@/components/AuthGuard";
import { ReelField } from "@/components/flow/ReelPicker";
import { BATCH_SIZE, parseSheet, planResend } from "@/lib/resend";

// 10 people a minute is 600 an hour, which leaves room for live comment replies
const PAUSE_MS = 60_000;

export default function ResendPage() {
  const { user } = useAuth();
  const [campaigns, setCampaigns] = useState(null);
  const [campaignId, setCampaignId] = useState("");
  const [mediaId, setMediaId] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [mediaState, setMediaState] = useState({ media: [], status: "loading", error: "" });
  const [mediaTry, setMediaTry] = useState(0);
  const [sheetText, setSheetText] = useState("");
  const [plan, setPlan] = useState(null);
  const [includeMaybe, setIncludeMaybe] = useState(false);
  const [phase, setPhase] = useState("idle"); // idle | checking | sending | done
  const [loaded, setLoaded] = useState(0);
  const [results, setResults] = useState({});
  const [error, setError] = useState("");
  const stopRef = useRef(false);
  const wakeRef = useRef(null);

  const busy = phase === "checking" || phase === "sending";

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { db } = await getFirebase();
      if (!db) return setCampaigns([]);
      const { collection, getDocs, query, where } = await import("firebase/firestore");
      const snap = await getDocs(query(collection(db, "campaigns"), where("ownerId", "==", user.uid)));
      setCampaigns(snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(c =>
        c.active && (typeof c.trigger === "string" ? c.trigger : c.trigger?.type || "comment") === "comment"));
    })().catch(() => { setCampaigns([]); setError("Your automations could not be loaded. Refresh the page."); });
  }, [user]);

  useEffect(() => {
    if (!user) return;
    let live = true;
    fetch(`/api/instagram/media?userId=${user.uid}`)
      .then(r => r.json())
      .then(d => { if (d.error) throw new Error(d.error); return d.media || []; })
      .then(media => live && setMediaState({ media, status: "ready", error: "" }))
      .catch(e => live && setMediaState({ media: [], status: "error", error: e.message }));
    return () => { live = false; };
  }, [user, mediaTry]);

  // Leaving the page stops after the current batch
  useEffect(() => () => { stopRef.current = true; wakeRef.current?.(); }, []);

  useEffect(() => {
    if (phase !== "sending") return;
    const warn = (e) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [phase]);

  const library = {
    ...mediaState,
    reload: () => { setMediaState({ media: [], status: "loading", error: "" }); setMediaTry(n => n + 1); },
  };

  function resetPlan() { setPlan(null); setResults({}); setPhase("idle"); setError(""); }

  function chooseCampaign(id) {
    setCampaignId(id);
    const camp = campaigns.find(c => c.id === id);
    if (camp?.mediaId) setMediaId(camp.mediaId);
    resetPlan();
  }

  async function api(path, options = {}) {
    const res = await fetch(path, {
      ...options,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Something went wrong. Try again.");
    return data;
  }

  async function loadFile(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!/\.(csv|tsv|txt)$/i.test(file.name)) {
      setError("Save the sheet as CSV first, or copy the username column and paste it below.");
      return;
    }
    const text = await file.text();
    resetPlan();
    setSheetText(text);
  }

  async function check() {
    resetPlan();
    setPhase("checking");
    setLoaded(0);
    try {
      const sheet = parseSheet(sheetText);
      if (sheetText.trim() && !sheet.length) throw new Error("No usernames were found in that sheet.");
      const comments = [];
      let after = null;
      do {
        const q = new URLSearchParams({ mediaId, ...(after ? { after } : {}) });
        const page = await api(`/api/instagram/resend?${q}`);
        comments.push(...page.comments);
        setLoaded(comments.length);
        after = page.after;
      } while (after);

      const { db } = await getFirebase();
      const { collection, getDocs, query, where } = await import("firebase/firestore");
      const leads = await getDocs(query(collection(db, "leads"),
        where("ownerId", "==", user.uid), where("mediaId", "==", mediaId)));
      const sentIds = new Set(leads.docs.map(d => d.data()).filter(l => l.dmSent).map(l => l.userId));

      setPlan(planResend({ comments, sentIds, sheet, camp: campaigns.find(c => c.id === campaignId) }));
    } catch (err) {
      setError(err.message);
    }
    setPhase("idle");
  }

  const targets = plan ? [...plan.ready, ...(includeMaybe ? plan.maybe : [])] : [];
  const pending = targets.filter(p => !results[p.userId]);
  const done = Object.values(results);
  const sentCount = done.filter(r => r.sent).length;
  const failed = targets.filter(p => results[p.userId] && !results[p.userId].sent);
  const minutes = Math.max(1, Math.ceil(pending.length / BATCH_SIZE));

  async function send() {
    if (!confirm(`Send this automation's DM to ${pending.length} people? This can't be undone.`)) return;
    stopRef.current = false;
    setError("");
    setPhase("sending");
    const queue = [...pending];
    try {
      while (queue.length && !stopRef.current) {
        const batch = queue.splice(0, BATCH_SIZE);
        const { results: out, stop } = await api("/api/instagram/resend", {
          method: "POST",
          body: JSON.stringify({ campaignId, mediaId, people: batch }),
        });
        setResults(prev => ({ ...prev, ...Object.fromEntries(out.map(r => [r.userId, r])) }));
        if (stop === "limit") throw new Error("Instagram's sending limit was reached. Wait an hour, then check the list again to continue.");
        if (stop === "token") throw new Error("Instagram was disconnected. Connect the account again, then check the list again.");
        if (queue.length && !stopRef.current) {
          await new Promise(resolve => {
            const t = setTimeout(resolve, PAUSE_MS);
            wakeRef.current = () => { clearTimeout(t); resolve(); };
          });
        }
      }
    } catch (err) {
      // A lost connection can hide a batch that did go out, so make them check again
      setError(`${err.message} Check the list again before sending more.`);
      setPlan(null);
    }
    setPhase("done");
  }

  return (
    <div className="app-shell">
      <Sidebar />
      <main className="page-content">
        <div className="page-header">
          <div>
            <h1 className="page-title">Resend links</h1>
            <p className="page-sub">Send an automation&apos;s DM to people who commented on a reel but did not get it.</p>
          </div>
        </div>

        {error && <div className="load-error" role="alert" style={{ marginBottom: 16 }}>{error}</div>}

        <fieldset className="card" disabled={busy} style={{ maxWidth: 720, minWidth: 0 }}>
          <div className="form-group">
            <label className="form-label" htmlFor="resend-camp">Automation to send</label>
            <select id="resend-camp" className="form-select" value={campaignId} onChange={e => chooseCampaign(e.target.value)}>
              <option value="">{campaigns ? "Choose an automation" : "Loading…"}</option>
              {(campaigns || []).map(c => <option key={c.id} value={c.id}>{c.name || "Untitled"}</option>)}
            </select>
            <p className="form-hint">Only comment automations that are turned on are listed.</p>
          </div>

          <div className="form-group">
            <span className="form-label">Reel they commented on</span>
            <ReelField library={library} selectedId={mediaId} open={pickerOpen} onOpenChange={setPickerOpen}
              onSelect={m => { setMediaId(m.id); resetPlan(); }} />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="resend-sheet">Instagram usernames or user IDs</label>
            <textarea id="resend-sheet" className="form-textarea" rows={6} value={sheetText}
              placeholder={"priya_k\n@arun.dev\n17841400000000000"}
              onChange={e => { setSheetText(e.target.value); resetPlan(); }} />
            <p className="form-hint">
              Paste the column from Excel or Google Sheets, or upload a CSV. Usernames are safest, because Excel can change long IDs.
              Leave this empty to use everyone whose comment matches the automation.
            </p>
            <input type="file" accept=".csv,.tsv,.txt" aria-label="Upload a CSV" onChange={loadFile} style={{ marginTop: 10, maxWidth: "100%" }} />
          </div>

          <button type="button" className="btn btn-primary" disabled={!campaignId || !mediaId || busy} onClick={check}>
            {phase === "checking" ? `Checking… ${loaded} comments` : "Check who can get it"}
          </button>
        </fieldset>

        {plan && (
          <section className="card" style={{ maxWidth: 720, marginTop: 20 }} aria-live="polite">
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
              <span className="badge badge-green">{plan.ready.length} can get it</span>
              <span className="badge badge-orange">{plan.maybe.length} may fail</span>
              {plan.notFound.length > 0 && <span className="badge badge-red">{plan.notFound.length} not found</span>}
            </div>

            {plan.maybe.length > 0 && (
              <label style={{ display: "flex", gap: 10, alignItems: "flex-start", marginBottom: 14 }}>
                <input type="checkbox" checked={includeMaybe} disabled={busy} style={{ marginTop: 4 }}
                  onChange={e => setIncludeMaybe(e.target.checked)} />
                <span>
                  Also try the {plan.maybe.length} who may fail
                  <span className="form-hint" style={{ display: "block" }}>
                    They already got a DM, or commented over 7 days ago. Instagram delivers only if they messaged you in the last 24 hours.
                  </span>
                </span>
              </label>
            )}

            {plan.notFound.length > 0 && (
              <details style={{ marginBottom: 14 }}>
                <summary>Not found in this reel&apos;s comments</summary>
                <p className="form-hint" style={{ overflowWrap: "anywhere" }}>{plan.notFound.join(", ")}</p>
              </details>
            )}

            {phase === "sending" ? (
              <button type="button" className="btn btn-ghost" onClick={() => { stopRef.current = true; wakeRef.current?.(); }}>Stop sending</button>
            ) : pending.length > 0 && (
              <button type="button" className="btn btn-primary" onClick={send}>Send to {pending.length} people</button>
            )}
            {pending.length > 0 && (
              <p className="form-hint">About {minutes} min for {pending.length} people. Keep this page open until it finishes.</p>
            )}
          </section>
        )}

        {done.length > 0 && (
          <section className="card" style={{ maxWidth: 720, marginTop: 20 }}>
            <p role="status"><strong>{sentCount} sent</strong>, {done.length - sentCount} failed</p>
            {failed.length > 0 && (
              <ul style={{ margin: "12px 0 0", paddingLeft: 18, overflowWrap: "anywhere" }}>
                {failed.map(p => <li key={p.userId}>{p.username || p.userId}: {results[p.userId].error}</li>)}
              </ul>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
