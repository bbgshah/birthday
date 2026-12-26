import * as THREE from "three";
import {sharedSwitch} from "../../party-state";
import {housePower} from "./power";
import type {Interact} from "./kit";
import type {Point} from "./layout";
import {initKitchenAppliances,kitchenVisible,initialPlating,platingStep,PLATING_CARDS,PLATING_SYMBOLS,type ApplianceId,type PlatingAction} from "./rooms/kitchen-model.ts";
import {CHEF_APPLIANCES as KITCHEN_APPLIANCES,CHEF_BOARD as KITCHEN_BOARD,chefInside as kitchenInside} from "./chef-layout.ts";

// Existing physical fixtures remain the hits and the visual reference.
// Allocate the optional indicator geometry only after a powered appliance
// is activated in the live kitchen; the default offline capture is exact.
export function buildChefControls(root:THREE.Group,interact:Interact){
 const state=initKitchenAppliances(),powered=()=>housePower.on("chef");
 const modes=KITCHEN_APPLIANCES;
 let plate=initialPlating(),message="Choose the symbols shown on your private card.",dialog:HTMLDialogElement|undefined;
 let indicators:THREE.Group|undefined,ring:THREE.Group|undefined,oven:THREE.Mesh|undefined,fridge:THREE.Mesh|undefined,renderKey="";
 for(const {id,channel} of modes)sharedSwitch(channel,()=>state[id],v=>{state[id]=v;});
 function makeIndicators(){
  indicators=new THREE.Group();indicators.name="Chef live virtual indicators";root.add(indicators);
  ring=new THREE.Group();ring.name="Cooktop virtual palette rings";indicators.add(ring);
  const ringGeo=new THREE.TorusGeometry(.143,.0038,5,24),ringMat=new THREE.MeshBasicMaterial({color:0x72bcaf,toneMapped:false});
  for(const z of [56.23,56.77])for(const x of [65.02,65.78]){
   const mesh=new THREE.Mesh(ringGeo,ringMat);mesh.rotation.x=-Math.PI/2;mesh.position.set(x,1.044,z);ring.add(mesh);
  }
  const panel=(name:string,x:number,y:number,z:number,w:number,h:number,color:number)=>{
   const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color,toneMapped:false}));
   mesh.name=name;mesh.rotation.y=-Math.PI/2;mesh.position.set(x,y,z);indicators!.add(mesh);return mesh;
  };
  oven=panel("Oven virtual presentation display",70.205,1.31,60.5,.25,.056,0xd4b784);
  fridge=panel("Fridge virtual pantry display",70.205,1.46,54.5,.10,.042,0x83b4c6);
 }
 function toggle(id:ApplianceId){state[id]=!state[id];message=powered()?(state[id]?"Virtual display enabled.":"Virtual display disabled."):"No room supply; display preference retained.";render();}
 function play(action:PlatingAction){const next=platingStep(plate,action,state,powered());plate=next.state;message=next.message;render();}
 function render(){
  if(!dialog?.open)return;
  const key=JSON.stringify([state,powered(),plate,message]);if(key===renderKey)return;renderKey=key;
  const power=dialog.querySelector<HTMLElement>("[data-power]")!;power.textContent=powered()?"ROOM SUPPLY ON":"ROOM SUPPLY OFF";
  for(const [i,{id,label}] of modes.entries()){
   const btn=dialog.querySelector<HTMLButtonElement>("[data-appliance='"+i+"']")!;
   btn.textContent=label+" · "+(powered()?(state[id]?"On":"Off"):(state[id]?"No supply · wanted on":"Off"));
   btn.setAttribute("aria-pressed",String(state[id]));
  }
  const card=PLATING_CARDS[plate.card];
  dialog.querySelector<HTMLElement>("[data-card]")!.textContent=card.title+" · "+card.symbols.map(id=>PLATING_SYMBOLS.find(s=>s.id===id)!.label).join(" / ");
  dialog.querySelector<HTMLElement>("[data-current]")!.textContent=plate.symbols.length?plate.symbols.map(id=>PLATING_SYMBOLS.find(s=>s.id===id)!.label).join(" / "):"Empty plate";
  dialog.querySelector<HTMLElement>("[data-progress]")!.textContent="Private plates: "+plate.completed+" · Attempts: "+plate.attempts;
  dialog.querySelector<HTMLElement>("[data-message]")!.textContent=message;
  for(const b of dialog.querySelectorAll<HTMLButtonElement>("[data-symbol]"))b.disabled=!powered()||!state.pantry||plate.phase!=="compose"||plate.symbols.length>=3;
  dialog.querySelector<HTMLButtonElement>("[data-clear]")!.disabled=!powered()||plate.phase==="served";
  dialog.querySelector<HTMLButtonElement>("[data-prepare]")!.disabled=!powered()||!state.palette||plate.phase!=="compose";
  dialog.querySelector<HTMLButtonElement>("[data-present]")!.disabled=!powered()||!state.presentation||plate.phase!=="ready";
  dialog.querySelector<HTMLButtonElement>("[data-next]")!.disabled=!powered()||plate.phase!=="served";
 }
 function open(){
  if(dialog?.open){render();return true;}
  if(document.querySelector("dialog[open]"))return false;
  if(!dialog){
   dialog=document.createElement("dialog");dialog.id="chef-studio";dialog.setAttribute("aria-labelledby","chef-studio-title");
   dialog.innerHTML=`<style>
    #chef-studio{width:min(540px,94vw);max-height:88dvh;overflow:auto;overscroll-behavior:contain;color:#ebefe9;background:#19252b;border:1px solid #596d67;border-radius:14px;padding:18px;box-sizing:border-box;font:15px system-ui}
    #chef-studio::backdrop{background:#061014bd}
    #chef-studio h2{margin:0 0 4px;color:#e6cfad;font-size:22px}
    #chef-studio header{display:flex;align-items:start;justify-content:space-between;gap:12px}
    #chef-studio small{display:block;color:#b4c8c1;line-height:1.4;margin:6px 0}
    #chef-studio section{border:1px solid #405953;padding:12px;border-radius:10px;margin:10px 0}
    #chef-studio button{background:#30474a;color:#e7efe8;border:1px solid #6e8a84;border-radius:7px;padding:9px 12px;font:inherit;min-height:44px;cursor:pointer;touch-action:manipulation}
    #chef-studio button:focus-visible{outline:3px solid #dfc27e}
    #chef-studio button[aria-pressed=true]{background:#466d60;border-color:#94c8ad}
    #chef-studio button[disabled]{opacity:.45;cursor:default}
    #chef-studio [data-appliance]{width:100%;text-align:left;margin:4px 0}
    #chef-studio .plating-row{display:flex;flex-wrap:wrap;gap:7px;align-items:center}
    #chef-studio [data-symbol]{min-width:72px}
    #chef-studio [role=status]{min-height:2.3em;color:#e5d6ab;line-height:1.4}
   </style><header><div><h2 id="chef-studio-title">Chef pavilion · Plating Studio</h2><small>Fictional virtual displays and symbolic plates only. No real heating, recipes, temperatures or cooking instructions.</small></div><button data-close autofocus>Close</button></header>
   <section><small data-power></small>${modes.map((_,i)=>`<button data-appliance="${i}"></button>`).join("")}</section>
   <section><strong>Private card</strong><p data-card></p><small>Select three virtual symbols with the pantry display. Check with the palette display and present with the presentation display.</small>
   <div class="plating-row">${PLATING_SYMBOLS.map(s=>`<button data-symbol="${s.id}"><span aria-hidden="true" style="color:${s.color}">${s.glyph}</span> ${s.label}</button>`).join("")}</div>
   <p data-current></p><div class="plating-row"><button data-clear>Clear</button><button data-prepare>Check pattern</button><button data-present>Present plate</button><button data-next>Next card</button></div><small data-progress></small><p data-message role="status" aria-live="polite"></p></section>`;
   const d=dialog;d.querySelector<HTMLButtonElement>("[data-close]")!.onclick=()=>d.close();
   modes.forEach((m,i)=>d.querySelector<HTMLButtonElement>("[data-appliance='"+i+"']")!.onclick=()=>toggle(m.id));
   for(const b of d.querySelectorAll<HTMLButtonElement>("[data-symbol]"))b.onclick=()=>play({kind:"symbol",symbol:b.dataset.symbol});
   for(const kind of ["clear","prepare","present","next"] as const)d.querySelector<HTMLButtonElement>("[data-"+kind+"]")!.onclick=()=>play({kind});
   d.addEventListener("close",()=>{renderKey="";});document.body.append(d);
  }
  if(document.pointerLockElement)document.exitPointerLock();
  window.dispatchEvent(new Event("room:modal-open"));dialog.showModal();dialog.querySelector<HTMLButtonElement>("[data-close]")!.focus();render();return true;
 }
 for(const {id,label,point,size} of modes)interact([...size],point,label,2.65,kitchenInside,()=>{if(open())toggle(id);});
 interact([.54,.22,.65],KITCHEN_BOARD,"Open private plating studio",2.7,kitchenInside,open);
 return(p:Point)=>{
  const visible=kitchenVisible(state,powered(),kitchenInside(p));
  if(visible&&!indicators)makeIndicators();
  if(indicators){indicators.visible=visible;ring!.visible=state.palette;oven!.visible=state.presentation;fridge!.visible=state.pantry;}
  if(dialog?.open){if(!kitchenInside(p))dialog.close();else render();}
 };
}
