import { useEffect, useRef } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

// Dev basemap: OpenFreeMap (free, no key). Swap for our own PMTiles on R2 later.
const BASEMAP = "https://tiles.openfreemap.org/styles/liberty";

type Props = { state: string };

export default function MapView({ state }: Props) {
  const el = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!el.current) return;
    const map = new maplibregl.Map({
      container: el.current,
      style: BASEMAP,
      center: [-105.5, 39.0],
      zoom: 5,
      attributionControl: { compact: true },
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    map.addControl(
      new maplibregl.GeolocateControl({ positionOptions: { enableHighAccuracy: true },
                                       trackUserLocation: true }),
      "top-right",
    );

    map.on("load", async () => {
      const r = await fetch(`/data/${state}_units.geojson`);
      if (!r.ok) {
        console.warn(`no boundaries for ${state} — run make_units_geojson.py`);
        return;
      }
      const gj = await r.json();
      map.addSource("units", { type: "geojson", data: gj });
      map.addLayer({ id: "units-fill", type: "fill", source: "units",
        paint: { "fill-color": "#2d6a4f", "fill-opacity": 0.06 } });
      map.addLayer({ id: "units-line", type: "line", source: "units",
        paint: { "line-color": "#2d6a4f", "line-width": 1.2 } });
      map.addLayer({ id: "units-label", type: "symbol", source: "units",
        layout: { "text-field": ["get", "unit"], "text-size": 12 },
        paint: { "text-halo-color": "#fff", "text-halo-width": 1.5 } });

      map.fitBounds(bbox(gj), { padding: 24, duration: 0 });

      map.on("click", "units-fill", (e) => {
        const f = e.features?.[0];
        if (!f) return;
        new maplibregl.Popup({ closeButton: false })
          .setLngLat(e.lngLat)
          .setHTML(`<strong>Unit ${f.properties.unit}</strong><br/><small>${state}</small>`)
          .addTo(map);
      });
      map.on("mouseenter", "units-fill", () => (map.getCanvas().style.cursor = "pointer"));
      map.on("mouseleave", "units-fill", () => (map.getCanvas().style.cursor = ""));
    });

    return () => map.remove();
  }, [state]);

  return <div ref={el} style={{ position: "absolute", inset: 0 }} />;
}

function bbox(gj: any): [[number, number], [number, number]] {
  let w = 180, s = 90, e = -180, n = -90;
  const walk = (c: any) => {
    if (typeof c[0] === "number") {
      w = Math.min(w, c[0]); e = Math.max(e, c[0]);
      s = Math.min(s, c[1]); n = Math.max(n, c[1]);
    } else c.forEach(walk);
  };
  for (const f of gj.features) walk(f.geometry.coordinates);
  return [[w, s], [e, n]];
}