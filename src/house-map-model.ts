import {CHEF_GATE} from "./rooms/mansion/chef-layout.ts";
// A semantic map built from the native room registry and actual portal
// bounds. It guides to access points rather than drawing a fictitious
// straight-line walking path through walls or navigating the player.
export type XY={x:number;z:number};
export type Bounds={x1:number;x2:number;z1:number;z2:number};
export type Floor="G"|"1"|"B"|"L1";
export type MapRoom={id:string;name:string;floor:Floor;unmapped?:boolean;level?:number;bounds?:Bounds;entrance?:XY;kind:"indoor"|"outdoor"|"service"|"hub"};
export type RoomInspection=Partial<Bounds>&{id?:string;name?:string;floor?:number;entrance?:{x:number;y?:number;z:number};doorAxis?:string;doorAt?:number;door?:number;balcony?:Bounds};
export type Location={zone:string;floor:number;x:number;z:number;yaw?:number};
export type Portal={id:string;name:string;point:XY;floor:Floor;instruction:string};
export type Route={instruction:string;waypoint?:Portal;distance?:number;direction?:string;arrived?:boolean};

export function validBounds(v:unknown):v is Bounds{
 const b=v as Bounds;return !!b&&[b.x1,b.x2,b.z1,b.z2].every(Number.isFinite)&&b.x2>b.x1&&b.z2>b.z1;
}
const validXY=(p:unknown):p is XY=>!!p&&Number.isFinite((p as XY).x)&&Number.isFinite((p as XY).z);
export function midpoint(b:Bounds):XY{return{x:(b.x1+b.x2)/2,z:(b.z1+b.z2)/2};}
export function floorKey(zone:string,floor:number):Floor{
 if(zone==="L1"||zone==="archive")return "L1";
 if(zone==="speaker-gallery"||zone==="auditorium"||zone==="AUD-N"||zone==="AUD-S"||floor<-.8)return "B";
 return floor>=3.6?"1":"G";
}
export function roomFromInspection(id:string,inspection:RoomInspection|undefined,roomName:(id:string)=>string):MapRoom{
 const r=inspection??{};
 const floor=id==="L1"?"L1":id==="speaker-gallery"?"B":floorKey(id,r.floor??r.entrance?.y??0);
 let entrance:XY|undefined;
 if(validXY(r.entrance))entrance={x:r.entrance.x,z:r.entrance.z};
 else if((r.doorAxis==="x"||r.doorAxis==="z")&&Number.isFinite(r.door)&&Number.isFinite(r.doorAt)){
   entrance=r.doorAxis==="x"?{x:r.door!,z:r.doorAt!}:{x:r.doorAt!,z:r.door!};
 }
 const b=validBounds(r)?{x1:r.x1,x2:r.x2,z1:r.z1,z2:r.z2}:undefined;
 const mapped=roomName(id).replace(/^(G|1|B|L1)\s*·\s*/,""),name=r.name||mapped||id;
 return {id,name,floor,unmapped:!inspection,level:Number.isFinite(r.floor)?r.floor:undefined,bounds:b,entrance,
  kind:floor==="B"?"service":floor==="L1"||floor==="1"?"indoor":r.entrance?"outdoor":"indoor"};
}
export function directory(ids:readonly string[],inspect:(id:string)=>RoomInspection|undefined,base:readonly MapRoom[],roomName:(id:string)=>string){
 const all=new Map(base.map(r=>[r.id,r]));
 for(const id of ids){
   if(!id||all.has(id))continue;
   let item:RoomInspection|undefined;try{item=inspect(id);}catch{}
   all.set(id,roomFromInspection(id,item,roomName));
 }
 return [...all.values()];
}

