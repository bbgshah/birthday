import {AUDITORIUM,DECK_Y,FLIGHT,FOYER,SIDE_STAIRS,SIDE_STEPS,STAIR_X,TIER_X,TIER_Y,LISTENER} from "./layout.ts";
/** Geometry and texture dimensions for the existing cinema architecture.
 * The parametrizations are pure so detail tiers and clearances can be tested. */
export type Vec2=[number,number];
const clamp=(v:number,a=0,b=1)=>Math.max(a,Math.min(b,v));
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const smooth=(a:number,b:number,v:number)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};

export const SEAT_SEAMS={
 cushion:{w:.418,h:.445,r:.044},lumbar:{w:.344,h:.151,r:.029},head:{w:.335,h:.113,r:.026},
} as const;
export function roundedSeamPath(w:number,h:number,r:number,segments=6):Vec2[]{
 r=Math.min(r,w/2,h/2);const points:Vec2[]=[];
 for(let corner=0;corner<4;corner++){
  const cx=Math.cos((corner+.5)*Math.PI/2)*(w/2-r)*Math.SQRT2;
  const cy=Math.sin((corner+.5)*Math.PI/2)*(h/2-r)*Math.SQRT2;
  for(let j=0;j<=segments;j++){
   const a=(corner+j/segments)*Math.PI/2;
   points.push([cx+r*Math.cos(a),cy+r*Math.sin(a)]);
  }
 }
 return points;
}
export function seamLength(path:Vec2[]){return path.reduce((sum,p,i)=>sum+Math.hypot(p[0]-path[(i+1)%path.length][0],p[1]-path[(i+1)%path.length][1]),0);}
/** Stitches are distributed uniformly by physical arc length, including
 * the rounded corners, rather than compressed at each segment join. */
export function stitches(path:Vec2[],pitch=.013){
 const lengths=path.map((p,i)=>Math.hypot(p[0]-path[(i+1)%path.length][0],p[1]-path[(i+1)%path.length][1]));
 const total=lengths.reduce((a,b)=>a+b,0),count=Math.max(4,Math.round(total/pitch));
 const result:{point:Vec2;dir:Vec2}[]=[];
 let n=0,start=0;
 for(let i=0;i<count;i++){
  const d=(i+.5)*total/count;
  while(n<lengths.length-1&&start+lengths[n]<d){start+=lengths[n++];}
  const a=path[n],b=path[(n+1)%path.length],t=(d-start)/lengths[n];
  result.push({point:[mix(a[0],b[0],t),mix(a[1],b[1],t)],dir:[(b[0]-a[0])/lengths[n],(b[1]-a[1])/lengths[n]]});
 }
 return result;
}

export const GRILLE_TILE=.04; // Eight 5 mm holes per repeating tile.
export function grilleMapSize(mobile:boolean){return mobile?64:128;}
export function grillePixels(size:number){
 const color=new Uint8ClampedArray(size*size*4),linear=new Uint8ClampedArray(color.length);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const xx=(x+.5)/size*8,yy=(y+.5)/size*8;
  const dx=xx-Math.floor(xx)-.5,dy=yy-Math.floor(yy)-.5;
  const d=Math.hypot(dx,dy),hole=1-smooth(.27,.36,d),bevel=(1-smooth(.35,.43,d))*smooth(.24,.34,d);
  const glint=bevel*clamp(.54-(dx+dy)*1.4),noise=Math.sin(xx*Math.PI*6)*Math.sin(yy*Math.PI*6);
  const value=(1-hole)*(57+23*glint+3*noise)+hole*8;
  const depth=(1-hole)*(.78+.12*bevel),rough=(1-hole)*(.59-.18*glint)+hole*.87;
  const i=4*(x+y*size);
  color.set([value,value+1,value+3,255],i);linear.set([depth*255,rough*255,128,255],i);
 }
 return {color,linear};
}

export const curtainColumns=(mobile:boolean)=>mobile?120:180;
export const curtainRows=(mobile:boolean)=>mobile?[0,.006,.011,.02,.14,.32,.55,.78,.91,.976,.982,.987,.994,1]:[0,.006,.011,.02,.06,.14,.26,.4,.55,.7,.83,.91,.96,.976,.982,.987,.994,1];
export const CURTAIN_FOLDS=15;
export function curtainShape(u:number,v:number,open:number,side:number,radius:number,half:number,outer=.824){
 const start=(half+.014)*open-.002*(1-open),angle=side*mix(start,outer,u);
 const phase=2*Math.PI*CURTAIN_FOLDS*u+.36*v*Math.sin(19*u+side)+.15*Math.sin(v*5+u*12);
 // Pinch tightly at the track and seam; heavier vertical folds towards
 // the hem, and compressed deeper pleats as the curtains are gathered.
 const tension=(.66+.34*smooth(0,.14,v))*(.84+.16*smooth(0,.10,Math.min(u,1-u)));
 const amplitude=(.106+.051*v)*tension*(.89+.11*open);
 const r=radius-.29+amplitude*Math.cos(phase)+.021*Math.sin(2*phase)+side*.018;
 const hem=.025*v*v*Math.cos(phase)+.012*v*Math.sin(u*23);
 return {angle,r,hem};
}
export const screenSegments=(mobile:boolean)=>mobile?48:72;
export function screenSagitta(radius:number,arc:number,segments:number){return radius*(1-Math.cos(arc/(2*segments)));}
export function rayHeightAtX(from:{x:number;y:number},to:{x:number;y:number},x:number){return mix(from.y,to.y,(x-from.x)/(to.x-from.x));}

export function stairMarkerLayout(){
 const result:{x:number;y:number;z:number;front:1|-1;flight:"foyer"|"side"}[]=[];
 const run=(FLIGHT.x2-FLIGHT.x1)/FLIGHT.steps,rise=DECK_Y/FLIGHT.steps;
 for(let i=0;i<FLIGHT.steps;i++)for(const z of [FOYER.z1+.32,FOYER.z2-.32])
  result.push({x:FLIGHT.x2-run*i+.01,y:rise*(i+1)-.04,z,front:1,flight:"foyer"});
 const sRun=(TIER_X-STAIR_X)/SIDE_STEPS,sRise=(TIER_Y-DECK_Y)/SIDE_STEPS;
 for(const side of SIDE_STAIRS)for(let i=0;i<SIDE_STEPS;i++)for(const z of [side.z1+.30,side.z2-.30])
  result.push({x:STAIR_X+sRun*i-.012,y:DECK_Y+sRise*(i+1)-.04,z,front:-1,flight:"side"});
 return result;
}
export function rearDiffusionFins(){
 return Array.from({length:9},(_,i)=>({x:AUDITORIUM.x2-.74-i*.31,depth:.105+.075*(.5+.5*Math.cos(i*1.75)),span:4.2,z:AUDITORIUM.z}));
}
export function trafficRunnerBounds(){return {x1:LISTENER.x+.61,x2:LISTENER.x+1.58,z1:AUDITORIUM.z-3.87,z2:AUDITORIUM.z+3.87};}
