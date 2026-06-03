"use client";
import { useState, useEffect } from "react";
import { useAuth } from "@/components/AuthGuard";

const TRIGGER_TYPES = [
  { id:"comment",         icon:"💬", label:"Comment",        desc:"Trigger when someone comments on your post/reel" },
  { id:"dm",              icon:"✉️",  label:"DM",             desc:"Trigger when your account receives a direct message" },
  { id:"story_reply",     icon:"📖", label:"Story Reply",    desc:"Trigger when someone replies to your story" },
  { id:"persistent_menu", icon:"☰",  label:"Persistent Menu",desc:"Trigger when someone clicks the persistent menu" },
  { id:"ice_breaker",     icon:"❄️", label:"Ice Breaker",    desc:"Trigger when someone clicks on the ice breaker" },
  { id:"shared_media",    icon:"🔗", label:"Shared Media",   desc:"Trigger when someone shares your post/reel", badge:"25DM" },
];

/* ── Trigger Panel (4-step wizard) ───────────────────────────────────── */
export function TriggerPanel({ cfg, onChange, onClose }) {
  const [step, setStep] = useState(1);
  const [kwInput, setKwInput]     = useState("");
  const [rpInput, setRpInput]     = useState("");

  function set(key, val) { onChange({ ...cfg, [key]: val }); }

  function addKw() {
    const v = kwInput.trim();
    if (v && !cfg.keywords.includes(v)) { set("keywords", [...cfg.keywords, v]); setKwInput(""); }
  }
  function delKw(k) { set("keywords", cfg.keywords.filter(x => x !== k)); }

  function addReply() {
    const v = rpInput.trim();
    if (v) { set("commentReplies", [...cfg.commentReplies, v]); setRpInput(""); }
  }
  function delReply(i) { set("commentReplies", cfg.commentReplies.filter((_, j) => j !== i)); }

  const STEPS = ["Trigger Type","Keywords","Media","Comment Reply"];

  return (
    <div className="cfg-panel">
      {/* Header */}
      <div className="cfg-header">
        <div className="cfg-ig-dot">📸</div>
        <div>
          <div className="cfg-platform">INSTAGRAM</div>
          <div className="cfg-title">Instagram Trigger</div>
        </div>
        <button className="cfg-close" onClick={onClose}>✕</button>
      </div>

      {/* Step nav */}
      <div className="cfg-step-nav">
        <div className="cfg-step-title">Configure Trigger</div>
        <div className="cfg-step-subtitle">Step {step} of 4</div>
        <div className="cfg-step-pills">
          {STEPS.map((s, i) => (
            <button key={i} className={`cfg-pill ${step===i+1?"active":step>i+1?"done":""}`}
              onClick={() => setStep(i+1)}>
              <span className="cfg-pill-num">{step>i+1?"✓":i+1}</span>
              <span className="cfg-pill-label">{s}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Body */}
      <div className="cfg-body">

        {/* ─ Step 1 ─ */}
        {step === 1 && (
          <>
            <div className="cfg-section-label">Select trigger type</div>
            <div className="trigger-grid">
              {TRIGGER_TYPES.map(t => (
                <button key={t.id} className={`trig-card ${cfg.triggerType===t.id?"selected":""}`}
                  onClick={() => set("triggerType", t.id)}>
                  {t.badge && <span className="trig-badge">{t.badge}</span>}
                  <div className="trig-icon">{t.icon}</div>
                  <div className="trig-label">{t.label}</div>
                  <div className="trig-desc">{t.desc}</div>
                </button>
              ))}
            </div>
            <button className="cfg-next" onClick={() => setStep(2)}>Next: Keywords →</button>
          </>
        )}

        {/* ─ Step 2 ─ */}
        {step === 2 && (
          <>
            <div className="cfg-section-label">Trigger Keywords</div>
            <div className="cfg-hint">Define keywords that will trigger this automation</div>
            <div className="cfg-toggle-row">
              <div>
                <div className="cfg-toggle-title">Trigger for all messages</div>
                <div className="cfg-toggle-sub">Enable to trigger on all messages</div>
              </div>
              <label className="toggle">
                <input type="checkbox" checked={cfg.allMessages} onChange={e => set("allMessages", e.target.checked)}/>
                <span className="toggle-slider"/>
              </label>
            </div>
            {!cfg.allMessages && (
              <>
                <div className="kw-input-row">
                  <input className="form-input" placeholder="Add a new keyword"
                    value={kwInput} onChange={e => setKwInput(e.target.value)}
                    onKeyDown={e => e.key==="Enter" && addKw()}/>
                  <button className="btn btn-primary btn-sm" onClick={addKw}>+ Add</button>
                </div>
                <div className="kw-chips">
                  {cfg.keywords.map(k => (
                    <div key={k} className="kw-chip">
                      <span className="kw-hash">#</span>{k}
                      <button onClick={() => delKw(k)} className="kw-del">🗑</button>
                    </div>
                  ))}
                </div>
              </>
            )}
            <div className="cfg-nav-row">
              <button className="cfg-back" onClick={() => setStep(1)}>← Back</button>
              <button className="cfg-next" onClick={() => setStep(3)}>Next: Media →</button>
            </div>
          </>
        )}

        {/* ─ Step 3 ─ */}
        {step === 3 && (
          <>
            <div className="cfg-section-label">Media Selection</div>
            <div className="cfg-hint">Choose which posts/reels trigger this automation</div>
            <div className="media-options">
              {[
                { id:"all",      icon:"📱", label:"All Posts & Reels", desc:"Triggers on any post or reel" },
                { id:"specific", icon:"🎬", label:"Specific Reel",     desc:"Pick from your recent posts" },
                { id:"position", icon:"🔢", label:"By Position",       desc:"E.g. every 3rd image" },
              ].map(o => (
                <button key={o.id} className={`media-card ${cfg.mediaScope===o.id?"selected":""}`}
                  onClick={() => set("mediaScope", o.id)}>
                  <span className="media-card-icon">{o.icon}</span>
                  <div>
                    <div className="media-card-label">{o.label}</div>
                    <div className="media-card-desc">{o.desc}</div>
                  </div>
                </button>
              ))}
            </div>

            {/* ── Live Reel Picker ─────────────────────────── */}
            {cfg.mediaScope === "specific" && (
              <ReelPicker
                selectedId={cfg.mediaId}
                onSelect={(id, permalink) => {
                  onChange({ ...cfg, mediaId: id, mediaPermalink: permalink });
                }}
              />
            )}

            {cfg.mediaScope === "position" && (
              <div className="form-group" style={{marginTop:12}}>
                <label className="form-label">Position number</label>
                <input className="form-input" type="number" min={1} max={10}
                  value={cfg.mediaPosition} onChange={e => set("mediaPosition", +e.target.value)}/>
                <div className="form-hint">Triggers on every {cfg.mediaPosition}{cfg.mediaPosition===1?"st":cfg.mediaPosition===2?"nd":cfg.mediaPosition===3?"rd":"th"} post</div>
              </div>
            )}

            <div className="cfg-nav-row">
              <button className="cfg-back" onClick={() => setStep(2)}>← Back</button>
              <button className="cfg-next" onClick={() => setStep(4)}>Next: Comment Reply →</button>
            </div>
          </>
        )}

        {/* ─ Step 4 ─ */}
        {step === 4 && (
          <>
            <div className="cfg-section-label">Comment Reply Settings</div>
            <div className="cfg-hint">Configure automatic replies to comments on your posts</div>
            <div className="cfg-toggle-row">
              <div>
                <div className="cfg-toggle-title">Enable Comment Reply</div>
                <div className="cfg-toggle-sub">Enable to send automatic replies to comments</div>
              </div>
              <label className="toggle">
                <input type="checkbox" checked={cfg.commentReplyEnabled}
                  onChange={e => set("commentReplyEnabled", e.target.checked)}/>
                <span className="toggle-slider"/>
              </label>
            </div>
            {cfg.commentReplyEnabled && (
              <>
                <div className="cfg-row-between" style={{marginTop:12,marginBottom:8}}>
                  <div className="cfg-section-label" style={{marginBottom:0}}>Reply Messages</div>
                  <span className="cfg-hint" style={{fontSize:10}}>One is chosen at random</span>
                </div>
                <div className="reply-list">
                  {cfg.commentReplies.map((r, i) => (
                    <div key={i} className="reply-item">
                      <span className="reply-icon">💬</span>
                      <span className="reply-text">{r}</span>
                      <button className="reply-del" onClick={() => delReply(i)}>✕</button>
                    </div>
                  ))}
                </div>
                <div className="kw-input-row" style={{marginTop:8}}>
                  <input className="form-input" placeholder="Add a reply message…"
                    value={rpInput} onChange={e => setRpInput(e.target.value)}
                    onKeyDown={e => e.key==="Enter" && addReply()}/>
                  <button className="btn btn-primary btn-sm" onClick={addReply}>+ Add</button>
                </div>
              </>
            )}
            <div className="cfg-nav-row" style={{marginTop:20}}>
              <button className="cfg-back" onClick={() => setStep(3)}>← Back</button>
              <button className="cfg-next cfg-done" onClick={onClose}>✓ Done</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/* ── Message Node Panel ───────────────────────────────────────────────── */
export function MessagePanel({ cfg, onChange, onClose }) {
  function set(k, v) { onChange({ ...cfg, [k]: v }); }
  const hasButton = !!(cfg.linkLabel && cfg.linkUrl);

  return (
    <div className="cfg-panel">
      <div className="cfg-header">
        <span style={{fontSize:20}}>✉️</span>
        <div>
          <div className="cfg-platform">INSTAGRAM</div>
          <div className="cfg-title">Send Message</div>
        </div>
        <button className="cfg-close" onClick={onClose}>✕</button>
      </div>
      <div className="cfg-body">
        <div className="form-group">
          <label className="form-label">Message Text</label>
          <textarea className="form-textarea" rows={4} placeholder={"Hey 👋 Here's your link!"}
            value={cfg.message||""} onChange={e => set("message", e.target.value)}/>
          <div className="form-hint">
            {hasButton 
              ? "Acts as the card description / subtitle. Instagram limits this to 80 characters."
              : "Standard text message sent directly to the user."
            }
          </div>
        </div>

        <div className="cfg-section-label" style={{marginTop:16}}>Visual Card Settings (optional)</div>
        <div className="cfg-hint" style={{marginBottom:10}}>Used only if Action Button is active below.</div>

        <div className="form-group">
          <label className="form-label">Card Title</label>
          <input className="form-input" placeholder="e.g. Agentic AI-IHub IIT Roorkee"
            value={cfg.cardTitle||""} onChange={e => set("cardTitle", e.target.value)}/>
          <div className="form-hint">Bold header at the top of the card (Max 80 chars).</div>
        </div>

        <div className="form-group">
          <label className="form-label">Card Image URL</label>
          <input className="form-input" placeholder="https://example.com/image.jpg"
            value={cfg.cardImageUrl||""} onChange={e => set("cardImageUrl", e.target.value)}/>
          <div className="form-hint">URL of a public JPG/PNG image to display as card banner.</div>
        </div>

        <div className="cfg-section-label" style={{marginTop:16}}>Action Button</div>
        <div className="form-group">
          <label className="form-label">Button Label</label>
          <input className="form-input" placeholder="e.g. Apply here"
            value={cfg.linkLabel||""} onChange={e => set("linkLabel", e.target.value)}/>
          <div className="form-hint">Text shown on the button (Max 20 chars).</div>
        </div>
        <div className="form-group">
          <label className="form-label">Button URL</label>
          <input className="form-input" placeholder="https://yourlink.com"
            value={cfg.linkUrl||""} onChange={e => set("linkUrl", e.target.value)}/>
          <div className="form-hint">Web link opened when the user clicks the button.</div>
        </div>
        <button className="cfg-next cfg-done" style={{marginTop:8}} onClick={onClose}>✓ Save</button>
      </div>
    </div>
  );
}

/* ── Follow Request Panel ─────────────────────────────────────────────── */
export function FollowPanel({ cfg, onChange, onClose }) {
  function set(k, v) { onChange({ ...cfg, [k]: v }); }
  const lines = cfg.lines || ["✨ Before we go ahead","📸 Following this page = access to content I don't post anywhere else.","💡 Once you're in, let me know and we'll proceed."];

  return (
    <div className="cfg-panel">
      <div className="cfg-header">
        <span style={{fontSize:20}}>👥</span>
        <div>
          <div className="cfg-platform">INSTAGRAM</div>
          <div className="cfg-title">Follow Request</div>
        </div>
        <button className="cfg-close" onClick={onClose}>✕</button>
      </div>
      <div className="cfg-body">
        <div className="cfg-hint" style={{marginBottom:12}}>Message shown before the user follows your account</div>
        {lines.map((l, i) => (
          <div key={i} className="form-group">
            <input className="form-input" value={l}
              onChange={e => { const nl=[...lines]; nl[i]=e.target.value; set("lines", nl); }}/>
          </div>
        ))}
        <div className="form-group">
          <label className="form-label">Button Label</label>
          <input className="form-input" placeholder="I'm Following"
            value={cfg.btnLabel||"I'm Following"} onChange={e => set("btnLabel", e.target.value)}/>
        </div>
        <div className="cfg-section-label" style={{marginTop:16}}>Branch: After Follow</div>
        <div className="cfg-hint" style={{marginBottom:8}}>
          🟢 <strong>Followed</strong> &rarr; connect &ldquo;out-yes&rdquo; handle to a Send Message node with your link<br/>
          🔴 <strong>Not followed</strong> &rarr; connect &ldquo;out-no&rdquo; handle to a Like node
        </div>
        <button className="cfg-next cfg-done" style={{marginTop:8}} onClick={onClose}>✓ Save</button>
      </div>
    </div>
  );
}

/* ── Reel Picker ──────────────────────────────────────────────────────────── */
function ReelPicker({ selectedId, onSelect }) {
  const { user } = useAuth();
  const [media,   setMedia]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState("");

  useEffect(() => {
    if (!user) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    fetch(`/api/instagram/media?userId=${user.uid}`)
      .then(r => r.json())
      .then(d => {
        if (d.error) { setError(d.error); setMedia([]); }
        else         { setMedia(d.media || []); setError(""); }
      })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, [user]);

  if (loading) return (
    <div className="reel-picker-loading">
      <span className="spinner" style={{width:20,height:20,borderColor:"#e2e6ed",borderTopColor:"#7c3aed"}}/>
      <span>Loading your posts…</span>
    </div>
  );

  if (error) return (
    <div className="reel-picker-error">
      <span>⚠️</span>
      <div>
        <div style={{fontWeight:600,marginBottom:2}}>Couldn&apos;t load media</div>
        <div style={{fontSize:11,opacity:0.8}}>{error}</div>
      </div>
    </div>
  );

  if (!media.length) return (
    <div className="reel-picker-empty">No posts found on your Instagram account.</div>
  );

  return (
    <div style={{marginTop:12}}>
      <div className="cfg-section-label" style={{marginBottom:8}}>Your Recent Posts & Reels</div>
      <div className="reel-grid">
        {media.map(m => {
          const isSelected = selectedId === m.id;
          const isReel = m.media_type === "VIDEO";
          const thumb = m.thumbnail_url || m.media_url;
          return (
            <button
              key={m.id}
              className={`reel-card${isSelected ? " reel-selected" : ""}`}
              onClick={() => onSelect(m.id, m.permalink)}
              title={m.caption || m.permalink}
            >
              {thumb ? (
                <img src={thumb} alt={m.caption || "post"} className="reel-thumb"/>
              ) : (
                <div className="reel-thumb reel-thumb-placeholder">
                  {isReel ? "🎬" : "🖼️"}
                </div>
              )}
              {isReel && <div className="reel-badge-video">▶ Reel</div>}
              {isSelected && <div className="reel-selected-tick">✓</div>}
              {m.caption && (
                <div className="reel-caption">{m.caption.slice(0,55)}{m.caption.length>55?"…":""}</div>
              )}
            </button>
          );
        })}
      </div>
      {selectedId && (
        <div className="reel-selected-info">
          ✅ Selected media ID: <strong style={{fontFamily:"monospace",fontSize:11}}>{selectedId}</strong>
          <button className="reel-clear" onClick={() => onSelect("", "")}>✕ Clear</button>
        </div>
      )}
    </div>
  );
}
