import {DEFAULT_EXPLORATION,EXPLORATION_KEY,normalizeExploration,normalizeView,insertView,viewKey,canonicalYaw,type Exploration,type BookmarkKind,type SavedView} from "./exploration-model.ts";
import {houseLocation,currentMappedRoom} from "./house-map-data.ts";
let live:Exploration|undefined;
export function exploration(){
 if(!live)try{live=normalizeExploration(JSON.parse(localStorage.getItem(EXPLORATION_KEY)||"null"));}catch{live=normalizeExploration(DEFAULT_EXPLORATION);}
 return normalizeExploration(live);
}
export function setExploration(patch:Partial<Exploration>){
 live=normalizeExploration({...exploration(),...patch});
 try{localStorage.setItem(EXPLORATION_KEY,JSON.stringify(live));}catch{}
 if(typeof window!=="undefined")window.dispatchEvent(new Event("exploration:changed"));
}
type Game={camera:{position:{x:number;y:number;z:number};rotation:{x:number;y:number};fov:number};partyPose?:()=>{seated?:boolean;seat?:string}};
export function nativeView(){
 const host=(window as unknown as {Room?:Game}).Room,room=currentMappedRoom(),location=houseLocation();
 if(!host||!room||room.unmapped||!location||location.zone==="elevator")return null;
 const camera=host.camera,pose=host.partyPose?.();const p=camera.position,r=camera.rotation;
 if(![p.x,p.y,p.z,r.x,r.y,camera.fov,location.floor].every(Number.isFinite))return null;
 return {room:room.id,x:p.x,y:p.y,z:p.z,floor:location.floor,yaw:canonicalYaw(r.y),pitch:r.x,fov:camera.fov,...(pose?.seated&&pose.seat?{seat:pose.seat}:{})};
}
export function saveView(kind:BookmarkKind,source?:Omit<SavedView,"id"|"kind">){
 const view=source??nativeView();if(!view||kind==="seat"&&!view.seat)return false;
 const data={...view,kind};if(!normalizeView({...data,id:viewKey(data)}))return false;
 const state=insertView(exploration(),data);
 setExploration(state);return true;
}
