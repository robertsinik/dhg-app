import { useEffect, useRef } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

const BASEMAP = "https://tiles.openfreemap.org/styles/liberty";
const TILES = "https://dhg-tiles.robert-d5b.workers.dev/tiles";

export type Layers = { species: string; stage: string; tier: "free" | "paid";
                       sightings: boolean; predictions: boolean };

type Props = { state: string; selected: string | null; onSelect: (u: string | null) => void; layers: Layers };

export default function MapView({ state, selected, onSelect, layers }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);

  useEffect(() => {
    if (!el.current) return;
    const map = new maplibregl.Map({
      container: el.current, style: BASEMAP, center: [-105.5, 39.0], zoom: 5,
      attributionControl: { compact: true },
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
      map.addLayer({ id: "units-fill", type: "fill", source: "units",
        paint: { "fill-color": "#2d6a4f", "fill-opacity": 0.06 } });
      map.addLayer({ id: "units-selected", type: "fill", source: "units",
        filter: ["==", ["get", "unit"], ""],
        paint: { "fill-color": "#2d6a4f", "fill-opacity": 0.25 } });
      map.addLayer({ id: "units-line", type: "line", source: "units",
        paint: { "line-color": "#2d6a4f", "line-width": 1.2 } });

      // DHG data: images from the tile server, never coordinates
      map.addSource("sightings", { type: "raster", tiles: [tileUrl("sightings", layers)], tileSize: 256, minzoom: 7 });
      map.addSource("predictions", { type: "raster", tiles: [tileUrl("predictions", layers)], tileSize: 256, minzoom: 7 });
      map.addLayer({ id: "sightings", type: "raster", source: "sightings",
        layout: { visibility: layers.sightings ? "visible" : "none" } });
      map.addLayer({ id: "predictions", type: "raster", source: "predictions",
        layout: { visibility: layers.predictions ? "visible" : "none" } });

      map.addLayer({ id: "units-label", type: "symbol", source: "units",
        layout: { "text-field": ["get", "unit"], "text-size": 12, "text-font": ["Noto Sans Regular"] },
        paint: { "text-halo-color": "#fff", "text-halo-width": 1.5 } });
      map.fitBounds(bbox(gj), { padding: 24, duration: 0 });

      map.on("click", (e) => {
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

  // species / stage / tier changed → swap tile URLs; toggles → show/hide
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.getSource("sightings")) return;
    for (const id of ["sightings", "predictions"] as const) {
      (map.getSource(id) as maplibregl.RasterTileSource).setTiles([tileUrl(id, layers)]);
      map.setLayoutProperty(id, "visibility", layers[id] ? "visible" : "none");
    }
  }, [layers]);

  return <div ref={el} style={{ position: "absolute", inset: 0 }} />;
}

function tileUrl(layer: "sightings" | "predictions", l: Layers) {
   const q = `species=${encodeURIComponent(l.species)}&stage=${l.stage}&tier=${l.tier}&v=2`;
  return `${TILES}/${layer}/{z}/{x}/{y}.png?${q}`;
}

function bbox(gj: any): [[number, number], [number, number]] {
  let w = 180, s = 90, e = -180, n = -90;
  const walk = (c: any) => {
    if (typeof c[0] === "number") { w = Math.min(w, c[0]); e = Math.max(e, c[0]);
                                    s = Math.min(s, c[1]); n = Math.max(n, c[1]); }
    else c.forEach(walk);
  };
  for (const f of gj.features) walk(f.geometry.coordinates);
  return [[w, s], [e, n]];
}