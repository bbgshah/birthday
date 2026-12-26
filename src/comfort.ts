import {roomLocationControls} from "./room-location-controls.ts";
import {DEFAULT_MOVEMENT,movementOptions,saveMovementOptions} from "./movement-preferences.ts";
import {DEFAULT_PHONE_INPUT,PHONE_SHORTCUTS,phoneInput,savePhoneInput,type PhoneShortcut} from "./phone-input.ts";
import {phoneHapticControls} from "./phone-haptics-ui.ts";
import type {PhoneEdgeMode} from "./phone-edge-gesture.ts";
import { GRAPHICS_KEY } from "./graphics-settings";

const readOption=(key:string)=>{try{return localStorage.getItem(key)==="1";}catch{return false;}};
function apply(){
  document.documentElement.classList.toggle("gentle-motion",readOption("rail-motion"));
  document.documentElement.classList.toggle("gentle-flash",readOption("rail-flash"));
}
apply();
export function movementControls(container:HTMLElement){
  const controls=document.createElement("section");controls.className="phone-input-options";
  controls.innerHTML='<h2>Movement & captions</h2><label>Touch walking sensitivity <select aria-label="Touch walking sensitivity"></select></label><label>Touch looking sensitivity <select aria-label="Touch looking sensitivity"></select></label>';
  const [walk,look]=controls.querySelectorAll("select");
  for(const select of [walk,look])for(const [value,name] of [[.5,"Low"],[.75,"Gentle"],[1,"Normal"],[1.25,"High"],[1.5,"Very high"]] as const)select.add(new Option(name,String(value)));
  let p=movementOptions();
  const update=(patch:Partial<typeof p>)=>{p={...movementOptions(),...patch};saveMovementOptions(p);refresh();window.dispatchEvent(new Event("movement:preferences"));};
  walk.onchange=()=>update({walkSensitivity:Number(walk.value)});
  look.onchange=()=>update({lookSensitivity:Number(look.value)});
  const buttons=(["toggleWalk","levelHorizon","captions"] as const).map((key,i)=>{
    const b=document.createElement("button");b.type="button";b.textContent=["Toggle walking (desktop)","Stabilize camera horizon","Sound captions"][i];b.onclick=()=>update({[key]:!movementOptions()[key]});controls.append(b);
    return ()=>{b.dataset.value=p[key]?"On":"Off";b.setAttribute("aria-pressed",String(p[key]));};
  });
  const reset=document.createElement("button");reset.type="button";reset.textContent="Restore movement defaults";reset.onclick=()=>update(DEFAULT_MOVEMENT);controls.append(reset);
  function refresh(){walk.value=String(p.walkSensitivity);look.value=String(p.lookSensitivity);buttons.forEach(sync=>sync());}
  controls.addEventListener("focusin",()=>{p=movementOptions();refresh();});refresh();container.append(controls);
}
export function phoneControls(container:HTMLElement){
  const controls=document.createElement("section");
  controls.className="phone-input-options";
  controls.innerHTML='<h2>Phone controls</h2><label>Desktop shortcut <select aria-label="Desktop phone shortcut"></select></label><label>Text size <select aria-label="Phone text size"><option value="1">Standard</option><option value="1.15">Larger</option><option value="1.35">Largest</option></select></label><label>One-hand phone swipe <select aria-label="One-hand phone swipe"><option value="either">Either lower side</option><option value="left">Lower left side</option><option value="right">Lower right side</option><option value="off">Off (two fingers)</option></select></label>';
  const [shortcut,font,edge]=controls.querySelectorAll("select");
  for(const code of PHONE_SHORTCUTS)shortcut.add(new Option(code.slice(3),code));
  let options=phoneInput();
  const change=(patch:Partial<typeof options>)=>{options={...phoneInput(),...patch};savePhoneInput(options);refresh();window.dispatchEvent(new Event("phone:preferences"));};
  shortcut.onchange=()=>{change({shortcut:shortcut.value as PhoneShortcut});};
  font.onchange=()=>{change({fontScale:Number(font.value)});};
  edge.onchange=()=>change({edgeSwipe:edge.value as PhoneEdgeMode});
  const toggles=(["tapFeedback","largeTargets","locationIndicator","hideScreen"] as const).map((key,i)=>{
    const b=document.createElement("button");b.type="button";
    const update=()=>{b.textContent=["Visual tap feedback","Larger touch controls","Room location indicator","Hide my screen from party"][i];b.dataset.value=options[key]?"On":"Off";b.setAttribute("aria-pressed",String(options[key]));};
    b.onclick=()=>change({[key]:!phoneInput()[key]});update();controls.append(b);return update;
  });
  const refreshLocation=roomLocationControls(controls);
  const reset=document.createElement("button");reset.type="button";reset.textContent="Restore phone control defaults";
  function refresh(){shortcut.value=options.shortcut;font.value=String(options.fontScale);edge.value=options.edgeSwipe;toggles.forEach(update=>update());refreshLocation();}
  controls.addEventListener("focusin",()=>{options=phoneInput();refresh();});
  reset.onclick=()=>{change(DEFAULT_PHONE_INPUT);feedback.refresh();};refresh();
  controls.append(reset);container.append(controls);const feedback=phoneHapticControls(container);movementControls(container);
}
export function comfort(container:HTMLElement){
  const heading=document.createElement("h2");
  heading.textContent="Comfort & support";container.append(heading);
  for(const [key,title] of [["rail-motion","Reduced motion"],["rail-flash","Reduced flashes"]]){
    const button=document.createElement("button");
    const sync=()=>{
      const on=readOption(key);
      button.textContent=title;button.dataset.value=on?"On":"Off";button.setAttribute("aria-pressed",String(on));
    };
    sync();
    button.onclick=()=>{
      try{localStorage.setItem(key,button.dataset.value==="On"?"0":"1");}catch{}sync();apply();
      window.dispatchEvent(new Event("rail-options"));
    };
    container.append(button);
  }
  phoneControls(container);
  const report=document.createElement("button");
  report.textContent="Copy bug report";
  report.onclick=async()=>{
    const room=(window as Window & {Room?:{rooms:{current():string}}}).Room;
    try {
      const saved=JSON.parse(localStorage.getItem(GRAPHICS_KEY)||"{}");
      const {q,res,reflections,fps,drs}=saved;
      const data={room:room?.rooms.current(),q,res,reflections,fps,drs,screen:[innerWidth,innerHeight],
        engine:navigator.userAgent,webgpu:"gpu" in navigator,worklet:typeof AudioWorkletNode!=="undefined",
        isolated:crossOriginIsolated,online:navigator.onLine,at:new Date().toISOString()};
      await navigator.clipboard.writeText(JSON.stringify(data,null,2));
      report.textContent="Copied · paste into your report";
    }catch{report.textContent="Clipboard unavailable · retry";}
  };
  container.append(report);
}
