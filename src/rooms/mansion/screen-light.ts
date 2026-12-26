import { AmbientLight, Color, PointLight, type Object3D } from "three";
import { AmbientLightNode, type NodeBuilder } from "three/webgpu";
import { float, length, max, min, mix, normalWorld, positionWorld, reflectVector, smoothstep, uniform, renderGroup, vec3 } from "three/tsl";
import { AUDITORIUM, SCREEN } from "../auditorium/layout";
import { cinemaWorld } from "./basement";
import { bakeFixture } from "./light-fixtures";
import { housePower } from "./power";
import { emptyScreenSample,screenColorSample,SCREEN_SAMPLE_WIDTH,SCREEN_SAMPLE_HEIGHT } from "./screen-color-sample.ts";
import {ScreenBitmapGate,SCREEN_BITMAP_DEADLINE} from "./screen-bitmap.ts";

// The picture on the curved screen lights the hall. Two paths share the same spatial sample:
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
export const screenBands = Array.from({length:3},()=>uniform(new Color(0,0,0)).setGroup(renderGroup));
const spatialActive=uniform(0).setGroup(renderGroup);
const analytic = uniform(1).setGroup(renderGroup);
const hallLights = uniform(1).setGroup(renderGroup);
export const setAnalyticScreenLight = (on: boolean) => { analytic.value = on ? 1 : 0; };
const syncHall = () => { hallLights.value = housePower.brightness("auditorium"); };
housePower.listenLighting(syncHall);
syncHall();

const corners = [
  cinemaWorld({ x: AUDITORIUM.x1 - .8, y: -.4, z: AUDITORIUM.z1 - .8 }),
  cinemaWorld({ x: AUDITORIUM.x2 + .8, y: AUDITORIUM.height + .4, z: AUDITORIUM.z2 + .8 }),
];
const lo = vec3(...(["x", "y", "z"] as const).map(k => Math.min(corners[0][k], corners[1][k])) as [number, number, number]);
const hi = vec3(...(["x", "y", "z"] as const).map(k => Math.max(corners[0][k], corners[1][k])) as [number, number, number]);
const centre = cinemaWorld({ x: SCREEN.apex + .5, y: SCREEN.bottom + SCREEN.panelHeight / 2, z: SCREEN.z });
const halfChord=SCREEN.radius*Math.sin(SCREEN.panelWidth/(2*SCREEN.radius));
// The canvas texture is mirrored when projected inside the curved panel.
// Map the positive world-X wall to the left screen band. Distant diffuse
// bounce gradually mixes toward the global color instead of hard stripes.
const sourceU=float(.5).sub(positionWorld.x.sub(centre.x).div(2*halfChord)).clamp(0,1);
const leftCentre=mix(screenBands[0],screenBands[1],smoothstep(1/6,.5,sourceU));
const nearColor=mix(leftCentre,screenBands[2],smoothstep(.5,5/6,sourceU));
const diffuseBlend=smoothstep(18,30,positionWorld.z.sub(centre.z).abs());
export const spatialScreenTint=mix(screenTint,mix(nearColor,screenTint,diffuseBlend),spatialActive);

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
    const glow = spatialScreenTint.mul(wrap.mul(reach).mul(ANALYTIC_GAIN).mul(analytic));
    // Dim, slightly cool ambient with a touch of sky bias: albedo keeps its colour, just darker.
    const dark = vec3(...DARK_FLOOR).mul(normalWorld.y.mul(.25).add(.85)).mul(float(1).sub(hallLights));
    context.irradiance.addAssign(glow.add(dark).mul(hall));
    // Glossy ceiling, silver and leather pick up the picture in their reflections.
    context.radiance?.addAssign(spatialScreenTint.mul(max(reflectVector.dot(direction), 0).pow(5).mul(reach).mul(.9).mul(hall)));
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

