import { useState } from "react";
import { ICONS, type Waypoint } from "../lib/waypoints";

type Draft = Omit<Waypoint, "waypoint_id"> & { waypoint_id?: number };

export default function WaypointForm({ initial, onSave, onDelete, onClose }:
  { initial: Draft; onSave: (d: Draft) => Promise<void>; onDelete?: () => Promise<void>; onClose: () => void }) {
  const [name, setName] = useState(initial.name);
  const [icon, setIcon] = useState(initial.icon);
  const [notes, setNotes] = useState(initial.notes ?? "");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(fn: () => Promise<void>) {
    setBusy(true); setErr(null);
    try { await fn(); onClose(); } catch (e: any) { setErr(e.message ?? String(e)); }
    setBusy(false);
  }

  return (
    <div style={panel}>
      <button onClick={onClose} style={close}>✕</button>
      <div style={label}>{initial.waypoint_id ? "Edit waypoint" : "New waypoint — tap the map to place the pin"}</div>
      <input style={inp} placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
        {Object.entries(ICONS).map(([k, g]) => (
          <button key={k} onClick={() => setIcon(k)} title={k}
                  style={{ ...iconBtn, ...(k === icon ? iconOn : {}) }}>{g}</button>
        ))}
      </div>
      <textarea style={{ ...inp, height: 60 }} placeholder="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
      <div style={meta}>{initial.lat.toFixed(5)}, {initial.lon.toFixed(5)}</div>
      {err && <p style={{ color: "#b00", margin: "6px 0" }}>{err}</p>}
      <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
        <button style={btn} disabled={busy || !name.trim()}
                onClick={() => run(() => onSave({ ...initial, name: name.trim(), icon, notes: notes.trim() || null }))}>
          Save
        </button>
        {onDelete && <button style={danger} disabled={busy} onClick={() => run(onDelete)}>Delete</button>}
      </div>
    </div>
  );
}

const panel: React.CSSProperties = { position: "absolute", left: 0, right: 0, bottom: 0, zIndex: 4, background: "#fff",
  borderRadius: "16px 16px 0 0", padding: "16px 20px 28px", boxShadow: "0 -2px 12px rgba(0,0,0,.2)" };
const close: React.CSSProperties = { position: "absolute", top: 12, right: 16, border: 0, background: "#eee",
  borderRadius: 999, width: 32, height: 32, cursor: "pointer" };
const label: React.CSSProperties = { fontSize: 11, fontWeight: 700, letterSpacing: 1, opacity: 0.5, textTransform: "uppercase", marginBottom: 8 };
const inp: React.CSSProperties = { width: "100%", padding: "10px 12px", fontSize: 16, borderRadius: 8, border: "1px solid #ccc", marginBottom: 10, boxSizing: "border-box" };
const meta: React.CSSProperties = { opacity: 0.6, fontSize: 13 };
const btn: React.CSSProperties = { padding: "12px 20px", fontSize: 15, borderRadius: 10, border: 0, background: "#2d6a4f", color: "#fff", cursor: "pointer" };
const danger: React.CSSProperties = { ...btn, background: "#fff", color: "#b00", border: "1px solid #b00" };
const iconBtn: React.CSSProperties = { fontSize: 22, width: 44, height: 44, borderRadius: 8, border: "1px solid #ccc", background: "#fff", cursor: "pointer" };
const iconOn: React.CSSProperties = { border: "2px solid #2d6a4f", background: "#e8f3ee" };

