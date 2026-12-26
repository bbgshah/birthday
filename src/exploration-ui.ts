import {exploration,setExploration,nativeView,saveView} from "./exploration.ts";
import {AV_DEMO,viewMatch,type SavedView} from "./exploration-model.ts";
import {houseDirectory,currentMappedRoom} from "./house-map-data.ts";
import {mapPrefs,setMapPrefs,TOUR_STOPS} from "./house-map-state.ts";
import {compassDirection} from "./house-map-model.ts";
import "./exploration.css";
const E=<K extends keyof HTMLElementTagNameMap>(tag:K,label="")=>{const e=document.createElement(tag);e.textContent=label;return e;};
export function bookmarkHint(view:SavedView,compact=false){
 const live=nativeView();if(!live||live.room!==view.room)return null;
 const match=viewMatch(view,live);
 if(!match.level)return "Find the saved floor first.";
 if(view.kind==="seat"){
  if(match.arrived)return "Favorite seat reached.";
  return `Favorite seat · ${match.distance.toFixed(1)} m ${compassDirection(live,view)} (straight-line) · Tap the original seat if vacant.`;
 }
 if(match.arrived)return "Saved photo composition matched.";
 if(compact)return `Photo reference · ${match.distance.toFixed(1)} m ${compassDirection(live,view)} · Facing error ${Math.round(match.yaw)}°`;
 return `Saved photo view · ${match.distance.toFixed(1)} m ${compassDirection(live,view)} · View height difference ${match.height.toFixed(1)} m · Facing ${compassDirection(view,{x:view.x-Math.sin(view.yaw),z:view.z-Math.cos(view.yaw)})} · Pitch ${Math.round(view.pitch*180/Math.PI)}° · FOV ${Math.round(view.fov)}°`;
}
export function explorationPanel(container:HTMLElement,refresh:()=>void){
 const root=E("section");root.className="map-exploration";root.dataset.noShare="";root.setAttribute("aria-label","Local exploration and favorites");
 root.innerHTML='<h2>My mansion</h2><p>Favorites, discoveries and photo positions stay on this device. They are route references, not teleports or seat reservations.</p><button type="button" class="explore-free">Free explore · dismiss onboarding and route hints</button><button type="button" class="explore-favorite">Favorite current or selected room</button><button type="button" class="explore-photo">Save current camera composition</button><button type="button" class="explore-seat">Mark current seat as favorite</button><p class="explore-status" role="status"></p><p class="explore-match"></p><h3>Favorite rooms</h3><div class="explore-rooms"></div><h3>Saved views & seats</h3><div class="explore-views"></div><h3>Personal collection</h3><p>Record a room when you visit; discover architectural details at your own pace. No scores or shared achievements.</p><button type="button" class="explore-discover">Record current room</button><div class="explore-discoveries"></div><h3>Auditorium walkthrough</h3><p class="explore-demo-text">An optional read-only route through the cinema. No playback, power or shared settings are changed.</p><div class="explore-demo-actions"></div>';
 container.append(root);
 const q=<T extends HTMLElement=HTMLElement>(s:string)=>root.querySelector<T>(s)!;
 const status=q(".explore-status"),favorite=q<HTMLButtonElement>(".explore-favorite"),seat=q<HTMLButtonElement>(".explore-seat"),photo=q<HTMLButtonElement>(".explore-photo"),discover=q<HTMLButtonElement>(".explore-discover"),demo=q(".explore-demo-actions");
 const b=(label:string,action:()=>void)=>{const e=E("button",label);e.type="button";e.onclick=action;return e;};
 const rerender=()=>{refresh();};
 function guide(room:string,id=""){
  setExploration({target:id});setMapPrefs({target:room,guidance:true});rerender();
 }
 function selectedRoom(){const rooms=houseDirectory();return rooms.find(r=>r.id===mapPrefs().target&&!r.unmapped)??currentMappedRoom();}
 q<HTMLButtonElement>(".explore-free").onclick=()=>{
  setMapPrefs({target:"",tour:"off",guidance:false,interactionHints:false});setExploration({target:"",demo:0});
  window.dispatchEvent(new Event("guide:done"));status.textContent="Free explore enabled. Instructions and House Map remain available.";rerender();
 };
 favorite.onclick=()=>{
  const room=selectedRoom();if(!room)return;const ids=exploration().favoriteRooms;
  setExploration({favoriteRooms:ids.includes(room.id)?ids.filter(id=>id!==room.id):[room.id,...ids]});status.textContent=ids.includes(room.id)?"Favorite removed.":"Favorite saved on this device.";rerender();
 };
 photo.onclick=()=>{status.textContent=saveView("photo")?"Current composition saved.":"A stable camera position is not available.";rerender();};
 seat.onclick=()=>{status.textContent=saveView("seat")?"Favorite seat saved; availability still depends on other players.":"Sit in an actual seat first.";rerender();};
 discover.onclick=()=>{
  const room=currentMappedRoom();if(!room||room.unmapped)return;
  const ids=exploration().discovered;if(!ids.includes(room.id))setExploration({discovered:[room.id,...ids]});status.textContent="Room added to your personal collection.";rerender();
 };
 let signature="";
 function render(){
  const pref=exploration(),rooms=houseDirectory(),current=currentMappedRoom(),selected=selectedRoom(),view=nativeView(),target=pref.views.find(v=>v.id===pref.target&&v.room===mapPrefs().target);
  favorite.disabled=!selected;favorite.textContent=selected?(pref.favoriteRooms.includes(selected.id)?"Remove favorite · ":"Favorite · ")+selected.name:"Favorite a room";favorite.setAttribute("aria-pressed",String(!!selected&&pref.favoriteRooms.includes(selected.id)));
  seat.disabled=!view?.seat;photo.disabled=!view;discover.disabled=!current||current.unmapped||pref.discovered.includes(current.id);
  const hint=target?bookmarkHint(target):null;q(".explore-match").textContent=hint??(target?"Use room route guidance first; the saved position appears once you reach the room.":"");
  const nextSignature=JSON.stringify([pref,rooms.map(r=>[r.id,r.name,r.unmapped]),current?.id]);
  if(signature===nextSignature)return;signature=nextSignature;
  const list=q(".explore-rooms"),views=q(".explore-views"),col=q(".explore-discoveries");list.replaceChildren();views.replaceChildren();col.replaceChildren();demo.replaceChildren();
  for(const id of pref.favoriteRooms){
   const room=rooms.find(r=>r.id===id),row=E("div");row.className="explore-card";row.append(E("strong",room?.name??id),b("Guide",()=>guide(id)),b("Remove",()=>{setExploration({favoriteRooms:pref.favoriteRooms.filter(r=>r!==id)});rerender();}));(row.children[1] as HTMLButtonElement).disabled=!room||!!room.unmapped;list.append(row);
  }
  if(!pref.favoriteRooms.length)list.append(E("p","No favorites yet."));
  for(const [i,v] of pref.views.entries()){
   const room=rooms.find(r=>r.id===v.room),row=E("div");row.className="explore-card";row.append(E("strong",(v.kind==="seat"?"Seat":"Photo view")+" · "+(room?.name??v.room)),E("p",`Saved position ${i+1} · ${v.kind==="photo"?Math.round(v.fov)+"° field of view":"Native seat reference"}`),b("Guide",()=>guide(v.room,v.id)),b("Delete",()=>{setExploration({views:pref.views.filter(x=>x.id!==v.id),target:pref.target===v.id?"":pref.target});rerender();}));(row.children[2] as HTMLButtonElement).disabled=!room||!!room.unmapped;views.append(row);
  }
  if(!pref.views.length)views.append(E("p","No saved views or seats yet."));
  for(const id of pref.discovered){const room=rooms.find(r=>r.id===id);const stop=TOUR_STOPS.find(s=>s.id===id);const row=E("div");row.className="explore-card";row.append(E("strong",room?.name??id),E("p",stop?.detail??"Saved from your visit to this room."));col.append(row);}
  if(!pref.discovered.length)col.append(E("p","Your collection is empty."));
  const text=q(".explore-demo-text");
  if(pref.demo===0){
   text.textContent="An optional read-only route through the cinema. No playback, power or shared settings are changed.";demo.append(b("Start guided AV walkthrough",()=>{setExploration({demo:1});guide(AV_DEMO[0].id);}));return;
  }
  const step=AV_DEMO[pref.demo-1],arrived=current?.id===step.id,final=pref.demo===AV_DEMO.length;
  text.textContent=`Stop ${pref.demo} of ${AV_DEMO.length} · ${step.label}. ${step.detail}`;
  demo.append(b("Show room route",()=>guide(step.id)));
  const next=b(final?"Finish walkthrough":"Continue walkthrough",()=>{
   if(!arrived)return;
   if(final){setExploration({demo:0});setMapPrefs({target:"",guidance:false});status.textContent="AV walkthrough complete.";rerender();}
   else{setExploration({demo:pref.demo+1});guide(AV_DEMO[pref.demo].id);}
  });next.disabled=!arrived;demo.append(next,b("End walkthrough",()=>{setExploration({demo:0});setMapPrefs({target:"",guidance:false});rerender();}));
 }
 render();return {render};
}
