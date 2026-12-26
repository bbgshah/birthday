// The exact procedural points in the game's sky texture, not a real star
// catalogue. Invert the live shader's stereographic texture coordinates
// ray.xz / (ray.y + 1) * 3; the texture repeats over the upper hemisphere.
import {skyField} from "./rooms/mansion/sky-scattering.ts";
import {celestialSample} from "./rooms/mansion/celestial.ts";
export type SkyDirection=readonly[number,number,number];
export type GameStar={direction:SkyDirection;u:number;v:number;intensity:number;warmth:number};
export const OBSERVATORY_TARGETS=[
 {id:"moon",name:"Moon",description:"Approximate civil-clock lunar phase and position."},
 {id:"north",name:"North star marker",description:"A bright procedural star in the northern sky."},
 {id:"east",name:"East star marker",description:"A bright procedural star in the eastern sky."},
 {id:"south",name:"South star marker",description:"A bright procedural star in the southern sky."},
 {id:"west",name:"West star marker",description:"A bright procedural star in the western sky."},
 {id:"zenith",name:"Zenith star marker",description:"A procedural star close to directly overhead."},
] as const;
export type ObservatoryTarget=typeof OBSERVATORY_TARGETS[number]["id"];
const deg=180/Math.PI;
export const PARKED_SCOPE:SkyDirection=(()=>{const n=Math.hypot(.22,.69,-.69);return [.22/n,.69/n,-.69/n];})();
export const skyTargetId=(v:unknown):v is ObservatoryTarget=>typeof v==="string"&&OBSERVATORY_TARGETS.some(t=>t.id===v);
export function starDirection(u:number,v:number):SkyDirection|null{
 if(!Number.isFinite(u)||!Number.isFinite(v))return null;
 const x=u/3,z=v/3,r=x*x+z*z;if(r>1+1e-9)return null;
 return [2*x/(1+r),(1-r)/(1+r),2*z/(1+r)];
}
export function skyMapPoint(direction:SkyDirection){
 const d=1+direction[1];return d>0&&direction[1]>=0?{x:direction[0]/d,y:direction[2]/d}:null;
}
export function skyAngles(direction:SkyDirection){
 return {altitude:Math.asin(Math.max(-1,Math.min(1,direction[1])))*deg,azimuth:(Math.atan2(direction[0],-direction[2])*deg+360)%360};
}
export function azimuthName(azimuth:number){return ["N","NE","E","SE","S","SW","W","NW"][Math.round(azimuth/45)%8];}
function aim(az:number,alt:number):SkyDirection{
 const a=az/deg,h=alt/deg;return [Math.sin(a)*Math.cos(h),Math.sin(h),-Math.cos(a)*Math.cos(h)];
}
function dot(a:SkyDirection,b:SkyDirection){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2];}
type StarTexel={x:number;y:number;intensity:number;warmth:number};
let cache:{points:GameStar[];targets:Record<Exclude<ObservatoryTarget,"moon">,GameStar>}|undefined;
let registeredTile:StarTexel[]|undefined;
function extractStarTile(data:Uint8Array,size:number){
 const tile:StarTexel[]=[];
 for(let i=0;i<size*size;i++)if(data[i*4+1]>=100)tile.push({x:(i%size+.5)/size,y:(Math.floor(i/size)+.5)/size,intensity:data[i*4+1]/255,warmth:data[i*4+2]/255});
 return tile;
}
// Called once by the live sky's existing 256px texture creation. Only
// sparse star texel descriptors are retained; no extra texture/canvas or
// recomputation of clouds is needed when the telescope panel opens.
export function registerGameStarTexture(data:Uint8Array,size:number){
 if(size!==256||data.length!==size*size*4)return false;
 const tile=extractStarTile(data,size);if(!tile.length)return false;
 if(JSON.stringify(tile)!==JSON.stringify(registeredTile)){registeredTile=tile;cache=undefined;}
 return true;
}
export function gameStarMap(){
 if(cache)return cache;
 // Standalone exhibit fixtures have no renderer; use the same exact
 // original field as a lazy fallback, never an approximate star catalogue.
 const tile=registeredTile??extractStarTile(skyField(256),256);
 const points:GameStar[]=[];
 for(let dx=-3;dx<3;dx++)for(let dy=-3;dy<3;dy++)for(const s of tile){
  const u=s.x+dx,v=s.y+dy,dir=starDirection(u,v);if(!dir||dir[1]<.035)continue;
  points.push({direction:dir,u,v,intensity:s.intensity,warmth:s.warmth});
 }
 const targets={} as Record<Exclude<ObservatoryTarget,"moon">,GameStar>;
 const sectors=[["north",0,46],["east",90,46],["south",180,46],["west",270,46],["zenith",0,83]] as const;
 for(const [id,az,alt] of sectors){
  const goal=aim(az,alt);
  // Prefer the brightest actual texel in the angular sector. A small
  // brightness term breaks near ties without moving the target far.
  targets[id]=points.reduce((best,p)=>dot(p.direction,goal)+p.intensity*.002>dot(best.direction,goal)+best.intensity*.002?p:best,points[0]);
 }
 // Bound DOM work and avoid overlapping labels: keep the brightest actual
 // visible texel in each small polar cell, never invent points.
 const cells=new Map<string,GameStar>();
 for(const point of points){
  const map=skyMapPoint(point.direction)!;
  const key=Math.floor((map.x+1)*8)+":"+Math.floor((map.y+1)*8);
  const old=cells.get(key);if(!old||point.intensity>old.intensity)cells.set(key,point);
 }
 cache={points:[...cells.values()],targets};return cache;
}
export function telescopeTarget(target:ObservatoryTarget,date:Date){
 if(target==="moon"){
  const sky=celestialSample(date);
  return {direction:sky.direction as SkyDirection,available:sky.moonVisible>.10,illumination:sky.illuminated,phase:sky.phase};
 }
 return {direction:gameStarMap().targets[target].direction,available:true};
}
export function telescopeDirection(target:ObservatoryTarget,date:Date,powered:boolean,tracking:boolean):SkyDirection{
 if(!powered||!tracking)return PARKED_SCOPE;
 const t=telescopeTarget(target,date);return t.available?t.direction:PARKED_SCOPE;
}
