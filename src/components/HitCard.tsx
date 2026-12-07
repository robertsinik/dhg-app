import { stageLabel } from "../lib/stages";

export type Hit = {
  prediction?: { rank: number; stage: string; tier: string; probability: number; n_in_unit: number;
                 n_within_50km: number; unit: string; lat?: number; lon?: number } | null;
  sighting?: { species: string; date: string | null; precision: string; animals?: number;
               description?: string; unit: string; lat?: number; lon?: number } | null;
};

export default function HitCard({ hit, species, onClose }: { hit: Hit; species: string; onClose: () => void }) {
  const p = hit.prediction, s = hit.sighting;
  return (
    <div style={panel}>
      <button onClick={onClose} style={close}>✕</button>
      {p && (
        <section style={{ marginBottom: s ? 16 : 0 }}>
          <div style={label}>Predicted</div>
          <div style={title}>#{p.rank} · {species} · {stageLabel(species, p.stage)}</div>
          <div style={meta}>Unit {p.unit} · {p.tier} confidence</div>
          <div style={meta}>{p.n_in_unit} sightings in unit · {p.n_within_50km} within 50 km</div>
          {p.lat != null && <Coords lat={p.lat} lon={p.lon!} />}
        </section>
      )}
      {s && (
        <section>
          <div style={label}>Reported</div>
          <div style={title}>{s.species}{s.animals ? ` · ${s.animals} animal${s.animals > 1 ? "s" : ""}` : ""}</div>
          <div style={meta}>{fmtDate(s.date, s.precision)} · Unit {s.unit}{s.description ? ` · ${s.description}` : ""}</div>
          {s.lat != null && <Coords lat={s.lat} lon={s.lon!} />}
        </section>
      )}
    </div>
  );
}

function Coords({ lat, lon }: { lat: number; lon: number }) {
  const txt = `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 8 }}>
      <code style={{ fontSize: 14 }}>{txt}</code>
      <button style={small} onClick={() => navigator.clipboard?.writeText(txt)}>Copy</button>
      <a style={small} href={`https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}`} target="_blank">Navigate</a>
    </div>
  );
}

function fmtDate(d: string | null, precision: string) {
  if (!d) return "date unknown";
  const dt = new Date(d + "T00:00:00");
  return precision === "month"
    ? dt.toLocaleDateString(undefined, { month: "short", year: "numeric" })
    : dt.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

const panel: React.CSSProperties = { position: "absolute", left: 0, right: 0, bottom: 0, zIndex: 3,
  background: "#fff", borderRadius: "16px 16px 0 0", padding: "16px 20px 28px",
  boxShadow: "0 -2px 12px rgba(0,0,0,.2)" };
const close: React.CSSProperties = { position: "absolute", top: 12, right: 16, border: 0,
  background: "#eee", borderRadius: 999, width: 32, height: 32, cursor: "pointer" };
const label: React.CSSProperties = { fontSize: 11, fontWeight: 700, letterSpacing: 1, opacity: 0.5, textTransform: "uppercase" };
const title: React.CSSProperties = { fontSize: 18, fontWeight: 700, marginTop: 2 };
const meta: React.CSSProperties = { opacity: 0.7, fontSize: 13, marginTop: 2 };
const small: React.CSSProperties = { fontSize: 12, padding: "4px 10px", borderRadius: 6, border: "1px solid #ccc",
  background: "#fff", color: "#1a1a1a", cursor: "pointer", textDecoration: "none" };