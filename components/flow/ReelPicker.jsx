"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FiAlertCircle, FiCheck, FiFilm, FiHeart, FiImage, FiMessageCircle, FiSearch, FiX } from "react-icons/fi";

const isVideo = (m) => m.media_type === "VIDEO";
// A video's media_url is an .mp4, so it can't stand in for a missing thumbnail.
const thumbOf = (m) => m.thumbnail_url || (isVideo(m) ? "" : m.media_url) || "";

export function MediaThumb({ item, className = "" }) {
  const [failed, setFailed] = useState(false);
  const src = item ? thumbOf(item) : "";
  return (
    <span className={`media-thumb ${className}`}>
      {src && !failed
        ? <img src={src} alt="" loading="lazy" onError={() => setFailed(true)} />
        : item && !isVideo(item) ? <FiImage size={24} /> : <FiFilm size={24} />}
    </span>
  );
}

/* Panel summary: shows the chosen post large, and opens the full-size picker */
export function ReelField({ library, selectedId, onSelect, open, onOpenChange }) {
  const { media, status } = library;
  const selected = media.find((m) => m.id === selectedId);

  return (
    <div className="reel-field">
      {selectedId ? (
        <div className="reel-chosen">
          <MediaThumb key={selectedId} item={selected} className="reel-chosen-thumb" />
          <div className="reel-chosen-info">
            <div className="reel-chosen-title">{selected ? (isVideo(selected) ? "Selected reel" : "Selected post") : "Post selected"}</div>
            <div className="reel-chosen-caption">
              {selected ? selected.caption || "No caption"
                : status === "loading" ? "Loading preview…"
                : "Preview not available. It may be older than your latest posts."}
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onOpenChange(true)}>Change</button>
          </div>
        </div>
      ) : (
        <button type="button" className="reel-choose" onClick={() => onOpenChange(true)}>
          <FiFilm size={26} />
          <strong>Choose a reel or post</strong>
          <span>Only comments on that one will start this automation.</span>
        </button>
      )}
      {open && (
        <ReelDialog library={library} selectedId={selectedId}
          onClose={() => onOpenChange(false)}
          onSelect={(m) => { onSelect(m); onOpenChange(false); }} />
      )}
    </div>
  );
}

function ReelDialog({ library, selectedId, onSelect, onClose }) {
  const { media, status, error, reload } = library;
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("all");
  const ref = useRef(null);

  // Native modal dialog: gives us focus trapping, Escape and the backdrop.
  useEffect(() => {
    const el = ref.current;
    if (el && !el.open) el.showModal();
  }, []);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return media.filter((m) =>
      (kind === "all" || (kind === "reels") === isVideo(m)) &&
      (!q || (m.caption || "").toLowerCase().includes(q)));
  }, [media, query, kind]);

  return createPortal(
    <dialog ref={ref} className="reel-dialog" aria-labelledby="reel-dialog-title"
      onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="reel-dialog-inner">
        <header className="reel-dialog-head">
          <div className="reel-dialog-titlebar">
            <h2 id="reel-dialog-title">Choose a reel or post</h2>
            <button type="button" className="reel-dialog-close" aria-label="Close" onClick={onClose}><FiX size={20} /></button>
          </div>
          {status === "ready" && media.length > 0 && (
            <div className="reel-dialog-tools">
              <label className="reel-search">
                <FiSearch size={16} />
                <input className="form-input" type="search" placeholder="Search captions" aria-label="Search captions"
                  value={query} onChange={(e) => setQuery(e.target.value)} />
              </label>
              <div className="reel-kinds">
                {[["all", "All"], ["reels", "Reels"], ["posts", "Posts"]].map(([id, label]) => (
                  <button key={id} type="button" aria-pressed={kind === id}
                    className={`btn btn-sm ${kind === id ? "btn-primary" : "btn-ghost"}`} onClick={() => setKind(id)}>{label}</button>
                ))}
              </div>
            </div>
          )}
        </header>

        <div className="reel-dialog-body">
          {status === "loading" && (
            <div className="reel-tiles" aria-label="Loading your posts">
              {Array.from({ length: 8 }, (_, i) => <span key={i} className="media-thumb reel-skeleton" />)}
            </div>
          )}
          {status === "error" && (
            <div className="reel-message" role="alert">
              <FiAlertCircle size={28} />
              <strong>Your posts could not be loaded</strong>
              <span>{error}</span>
              <button type="button" className="btn btn-primary" onClick={reload}>Try again</button>
            </div>
          )}
          {status === "ready" && shown.length === 0 && (
            <div className="reel-message">
              <strong>{media.length ? "No posts match" : "No posts on this account yet"}</strong>
              <span>{media.length ? "Try another word, or switch to All." : "Post a reel on Instagram, then come back and pick it here."}</span>
            </div>
          )}
          {status === "ready" && shown.length > 0 && (
            <div className="reel-tiles">
              {shown.map((m) => {
                const on = m.id === selectedId;
                return (
                  <button key={m.id} type="button" className={`reel-tile${on ? " on" : ""}`} aria-pressed={on} onClick={() => onSelect(m)}>
                    <span className="reel-tile-media">
                      <MediaThumb item={m} />
                      <span className="reel-kind">{isVideo(m) ? "Reel" : "Post"}</span>
                      {on && <span className="reel-tick"><FiCheck size={18} /></span>}
                    </span>
                    <span className="reel-tile-caption">{m.caption || "No caption"}</span>
                    <span className="reel-tile-stats">
                      {m.like_count != null && <span><FiHeart size={13} aria-label="Likes" /> {m.like_count}</span>}
                      {m.comments_count != null && <span><FiMessageCircle size={13} aria-label="Comments" /> {m.comments_count}</span>}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </dialog>,
    document.body
  );
}
