import {
  AmbientLight, Data3DTexture, LinearFilter, Vector3,
  type Group, type PointLight, type Scene, type SpotLight,
} from "three";
import { AmbientLightNode, type NodeBuilder } from "three/webgpu";
import { float, normalWorld, positionWorld, texture3D, vec3 } from "three/tsl";
import { CONTROL_ROOMS } from "../auditorium/layout";
import { ORIGINAL_ROOM } from "./archive-layout";
import { BASEMENT_Y, cinemaLocal } from "./basement";
import { SUITES, UPPER, within } from "./layout";

type Layer = "fixed" | "bedroom" | "studioCeiling" | "studioStrip";
type Fixture = PointLight | SpotLight;
const COLORS = { fixed: 0xffddab, bedroom: 0xffdcad, studioCeiling: 0xffe6c4, studioStrip: 0xffd9a8 };

export function bakeFixture(light: Fixture, layer: Layer) {
  light.userData.bakeLayer = layer;
  return light;
}

const STEP = .75;
const ORIGIN = new Vector3(-8, -15, -60);
const NX = 72, NY = 36, NZ = 116;
const RANGE = 32;
const SIZE = new Vector3(NX * STEP, NY * STEP, NZ * STEP);

class BakedInteriorLight extends AmbientLight {
  constructor(public field: Data3DTexture, color: number) {
    super(color);
  }
}
class BakedInteriorNode extends AmbientLightNode {
  override setup(builder: NodeBuilder) {
    const light = this.light as BakedInteriorLight;
    const uv = positionWorld.sub(vec3(ORIGIN.x, ORIGIN.y, ORIGIN.z)).div(vec3(SIZE.x, SIZE.y, SIZE.z));
    const probe = texture3D(light.field, uv).level(float(0)).toVar();
    const direction = probe.rgb.mul(2).sub(1);
    // A first-order approximation of incident light plus a small diffuse fill.
    const facing = normalWorld.dot(direction).mul(.75).add(.25).clamp(0, 1);
    const energy = probe.a.mul(probe.a).mul(RANGE);
    const { colorNode } = this as unknown as { colorNode: ReturnType<typeof vec3> };
    const context = builder.context as { irradiance: ReturnType<typeof vec3> };
    context.irradiance.addAssign(colorNode.mul(facing.mul(energy)));
    return null;
  }
}
BakedInteriorLight.registerNode(BakedInteriorNode);

function bakeLayer(fixtures: Fixture[], layer: Layer) {
  const samples = new Float32Array(NX * NY * NZ * 4);
  const pos = new Vector3(), target = new Vector3(), axis = new Vector3(), sample = new Vector3(), delta = new Vector3();
  for (const fixture of fixtures) {
    fixture.getWorldPosition(pos);
    const spot = "isSpotLight" in fixture ? fixture : null;
    if (spot) axis.copy(pos).sub(spot.target.getWorldPosition(target)).normalize();
    const outer = spot ? Math.cos(spot.angle) : 0;
    const inner = spot ? Math.cos(spot.angle * (1 - spot.penumbra)) : 1;
    const original = pos.y < UPPER && within(ORIGINAL_ROOM, pos.x, pos.z);
    const bedroom = layer === "bedroom" && !original ? SUITES.find(room => within(room, pos.x, pos.z)) : undefined;
    const studio = layer === "studioCeiling" || layer === "studioStrip";
    const radius = fixture.distance;
    const low = (center: number, origin: number) => Math.max(0, Math.floor((center - radius - origin) / STEP));
    const high = (center: number, origin: number, count: number) => Math.min(count, Math.ceil((center + radius - origin) / STEP));
    for (let z = low(pos.z, ORIGIN.z); z < high(pos.z, ORIGIN.z, NZ); z++) {
      for (let y = low(pos.y, ORIGIN.y); y < high(pos.y, ORIGIN.y, NY); y++) {
        for (let x = low(pos.x, ORIGIN.x); x < high(pos.x, ORIGIN.x, NX); x++) {
          sample.set(ORIGIN.x + (x + .5) * STEP, ORIGIN.y + (y + .5) * STEP, ORIGIN.z + (z + .5) * STEP);
          if (original && (sample.y < -.35 || sample.y > 3.45 || !within(ORIGINAL_ROOM, sample.x, sample.z, -.28))) continue;
          if (bedroom && (sample.y < UPPER - STEP / 2 || !within(bedroom, sample.x, sample.z, -STEP / 2))) continue;
          if (pos.y < BASEMENT_Y + 12) {
            // The solid basement ceiling blocks the cinema coves from the salon above.
            if (sample.y > BASEMENT_Y + 12 + STEP / 2) continue;
            const local = cinemaLocal(sample);
            const inStudio = local.y < 3.25 && within(CONTROL_ROOMS[0], local.x, local.z, -.12);
            if (studio !== inStudio) continue;
          }
          delta.subVectors(pos, sample);
          const distance = delta.length();
          if (distance >= radius || distance < .01) continue;
          delta.multiplyScalar(1 / distance);
          const cone = spot ? Math.min(1, Math.max(0, (delta.dot(axis) - outer) / Math.max(.001, inner - outer))) : 1;
          const cutoff = 1 - (distance / radius) ** 4;
          const weight = fixture.intensity * cutoff ** 2 * cone ** 2 * (3 - 2 * cone) / Math.max(.25, distance ** 2);
          const i = 4 * (x + NX * (y + NY * z));
          samples[i] += delta.x * weight;
          samples[i + 1] += delta.y * weight;
          samples[i + 2] += delta.z * weight;
          samples[i + 3] += weight;
        }
      }
    }
  }
  const values = new Uint8Array(samples.length);
  for (let i = 0; i < samples.length; i += 4) {
    const energy = samples[i + 3];
    for (let c = 0; c < 3; c++) values[i + c] = Math.round(127.5 * (1 + samples[i + c] / (energy || 1)));
    values[i + 3] = Math.round(255 * Math.sqrt(Math.min(1, energy / RANGE)));
  }
  const field = new Data3DTexture(values, NX, NY, NZ);
  field.minFilter = field.magFilter = LinearFilter;
  field.needsUpdate = true;
  return field;
}

/** Bake the fixed fixture layout once, then control each layer with a single uniform. */
export function installBakedFixtures(scene: Scene, roots: Group[]) {
  const layers = new Map<Layer, Fixture[]>();
  for (const root of roots) root.traverse(object => {
    const layer = object.userData.bakeLayer as Layer | undefined;
    if (!layer) return;
    const fixtures = layers.get(layer) ?? [];
    fixtures.push(object as Fixture);
    layers.set(layer, fixtures);
  });

  const updates: (() => void)[] = [];
  for (const [layer, fixtures] of layers) {
    const initial = fixtures.reduce((sum, light) => sum + light.intensity, 0);
    const light = new BakedInteriorLight(bakeLayer(fixtures, layer), COLORS[layer]);
    scene.add(light);
    for (const fixture of fixtures) fixture.visible = false;
    if (layer !== "fixed") updates.push(() => {
      light.intensity = fixtures.reduce((sum, fixture) => sum + fixture.intensity, 0) / initial;
    });
  }
  return () => { for (const update of updates) update(); };
}
