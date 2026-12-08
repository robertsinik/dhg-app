import { supabase } from "./supabase";

export type Waypoint = { waypoint_id: number; name: string; icon: string; lat: number; lon: number; notes: string | null };

export const ICONS: Record<string, string> = {
  pin: "📍", glass: "🔭", camp: "⛺", truck: "🚙", water: "💧", sign: "🪧", kill: "🎯", bed: "🛏️", trail: "🥾",
};

export async function listWaypoints(): Promise<Waypoint[]> {
  const { data, error } = await supabase.from("waypoints")
    .select("waypoint_id,name,icon,lat,lon,notes").order("created_at");
  if (error) throw error;
  return data as Waypoint[];
}
export async function addWaypoint(w: Omit<Waypoint, "waypoint_id">): Promise<Waypoint> {
  const { data, error } = await supabase.from("waypoints").insert(w).select().single();
  if (error) throw error;
  return data as Waypoint;
}
export async function updateWaypoint(id: number, patch: Partial<Waypoint>): Promise<void> {
  const { error } = await supabase.from("waypoints").update(patch).eq("waypoint_id", id);
  if (error) throw error;
}
export async function deleteWaypoint(id: number): Promise<void> {
  const { error } = await supabase.from("waypoints").delete().eq("waypoint_id", id);
  if (error) throw error;
}
