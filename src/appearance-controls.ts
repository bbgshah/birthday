import {roomLocationControls} from "./room-location-controls.ts";
import {appearance,setAppearance} from "./appearance.ts";
import {DEFAULT_APPEARANCE,DESKTOPS,FINISHES,PHONE_THEMES,type Appearance} from "./appearance-model.ts";
import {phoneInput,savePhoneInput} from "./phone-input.ts";
import {mapPrefs,setMapPrefs} from "./house-map-state.ts";
import "./appearance.css";
const hue=(n:number)=>"#"+n.toString(16).padStart(6,"0");
export function applyHudAppearance(){document.documentElement.classList.toggle("hud-compact",appearance().hudSize==="compact");}
export function appearanceControls(container:HTMLElement){
 const section=document.createElement("section");section.className="local-appearance";
 section.innerHTML='<h2>Local appearance</h2><p>Only this device is changed. Preview before applying; the world does not reload.</p><label>Phone background<select data-choice="phone"></select></label><div class="local-appearance-sample" data-sample="phone"><b>9:41 · Home</b></div><label>PC wallpaper<select data-choice="desktop"></select></label><div class="local-appearance-sample" data-sample="desktop"><b>Desktop preview</b></div><label>Original desk mug finish<select data-choice="cup"></select></label><div class="local-finish-swatch" data-sample="cup"></div><label>Greenhouse planter & frame finish<select data-choice="garden"></select></label><div class="local-finish-swatch" data-sample="garden"></div><button data-widget aria-pressed="false">Desktop clock & calendar: Off</button><label>HUD badge size<select data-choice="hudSize"><option value="standard">Standard</option><option value="compact">Compact</option></select></label><div class="local-appearance-actions"><button data-apply>Apply choices</button><button data-cancel>Discard edits</button></div><button data-reset>Restore appearance defaults</button><p data-status role="status"></p><h2>Optional HUD badges</h2><p>These switches apply immediately. Critical prompts and standing controls stay visible.</p>';
 const select=(key:string)=>section.querySelector<HTMLSelectElement>('[data-choice="'+key+'"]')!;
 for(const [key,items] of [["phone",PHONE_THEMES.map((p,i)=>({id:String(i),name:p.name}))],["desktop",DESKTOPS],["cup",FINISHES],["garden",FINISHES]] as const)for(const item of items)select(key).add(new Option(item.name,item.id));
 const sample=(key:string)=>section.querySelector<HTMLElement>('[data-sample="'+key+'"]')!,widget=section.querySelector<HTMLButtonElement>("[data-widget]")!,status=section.querySelector<HTMLElement>("[data-status]")!;
 let draft=appearance();
 const refresh=()=>{
  for(const key of ["phone","desktop","cup","garden","hudSize"] as const)select(key).value=String(draft[key]);
  sample("phone").style.background=PHONE_THEMES[draft.phone].background;
  const p=DESKTOPS.find(x=>x.id===draft.desktop)!;
  sample("desktop").style.background=p.id==="birthday"?"radial-gradient(circle at 18% 22%,#f9cadb 0 4%,transparent 5%),radial-gradient(circle at 70% 50%,#f9cadb 0 5%,transparent 6%),linear-gradient(135deg,#eeb0c8,#a88cff)":`radial-gradient(ellipse at 70% 20%,${p.colors[2]},transparent 45%),linear-gradient(155deg,${p.colors[0]},${p.colors[1]})`;
  sample("cup").style.background=hue(FINISHES.find(f=>f.id===draft.cup)!.cup);
  const g=FINISHES.find(f=>f.id===draft.garden)!;sample("garden").style.background=`linear-gradient(90deg,${hue(g.pot)} 50%,${hue(g.frame)} 50%)`;
  widget.textContent="Desktop clock & calendar: "+(draft.widget?"On":"Off");widget.setAttribute("aria-pressed",String(draft.widget));
 };
 for(const key of ["phone","desktop","cup","garden","hudSize"] as const)select(key).onchange=()=>{draft={...draft,[key]:key==="phone"?Number(select(key).value):select(key).value} as Appearance;refresh();status.textContent="Preview only · Apply to save."};
 widget.onclick=()=>{draft={...draft,widget:!draft.widget};refresh();status.textContent="Preview only · Apply to save.";};
 section.querySelector<HTMLButtonElement>("[data-apply]")!.onclick=()=>{setAppearance(draft);draft=appearance();refresh();status.textContent="Applied to this device.";};
 section.querySelector<HTMLButtonElement>("[data-cancel]")!.onclick=()=>{draft=appearance();refresh();status.textContent="Unapplied changes discarded.";};
 section.querySelector<HTMLButtonElement>("[data-reset]")!.onclick=()=>{draft={...DEFAULT_APPEARANCE};refresh();status.textContent="Defaults preview · Apply to save.";};
 for(const [label,read,write] of [
  ["Room location",()=>phoneInput().locationIndicator,()=>{savePhoneInput({...phoneInput(),locationIndicator:!phoneInput().locationIndicator});window.dispatchEvent(new Event("phone:preferences"));}],
  ["Route guidance",()=>mapPrefs().guidance,()=>setMapPrefs({guidance:!mapPrefs().guidance})],
  ["Interaction hints",()=>mapPrefs().interactionHints,()=>setMapPrefs({interactionHints:!mapPrefs().interactionHints})],
 ] as const){
  const b=document.createElement("button");const update=()=>{b.textContent=label+": "+(read()?"On":"Off");b.setAttribute("aria-pressed",String(read()));};
  b.onclick=()=>{write();update();};b.addEventListener("focus",update);update();section.append(b);
 }
 roomLocationControls(section);
 refresh();container.append(section);
}
