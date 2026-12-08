import { useEffect, useRef } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Hit } from "../components/HitCard";

const BASEMAP = "https://tiles.openfreemap.org/styles/liberty";
const SERVER = "https://dhg-tiles.robert-d5b.workers.dev";
const TILE_VERSION = 4;

export type Layers = { species: string; stage: string; sightings: boolean; predictions: boolean };

type Props = { state: string; selected: string | null; layers: Layers; token: string | null; uid: string;
               onSelect: (u: string | null) => void; onHit: (h: Hit | null) => void };

export default function MapView({ state, selected, layers, token, uid, onSelect, onHit }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const layersRef = useRef(layers); layersRef.current = layers;
  const tokenRef = useRef(token); tokenRef.current = token;
  const uidRef = useRef(uid); uidRef.current = uid;

  useEffect(() => {
    if (!el.current) return;
    const map = new maplibregl.Map({
      container: el.current, style: BASEMAP, center: [-105.5, 39.0], zoom: 5,
      attributionControl: { compact: true },
      transformRequest: (url) => url.startsWith(SERVER) && tokenRef.current
        ? { url, headers: { Authorization: `Bearer ${tokenRef.current}` } } : { url },
    });
    mapRef.current = map;
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    map.addControl(new maplibregl.GeolocateControl({
      positionOptions: { enableHighAccuracy: true }, trackUserLocation: true }), "top-right");

    map.on("load", async () => {
      const r = await fetch(`/data/${state}_units.geojson`);
      if (!r.ok) { console.warn(`no boundaries for ${state}`); return; }
      const gj = await r.json();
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

      map.addLayer({ id: "units-label", type: "symbol", source: "units",
        layout: { "text-field": ["get", "unit"], "text-size": 12, "text-font": ["Noto Sans Regular"] },
        paint: { "text-halo-color": "#fff", "text-halo-width": 1.5 } });
      map.fitBounds(bbox(gj), { padding: 24, duration: 0 });

      map.on("click", async (e) => {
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
      map.on("mouseenter", "units-fill", () => (map.getCanvas().style.cursor = "pointer"));
      map.on("mouseleave", "units-fill", () => (map.getCanvas().style.cursor = ""));
    });

    return () => { map.remove(); mapRef.current = null; };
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
  }, [layers, uid]);

  return <div ref={el} style={{ position: "absolute", inset: 0 }} />;
}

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