import { useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./lib/supabase";
import MapView, { type Layers, type MapApi } from "./map/MapView";
import UnitCard from "./components/UnitCard";
import HitCard, { type Hit } from "./components/HitCard";
import Login from "./components/Login";
import WaypointForm from "./components/WaypointForm";
import TrackCard from "./components/TrackCard";
import { STAGES, stageLabel } from "./lib/stages";
import { listWaypoints, addWaypoint, updateWaypoint, deleteWaypoint, type Waypoint } from "./lib/waypoints";
import { listTracks, startTrack, saveTrackPoints, renameTrack, deleteTrack, lengthM, fmtDist, type Track, type Pt } from "./lib/tracks";

const STATES = ["AK","AZ","AR","CA","CO","FL","GA","ID","MI","MN","MO","MT",
                "NC","NM","NV","OR","PA","UT","VA","WA","WI","WV","WY"];
const SPECIES = ["Deer", "Elk", "Moose", "Bear", "Turkey", "Pronghorn", "Javelina"];

type Screen = "state" | "map";
type Profile = { tier: "free" | "state" | "all"; states: string[] };
type WpDraft = Omit<Waypoint, "waypoint_id"> & { waypoint_id?: number };

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [screen, setScreen] = useState<Screen>("state");
  const [state, setState] = useState("AK");
  const [selected, setSelected] = useState<string | null>(null);
  const [hit, setHit] = useState<Hit | null>(null);
  const [layers, setLayers] = useState<Layers>({ species: "Moose", stage: "early", sightings: true, predictions: true });
  const [waypoints, setWaypoints] = useState<Waypoint[]>([]);
  const [wpDraft, setWpDraft] = useState<WpDraft | null>(null);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [openTrack, setOpenTrack] = useState<Track | null>(null);
  const [rec, setRec] = useState<{ id: number; points: Pt[] } | null>(null);
  const watchId = useRef<number | null>(null);
  const mapApi = useRef<MapApi | null>(null);
  const set = (patch: Partial<Layers>) => setLayers((l) => ({ ...l, ...patch }));

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) { setProfile(null); setWaypoints([]); setTracks([]); return; }
    supabase.from("profiles").select("tier,states").eq("user_id", session.user.id).single()
      .then(({ data }) => setProfile((data as Profile) ?? { tier: "free", states: [] }));
    listWaypoints().then(setWaypoints).catch(console.error);
    listTracks().then(setTracks).catch(console.error);
  }, [session]);

  if (session === undefined) return null;
  if (!session) return <Login />;

  const paid = profile?.tier === "all" || profile?.tier === "state";
  const entitled = profile?.tier === "all" || (profile?.tier === "state" && profile.states.includes(state));
  const badge = profile?.tier === "all" ? "All States" : profile?.tier === "state" ? `One State: ${profile.states.join(", ")}` : "Free";
  const placing = !!wpDraft && !wpDraft.waypoint_id;

  async function saveWaypoint(d: WpDraft) {
    if (d.waypoint_id) {
      await updateWaypoint(d.waypoint_id, { name: d.name, icon: d.icon, notes: d.notes });
      setWaypoints((ws) => ws.map((w) => (w.waypoint_id === d.waypoint_id ? { ...w, ...d } as Waypoint : w)));
    } else {
      const w = await addWaypoint(d);
      setWaypoints((ws) => [...ws, w]);
    }
  }
  async function removeWaypoint(id: number) {
    await deleteWaypoint(id);
    setWaypoints((ws) => ws.filter((w) => w.waypoint_id !== id));
  }

  // ---- track recording (browser geolocation now; background plugin on the phone later)
  async function startRec() {
    if (!navigator.geolocation) { alert("No location available in this browser."); return; }
    const t = await startTrack(`Track ${new Date().toLocaleString()}`);
    const pts: Pt[] = [];
    setRec({ id: t.track_id, points: pts });
    watchId.current = navigator.geolocation.watchPosition(
      (pos) => {
        pts.push([pos.coords.longitude, pos.coords.latitude, Date.now()]);
        setRec({ id: t.track_id, points: [...pts] });
        if (pts.length % 10 === 0) saveTrackPoints(t.track_id, pts, false).catch(console.error);
      },
      (err) => console.warn("geolocation", err.message),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
    );
  }
  async function stopRec() {
    if (watchId.current != null) navigator.geolocation.clearWatch(watchId.current);
    watchId.current = null;
    if (!rec) return;
    await saveTrackPoints(rec.id, rec.points, true);
    setRec(null);
    setTracks(await listTracks());
  }

  if (screen === "state") {
    return (
      <Shell>
        <h1 style={h1}>Where do you hunt?</h1>
        <p style={p}>{session.user.email} · {badge}</p>
        <div style={grid}>
          {STATES.map((s) => <button key={s} style={s === state ? chipOn : chip} onClick={() => setState(s)}>{s}</button>)}
        </div>
        <button style={btn} onClick={() => { setSelected(null); setHit(null); setScreen("map"); }}>Open map</button>
        <button style={link} onClick={() => supabase.auth.signOut()}>Sign out</button>
      </Shell>
    );
  }

  return (
    <div style={{ position: "fixed", inset: 0 }}>
      <MapView state={state} selected={selected} layers={layers}
               token={session.access_token} uid={session.user.id}
               waypoints={waypoints} apiRef={mapApi}
               draft={wpDraft ? { lat: wpDraft.lat, lon: wpDraft.lon, icon: wpDraft.icon } : null}
               placing={placing}
               tracks={tracks} livePoints={rec?.points ?? []}
               onPlace={(lng, lat) => setWpDraft((d) => (d ? { ...d, lon: lng, lat } : d))}
               onSelect={setSelected}
               onHit={(h) => { setHit(h); if (h) setSelected(null); }}
               onWaypoint={(w) => { setHit(null); setSelected(null); setOpenTrack(null); setWpDraft(w); }}
               onTrack={(t) => { setHit(null); setSelected(null); setWpDraft(null); setOpenTrack(t); }} />
      <div style={bar}>
        <button style={pill} onClick={() => setScreen("state")}>{state} ▾</button>
        <select style={sel} value={layers.species} onChange={(e) => set({ species: e.target.value })}>
          {SPECIES.map((s) => <option key={s}>{s}</option>)}
        </select>
        <select style={sel} value={layers.stage} onChange={(e) => set({ stage: e.target.value })}>
          {STAGES.map((s) => <option key={s} value={s}>{stageLabel(layers.species, s)}</option>)}
        </select>
        <button style={layers.sightings ? toggleOn : toggle} onClick={() => set({ sightings: !layers.sightings })}>Reported</button>
        <button style={layers.predictions ? toggleOn : toggle} onClick={() => set({ predictions: !layers.predictions })}>Predicted</button>
        <button style={paid ? (placing ? toggleOn : pill) : locked}
                title={paid ? "Tap the map to place a waypoint" : "Unlock to save waypoints"}
                onClick={() => {
                  if (!paid || !mapApi.current) return;
                  const [lon, lat] = mapApi.current.center();
                  setHit(null); setSelected(null); setOpenTrack(null);
                  setWpDraft({ name: "", icon: "pin", lat, lon, notes: null });
                }}>
          + Waypoint
        </button>
        <button style={paid ? (rec ? recOn : pill) : locked}
                title={paid ? (rec ? "Stop recording" : "Record a track") : "Unlock to record tracks"}
                onClick={() => { if (!paid) return; rec ? stopRec() : startRec(); }}>
          {rec ? `■ Stop · ${rec.points.length} pts · ${fmtDist(lengthM(rec.points))}` : "● Record"}
        </button>
        <span style={{ ...pill, background: entitled ? "#2d6a4f" : "#999", color: "#fff", cursor: "default" }}>
          {entitled ? "Unlocked" : "Free"}
        </span>
      </div>
      {wpDraft && (
        <WaypointForm key={wpDraft.waypoint_id ?? "new"} initial={wpDraft} onSave={saveWaypoint} onClose={() => setWpDraft(null)}
                      onDelete={wpDraft.waypoint_id ? () => removeWaypoint(wpDraft.waypoint_id!) : undefined} />
      )}
      {!wpDraft && openTrack && (
        <TrackCard key={openTrack.track_id} track={openTrack} onClose={() => setOpenTrack(null)}
                   onRename={async (n) => { await renameTrack(openTrack.track_id, n); setTracks(await listTracks()); }}
                   onDelete={async () => { await deleteTrack(openTrack.track_id); setTracks((ts) => ts.filter((t) => t.track_id !== openTrack.track_id)); }} />
      )}
      {!wpDraft && !openTrack && hit && <HitCard hit={hit} species={layers.species} onClose={() => setHit(null)} />}
      {!wpDraft && !openTrack && !hit && selected && <UnitCard state={state} unit={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", justifyContent: "center",
                       padding: 24, maxWidth: 420, margin: "0 auto" }}>{children}</div>;
}

