import { Color, ColorManagement, Scene, Vector3, type Group } from "three";
import { createHouse } from "../src/house";
import { CONTROL_ROOMS } from "../src/rooms/auditorium/layout";
import { ORIGINAL_ROOM } from "../src/rooms/mansion/archive-layout";
import { BASEMENT_Y, cinemaLocal } from "../src/rooms/mansion/basement";
import { CORE, ROOF_Y, SUITES, UPPER, estateFloor, within } from "../src/rooms/mansion/layout";
import { LIGHT_LAYERS, type Fixture, type LightLayer } from "../src/rooms/mansion/light-fixtures";

const STEP = .8, RANGE = 24;
const ORIGIN = new Vector3(-10, -15.2, -61.6);
const NX = 78, NY = 38, NZ = 124;
const COLORS = { fixed: 0xffe0b7, bedroom: 0xffdec1, studioCeiling: 0xffe6c4, studioStrip: 0xffd9a8 };

function bakeLayer(fixtures: Fixture[], layer: LightLayer) {
  const samples = new Float32Array(NX * NY * NZ * 4);
  const pos = new Vector3(), target = new Vector3(), base = new Vector3(), axis = new Vector3();
  const sample = new Vector3(), delta = new Vector3();
  for (const fixture of fixtures) {
    fixture.getWorldPosition(base);
    const spot = "isSpotLight" in fixture ? fixture : null;
    if (spot) axis.copy(base).sub(spot.target.getWorldPosition(target)).normalize();
    const outer = spot ? Math.cos(spot.angle) : 0;
    const inner = spot ? Math.cos(spot.angle * (1 - spot.penumbra)) : 1;
    const original = base.y >= 0 && base.y < UPPER && within(ORIGINAL_ROOM, base.x, base.z);
    const upper = layer === "bedroom" && !original ? SUITES.find(room => within(room, base.x, base.z)) : undefined;
    const basement = base.y < BASEMENT_Y + 11;
    const studio = layer === "studioCeiling" || layer === "studioStrip";
    const estate = !basement && !original && within(CORE, base.x, base.z, -.24);
    const span = fixture.userData.panelSpan ?? 0;
    const count = span ? Math.ceil(span / .72) + 1 : 1;
    const power = fixture.intensity / count;
    const radius = fixture.distance;
    const low = (center: number, origin: number) => Math.max(1, Math.floor((center - radius - origin) / STEP));
    const high = (center: number, origin: number, count: number) => Math.min(count - 1, Math.ceil((center + radius - origin) / STEP));
    for (let emitter = 0; emitter < count; emitter++) {
      pos.copy(base);
      if (span) pos.z += span * (emitter / (count - 1) - .5);
      for (let z = low(pos.z, ORIGIN.z); z < high(pos.z, ORIGIN.z, NZ); z++) {
        for (let y = low(pos.y, ORIGIN.y); y < high(pos.y, ORIGIN.y, NY); y++) {
          for (let x = low(pos.x, ORIGIN.x); x < high(pos.x, ORIGIN.x, NX); x++) {
            sample.set(ORIGIN.x + (x + .5) * STEP, ORIGIN.y + (y + .5) * STEP, ORIGIN.z + (z + .5) * STEP);
            if (original && (sample.y < -.4 || sample.y > 3.6 || !within(ORIGINAL_ROOM, sample.x, sample.z, -.42))) continue;
            if (upper && (sample.y < UPPER - .4 || !within(upper, sample.x, sample.z, -.42))) continue;
            if (basement) {
              if (sample.y > BASEMENT_Y + 11) continue;
              const local = cinemaLocal(sample);
              if (studio !== (local.y < 3.25 && within(CONTROL_ROOMS[0], local.x, local.z, -.12))) continue;
            } else if (sample.y < -.4 || (pos.y >= ROOF_Y) !== (sample.y > 9.2)) {
              continue;
            }
            delta.subVectors(pos, sample);
            const distance = delta.length();
            if (distance >= radius || distance < .01) continue;
            delta.multiplyScalar(1 / distance);
            let mask = 1;
            if (estate && (pos.y - 4.1) * (sample.y - 4.1) < 0) {
              const t = (4.1 - sample.y) / (pos.y - sample.y);
              if (estateFloor(sample.x + t * (pos.x - sample.x), sample.z + t * (pos.z - sample.z), UPPER) === UPPER) {
                mask = .07;
              }
            }
            const cone = spot ? Math.max(0, Math.min(1, (delta.dot(axis) - outer) / Math.max(.001, inner - outer))) : 1;
            const cutoff = 1 - (distance / radius) ** 4;
            const falloff = cutoff ** 2 / (distance ** 2 + (span ? 1.15 : .46));
            const direct = power * falloff * cone ** 2 * (3 - 2 * cone) * mask;
            // A broad diffuse term approximates the first bounce off plaster and stone.
            const bounce = span ? .23 * power * falloff * mask : 0;
            const i = 4 * (x + NX * (y + NY * z));
            samples[i] += delta.x * direct;
            samples[i + 1] += delta.y * direct;
            samples[i + 2] += delta.z * direct;
            samples[i + 3] += direct + bounce;
          }
        }
      }
    }
  }
  const min = [NX, NY, NZ], max = [0, 0, 0];
  for (let z = 1; z < NZ - 1; z++) for (let y = 1; y < NY - 1; y++) for (let x = 1; x < NX - 1; x++) {
    if (samples[4 * (x + NX * (y + NY * z)) + 3] < .005) continue;
    min[0] = Math.min(min[0], x - 1); max[0] = Math.max(max[0], x + 1);
    min[1] = Math.min(min[1], y - 1); max[1] = Math.max(max[1], y + 1);
    min[2] = Math.min(min[2], z - 1); max[2] = Math.max(max[2], z + 1);
  }
  if (min[0] === NX) throw new Error(`Empty light layer: ${layer}`);
  const size = max.map((n, i) => n - min[i] + 1);
  const data = new Uint8Array(size.reduce((a, b) => a * b, 4));
  let out = 0;
  for (let z = min[2]; z <= max[2]; z++) for (let y = min[1]; y <= max[1]; y++) for (let x = min[0]; x <= max[0]; x++) {
    const i = 4 * (x + NX * (y + NY * z));
    const energy = samples[i + 3];
    // A dark border keeps trilinear lookups outside the volume from leaking light.
    const edge = x === min[0] || x === max[0] || y === min[1] || y === max[1] || z === min[2] || z === max[2];
    const alpha = !edge && energy >= .005 ? Math.round(255 * Math.sqrt(Math.min(1, energy / RANGE))) : 0;
    for (let c = 0; c < 3; c++) data[out++] = alpha ? Math.min(255, 8 * Math.round(16 * (1 + samples[i + c] / energy))) : 128;
    data[out++] = alpha;
  }
  const colors = new Color(COLORS[layer]).toArray();
  return { layout: { layer, origin: ORIGIN.toArray().map((n, i) => n + min[i] * STEP), size, step: STEP, colors, bytes: data.length }, data };
}

function compileProbes(roots: Group[]) {
  const layers = new Map<LightLayer, Fixture[]>();
  for (const root of roots) root.traverse(object => {
    const fixture = object as Fixture;
    const layer = fixture.userData.bakeLayer;
    if (!layer) return;
    const list = layers.get(layer) ?? [];
    list.push(fixture);
    layers.set(layer, list);
  });
  const volumes = LIGHT_LAYERS.map(layer => bakeLayer(layers.get(layer) ?? [], layer));
  const header = new TextEncoder().encode(JSON.stringify(volumes.map(v => v.layout)));
  const output = new Uint8Array(volumes.reduce((size, v) => size + v.data.length, header.length + 4));
  new DataView(output.buffer).setUint32(0, header.length, true);
  output.set(header, 4);
  let offset = header.length + 4;
  for (const { data } of volumes) {
    output.set(data, offset);
    offset += data.length;
  }
  return output;
}

export function bakeMansion() {
  ColorManagement.enabled = false;
  const house = createHouse({ root: new Scene(), interact() {} });
  return compileProbes(house.groups);
}
