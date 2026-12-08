import { supabase } from "./supabase";

export type Pt = [number, number, number]; // lon, lat, epoch ms
export type Track = { track_id: number; name: string; started_at: string; ended_at: string | null;
                      points: Pt[]; n_points: number; length_m: number | null };

export async function listTracks(): Promise<Track[]> {
  const { data, error } = await supabase.from("tracks")
    .select("track_id,name,started_at,ended_at,points,n_points,length_m").order("started_at");
  if (error) throw error;
  return data as Track[];
}
export async function startTrack(name: string): Promise<Track> {
  const { data, error } = await supabase.from("tracks").insert({ name }).select().single();
  if (error) throw error;
  return data as Track;
}
export async function saveTrackPoints(id: number, points: Pt[], ended: boolean): Promise<void> {
  const patch: Record<string, unknown> = { points, n_points: points.length, length_m: lengthM(points) };
  if (ended) patch.ended_at = new Date().toISOString();
  const { error } = await supabase.from("tracks").update(patch).eq("track_id", id);
  if (error) throw error;
}
export async function renameTrack(id: number, name: string): Promise<void> {
  const { error } = await supabase.from("tracks").update({ name }).eq("track_id", id);
  if (error) throw error;
}
export async function deleteTrack(id: number): Promise<void> {
  const { error } = await supabase.from("tracks").delete().eq("track_id", id);
  if (error) throw error;
}

export function lengthM(pts: Pt[]): number {
  let m = 0;
  for (let i = 1; i < pts.length; i++) m += haversine(pts[i - 1], pts[i]);
  return m;
}
function haversine(a: Pt, b: Pt): number {
  const R = 6371000, r = Math.PI / 180;
  const dLat = (b[1] - a[1]) * r, dLon = (b[0] - a[0]) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
export const fmtDist = (m: number | null) => m == null ? "" : m < 1609 ? `${Math.round(m * 3.281)} ft` : `${(m / 1609.34).toFixed(2)} mi`;
