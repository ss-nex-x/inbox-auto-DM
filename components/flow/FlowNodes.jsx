"use client";
import { Handle, Position } from "@xyflow/react";
import { MediaThumb } from "./ReelPicker";

const IG_ICON = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
    <defs>
      <linearGradient id="ig" x1="0" y1="24" x2="24" y2="0">
        <stop offset="0%"   stopColor="#f09433"/>
        <stop offset="25%"  stopColor="#e6683c"/>
        <stop offset="50%"  stopColor="#dc2743"/>
        <stop offset="75%"  stopColor="#cc2366"/>
        <stop offset="100%" stopColor="#bc1888"/>
      </linearGradient>
    </defs>
    <rect width="24" height="24" rx="6" fill="url(#ig)"/>
    <circle cx="12" cy="12" r="4.5" stroke="white" strokeWidth="1.8" fill="none"/>
    <circle cx="17.5" cy="6.5" r="1" fill="white"/>
  </svg>
);

/* Shared handle styles — applied inline so they always override */
const H_BASE = {
  width: 16, height: 16, borderRadius: "50%",
  border: "2.5px solid #fff",
  cursor: "crosshair",
  zIndex: 10,
  transition: "transform 0.15s, box-shadow 0.15s",
};
const H = {
  purple: { ...H_BASE, background: "#7c3aed", boxShadow: "0 0 0 2px rgba(124,58,237,0.4)" },
  green:  { ...H_BASE, background: "#059669", boxShadow: "0 0 0 2px rgba(5,150,105,0.4)"  },
  pink:   { ...H_BASE, background: "#db2777", boxShadow: "0 0 0 2px rgba(219,39,119,0.4)" },
  red:    { ...H_BASE, background: "#dc2626", boxShadow: "0 0 0 2px rgba(220,38,38,0.4)"  },
};