export const withinBounds=(b:Bounds|undefined,p:XY,margin=0)=>!!b&&p.x>=b.x1-margin&&p.x<=b.x2+margin&&p.z>=b.z1-margin&&p.z<=b.z2+margin;
export function localRoom(rooms:readonly MapRoom[],location:Location){
 if(location.zone==="elevator")return undefined;
 const exact=rooms.find(r=>r.id===location.zone);
 const localFloor=floorKey(location.zone,location.floor);
 // The generic foyer and auditorium zones can contain more specific
 // navigable rooms. Prefer the smallest matching room on the same layer.
 const fine=rooms.filter(r=>r.floor===localFloor&&r.id!=="grounds"&&r.kind!=="hub"&&(r.level===undefined||Math.abs(location.floor-r.level)<.58)&&withinBounds(r.bounds,location))
  .sort((a,b)=>area(a.bounds!)-area(b.bounds!));
 return exact&&exact.kind!=="hub"&&exact.id!=="L1"?exact:(fine[0]??exact);
}
const area=(b:Bounds)=>(b.x2-b.x1)*(b.z2-b.z1);
export function compassDirection(from:XY,to:XY){
 const dx=to.x-from.x,dz=to.z-from.z;
 if(Math.hypot(dx,dz)<.4)return "Here";
 const i=Math.round((Math.atan2(dx,-dz)+Math.PI*2)/(Math.PI/4))%8;
 return ["N","NE","E","SE","S","SW","W","NW"][i];
}
export function mapQuery(query:string,room:MapRoom){
 const hay=[room.id,room.name,room.unmapped?"Unmapped":room.floor,room.kind].join(" ").toLocaleLowerCase();
 return query.trim().toLocaleLowerCase().split(/\s+/).every(word=>hay.includes(word));
}
export type MapPortals={
  lift:XY;front:XY;veranda:XY;west:XY;east:XY;legacyDoor:XY;legacyLift?:XY;service?:XY;campusGate?:XY;
};
export function nextRoute(from:Location,target:MapRoom,rooms:readonly MapRoom[],p:MapPortals):Route{
 const current=localRoom(rooms,from),floor=floorKey(from.zone,from.floor);
 const route=(waypoint:Portal):Route=>({
   instruction:waypoint.instruction,waypoint,
   distance:waypoint.floor===floor?Math.hypot(from.x-waypoint.point.x,from.z-waypoint.point.z):undefined,
   direction:waypoint.floor===floor?compassDirection(from,waypoint.point):undefined
 });
 const portal=(id:string,name:string,point:XY,floor:Floor,instruction:string)=>route({id,name,point,floor,instruction});
 if(from.zone==="campus"&&from.x>CHEF_GATE.x+.25&&(target.floor!=="G"||target.id==="campus"||(target.entrance??(target.bounds?midpoint(target.bounds):undefined))?.x!<CHEF_GATE.x-.25))return portal("chef-gate","Chef garden gate",CHEF_GATE,"G","Follow the east crosswalk through the chef garden gate.");
 if(from.zone!=="elevator"&&current?.id===target.id)return {arrived:true,instruction:"Destination reached."};
 if(!target.bounds&&!target.entrance&&target.id!=="grounds")return {instruction:"No verified entrance is in the room registry yet. Follow the in-game signs."};
 if(from.zone==="speaker-gallery"&&target.id!=="speaker-gallery"){
   return p.service?portal("gallery-exit","Speaker Gallery door",p.service,"B","Follow the service walkway back to the Speaker Gallery door into the auditorium."): {instruction:"Return through the service door to the auditorium."};
 }
 if(current?.id==="L1-balcony"&&current.entrance){
   return portal("balcony-passage","Birthday balcony passage",current.entrance,"L1","Return through the balcony opening to the original bedroom.");
 }
 if(from.zone==="L1"||from.zone==="archive"){
   if(target.floor!=="L1"){
     if(from.zone==="archive"&&p.legacyLift)return portal("rear-lift","Rear lift door",p.legacyLift,"L1","Call and enter the lift through the rear landing.");
     return portal("legacy-exit","Original bedroom door",p.legacyDoor,"L1","Return through the original bedroom door and the rear lift landing.");
   }
 }
 // Finish the current room's actual exit before pointing across floors.
 if(floor==="G"&&from.zone==="campus"&&target.floor!=="G"&&p.campusGate)return portal("campus-gate","Campus gateway",p.campusGate,"G","Leave the leisure campus through the southern gateway before entering the mansion.");
 if(floor!==target.floor&&from.zone!=="elevator"){
   if(current&&current.kind!=="hub"&&current.entrance){
     return portal("room-exit",current.name+" exit",current.entrance,floor,"Leave through this room’s normal doorway first.");
   }
   if(floor==="G"&&from.zone==="grounds"){
     const north=from.z<p.lift.z;
     return portal(north?"veranda":"front",north?"Veranda doors":"Grand entrance",north?p.veranda:p.front,"G","Enter the mansion before calling the lift.");
   }
 }
 if(target.floor==="L1"&&floor!=="L1"){
   return portal("legacy-lift","Rear lift keypad",p.lift,floor,"Take the lift to G, use the rear L1 keypad, then open the original bedroom door.");
 }
 if(floor!==target.floor||from.zone==="elevator"){
   const stop=target.floor==="L1"?"G":target.floor;
   return portal("lift","Lift",p.lift,floor,`Use the lift selector for ${stop}; wait until the doors open fully.`);
 }
 if(target.id==="speaker-gallery"){
   return p.service?portal("speaker-gallery-door","Speaker Gallery door",p.service,"B","At B follow the lower piano bay and continue to the Speaker Gallery door."):{instruction:"Follow the piano bay signs to the Speaker Gallery door."};
 }
 if(floor==="B"&&current?.kind==="service"&&current.entrance)return portal("control-exit",current.name+" doorway",current.entrance,"B","Leave the control room through its signed doorway.");
 if(floor==="1"&&current?.kind==="indoor"&&current.entrance)return portal("suite-exit",current.name+" doorway",current.entrance,"1","Leave this suite through its doorway to the upper gallery.");
 if(floor==="B"&&target.level!==undefined&&from.floor<target.level-.65&&target.kind==="service")return {instruction:"Use the side stairs to reach the upper auditorium control level; then follow the room’s signed doorway."};
 if(floor==="G"){
   const inside=current?.kind==="indoor"||current?.id==="foyer";
   const targetInside=target.kind==="indoor"||target.id==="foyer";
   if(current?.kind==="outdoor"&&current.id!=="grounds"&&current.entrance){
     return portal("exit-annex",current.name+" exit",current.entrance,"G","Leave through the pavilion’s normal entrance, then follow the garden paths.");
   }
   const targetPoint=target.entrance??(target.bounds?midpoint(target.bounds):undefined);
   if(from.zone==="campus"&&from.x<CHEF_GATE.x-.25&&target.id==="chef")return portal("chef-gate","Chef garden gate",CHEF_GATE,"G","Follow the central crosswalk east through the chef garden gate.");
   if(p.campusGate&&from.zone==="campus"&&targetPoint&&targetPoint.z<p.campusGate.z-.2)return portal("campus-gate","Campus gateway",p.campusGate,"G","Exit the campus through the southern gateway, then follow the estate paths.");
   if(p.campusGate&&from.zone==="grounds"&&targetPoint&&(target.id==="campus"||targetPoint.z>p.campusGate.z+.2))return portal("campus-gate","Campus gateway",p.campusGate,"G","Enter the campus through the southern gateway and follow the paved promenade.");
   if(inside&&!targetInside){
     if(current?.entrance&&current.id!=="foyer")return portal("inner-door",current.name+" doorway",current.entrance,"G","Leave this room via its doorway before following the estate paths.");
     const to=target.entrance??(target.bounds?midpoint(target.bounds):undefined);
     const north=to&&to.z<p.lift.z;
     return portal(north?"veranda":"front",north?"Veranda doors":"Grand entrance",north?p.veranda:p.front,"G","Exit the mansion through the marked door, then follow the outdoor paved paths.");
   }
   if((from.zone==="grounds"||current?.kind==="outdoor")&&targetInside){
     const north=from.z<p.lift.z;return portal(north?"veranda":"front",north?"Veranda doors":"Grand entrance",north?p.veranda:p.front,"G","Enter the mansion through the marked exterior door.");
   }
   // The kitchen and bathroom sit behind the two games rooms. Do not
   // point through their outer walls from the foyer (or back out of the
   // connector room after the player has already entered it).
   if(target.id==="kitchen"||target.id==="bath"){
     const connectorId=target.id==="kitchen"?"westGames":"eastGames";
     const connector=rooms.find(r=>r.id===connectorId);
     if(current?.id===connectorId&&target.entrance)return portal("inner-room-entry",target.name+" door",target.entrance,"G","From the games room, open the marked interior door.");
     if(current?.id==="foyer"&&connector?.entrance)return portal("connector-room",connector.name+" entrance",connector.entrance,"G","Enter the games room first; the destination’s door is inside.");
   }
   if(inside&&current?.id!=="foyer"&&current?.entrance&&target.id!=="grounds"){
     return portal("inner-door",current.name+" doorway",current.entrance,"G","Leave the room through its interior doorway, then continue to the target room.");
   }
 }
 if(target.entrance)return portal("entry",target.name+" entrance",target.entrance,target.floor,"Follow the existing walkways to the marked entrance.");
 if(target.kind==="hub")return {instruction:"Use the signed main walkway to reach this area."};
 if(target.bounds)return {instruction:"Find the signed entrance to the outlined room. No through-wall walking path is implied."};
 return {instruction:"No verified entrance is in the room registry yet. Follow the in-game signs."};
}
