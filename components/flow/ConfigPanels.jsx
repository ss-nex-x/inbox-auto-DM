"use client";
import { useState } from "react";
import { ReelField } from "./ReelPicker";
import { DEFAULT_FOLLOW_RETRY } from "@/lib/instagram";
import { DEFAULT_COMMENT_REPLIES } from "@/lib/commentReplies";

const TRIGGER_TYPES = [
  { id:"comment",         icon:"💬", label:"Comment",        desc:"Trigger when someone comments on your post/reel" },
  { id:"dm",              icon:"✉️",  label:"DM",             desc:"Trigger when your account receives a direct message" },
  { id:"story_reply",     icon:"📖", label:"Story Reply",    desc:"Trigger when someone replies to your story" },
  { id:"persistent_menu", icon:"☰",  label:"Persistent Menu",desc:"Trigger when someone clicks the persistent menu" },
  { id:"ice_breaker",     icon:"❄️", label:"Ice Breaker",    desc:"Trigger when someone clicks on the ice breaker" },
  { id:"shared_media",    icon:"🔗", label:"Shared Media",   desc:"Trigger when someone shares your post/reel", badge:"25DM" },
];

/* ── Trigger Panel (4-step wizard) ───────────────────────────────────── */
export function TriggerPanel({ cfg, onChange, onClose, library }) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [step, setStep] = useState(1);
  const [kwInput, setKwInput]     = useState("");
  const [rpInput, setRpInput]     = useState("");

  function set(key, val) { onChange({ ...cfg, [key]: val }); }

  // Accepts "link, price" in one go; matching ignores case, so duplicates do too.
  function addKw() {
    const next = [...cfg.keywords];
    for (const v of kwInput.split(",").map(s => s.trim()).filter(Boolean)) {
      if (!next.some(k => k.toLowerCase() === v.toLowerCase())) next.push(v);
    }
    if (next.length !== cfg.keywords.length) set("keywords", next);
    setKwInput("");
  }
  function delKw(k) { set("keywords", cfg.keywords.filter(x => x !== k)); }

  function addReply() {
    const v = rpInput.trim();
    if (v) { set("commentReplies", [...cfg.commentReplies, v]); setRpInput(""); }
  }
  const missingDefaults = DEFAULT_COMMENT_REPLIES.filter(r => !cfg.commentReplies.includes(r));
  function delReply(i) { set("commentReplies", cfg.commentReplies.filter((_, j) => j !== i)); }

  // Only ask what applies: menu and ice-breaker taps have no text to match,
  // and picking a post or replying publicly only makes sense for comments.
  const STEPS =
    cfg.triggerType === "comment" ? ["Starts from", "Keywords", "Reel or post", "Public reply"] :
    ["persistent_menu", "ice_breaker"].includes(cfg.triggerType) ? ["Starts from"] :
    ["Starts from", "Keywords"];

  // Typed text that was never "added" would be lost on the way out, so keep it.
  function goTo(n) { if (step === 2) addKw(); if (step === 4) addReply(); setStep(n); }
  function finish() { if (step === 2) addKw(); if (step === 4) addReply(); onClose(); }
  function nav() {
    const last = step >= STEPS.length;
    return (
      <div className="cfg-nav-row">
        {step > 1 && <button className="cfg-back" onClick={() => goTo(step - 1)}>Back</button>}
        <button className={`cfg-next ${last ? "cfg-done" : ""}`} onClick={() => last ? finish() : goTo(step + 1)}>
          {last ? "Done" : `Next: ${STEPS[step]}`}
        </button>
      </div>
    );
  }

  return (
    <div className="cfg-panel">
      {/* Header */}
      <div className="cfg-header">
        <div>
          <div className="cfg-title">When this happens</div>
        </div>
        <button className="cfg-close" aria-label="Close" onClick={finish}>✕</button>
      </div>

      {/* Step nav */}
      <div className="cfg-step-nav">
        <div className="cfg-step-pills">
          {STEPS.map((s, i) => (
            <button key={i} className={`cfg-pill ${step===i+1?"active":step>i+1?"done":""}`}
              aria-current={step===i+1?"step":undefined} onClick={() => goTo(i+1)}>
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
            <div className="cfg-section-label">What starts this automation?</div>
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
            {nav()}
          </>
        )}

        {/* ─ Step 2 ─ */}
        {step === 2 && (
          <>
            <div className="cfg-section-label">Which words should it look for?</div>
            <div className="cfg-hint">Any one of these words is enough. Capital or small letters both work.</div>
            <div className="cfg-toggle-row">
              <div>
                <div className="cfg-toggle-title">Reply to everyone</div>
                <div className="cfg-toggle-sub">Skip keywords and reply every time</div>
              </div>
              <label className="toggle">
                <input type="checkbox" checked={cfg.allMessages} onChange={e => set("allMessages", e.target.checked)}/>
                <span className="toggle-slider"/>
              </label>
            </div>
            {!cfg.allMessages && (
              <>
                <div className="kw-input-row">
                  <input className="form-input" placeholder="e.g. link, price" aria-label="Keyword"
                    value={kwInput} onChange={e => setKwInput(e.target.value)}
                    onKeyDown={e => e.key==="Enter" && addKw()}/>
                  <button className="btn btn-primary btn-sm" onClick={addKw}>+ Add</button>
                </div>
                <div className="kw-chips">
                  {cfg.keywords.map(k => (
                    <div key={k} className="kw-chip">
                      <span className="kw-hash">#</span>{k}
                      <button onClick={() => delKw(k)} aria-label={`Remove ${k}`} className="kw-del">✕</button>
                    </div>
                  ))}
                </div>
              </>
            )}
            {nav()}
          </>
        )}

        {/* ─ Step 3 ─ */}
        {step === 3 && (
          <>
            <div className="cfg-section-label">Which reel or post?</div>
            <div className="media-options">
              {[
                { id:"all",      icon:"📱", label:"All reels and posts", desc:"A comment on any of them" },
                { id:"specific", icon:"🎬", label:"One reel or post", desc:"You pick which one" },
                { id:"position", icon:"🔢", label:"By position", desc:"For example, every 3rd post" },
              ].map(o => (
                <button key={o.id} className={`media-card ${cfg.mediaScope===o.id?"selected":""}`}
                  aria-pressed={cfg.mediaScope===o.id}
                  onClick={() => { set("mediaScope", o.id); if (o.id === "specific" && !cfg.mediaId) setPickerOpen(true); }}>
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
              <ReelField library={library} selectedId={cfg.mediaId}
                open={pickerOpen} onOpenChange={setPickerOpen}
                onSelect={m => onChange({ ...cfg, mediaId: m.id, mediaPermalink: m.permalink })}/>
            )}

            {cfg.mediaScope === "position" && (
              <div className="form-group" style={{marginTop:12}}>
                <label className="form-label">Position number</label>
                <input className="form-input" type="number" min={1} max={10}
                  value={cfg.mediaPosition} onChange={e => set("mediaPosition", +e.target.value)}/>
                <div className="form-hint">Triggers on every {cfg.mediaPosition}{cfg.mediaPosition===1?"st":cfg.mediaPosition===2?"nd":cfg.mediaPosition===3?"rd":"th"} post</div>
              </div>
            )}

            {nav()}
          </>
        )}

        {/* ─ Step 4 ─ */}
        {step === 4 && (
          <>
            <div className="cfg-section-label">Reply under the comment too?</div>
            <div className="cfg-hint">A short public reply, posted once the DM is sent.</div>
            <div className="cfg-toggle-row">
              <div>
                <div className="cfg-toggle-title">Public reply</div>
                <div className="cfg-toggle-sub">Post a reply under their comment</div>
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
                  <div className="cfg-section-label" style={{marginBottom:0}}>Replies</div>
                  <span className="cfg-hint" style={{fontSize:10}}>One is chosen at random</span>
                </div>
                <div className="reply-list">
                  {cfg.commentReplies.map((r, i) => (
                    <div key={i} className="reply-item">
                      <span className="reply-icon">💬</span>
                      <span className="reply-text">{r}</span>
                      <button aria-label="Remove reply" className="reply-del" onClick={() => delReply(i)}>✕</button>
                    </div>
                  ))}
                </div>
                <div className="kw-input-row" style={{marginTop:8}}>
                  <input className="form-input" placeholder="Add a reply message…"
                    value={rpInput} onChange={e => setRpInput(e.target.value)}
                    onKeyDown={e => e.key==="Enter" && addReply()}/>
                  <button className="btn btn-primary btn-sm" onClick={addReply}>+ Add</button>
                </div>
                {missingDefaults.length > 0 && (
                  <button className="btn btn-secondary btn-sm" style={{marginTop:10}}
                    onClick={() => set("commentReplies", [...cfg.commentReplies, ...missingDefaults])}>
                    Add ready-made Tanglish replies
                  </button>
                )}
              </>
            )}
            {nav()}
          </>
        )}
      </div>
    </div>
  );
}

