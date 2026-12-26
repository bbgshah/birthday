import { GRAPHICS_PRESETS, presetForDevice, REFLECTION_OPTIONS } from "./graphics-settings.ts";

type Quality = keyof typeof GRAPHICS_PRESETS;
type Preferences = Record<string, unknown> & {q: Quality};
export function isGraphicsNoop(settings: Preferences, key: string, value: string, mobile: boolean, retryEffects: boolean) {
  if (retryEffects && (key === "q" || key === "reflections")) return false;
  if (key === "q" && Object.hasOwn(GRAPHICS_PRESETS, value)) {
    // Re-selecting a preset still restores custom overrides, but an already
    // identical preset must not reset the adaptive resolution controller.
    return Object.entries(presetForDevice(value as Quality, mobile)).every(([k,v]) => settings[k] === v);
  }
  return String(settings[key]) === value;
}

type RenderStatus = {
  preferences: Pick<Preferences,"q"> & {res:string;reflections:string};
  native:boolean; hdr:boolean; hdrRequested:boolean; lost:boolean;
  width:number; height:number; ratio:number; effects?:string;
  effectsRequested:boolean; advancedRequested:boolean;
};
const presetLabels = {low:"Low",med:"Medium",high:"High",ultra:"Ultra"} as const;
export function graphicsStatusLines(s: RenderStatus) {
  const requestedScale=s.preferences.res==="auto"?"Auto":`${Math.round(Number(s.preferences.res)*100)}%`;
  const reflections=REFLECTION_OPTIONS.find(([key])=>key===s.preferences.reflections)?.[1]??"Unknown";
  const choice=`Selected: ${presetLabels[s.preferences.q]} · ${requestedScale} scale · ${reflections} reflections`;
  if(s.lost) return [choice,"Renderer recovering · settings retained","Live buffer and effects will update when rendering resumes."];
  const backend=`${s.native?"WebGPU":"WebGL 2 compatibility"} · ${s.hdr?"HDR active":s.hdrRequested?"SDR fallback":"SDR active"}`;
  const buffer=Number.isFinite(s.ratio)&&s.ratio>0&&s.width>0&&s.height>0
    ? `Live buffer: ${s.width} × ${s.height} · ${Math.round(s.ratio*100)}% CSS scale`:"Live buffer: waiting for rendering";
  const effect=s.effects==="ssao-fxaa"?"SSAO + FXAA + bloom":
    s.effects==="contact"?(s.advancedRequested?"Contact shading + bloom (simpler path)":"Contact shading + bloom"):
    s.effects==="off"?(s.effectsRequested?"Off (protected or fallback path)":"Off"):"Waiting for rendering";
  return [choice,backend,buffer,`Last rendered effects: ${effect}`];
}

// Stable markup is morphed by the native Home Hub. Updates write only
// changed text, so keyboard focus and the scroll position remain untouched.
export const GRAPHICS_STATUS_MARKUP='<section class="graphics-live-status" aria-label="Current graphics status"><strong>On this device</strong><p data-gfx-status="0"></p><p data-gfx-status="1"></p><p data-gfx-status="2"></p><p data-gfx-status="3"></p><small>Settings apply locally without reloading. Buffer limits and adaptive resolution can reduce the live scale. Display mode is chosen at entry.</small></section>';
export function refreshGraphicsStatus(root: ParentNode, s: RenderStatus) {
  const panel=root.querySelector(".graphics-live-status");
  if(!panel)return;
  const lines=graphicsStatusLines(s);
  for(let i=0;i<4;i++){
    const line=panel.querySelector<HTMLElement>(`[data-gfx-status="${i}"]`);
    if(!line)continue;
    const next=lines[i]??"";
    if(line.textContent!==next)line.textContent=next;
    line.hidden=!next;
  }
}