/* ── Trigger Node ─────────────────────────────────────────────────────── */
export function TriggerNode({ data, selected, isConnectable }) {
  const ICONS  = { comment:"💬", dm:"✉️", story_reply:"📖", persistent_menu:"☰", ice_breaker:"❄️", shared_media:"🔗" };
  const LABELS = { comment:"Comment", dm:"DM", story_reply:"Story Reply", persistent_menu:"Persistent Menu", ice_breaker:"Ice Breaker", shared_media:"Shared Media" };
  const icon  = ICONS[data.triggerType]  || "💬";
  const label = LABELS[data.triggerType] || "Comment";

  return (
    <div className={`fn fn-trigger${selected ? " fn-selected" : ""}`}>
      <div className="fn-header">
        {IG_ICON}
        <span className="fn-title">When this happens</span>
      </div>
      {/* Body is the click target — NOT the wrapper */}
      <div className="fn-body" onClick={data.onOpen} style={{ cursor: "pointer" }}>
        <div className="fn-type-row">
          <span className="fn-type-icon">{icon}</span>
          <span className="fn-type-label">{label}</span>
        </div>
        {["persistent_menu", "ice_breaker"].includes(data.triggerType) ? null : data.allMessages ? (
          <div className="fn-desc">Any text</div>
        ) : data.keywords?.length > 0 ? (
          <div className="fn-chips">
            {data.keywords.map(k => <span key={k} className="fn-chip">#{k}</span>)}
          </div>
        ) : (
          <div className="fn-desc fn-hint">Tap to add keywords</div>
        )}
        {data.triggerType === "comment" && data.mediaScope === "specific" && (
          data.mediaId ? (
            <div className="fn-media">
              <MediaThumb key={data.mediaId} item={data.media} className="fn-media-thumb" />
              <span>{data.media?.caption || "One selected post"}</span>
            </div>
          ) : <div className="fn-desc fn-hint">No reel picked yet</div>
        )}
        {data.triggerType === "comment" && data.mediaScope === "position" && <div className="fn-desc">🔢 Every {data.mediaPosition}{data.mediaPosition===3?"rd":"th"} post</div>}
      </div>
      <Handle
        type="source"
        position={Position.Right}
        id="out"
        isConnectable={isConnectable}
        style={H.purple}
      />
    </div>
  );
}

/* ── Message Node ─────────────────────────────────────────────────────── */
export function MessageNode({ data, selected, isConnectable }) {
  return (
    <div className={`fn fn-message${selected ? " fn-selected" : ""}`}>
      <div className="fn-header">
        {IG_ICON}
        <span className="fn-title">Send Message</span>
        <button className="fn-del" aria-label="Delete step" onClick={e => { e.stopPropagation(); data.onDelete(); }}>✕</button>
      </div>
      <div className="fn-body" onClick={data.onOpen} style={{ cursor: "pointer" }}>
        {data.cardImageUrl && (
          <div className="fn-card-img-preview" style={{ 
            width: "100%", 
            height: 70, 
            borderRadius: 6, 
            overflow: "hidden", 
            marginBottom: 8, 
            border: "1px solid #e2e8f0" 
          }}>
            <img src={data.cardImageUrl} alt="Card Banner" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          </div>
        )}
        {data.cardTitle && (
          <div className="fn-card-title-preview" style={{ 
            fontWeight: "700", 
            fontSize: "13px", 
            color: "#1e293b", 
            marginBottom: 4,
            lineHeight: "18px"
          }}>
            {data.cardTitle}
          </div>
        )}
        {data.message
          ? <div className="fn-msg-preview" style={{ fontSize: "13px", color: "#64748b" }}>{data.message}</div>
          : <div className="fn-desc fn-hint">Tap to write the message</div>
        }
        {data.linkLabel && (
          <div className="fn-link-btn" style={{ marginTop: 8 }}>
            <span>🔗 {data.linkLabel}</span>
          </div>
        )}
      </div>
      <Handle type="target" position={Position.Left}  id="in"  isConnectable={isConnectable} style={{ ...H.green }} />
      <Handle type="source" position={Position.Right} id="out" isConnectable={isConnectable} style={{ ...H.green }} />
    </div>
  );
}

/* ── Follow Request Node ──────────────────────────────────────────────── */
export function FollowNode({ data, selected, isConnectable }) {
  const lines = data.lines || [
    "✨ Before we go ahead",
    "📸 Following this page = access to content I don't post anywhere else.",
    "💡 Once you're in, let me know and we'll proceed.",
  ];
  return (
    <div className={`fn fn-follow${selected ? " fn-selected" : ""}`}>
      <div className="fn-header">
        {IG_ICON}
        <span className="fn-title">Follow Request</span>
        <button className="fn-del" aria-label="Delete step" onClick={e => { e.stopPropagation(); data.onDelete(); }}>✕</button>
      </div>
      <div className="fn-body" onClick={data.onOpen} style={{ cursor: "pointer" }}>
        {lines.map((l, i) => <div key={i} className="fn-follow-line">{l}</div>)}
        <div className="fn-follow-btn" style={{ marginBottom: 6 }}>Follow us</div>
        <div className="fn-follow-btn">✓ {data.btnLabel || "I'm Following"}</div>
        {/* Branch labels */}
        <div style={{ display:"flex", justifyContent:"flex-end", gap:6, marginTop:8 }}>
          <span style={{ fontSize:12, color:"#059669", fontWeight:700 }}>✓ Yes →</span>
          <span style={{ fontSize:12, color:"#dc2626", fontWeight:700 }}>✗ No →</span>
        </div>
      </div>
      <Handle type="target" position={Position.Left}  id="in"      isConnectable={isConnectable} style={{ ...H.pink }} />
      <Handle type="source" position={Position.Right} id="out-yes" isConnectable={isConnectable} style={{ ...H.green, top: "62%" }} />
      <Handle type="source" position={Position.Right} id="out-no"  isConnectable={isConnectable} style={{ ...H.red, top: "80%" }} />
    </div>
  );
}

/* ── Like Node ────────────────────────────────────────────────────────── */
export function LikeNode({ data, selected, isConnectable }) {
  return (
    <div className={`fn fn-like${selected ? " fn-selected" : ""}`}>
      <div className="fn-header">
        <span style={{ fontSize: 18 }}>❤️</span>
        <span className="fn-title">Like Post</span>
        <button className="fn-del" aria-label="Delete step" onClick={e => { e.stopPropagation(); data.onDelete(); }}>✕</button>
      </div>
      <div className="fn-body" style={{ cursor: "default" }}>
        <div className="fn-desc">Auto-like the triggering post/comment</div>
      </div>
      <Handle type="target" position={Position.Left} id="in" isConnectable={isConnectable} style={{ ...H.red }} />
    </div>
  );
}
