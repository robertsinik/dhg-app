import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

type Row = {
  species: string; n_sightings: number; n_exact: number;
  first_year: number | null; last_year: number | null; depth_band: string;
};

export default function UnitCard({ state, unit, onClose }:
  { state: string; unit: string; onClose: () => void }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    setRows(null); setErr(null);
    supabase.from("v_unit_card")
      .select("species,n_sightings,n_exact,first_year,last_year,depth_band")
      .eq("state", state).eq("unit_code", unit.toUpperCase())
      .order("n_sightings", { ascending: false })
      .then(({ data, error }) => {
        if (error) setErr(error.message); else setRows(data as Row[]);
      });
  }, [state, unit]);

  const total = rows?.reduce((a, r) => a + r.n_sightings, 0) ?? 0;
  const band = total >= 100 ? "Deep" : total >= 19 ? "Moderate" : "Thin";

  return (
    <div style={panel}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <div>
          <div style={{ fontSize: 20, fontWeight: 700 }}>Unit {unit}</div>
          <div style={{ opacity: 0.6 }}>{state}</div>
        </div>
        <button onClick={onClose} style={close}>✕</button>
      </div>

      {err && <p style={{ color: "#b00" }}>{err}</p>}
      {rows === null && !err && <p style={{ opacity: 0.6 }}>Loading…</p>}
      {rows && (
        <>
          <div style={{ margin: "12px 0" }}>
            <Band band={band} />{" "}
            <span style={{ opacity: 0.7 }}>{total.toLocaleString()} reported sightings</span>
          </div>
          {rows.length === 0 && <p style={{ opacity: 0.6 }}>No sightings recorded in this unit yet.</p>}
          {rows.map((r) => (
            <div key={r.species} style={row}>
              <div>
                <div style={{ fontWeight: 600 }}>{r.species}</div>
                <div style={{ opacity: 0.7, fontSize: 13 }}>
                  {r.n_sightings.toLocaleString()} sightings · {r.first_year ?? "?"}–{r.last_year ?? "?"}
                </div>
              </div>
              <Band band={r.depth_band} small />
            </div>
          ))}
        </>
      )}
    </div>
  );
}

function Band({ band, small }: { band: string; small?: boolean }) {
  const c = band === "Deep" ? "#2d6a4f" : band === "Moderate" ? "#b58900" : "#999";
  return (
    <span style={{ background: c, color: "#fff", borderRadius: 6, fontWeight: 600,
                   padding: small ? "1px 6px" : "3px 10px", fontSize: small ? 11 : 13 }}>
      {band}
    </span>
  );
}

const panel: React.CSSProperties = { position: "absolute", left: 0, right: 0, bottom: 0, zIndex: 3,
  background: "#fff", borderRadius: "16px 16px 0 0", padding: "16px 20px 28px",
  boxShadow: "0 -2px 12px rgba(0,0,0,.2)", maxHeight: "55vh", overflowY: "auto" };
const row: React.CSSProperties = { display: "flex", justifyContent: "space-between",
  alignItems: "center", padding: "10px 0", borderTop: "1px solid #eee" };
const close: React.CSSProperties = { border: 0, background: "#eee", borderRadius: 999,
  width: 32, height: 32, cursor: "pointer" };