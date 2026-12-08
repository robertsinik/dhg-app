import { useState } from "react";
import { fmtDist, type Track } from "../lib/tracks";

export default function TrackCard({ track, onRename, onDelete, onClose }:
  { track: Track; onRename: (name: string) => Promise<void>; onDelete: () => Promise<void>; onClose: () => void }) {
  const [name, setName] = useState(track.name);
  const [busy, setBusy] = useState(false);
  const mins = track.ended_at ? Math.round((+new Date(track.ended_at) - +new Date(track.started_at)) / 60000) : null;
  async function run(fn: () => Promise<void>) { setBusy(true); try { await fn(); onClose(); } finally { setBusy(false); } }
  return (
    <div style={panel}>
      <button onClick={onClose} style={close}>✕</button>
      <div style={label}>Track</div>
      <input style={inp} value={name} onChange={(e) => setName(e.target.value)} />
      <div style={meta}>
        {new Date(track.started_at).toLocaleString()} · {fmtDist(track.length_m)} · {track.n_points} points{mins != null ? ` · ${mins} min` : ""}
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
        <button style={btn} disabled={busy || !name.trim() || name === track.name} onClick={() => run(() => onRename(name.trim()))}>Save</button>
        <button style={danger} disabled={busy} onClick={() => run(onDelete)}>Delete</button>
      </div>
    </div>
  );
}

const panel: React.CSSProperties = { position: "absolute", left: 0, right: 0, bottom: 0, zIndex: 4, background: "#fff",
  borderRadius: "16px 16px 0 0", padding: "16px 20px 28px", boxShadow: "0 -2px 12px rgba(0,0,0,.2)" };
const close: React.CSSProperties = { position: "absolute", top: 12, right: 16, border: 0, background: "#eee", borderRadius: 999, width: 32, height: 32, cursor: "pointer" };
const label: React.CSSProperties = { fontSize: 11, fontWeight: 700, letterSpacing: 1, opacity: 0.5, textTransform: "uppercase", marginBottom: 8 };
const inp: React.CSSProperties = { width: "100%", padding: "10px 12px", fontSize: 16, borderRadius: 8, border: "1px solid #ccc", marginBottom: 8, boxSizing: "border-box" };
const meta: React.CSSProperties = { opacity: 0.7, fontSize: 13 };
const btn: React.CSSProperties = { padding: "12px 20px", fontSize: 15, borderRadius: 10, border: 0, background: "#2d6a4f", color: "#fff", cursor: "pointer" };
const danger: React.CSSProperties = { ...btn, background: "#fff", color: "#b00", border: "1px solid #b00" };
