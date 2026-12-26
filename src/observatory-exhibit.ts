import {OBSERVATORY_TARGETS,azimuthName,gameStarMap,skyAngles,skyMapPoint,skyTargetId,telescopeTarget,type ObservatoryTarget} from "./observatory-sky-model.ts";
import "./observatory-exhibit.css";
type ObservatoryControls={
 target:()=>ObservatoryTarget;select:(id:ObservatoryTarget)=>void;tracking:()=>boolean;setTracking:(on:boolean)=>void;powered:()=>boolean;
};
const svgNS="http://www.w3.org/2000/svg";
function svg<K extends keyof SVGElementTagNameMap>(tag:K,attrs:Record<string,string|number>={}){
 const el=document.createElementNS(svgNS,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));return el;
}
const point=(x:number,y:number)=>[150+x*118,150+y*118];
const format=(n:number)=>String(Math.round(n));
export function createObservatoryExhibit(controls:ObservatoryControls){
 let dialog:HTMLDialogElement|undefined,timer=0,render:(()=>void)|undefined;
 function stop(){clearInterval(timer);timer=0;}
 function close(){if(dialog?.open){stop();dialog.close();}}
 function open(){
  if(dialog?.open)return;
  if(!dialog){
   dialog=document.createElement("dialog");dialog.className="observatory-exhibit";dialog.setAttribute("aria-labelledby","observatory-exhibit-title");
   dialog.innerHTML='<form method="dialog" class="observatory-close"><button type="submit" aria-label="Close star chart">Close</button></form><h2 id="observatory-exhibit-title">North Observatory</h2><p>Game sky chart · north at top, zenith at centre. These are procedural stars in this mansion, not a real-world star catalogue. The Moon is a mean-cycle approximation using your device clock.</p><svg class="observatory-chart" viewBox="0 0 300 300" role="group" aria-label="Interactive game sky chart"></svg><p class="observatory-clock"></p><p class="observatory-readout"></p><p class="observatory-power"></p><div class="observatory-targets" role="group" aria-label="Shared telescope target"></div><button class="observatory-tracking" type="button"></button><p>Targets and tracking apply to the shared telescope. Daylight and clouds may obscure the selected point; the Moon parks when not visible. The chart does not point the player camera or use live astronomical data.</p>';
   const d=dialog,chart=d.querySelector<SVGSVGElement>("svg")!,choices=d.querySelector(".observatory-targets")!,toggle=d.querySelector<HTMLButtonElement>(".observatory-tracking")!,readout=d.querySelector<HTMLElement>(".observatory-readout")!,clock=d.querySelector<HTMLElement>(".observatory-clock")!,power=d.querySelector<HTMLElement>(".observatory-power")!;
   const field=gameStarMap();chart.append(svg("circle",{cx:150,cy:150,r:118,class:"observatory-horizon"}));
   for(const r of [39,79])chart.append(svg("circle",{cx:150,cy:150,r,class:"observatory-grid"}));
   for(const [x1,y1,x2,y2] of [[32,150,268,150],[150,32,150,268]])chart.append(svg("line",{x1,y1,x2,y2,class:"observatory-grid"}));
   for(const [label,x,y] of [["N",150,23],["E",279,155],["S",150,286],["W",21,155]] as const){const el=svg("text",{x,y,"text-anchor":"middle",class:"observatory-direction"});el.textContent=label;chart.append(el);}
   for(const star of field.points){const m=skyMapPoint(star.direction)!,[cx,cy]=point(m.x,m.y);chart.append(svg("circle",{cx,cy,r:1+star.intensity*1.1,fill:star.warmth>.5?"#f9dda6":"#badaff",opacity:.3+star.intensity*.65,"aria-hidden":"true","pointer-events":"none"}));}
   const markers=new Map<ObservatoryTarget,SVGGElement>(),buttons=new Map<ObservatoryTarget,HTMLButtonElement>();
   const choose=(id:ObservatoryTarget)=>{if(!skyTargetId(id))return;controls.select(id);controls.setTracking(true);render?.();};
   for(const t of OBSERVATORY_TARGETS){
    const b=document.createElement("button");b.type="button";b.textContent=t.name;b.dataset.target=t.id;b.onclick=()=>choose(t.id);choices.append(b);buttons.set(t.id,b);
    const g=svg("g",{role:"button",tabindex:0,"aria-label":"Aim at "+t.name,class:"observatory-marker","data-target":t.id});
    g.append(svg("circle",{r:t.id==="moon"?7:5,class:"observatory-marker-dot"}),svg("circle",{r:12,class:"observatory-marker-hit"}));
    const title=svg("title");title.textContent=t.name;g.append(title);g.onclick=()=>choose(t.id);g.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();choose(t.id);}});
    chart.append(g);markers.set(t.id,g);
   }
   toggle.onclick=()=>{controls.setTracking(!controls.tracking());render?.();};
   render=()=>{
    const date=new Date(),id=controls.target(),active=controls.tracking(),on=controls.powered();
    clock.textContent="Game clock · "+date.toLocaleTimeString(undefined,{hour:"2-digit",minute:"2-digit",timeZoneName:"short"});
    const selected=OBSERVATORY_TARGETS.find(c=>c.id===id)!,target=telescopeTarget(id,date),angles=skyAngles(target.direction);
    const up=angles.altitude>=0;
    readout.textContent=selected.name+" · Az "+format(angles.azimuth)+"° "+azimuthName(angles.azimuth)+" · Alt "+format(angles.altitude)+"°"+("illumination" in target&&typeof target.illumination==="number"?" · Illuminated "+format(target.illumination*100)+"%":"")+(up?"":" · Below horizon");
    power.textContent=!on?"Power off · mount parked":!active?"Tracking off · mount parked":!target.available?"Target below visibility threshold · mount parked":"Tracking selected target · "+selected.description;
    toggle.textContent="Shared tracking · "+(active?"On":"Off");toggle.setAttribute("aria-pressed",String(active));
    for(const t of OBSERVATORY_TARGETS){
     const g=markers.get(t.id)!,sample=telescopeTarget(t.id,date),m=skyMapPoint(sample.direction),b=buttons.get(t.id)!;
     g.classList.toggle("selected",t.id===id);g.setAttribute("aria-pressed",String(t.id===id));b.setAttribute("aria-pressed",String(t.id===id));
     g.style.display=m?"":"none";g.setAttribute("tabindex",m?"0":"-1");if(m){const p=point(m.x,m.y);g.setAttribute("transform",`translate(${p[0]} ${p[1]})`);}
    }
   };
   d.addEventListener("keydown",e=>e.stopPropagation());
   d.addEventListener("close",()=>{if(!d.open)stop();});
   document.body.append(d);
  }
  if(document.pointerLockElement)document.exitPointerLock();
  window.dispatchEvent(new Event("room:modal-open"));
  dialog.showModal();render?.();stop();timer=window.setInterval(()=>{if(dialog?.open&&!document.hidden)render?.();},1000);
  dialog.querySelector<HTMLButtonElement>("button")?.focus();
 }
 return {open,close,visible:()=>!!dialog?.open,refresh:()=>{if(dialog?.open)render?.();}};
}
