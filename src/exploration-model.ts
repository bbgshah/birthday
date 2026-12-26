import {localRoom,type MapRoom,type XY} from "./house-map-model.ts";
// Device-only list. IDs and camera coordinates are bounded native game data;
// no player names, shared state, file paths or real-world coordinates.
export const EXPLORATION_KEY="birthday-exploration-v1";
export type BookmarkKind="photo"|"seat";
export type SavedView={id:string;kind:BookmarkKind;room:string;x:number;y:number;z:number;floor:number;yaw:number;pitch:number;fov:number;seat?:string};
export type Exploration={favoriteRooms:string[];views:SavedView[];target:string;discovered:string[];demo:number};
export const DEFAULT_EXPLORATION:Exploration={favoriteRooms:[],views:[],target:"",discovered:[],demo:0};
const roomId=(v:unknown):v is string=>typeof v==="string"&&/^[\w-]{1,60}$/.test(v)&&v!=="elevator";
const validId=(v:unknown):v is string=>typeof v==="string"&&/^[\w.-]{1,160}$/.test(v);
const bounded=(v:unknown,lo:number,hi:number):v is number=>typeof v==="number"&&Number.isFinite(v)&&v>=lo&&v<=hi;
const round=(n:number)=>Math.round(n*100)/100;
export function normalizeView(v:unknown):SavedView|null{
 if(!v||typeof v!=="object")return null;const a=v as Partial<SavedView>;
 if(!validId(a.id)||!roomId(a.room)||(a.kind!=="photo"&&a.kind!=="seat")||!bounded(a.x,-120,120)||!bounded(a.y,-50,40)||!bounded(a.z,-120,120)||!bounded(a.floor,-50,12)||!bounded(a.yaw,-Math.PI,Math.PI)||!bounded(a.pitch,-Math.PI/2,Math.PI/2)||!bounded(a.fov,1,165))return null;
 const seat=typeof a.seat==="string"&&/^[\w:.,-]{1,100}$/.test(a.seat)?a.seat:undefined;
 if(a.kind==="seat"&&!seat)return null;
 return {id:a.id,kind:a.kind,room:a.room,x:round(a.x),y:round(a.y),z:round(a.z),floor:round(a.floor),yaw:round(a.yaw),pitch:round(a.pitch),fov:round(a.fov),...(seat?{seat}:{})};
}
export function normalizeExploration(value:unknown):Exploration{
 const a=value&&typeof value==="object"?value as Partial<Exploration>:{};
 const ids=(v:unknown)=>Array.isArray(v)?[...new Set(v.filter(roomId))].slice(0,128):[];
 const views=Array.isArray(a.views)?[...new Map(a.views.slice(0,64).map(normalizeView).filter((p):p is SavedView=>!!p).map(v=>[v.id,v])).values()].slice(0,24):[];
 return {favoriteRooms:ids(a.favoriteRooms),views,target:typeof a.target==="string"&&views.some(v=>v.id===a.target)?a.target:"",discovered:ids(a.discovered),demo:typeof a.demo==="number"&&Number.isInteger(a.demo)&&a.demo>=0&&a.demo<=AV_DEMO.length?a.demo:0};
}
export function canonicalYaw(yaw:number){return Math.atan2(Math.sin(yaw),Math.cos(yaw));}
export function viewKey(v:Omit<SavedView,"id">){return v.kind==="seat"&&v.seat?"seat-"+v.seat.replace(/[^\w.-]/g,"-"):["photo",v.room,round(v.x),round(v.y),round(v.z),round(canonicalYaw(v.yaw)),round(v.pitch),round(v.fov)].join("-");}
export function insertView(state:Exploration,value:Omit<SavedView,"id">):Exploration{
 const view=normalizeView({...value,id:viewKey(value)});if(!view)return state;
 return normalizeExploration({...state,views:[view,...state.views.filter(v=>v.id!==view.id)].slice(0,24)});
}
export function viewMatch(v:SavedView,live:{x:number;y:number;z:number;yaw:number;pitch:number;fov:number;floor:number;seat?:string}){
 const distance=Math.hypot(v.x-live.x,v.z-live.z),height=Math.abs(v.y-live.y),yaw=Math.abs(canonicalYaw(v.yaw-live.yaw))*180/Math.PI,pitch=Math.abs(v.pitch-live.pitch)*180/Math.PI,fov=Math.abs(v.fov-live.fov);
 const level=Math.abs(v.floor-live.floor)<.45;
 return {distance,height,yaw,pitch,fov,level,arrived:level&&(v.kind==="seat"?v.seat===live.seat:distance<.45&&height<.25&&yaw<5&&pitch<5&&fov<5)};
}
export const AV_DEMO=[
 {id:"auditorium",label:"Screen and seating",detail:"Find the curved screen and choose any vacant seat. Notice speaker vents around the hall. This guide does not start media."},
 {id:"auditorium",label:"Listen and inspect",detail:"If the host is already playing authorized content, compare how the sound changes between seats. No audio or lighting controls are changed by this guide."},
 {id:"AUD-N",label:"AV control room",detail:"Look at the existing rack and movement displays. Observe readouts without changing the shared settings."},
 {id:"speaker-gallery",label:"Speaker gallery",detail:"Follow the service entrance and inspect rail-mounted loudspeakers, wiring and equipment. Observe actual motion if audio is playing; keep all shared controls unchanged."},
] as const;

// The temporary composition may cross an open interior doorway inside a
// broad raw house zone (foyer, L1 or auditorium). Route the bookmark to
// its actual fine map room, not the player's unchanged native position.
export function photoBookmarkRoom(rooms:readonly MapRoom[],zone:string|null,floor:number,pose:XY,fallback:string){
 const mapped=zone&&localRoom(rooms,{zone,floor,x:pose.x,z:pose.z});
 return mapped&&!mapped.unmapped?mapped.id:fallback;
}
