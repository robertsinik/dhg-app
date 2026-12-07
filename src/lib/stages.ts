export const STAGES = ["early", "mid", "late"];
const RUT = new Set(["Deer", "Elk", "Moose", "Pronghorn"]);
const LABELS: Record<string, [string, string, string]> = {
  rut: ["Pre-rut", "Rut", "Post-rut"], peak: ["Early", "Peak", "Late"],
};
export const stageLabel = (species: string, code: string) =>
  LABELS[RUT.has(species) ? "rut" : "peak"][STAGES.indexOf(code)] ?? code;