// Tiny downscaled sample: three bands, plus an average for deep diffuse
// bounce. No video pixels are transmitted; the source stays on this device.
const probe = document.createElement("canvas");
probe.width = SCREEN_SAMPLE_WIDTH; probe.height = SCREEN_SAMPLE_HEIGHT;
const pixels = probe.getContext("2d", { willReadFrequently: true })!;
const targets = Array.from({length:4},()=>new Color());
const uniforms=[screenTint,...screenBands];
let source: CanvasImageSource | null = null;
let revision=0,directFallback=false;
let running = false, dirty = false, last = 0, lastSample = -Infinity;
let sampling = false,frameRequest=0;
let exportAbort:AbortController|undefined;
const bitmapGate=new ScreenBitmapGate();
function setTargets(sample:ReturnType<typeof screenColorSample>){
  [sample.average,...sample.bands].forEach((rgb,i)=>targets[i].setRGB(...rgb));
}
function wake(){
  if(!running&&!document.hidden){running=true;last=performance.now();frameRequest=requestAnimationFrame(tick);}
}
function remaining(){
  return uniforms.reduce((delta,current,i)=>{
    const a=current.value,b=targets[i];
    return Math.max(delta,Math.abs(a.r-b.r),Math.abs(a.g-b.g),Math.abs(a.b-b.b));
  },0);
}
async function sample() {
  const from = source,token=revision;
  if(!from||document.hidden)return;
  sampling=true;
  const controller=new AbortController();
  exportAbort=controller;
  const current=()=>from===source&&token===revision&&!controller.signal.aborted&&!document.hidden;
  try{
    if(!directFallback){
      try{
        const small=await bitmapGate.export(()=>createImageBitmap(from,{resizeWidth:SCREEN_SAMPLE_WIDTH,resizeHeight:SCREEN_SAMPLE_HEIGHT,resizeQuality:"low"}),SCREEN_BITMAP_DEADLINE,controller.signal);
        try{if(!current())return;pixels.drawImage(small,0,0,SCREEN_SAMPLE_WIDTH,SCREEN_SAMPLE_HEIGHT);}
        finally{small.close();}
      }catch{
        if(!current())return;
        // Some browser/driver combinations reject or never finish an
        // image bitmap export. Read a tiny canvas at a lower frequency instead.
        directFallback=true;
        pixels.drawImage(from,0,0,SCREEN_SAMPLE_WIDTH,SCREEN_SAMPLE_HEIGHT);
      }
    }else pixels.drawImage(from,0,0,SCREEN_SAMPLE_WIDTH,SCREEN_SAMPLE_HEIGHT);
    if(!current())return;
    setTargets(screenColorSample(pixels.getImageData(0,0,SCREEN_SAMPLE_WIDTH,SCREEN_SAMPLE_HEIGHT).data));
    spatialActive.value=1;
  }catch{
    if(current()){
      setTargets(emptyScreenSample());
      // A tainted source must not poison the next, permitted source.
      probe.width=SCREEN_SAMPLE_WIDTH;
    }
  }finally{
    sampling=false;
    if(exportAbort===controller)exportAbort=undefined;
    if(dirty||remaining()>.001)wake();
  }
}
function tick(now:number){
  if(document.hidden){running=false;return;}
  const dt=Math.min(.1,(now-last)/1000||.016);
  last=now;
  const interval=directFallback?250:100;
  if(dirty&&!sampling&&now-lastSample>=interval){dirty=false;lastSample=now;void sample();}
  const blend=1-Math.exp(-dt*18);
  uniforms.forEach((uniform,i)=>uniform.value.lerp(targets[i],blend));
  if(!dirty&&!sampling&&remaining()<.001){
    uniforms.forEach((uniform,i)=>uniform.value.copy(targets[i]));
    if(!source)spatialActive.value=0;
    running=false;
    return;
  }
  frameRequest=requestAnimationFrame(tick);
}
document.addEventListener("visibilitychange",()=>{
  revision++;
  exportAbort?.abort();
  if(document.hidden){
    cancelAnimationFrame(frameRequest);
    running=false;
  }else{
    dirty=!!source;
    lastSample=-Infinity;
    if(dirty||remaining()>.001)wake();
  }
});
export function watchScreen(next:CanvasImageSource|null){
  if(next!==source){exportAbort?.abort();source=next;revision++;directFallback=false;lastSample=-Infinity;}
  dirty=!!next;
  if(!next){setTargets(emptyScreenSample());if(remaining()<=.001)spatialActive.value=0;}
  // Clearing a still picture must also fade it out, even if the sampling
  // loop had already settled. Never keep a stale color after stopping.
  if(next||remaining()>.001)wake();
}
