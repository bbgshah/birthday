// Photometric accent fixtures follow the existing hall architecture. The pure
// descriptors keep visible luminaire positions and baked sources identical.
import { AUDITORIUM as A, DECK_Y, FOYER, FLIGHT, SIDE_STAIRS, SIDE_STEPS, STAIR_X, TIER_X, TIER_Y, LOWER_BAYS } from "./layout.ts";
export type LightPoint={x:number;y:number;z:number};
export type HallAccent={kind:"wall"|"side"|"foyer"|"gallery";position:LightPoint;target:LightPoint;range:number;intensity:number;angle:number;penumbra:number};
export function hallAccents():HallAccent[]{
 const result:HallAccent[]=[];
 const add=(kind:HallAccent["kind"],position:LightPoint,target:LightPoint,range:number,intensity:number,angle:number,penumbra:number)=>result.push({kind,position,target,range,intensity,angle,penumbra});
 const start=A.x1+4.2, pitch=(A.x2-start)/6;
 for(const sign of [-1,1]){
  const wall=sign<0?A.z1:A.z2;
  // grazing narrow wall accents reveal the existing fluted walnut relief.
  // Sources are mounted just below the speaker cove, clear of its grilles.
  for(let i=0;i<6;i++){
   const x=start+(i+.5)*pitch;
   add("wall",{x,y:10.42,z:wall-sign*.42},{x,y:7.65,z:wall-sign*.12},5.6,17,.29,.72);
  }
 }
 const run=(TIER_X-STAIR_X)/SIDE_STEPS,rise=(TIER_Y-DECK_Y)/SIDE_STEPS;
 for(const side of SIDE_STAIRS){
  const sign=side.z1<A.z?-1:1,wall=sign<0?A.z1:A.z2;
  for(let i=1;i<SIDE_STEPS;i+=4){
   const x=STAIR_X+(i+.5)*run,y=DECK_Y+(i+1)*rise+.46;
   add("side",{x,y,z:wall-sign*.105},{x:x-.22,y:y-.65,z:wall-sign*.8},2.3,2.9,.55,.72);
  }
 }
 const foyerRun=(FLIGHT.x2-FLIGHT.x1)/FLIGHT.steps;
 for(let i=1;i<FLIGHT.steps;i+=4){
  const x=FLIGHT.x2-foyerRun*(i+.5),y=DECK_Y*(i+1)/FLIGHT.steps;
  for(const sign of [-1,1]){
   const z=sign<0?FOYER.z1+.45:FOYER.z2-.45;
   add("foyer",{x:x+foyerRun/2+.035,y:y-.07,z},{x:x+.7,y:y-.37,z},1.65,1.4,.62,.66);
  }
 }
 for(const bay of LOWER_BAYS){
  for(const fraction of [.23,.73]){
   const x=bay.x1+(bay.x2-bay.x1)*fraction,z=(bay.z1+bay.z2)/2;
   add("gallery",{x,y:DECK_Y-.43,z},{x,y:.28,z},5,12,.46,.72);
  }
 }
 return result;
}
