import "./house-map-overlay.css";
import {houseRoute} from "./house-map-data.ts";
import {mapPrefs} from "./house-map-state.ts";
import {exploration} from "./exploration.ts";
import {bookmarkHint} from "./exploration-ui.ts";
let routeBadge:HTMLElement|undefined,clock=0,initialized=false;
function hidden(){return document.hidden||!!document.querySelector("#ph.on,dialog[open],#win.fl:not(.off),#echo.on")||!!(window as unknown as {WINFULL?:boolean}).WINFULL;}
function update(){
 if(!routeBadge)return;
 const pref=mapPrefs(),data=pref.guidance&&pref.target?houseRoute(pref.target):null;
 routeBadge.hidden=hidden()||!data;
 if(routeBadge.hidden||!data)return;
 const {target,route}=data;
 const mark=exploration().views.find(v=>v.id===exploration().target&&v.room===target.id);
 const bookmark=route.arrived&&mark?bookmarkHint(mark,true):null;
 const text=bookmark??(route.arrived?`Arrived · ${target.name}`:`${target.name} · ${route.instruction}${route.distance!==undefined?` · Access point ${Math.round(route.distance)} m ${route.direction}`:""}`);
 if(routeBadge.textContent!==text)routeBadge.textContent=text;
}
export function syncHouseGuidance(){
 if(!initialized){
   initialized=true;routeBadge=document.createElement("div");routeBadge.id="house-route-guidance";routeBadge.hidden=true;routeBadge.setAttribute("role","status");document.body.append(routeBadge);
   addEventListener("house-map:preferences",syncHouseGuidance);document.addEventListener("visibilitychange",syncHouseGuidance);
 }
 clearInterval(clock);clock=0;
 const p=mapPrefs();if(!p.guidance||!p.target||document.hidden){routeBadge!.hidden=true;return;}
 update();clock=window.setInterval(update,450);
}
