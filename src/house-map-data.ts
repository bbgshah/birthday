import {directory,floorKey,localRoom,nextRoute,type Location,type MapRoom,type RoomInspection} from "./house-map-model.ts";
import {mapBaseRooms,mapKnownSuites,mapPortals} from "./house-map-layout.ts";
import {roomLocationLabel} from "./phone-home-model.ts";
import {roomControls} from "./phone-house";
type Registry={ids:readonly string[];inspect(id:string):RoomInspection|undefined;current():string|null;floor?():number};
type Game={rooms:Registry;camera:{position:{x:number;y:number;z:number};rotation:{y:number}}};
function game(){return (window as unknown as {Room?:Game}).Room;}
export function houseDirectory():MapRoom[]{
 const registry=game()?.rooms,ids=registry?.ids??mapKnownSuites.map(s=>s.id);
 return directory(ids,id=>registry?.inspect(id)??(mapKnownSuites.find(s=>s.id===id)?{...mapKnownSuites.find(s=>s.id===id),floor:4.2}:undefined),mapBaseRooms,id=>roomLocationLabel(id));
}
export function houseLocation():Location|null{
 const host=game();if(!host)return null;
 const p=host.camera.position,raw=host.rooms.current()||"grounds",controls=roomControls();
 const zone=raw==="elevator"?"elevator":controls.zone;
 const floor=host.rooms.floor?.()??p.y-1.6;
 if(![p.x,p.z,floor].every(Number.isFinite))return null;
 return{zone,floor,x:p.x,z:p.z,yaw:host.camera.rotation?.y??0};
}
export function houseRoute(id:string){
 const rooms=houseDirectory(),target=rooms.find(r=>r.id===id),location=houseLocation();
 if(!target||!location)return null;
 const service=game()?.rooms.inspect("speaker-gallery");
 return {target,location,route:nextRoute(location,target,rooms,mapPortals(service)),floor:floorKey(location.zone,location.floor)};
}
export function currentMappedRoom(){
 const location=houseLocation();return location?localRoom(houseDirectory(),location):undefined;
}
