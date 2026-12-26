import {housePower} from "../../../mansion/power";
import {LIGHTING_SCENES,LIGHTING_DIMMERS,type LightingSceneId,type LightingDimmer} from "../../../mansion/lighting-scene-model.ts";

const names:Record<LightingDimmer,string>={auditorium:"Hall practicals",hallPendant:"Chandelier",studioCeiling:"Studio ceiling",studioStrip:"Console wash"};
const branch=(key:LightingDimmer)=>key==="hallPendant"?"auditorium":key;
export function lightingScenesPanel(){
 const panel=document.createElement("section");panel.hidden=true;panel.setAttribute("aria-label","Cinema lighting scenes");
 panel.style.cssText="overflow:auto;min-height:0;padding:20px;display:grid;align-content:start;gap:15px;touch-action:pan-y";
 const title=document.createElement("h2");title.textContent="Lighting scenes";panel.append(title);
 const description=document.createElement("p");description.textContent="Select a coordinated hall and control-room scene. Lighting fades smoothly; real breakers, playback and pumps remain independent.";panel.append(description);
 const active=document.createElement("p");active.setAttribute("role","status");panel.append(active);
 const buttons=document.createElement("div");buttons.style.cssText="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:8px";panel.append(buttons);
 const choices=new Map<LightingSceneId,HTMLButtonElement>();
 for(const [id,preset] of Object.entries(LIGHTING_SCENES) as [LightingSceneId,typeof LIGHTING_SCENES[LightingSceneId]][]){
  const b=document.createElement("button");b.type="button";b.textContent=preset.label;b.onclick=()=>{housePower.selectLightingScene(id);refresh(true);};choices.set(id,b);buttons.append(b);
 }
 const details=document.createElement("section");details.setAttribute("aria-label","Lighting target and supply");details.style.cssText="display:grid;gap:8px";panel.append(details);
 const rows=new Map<LightingDimmer,HTMLElement>();
 for(const key of LIGHTING_DIMMERS){
  const row=document.createElement("div");row.style.cssText="display:flex;justify-content:space-between;gap:16px;padding:10px;border:1px solid #405263;border-radius:6px;background:#102031";
  const label=document.createElement("span"),value=document.createElement("strong");label.textContent=names[key];row.append(label,value);details.append(row);rows.set(key,value);
 }
 const note=document.createElement("small");note.textContent="An off breaker stays off. A manual lighting switch restores that branch to full output and marks the scene Custom; the other lights retain their settings.";panel.append(note);
 let last=-Infinity;
 function refresh(force=false){
  const now=performance.now();if(!force&&now-last<150)return;last=now;
  const scene=housePower.lightingScene(),selected=scene==="custom"?"Custom / manual":LIGHTING_SCENES[scene].label;
  const text=selected+(housePower.lightingFading()?" · Fading":" · Ready");if(active.textContent!==text)active.textContent=text;
  for(const [id,b] of choices){const pressed=String(id===scene);if(b.getAttribute("aria-pressed")!==pressed)b.setAttribute("aria-pressed",pressed);}
  for(const [key,row] of rows){
   const actual=key==="hallPendant"?housePower.pendantBrightness():housePower.brightness(branch(key));
   const target=housePower.lightingTarget(key),supply=housePower.status(branch(key));
   const value=`${Math.round(actual*100)}% / ${Math.round(target*100)}% · ${supply}`;
   if(row.textContent!==value)row.textContent=value;
  }
 }
 refresh(true);return {panel,refresh};
}
