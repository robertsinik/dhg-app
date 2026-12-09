import { useEffect, useRef } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Hit } from "../components/HitCard";
import { ICONS, type Waypoint } from "../lib/waypoints";
import type { Track, Pt } from "../lib/tracks";
import type { FeatureCollection } from "geojson";
import { supabase } from "../lib/supabase";

const BASEMAP = "https://tiles.openfreemap.org/styles/liberty";
const SERVER = "https://dhg-tiles.robert-d5b.workers.dev";
const TILE_VERSION = 5;

export type Layers = { species: string; stage: string; sightings: boolean; predictions: boolean };
export type MapApi = { center: () => [number, number] };

type Props = {
  state: string; selected: string | null; layers: Layers; token: string | null; uid: string;
  waypoints: Waypoint[]; draft: { lat: number; lon: number; icon: string } | null; placing: boolean;
  tracks: Track[]; livePoints: Pt[];
  apiRef: React.MutableRefObject<MapApi | null>;
  onSelect: (u: string | null) => void; onHit: (h: Hit | null) => void;
  onWaypoint: (w: Waypoint) => void; onPlace: (lng: number, lat: number) => void; onTrack: (t: Track) => void;
};

export default function MapView({ state, selected, layers, token, uid, waypoints, draft, placing, tracks, livePoints,
                                  apiRef, onSelect, onHit, onWaypoint, onPlace, onTrack }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markers = useRef<maplibregl.Marker[]>([]);
  const draftMarker = useRef<maplibregl.Marker | null>(null);
  const layersRef = useRef(layers); layersRef.current = layers;
  const tokenRef = useRef(token); tokenRef.current = token;
  const uidRef = useRef(uid); uidRef.current = uid;
  const placingRef = useRef(placing); placingRef.current = placing;
  const tracksRef = useRef(tracks); tracksRef.current = tracks;
  const loaded = useRef(false);

  useEffect(() => {
    if (!el.current) return;
    loaded.current = false;
    const map = new maplibregl.Map({
      container: el.current, style: BASEMAP, center: [-105.5, 39.0], zoom: 5,
      attributionControl: { compact: true },
      transformRequest: (url) => url.startsWith(SERVER) && tokenRef.current
        ? { url, headers: { Authorization: `Bearer ${tokenRef.current}` } } : { url },
    });
    mapRef.current = map;
    apiRef.current = { center: () => { const c = map.getCenter(); return [c.lng, c.lat]; } };
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    map.addControl(new maplibregl.GeolocateControl({
      positionOptions: { enableHighAccuracy: true }, trackUserLocation: true }), "top-right");

    map.on("load", async () => {
      const { data: gj, error } = await supabase.rpc("units_geojson", { p_state: state, p_species: layersRef.current.species });
      if (error || !gj?.features?.length) { console.warn(`no boundaries for ${state}`, error?.message); return; }
      map.addSource("units", { type: "geojson", data: gj });
      map.addLayer({ id: "units-fill", type: "fill", source: "units", paint: { "fill-color": "#2d6a4f", "fill-opacity": 0.06 } });
      map.addLayer({ id: "units-selected", type: "fill", source: "units", filter: ["==", ["get", "unit"], ""],
        paint: { "fill-color": "#2d6a4f", "fill-opacity": 0.25 } });
      map.addLayer({ id: "units-line", type: "line", source: "units", paint: { "line-color": "#2d6a4f", "line-width": 1.2 } });

      const l = layersRef.current;
      map.addSource("sightings", { type: "raster", tiles: [tileUrl("sightings", state, l, uidRef.current)], tileSize: 256, minzoom: 7 });
      map.addSource("predictions", { type: "raster", tiles: [tileUrl("predictions", state, l, uidRef.current)], tileSize: 256, minzoom: 7 });
      map.addLayer({ id: "sightings", type: "raster", source: "sightings", layout: { visibility: l.sightings ? "visible" : "none" } });
      map.addLayer({ id: "predictions", type: "raster", source: "predictions", layout: { visibility: l.predictions ? "visible" : "none" } });

      map.addSource("tracks", { type: "geojson", data: tracksGeo(tracksRef.current) });
      map.addLayer({ id: "tracks-line", type: "line", source: "tracks",
        paint: { "line-color": "#1d4ed8", "line-width": 3, "line-opacity": 0.85 } });
      map.addSource("track-live", { type: "geojson", data: lineGeo([]) });
      map.addLayer({ id: "track-live", type: "line", source: "track-live",
        paint: { "line-color": "#dc2626", "line-width": 4, "line-dasharray": [2, 1] } });

      map.addLayer({ id: "units-label", type: "symbol", source: "units",
        layout: { "text-field": ["get", "unit"], "text-size": 12, "text-font": ["Noto Sans Regular"] },
        paint: { "text-halo-color": "#fff", "text-halo-width": 1.5 } });
      map.fitBounds(bbox(gj), { padding: 24, duration: 0 });
      loaded.current = true;

      map.on("click", async (e) => {
        if (placingRef.current) { onPlace(e.lngLat.lng, e.lngLat.lat); return; }
        const tf = map.queryRenderedFeatures(e.point, { layers: ["tracks-line"] })[0];
        if (tf) { const t = tracksRef.current.find((t) => t.track_id === tf.properties.track_id); if (t) { onTrack(t); return; } }
        const l = layersRef.current;
        const z = Math.floor(map.getZoom());
        if (z >= 7 && (l.sightings || l.predictions)) {
          const hit = await hitTest(e.lngLat.lng, e.lngLat.lat, z, state, l, tokenRef.current);
          if (hit && (hit.prediction || hit.sighting)) { onHit(hit); return; }
        }
        onHit(null);
        const f = map.queryRenderedFeatures(e.point, { layers: ["units-fill"] })[0];
        onSelect(f ? String(f.properties.unit) : null);
      });
      for (const id of ["units-fill", "tracks-line"]) {
        map.on("mouseenter", id, () => (map.getCanvas().style.cursor = "pointer"));
        map.on("mouseleave", id, () => (map.getCanvas().style.cursor = ""));
      }
    });

    return () => { map.remove(); mapRef.current = null; apiRef.current = null; };
  }, [state]);

  useEffect(() => {
    const map = mapRef.current;
    if (map && map.getLayer("units-selected"))
      map.setFilter("units-selected", ["==", ["get", "unit"], selected ?? ""]);
  }, [selected]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.getSource("sightings")) return;
    for (const id of ["sightings", "predictions"] as const) {
      (map.getSource(id) as maplibregl.RasterTileSource).setTiles([tileUrl(id, state, layers, uid)]);
      map.setLayoutProperty(id, "visibility", layers[id] ? "visible" : "none");
    }
    supabase.rpc("units_geojson", { p_state: state, p_species: layers.species }).then(({ data }) => {
      if (data?.features) (map.getSource("units") as maplibregl.GeoJSONSource).setData(data);
    });
  }, [layers, uid]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    markers.current.forEach((m) => m.remove());
    markers.current = waypoints.map((w) => {
      const d = document.createElement("div");
      d.style.cssText = "display:flex;flex-direction:column;align-items:center;cursor:pointer";
      d.innerHTML = `<span style="font-size:24px;line-height:1">${ICONS[w.icon] ?? "📍"}</span>` +
        `<span style="font-size:11px;font-weight:600;background:#fff;padding:1px 5px;border-radius:4px;box-shadow:0 1px 3px rgba(0,0,0,.3)">${esc(w.name)}</span>`;
      d.addEventListener("click", (ev) => { ev.stopPropagation(); onWaypoint(w); });
      return new maplibregl.Marker({ element: d, anchor: "bottom" }).setLngLat([w.lon, w.lat]).addTo(map);
    });
  }, [waypoints, state]);

  useEffect(() => {
    const map = mapRef.current;
    draftMarker.current?.remove(); draftMarker.current = null;
    if (!map || !draft) return;
    const d = document.createElement("div");
    d.style.cssText = "font-size:30px;line-height:1;filter:drop-shadow(0 2px 2px rgba(0,0,0,.4))";
    d.textContent = ICONS[draft.icon] ?? "📍";
    draftMarker.current = new maplibregl.Marker({ element: d, anchor: "bottom" }).setLngLat([draft.lon, draft.lat]).addTo(map);
    map.getCanvas().style.cursor = placing ? "crosshair" : "";
  }, [draft, placing]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded.current) return;
    (map.getSource("tracks") as maplibregl.GeoJSONSource | undefined)?.setData(tracksGeo(tracks));
  }, [tracks]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded.current) return;
    (map.getSource("track-live") as maplibregl.GeoJSONSource | undefined)?.setData(lineGeo(livePoints));
  }, [livePoints]);

  return <div ref={el} style={{ position: "absolute", inset: 0 }} />;
}