const h1: React.CSSProperties = { fontSize: 28, margin: "0 0 8px" };
const p: React.CSSProperties = { opacity: 0.7, margin: "0 0 24px" };
const btn: React.CSSProperties = { padding: "14px 20px", fontSize: 16, borderRadius: 10, border: 0, background: "#2d6a4f", color: "#fff", cursor: "pointer" };
const link: React.CSSProperties = { marginTop: 12, background: "none", border: 0, color: "#2d6a4f", cursor: "pointer", fontSize: 14 };
const grid: React.CSSProperties = { display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 8, marginBottom: 24 };
const chip: React.CSSProperties = { padding: "10px 0", borderRadius: 8, border: "1px solid #ccc", background: "#fff", color: "#1a1a1a", cursor: "pointer", fontSize: 14 };
const chipOn: React.CSSProperties = { ...chip, border: "1px solid #2d6a4f", background: "#2d6a4f", color: "#fff" };
const bar: React.CSSProperties = { position: "absolute", top: 12, left: 12, zIndex: 2, display: "flex", gap: 6, flexWrap: "wrap", maxWidth: "calc(100% - 70px)" };
const pill: React.CSSProperties = { padding: "8px 12px", borderRadius: 8, border: 0, background: "#fff", cursor: "pointer", boxShadow: "0 1px 4px rgba(0,0,0,.3)", fontWeight: 600 };
const sel: React.CSSProperties = { ...pill, fontWeight: 500 };
const toggle: React.CSSProperties = { ...pill, fontWeight: 500, opacity: 0.6 };
const toggleOn: React.CSSProperties = { ...pill, background: "#2d6a4f", color: "#fff" };
const locked: React.CSSProperties = { ...pill, opacity: 0.45, cursor: "not-allowed" };
const recOn: React.CSSProperties = { ...pill, background: "#dc2626", color: "#fff" };
