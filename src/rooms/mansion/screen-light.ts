import { AmbientLight, Color, PointLight, type Object3D } from "three";
import { AmbientLightNode, type NodeBuilder } from "three/webgpu";
import { float, length, max, min, normalWorld, positionWorld, reflectVector, smoothstep, uniform, renderGroup, vec3 } from "three/tsl";
import { AUDITORIUM, SCREEN } from "../auditorium/layout";
import { cinemaWorld } from "./basement";
import { bakeFixture } from "./light-fixtures";
import { housePower } from "./power";

// The picture on the curved screen lights the hall. Two paths share one live colour:
//  - baked: a "screen" probe volume (scripts/bake-lighting.mjs) tinted by the live colour;
//  - analytic: fallback when the loaded bake has no screen volume.
// The same colour also lifts reflections on glossy surfaces, and a very dim floor stops the hall
// going pure black when the house lights are off.
export const BAKED_SCREEN_GAIN = 7;
const ANALYTIC_GAIN = 8;
const DARK_FLOOR = [.105, .11, .13] as const;

// The probe and analytic glow share the live screen sample across render
// pipelines. Render-scoped uniforms refresh the ambient light itself.
export const screenTint = uniform(new Color(0, 0, 0)).setGroup(renderGroup);
const analytic = uniform(1).setGroup(renderGroup);
const hallLights = uniform(1).setGroup(renderGroup);
export const setAnalyticScreenLight = (on: boolean) => { analytic.value = on ? 1 : 0; };
const syncHall = () => { hallLights.value = Number(housePower.on("auditorium")); };
housePower.listen(syncHall);
syncHall();

const corners = [
  cinemaWorld({ x: AUDITORIUM.x1 - .8, y: -.4, z: AUDITORIUM.z1 - .8 }),
  cinemaWorld({ x: AUDITORIUM.x2 + .8, y: AUDITORIUM.height + .4, z: AUDITORIUM.z2 + .8 }),
];
const lo = vec3(...(["x", "y", "z"] as const).map(k => Math.min(corners[0][k], corners[1][k])) as [number, number, number]);
const hi = vec3(...(["x", "y", "z"] as const).map(k => Math.max(corners[0][k], corners[1][k])) as [number, number, number]);
const centre = cinemaWorld({ x: SCREEN.apex + .5, y: SCREEN.bottom + SCREEN.panelHeight / 2, z: SCREEN.z });

class ScreenGlow extends AmbientLight {}
class ScreenGlowNode extends AmbientLightNode {
  override setup(builder: NodeBuilder) {
    const context = builder.context as { irradiance: ReturnType<typeof vec3>; radiance?: ReturnType<typeof vec3> };
    const inside = min(positionWorld.sub(lo), hi.sub(positionWorld));
    const hall = smoothstep(0, .3, min(inside.x, min(inside.y, inside.z)));
    const toScreen = vec3(centre.x, centre.y, centre.z).sub(positionWorld);
    const distance = length(toScreen);
    const direction = toScreen.div(distance.max(.001));
    const reach = float(1).div(distance.div(9).pow(2).add(1));
    const wrap = normalWorld.dot(direction).mul(.55).add(.45).clamp(0, 1);
    const glow = screenTint.mul(wrap.mul(reach).mul(ANALYTIC_GAIN).mul(analytic));
    // Dim, slightly cool ambient with a touch of sky bias: albedo keeps its colour, just darker.
    const dark = vec3(...DARK_FLOOR).mul(normalWorld.y.mul(.25).add(.85)).mul(float(1).sub(hallLights));
    context.irradiance.addAssign(glow.add(dark).mul(hall));
    // Glossy ceiling, silver and leather pick up the picture in their reflections.
    context.radiance?.addAssign(screenTint.mul(max(reflectVector.dot(direction), 0).pow(5).mul(reach).mul(.9).mul(hall)));
    return null;
  }
}
ScreenGlow.registerNode(ScreenGlowNode);
export const createScreenGlow = () => new ScreenGlow();

// Light sources for the bake: a row inside the curve, in front of the panel (cinema-local space).
export function screenFixtures(parent: Object3D) {
  const inner = SCREEN.radius - 1.6, arc = SCREEN.panelWidth / SCREEN.radius;
  const y = SCREEN.bottom + SCREEN.panelHeight / 2;
  for (let k = -2; k <= 2; k++) {
    const t = -Math.PI / 2 + k * arc / 5;
    const light = bakeFixture(new PointLight(0xffffff, 2.2, 32), "screen");
    light.position.set(SCREEN.apex + SCREEN.radius + inner * Math.sin(t), y, SCREEN.z + inner * Math.cos(t));
    parent.add(light);
  }
}

// Average colour of the live picture. Sampled at up to 10 Hz, then eased every frame so the
// room follows the picture smoothly without strobing on cuts.
const probe = document.createElement("canvas");
probe.width = 8; probe.height = 4;
const pixels = probe.getContext("2d", { willReadFrequently: true })!;
const target = new Color();
let source: CanvasImageSource | null = null;
let running = false, dirty = false, last = 0, lastSample = -Infinity;
const linear = (v: number) => (v / 255) ** 2.2;
// Downscale off the render path: drawing a GPU-backed picture straight into a CPU canvas blocks each sample.
let sampling = false;
async function sample() {
  const from = source;
  if (!from) return;
  sampling = true;
  try {
    const small = await createImageBitmap(from, { resizeWidth: 8, resizeHeight: 4, resizeQuality: "low" });
    if (from !== source) { small.close(); return; }
    pixels.drawImage(small, 0, 0);
    small.close();
    const d = pixels.getImageData(0, 0, 8, 4).data;
    let r = 0, g = 0, b = 0;
    for (let i = 0; i < d.length; i += 4) { r += linear(d[i]); g += linear(d[i + 1]); b += linear(d[i + 2]); }
    target.setRGB(r / 32, g / 32, b / 32);
  } catch { target.setRGB(0, 0, 0); /* tainted or unready source: treat as dark */ }
  finally {
    sampling = false;
    // Wake the easing loop if it settled while this sample was in flight.
    if (!running && source) { running = true; last = performance.now(); requestAnimationFrame(tick); }
  }
}
function tick(now: number) {
  const dt = Math.min(.1, (now - last) / 1000 || .016);
  last = now;
  if (dirty && !sampling && now - lastSample >= 100) { dirty=false; lastSample = now; void sample(); }
  const tint = screenTint.value as Color;
  tint.lerp(target, 1 - Math.exp(-dt * 18));
  if (!dirty && Math.max(Math.abs(tint.r-target.r),Math.abs(tint.g-target.g),Math.abs(tint.b-target.b)) < .001) {
    tint.copy(target);
    running=false;
    return;
  }
  requestAnimationFrame(tick);
}
export function watchScreen(next: CanvasImageSource | null) {
  source = next;
  dirty=!!next;
  if(!next)target.setRGB(0,0,0);
  if (!running && next) { running = true; last = performance.now(); requestAnimationFrame(tick); }
}