function lineGeo(pts: Pt[]): FeatureCollection {
  return { type: "FeatureCollection", features: pts.length < 2 ? [] :
    [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: pts.map((p) => [p[0], p[1]]) } }] };
}
function tracksGeo(tracks: Track[]): FeatureCollection {
  return { type: "FeatureCollection", features: tracks.filter((t) => t.points.length >= 2).map((t) => ({
    type: "Feature", properties: { track_id: t.track_id, name: t.name },
    geometry: { type: "LineString", coordinates: t.points.map((p) => [p[0], p[1]]) } })) };
}
function esc(s: string) { return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!)); }

function tileUrl(layer: "sightings" | "predictions", state: string, l: Layers, uid: string) {
  return `${SERVER}/tiles/${layer}/{z}/{x}/{y}.png?species=${encodeURIComponent(l.species)}&stage=${l.stage}&state=${state}&v=${TILE_VERSION}&u=${uid}`;
}

async function hitTest(lng: number, lat: number, z: number, state: string, l: Layers, token: string | null): Promise<Hit | null> {
  const n = 2 ** z;
  const wx = ((lng + 180) / 360) * n;
  const latR = (lat * Math.PI) / 180;
  const wy = ((1 - Math.log(Math.tan(latR) + 1 / Math.cos(latR)) / Math.PI) / 2) * n;
  const x = Math.floor(wx), y = Math.floor(wy);
  const px = ((wx - x) * 256).toFixed(1), py = ((wy - y) * 256).toFixed(1);
  const want = [l.sightings && "sightings", l.predictions && "predictions"].filter(Boolean).join(",");
  const q = `px=${px}&py=${py}&species=${encodeURIComponent(l.species)}&stage=${l.stage}&state=${state}&want=${want}`;
  try {
    const r = await fetch(`${SERVER}/hit/${z}/${x}/${y}?${q}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
    return r.ok ? ((await r.json()) as Hit) : null;
  } catch { return null; }
}

function bbox(gj: any): [[number, number], [number, number]] {
  let w = 180, s = 90, e = -180, n = -90;
  const walk = (c: any) => {
    if (typeof c[0] === "number") { w = Math.min(w, c[0]); e = Math.max(e, c[0]); s = Math.min(s, c[1]); n = Math.max(n, c[1]); }
    else c.forEach(walk);
  };
  for (const f of gj.features) walk(f.geometry.coordinates);
  return [[w, s], [e, n]];
}



