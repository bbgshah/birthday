import {DEFAULT_PHONE_INPUT,PHONE_SHORTCUTS,phoneInput,savePhoneInput,type PhoneShortcut} from "./phone-input.ts";
import { GRAPHICS_KEY } from "./graphics-settings";

const readOption=(key:string)=>{try{return localStorage.getItem(key)==="1";}catch{return false;}};
function apply(){
  document.documentElement.classList.toggle("gentle-motion",readOption("rail-motion"));
  document.documentElement.classList.toggle("gentle-flash",readOption("rail-flash"));
}
apply();
export function phoneControls(container:HTMLElement){
  const controls=document.createElement("section");
  controls.className="phone-input-options";
  controls.innerHTML='<h2>Phone controls</h2><label>Desktop shortcut <select aria-label="Desktop phone shortcut"></select></label><label>Text size <select aria-label="Phone text size"><option value="1">Standard</option><option value="1.15">Larger</option><option value="1.35">Largest</option></select></label>';
  const [shortcut,font]=controls.querySelectorAll("select");
  for(const code of PHONE_SHORTCUTS)shortcut.add(new Option(code.slice(3),code));
  let options=phoneInput();
  const change=(patch:Partial<typeof options>)=>{options={...phoneInput(),...patch};savePhoneInput(options);refresh();window.dispatchEvent(new Event("phone:preferences"));};
  shortcut.onchange=()=>{change({shortcut:shortcut.value as PhoneShortcut});};
  font.onchange=()=>{change({fontScale:Number(font.value)});};
  const toggles=(["tapFeedback","largeTargets","locationIndicator"] as const).map((key,i)=>{
    const b=document.createElement("button");b.type="button";
    const update=()=>{b.textContent=["Visual tap feedback","Larger touch controls","Room location indicator"][i];b.dataset.value=options[key]?"On":"Off";b.setAttribute("aria-pressed",String(options[key]));};
    b.onclick=()=>change({[key]:!phoneInput()[key]});update();controls.append(b);return update;
  });
  const reset=document.createElement("button");reset.type="button";reset.textContent="Restore phone control defaults";
  function refresh(){shortcut.value=options.shortcut;font.value=String(options.fontScale);toggles.forEach(update=>update());}
  controls.addEventListener("focusin",()=>{options=phoneInput();refresh();});
  reset.onclick=()=>change(DEFAULT_PHONE_INPUT);refresh();
  controls.append(reset);container.append(controls);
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
