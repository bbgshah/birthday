export const GRAPHICS_KEY = "birthday-gfx5";
export type Reflections = "off" | "live" | "high";

export const GRAPHICS_PRESETS = {
  low: { q: "low", res: "0.75", an: "2", reflections: "off", md: 0 },
  med: { q: "med", res: "auto", an: "4", reflections: "off", md: 0 },
  high: { q: "high", res: "auto", an: "8", reflections: "live", md: 1 },
  ultra: { q: "ultra", res: "1.5", an: "16", reflections: "high", md: 1 },
} as const;
export const REFLECTION_OPTIONS = [["off", "Off"], ["live", "Live"], ["high", "High"]] as const;

export function loadGraphics() {
  const defaults = { ...GRAPHICS_PRESETS.med, fps: "0", meter: 0, drs: 1 };
  try {
    const saved = JSON.parse(localStorage.getItem(GRAPHICS_KEY) ?? "null");
    if (!saved || typeof saved !== "object") return defaults;
    const { rt, pt, reflections, q, res, an, fps, meter, drs, md } = saved;
    return {
      ...defaults,
      ...(Object.hasOwn(GRAPHICS_PRESETS, q) ? { q } : {}),
      ...(typeof res === "string" ? { res } : {}),
      ...(typeof an === "string" ? { an } : {}),
      ...(typeof fps === "string" ? { fps } : {}),
      meter: Number(Boolean(meter)),
      drs: drs === undefined ? defaults.drs : Number(Boolean(drs)),
      md: Number(Boolean(md ?? (q === "high" || q === "ultra"))),
      reflections: REFLECTION_OPTIONS.some(([value]) => value === reflections) ? reflections as Reflections :
        rt ? pt ? "high" : "live" : "off",
    };
  } catch {
    return defaults;
  }
}
