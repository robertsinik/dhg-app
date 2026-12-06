"""
make_units_geojson.py — convert a unit shapefile into the app's boundary file.
Writes C:\\HuntingProject\\dhg-app\\public\\data\\<ST>_units.geojson

  python make_units_geojson.py --state CO --shp "<path>.shp" --inspect      # list fields
  python make_units_geojson.py --state CO --shp "<path>.shp" --field GMUID  # build
"""
import argparse
import os

import geopandas as gpd

OUT_DIR = r"C:\HuntingProject\dhg-app\public\data"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--state", required=True)
    ap.add_argument("--shp", required=True)
    ap.add_argument("--field", help="attribute holding the unit id")
    ap.add_argument("--tolerance", type=float, default=0.0005)
    ap.add_argument("--inspect", action="store_true")
    a = ap.parse_args()

    g = gpd.read_file(a.shp)
    if a.inspect:
        print(f"{len(g)} features, crs={g.crs}")
        print("fields:", list(g.columns))
        print(g.drop(columns="geometry").head(5).to_string())
        return
    if not a.field:
        raise SystemExit("--field is required (use --inspect to find it)")

    g = g.to_crs(4326)
    g["unit"] = g[a.field].astype(str).str.strip()
    g = g[["unit", "geometry"]]
    g["geometry"] = g["geometry"].simplify(a.tolerance, preserve_topology=True)

    os.makedirs(OUT_DIR, exist_ok=True)
    out = os.path.join(OUT_DIR, f"{a.state.upper()}_units.geojson")
    g.to_file(out, driver="GeoJSON")
    print(f"wrote {len(g)} units -> {out}  ({os.path.getsize(out)/1e6:.1f} MB)")


if __name__ == "__main__":
    main()