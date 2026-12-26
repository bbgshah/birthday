import { Color, MathUtils } from "three";
import { celestialSample } from "./celestial.ts";

// Civil-clock palette. Local device time is sampled once per second.
const stops = [
  { hour: 0, sky: 0x26344c, sun: 0xa7b8ff, strength: .035 },
  { hour: 5, sky: 0x26344c, sun: 0xa7b8ff, strength: .035 },
  { hour: 6.5, sky: 0xc18d84, sun: 0xffb78a, strength: .72 },
  { hour: 9, sky: 0xa7c4dc, sun: 0xffeed5, strength: 1.12 },
  { hour: 16, sky: 0xa7c4dc, sun: 0xffeed5, strength: 1.12 },
  { hour: 18.5, sky: 0xaa7581, sun: 0xffad77, strength: .63 },
  { hour: 20, sky: 0x26344c, sun: 0xa7b8ff, strength: .035 },
  { hour: 24, sky: 0x26344c, sun: 0xa7b8ff, strength: .035 },
].map(stop => ({ ...stop, sky: new Color(stop.sky), sun: new Color(stop.sun) }));

export function createDaylight() {
  const sample = { sky: new Color(), sun: new Color(), strength: 0, angle: 0, celestial:celestialSample(new Date()) };
  let next = -Infinity;
  return (now: number, date?: Date) => {
    if (now < next) return sample;
    next = now + 1_000;
    date ??= new Date();
    const hour = date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;
    const i = stops.findIndex(stop => stop.hour > hour);
    const a = stops[i - 1], b = stops[i];
    const t = MathUtils.smoothstep(hour, a.hour, b.hour);
    sample.sky.copy(a.sky).lerp(b.sky, t);
    sample.sun.copy(a.sun).lerp(b.sun, t);
    sample.strength = MathUtils.lerp(a.strength, b.strength, t);
    sample.angle = Math.PI * MathUtils.clamp((hour - 6) / 13, 0, 1);
    sample.celestial=celestialSample(date);
    return sample;
  };
}