function Count({ value, max, note }) {
  const n = (value || "").length;
  return <div className={`form-hint ${n > max ? "cfg-warn" : ""}`}>{note ? `${note} ` : ""}{n}/{max}</div>;
}

/* Adds {name}, which becomes the person's name when the message is sent */
function AddName({ value, inputId, onInsert }) {
  function insert() {
    const el = document.getElementById(inputId);
    const text = value || "";
    const at = el?.selectionStart ?? text.length;
    const end = el?.selectionEnd ?? at;
    onInsert(`${text.slice(0, at)}{name}${text.slice(end)}`);
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(at + 6, at + 6); });
  }
  return (
    <div style={{marginTop:8}}>
      <button type="button" className="btn btn-secondary btn-sm" onClick={insert}>+ Add their name</button>
      {/\{name\}/i.test(value || "") && (
        <div className="form-hint">{"{name}"} becomes their name, like Priya. For a first comment, Instagram may only give us their username.</div>
      )}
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
          <div className="cfg-title">Send Message</div>
        </div>
        <button className="cfg-close" aria-label="Close" onClick={onClose}>✕</button>
      </div>
      <div className="cfg-body">
        <div className="form-group">
          <label className="form-label" htmlFor="msg-text">Message</label>
          <textarea id="msg-text" className="form-textarea" rows={5} placeholder={"Hey 👋 Here's your link!"}
            value={cfg.message||""} onChange={e => set("message", e.target.value)}/>
          <AddName value={cfg.message} inputId="msg-text" onInsert={v => set("message", v)}/>
          {hasButton && <Count value={cfg.message} max={80} note="With a button, Instagram shows only the first 80 characters."/>}
        </div>

        <div className="cfg-section-label" style={{marginTop:20}}>Link button (optional)</div>
        <div className="form-group">
          <label className="form-label" htmlFor="msg-label">Button text</label>
          <input id="msg-label" className="form-input" placeholder="e.g. Apply here" maxLength={20}
            value={cfg.linkLabel||""} onChange={e => set("linkLabel", e.target.value)}/>
          <Count value={cfg.linkLabel} max={20}/>
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="msg-url">Link</label>
          <input id="msg-url" className="form-input" type="url" inputMode="url" placeholder="https://yourlink.com"
            value={cfg.linkUrl||""} onChange={e => set("linkUrl", e.target.value)}/>
          {!hasButton && (cfg.linkLabel || cfg.linkUrl) && (
            <div className="form-hint cfg-warn">Add both the button text and the link, or the button won&apos;t be sent.</div>
          )}
        </div>

        {(hasButton || cfg.cardTitle || cfg.cardImageUrl) && (
          <>
            <div className="cfg-section-label" style={{marginTop:20}}>Card above the button</div>
            <div className="form-group">
              <label className="form-label" htmlFor="msg-title">Title</label>
              <input id="msg-title" className="form-input" placeholder="Here is your link!"
                value={cfg.cardTitle||""} onChange={e => set("cardTitle", e.target.value)}/>
              <Count value={cfg.cardTitle} max={80}/>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="msg-img">Image link (optional)</label>
              <input id="msg-img" className="form-input" type="url" inputMode="url" placeholder="https://example.com/image.jpg"
                value={cfg.cardImageUrl||""} onChange={e => set("cardImageUrl", e.target.value)}/>
              <div className="form-hint">A public JPG or PNG.</div>
            </div>
          </>
        )}
        <div className="cfg-nav-row"><button className="cfg-next cfg-done" onClick={onClose}>Done</button></div>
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
          <div className="cfg-title">Follow Request</div>
        </div>
        <button className="cfg-close" aria-label="Close" onClick={onClose}>✕</button>
      </div>
      <div className="cfg-body">
        <div className="form-group">
          <label className="form-label" htmlFor="follow-text">Message asking them to follow</label>
          <textarea id="follow-text" className="form-textarea" rows={6} value={lines.join("\n")}
            onChange={e => set("lines", e.target.value.split("\n"))}/>
          <AddName value={lines.join("\n")} inputId="follow-text" onInsert={v => set("lines", v.split("\n"))}/>
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="follow-btn">Confirm button text</label>
          <input id="follow-btn" className="form-input" placeholder="I'm Following" maxLength={20}
            value={cfg.btnLabel ?? "I'm Following"} onChange={e => set("btnLabel", e.target.value)}/>
          <div className="form-hint">A &quot;Follow us&quot; button that opens your profile is added above it.</div>
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="follow-retry">Message if they haven&apos;t followed yet</label>
          <textarea id="follow-retry" className="form-textarea" rows={4}
            value={cfg.retryText ?? DEFAULT_FOLLOW_RETRY} onChange={e => set("retryText", e.target.value)}/>
          <div className="form-hint">Sent with both buttons again. Not used if you connect the red dot.</div>
        </div>
        <div className="cfg-section-label" style={{marginTop:16}}>What happens next</div>
        <div className="cfg-hint" style={{marginBottom:8}}>
          When they tap the button, we check if they follow you.
          Drag from the <strong>green dot (Yes)</strong> to the message followers should get,
          and from the <strong>red dot (No)</strong> to the message for everyone else. With no red path, we ask them to follow again.
        </div>
        <div className="cfg-nav-row"><button className="cfg-next cfg-done" onClick={onClose}>Done</button></div>
      </div>
    </div>
  );
}

