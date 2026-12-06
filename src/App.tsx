import { useState } from "react";
import MapView from "./map/MapView";
import UnitCard from "./components/UnitCard";

const STATES = [
  "AK","AZ","AR","CA","CO","FL","GA","ID","MI","MN","MO","MT",
  "NC","NM","NV","OR","PA","UT","VA","WA","WI","WV","WY",
];

type Screen = "welcome" | "state" | "map";

export default function App() {
  const [screen, setScreen] = useState<Screen>("welcome");
  const [state, setState] = useState<string>("NM");
  const [selected, setSelected] = useState<string | null>(null);

  if (screen === "welcome") {
    return (
      <Shell>
        <h1 style={h1}>Data Hunt Guide</h1>
        <p style={p}>Historic sightings and predicted locations for public-land hunters.</p>
        <button style={btn} onClick={() => setScreen("state")}>Get started</button>
      </Shell>
    );
  }

  if (screen === "state") {
    return (
      <Shell>
        <h1 style={h1}>Where do you hunt?</h1>
        <p style={p}>You can change this later.</p>
        <div style={grid}>
          {STATES.map((s) => (
            <button key={s} style={s === state ? chipOn : chip}
                    onClick={() => setState(s)}>{s}</button>
          ))}
        </div>
        <button style={btn} onClick={() => { setSelected(null); setScreen("map"); }}>Open map</button>
      </Shell>
    );
  }

  return (
    <div style={{ position: "fixed", inset: 0 }}>
      <MapView state={state} selected={selected} onSelect={setSelected} />
      <button style={back} onClick={() => setScreen("state")}>{state} ▾</button>
      {selected && <UnitCard state={state} unit={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column",
                  justifyContent: "center", padding: 24, maxWidth: 420, margin: "0 auto" }}>
      {children}
    </div>
  );
}

const h1: React.CSSProperties = { fontSize: 28, margin: "0 0 8px" };
const p: React.CSSProperties = { opacity: 0.7, margin: "0 0 24px" };
const btn: React.CSSProperties = { padding: "14px 20px", fontSize: 16, borderRadius: 10,
  border: 0, background: "#2d6a4f", color: "#fff", cursor: "pointer" };
const grid: React.CSSProperties = { display: "grid", gridTemplateColumns: "repeat(5, 1fr)",
  gap: 8, marginBottom: 24 };
const chip: React.CSSProperties = { padding: "10px 0", borderRadius: 8, border: "1px solid #ccc",
  background: "#fff", color: "#1a1a1a", cursor: "pointer", fontSize: 14 };
const chipOn: React.CSSProperties = { ...chip, border: "1px solid #2d6a4f",
  background: "#2d6a4f", color: "#fff" };
const back: React.CSSProperties = { position: "absolute", top: 12, left: 12, zIndex: 2,
  padding: "8px 12px", borderRadius: 8, border: 0, background: "#fff", cursor: "pointer",
  boxShadow: "0 1px 4px rgba(0,0,0,.3)", fontWeight: 600 };