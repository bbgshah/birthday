import {CAMPUS_GROUNDS,campusLawnDetailAllowed} from "./campus-layout.ts";
import {SCREENING,SCREENING_PATH} from "./screening-layout.ts";
import {MUSIC,MUSIC_PATHS} from "./music-layout.ts";
import {GREENHOUSE,GREENHOUSE_PATH} from "./greenhouse-layout.ts";
import {CHESS,CHESS_PATHS} from "./chess-layout.ts";
import {KOI,KOI_PATH} from "./koi-layout.ts";
import { CONSERVATORY, CONSERVATORY_ENTRY } from "./conservatory-layout.ts";
import { OBSERVATORY,OBSERVATORY_PATH } from "./observatory-layout.ts";
import { WELLNESS,WELLNESS_PATH } from "./wellness-layout.ts";
import { ATELIER,ATELIER_PATH } from "./atelier-layout.ts";
import { COURT,COURT_PATH } from "./court-layout.ts";
import { LIBRARY,LIBRARY_PATH } from "./library-layout.ts";
type Bounds={x1:number;x2:number;z1:number;z2:number};
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const fract=(v:number)=>v-Math.floor(v);
const hash=(x:number,y:number,seed:number)=>{
  let n=Math.imul(x+seed,374761393)+Math.imul(y,668265263);
  n=Math.imul(n^(n>>>13),1274126177);return (n^(n>>>16))>>>0;
};
const random=(x:number,y:number,seed:number)=>hash(x,y,seed)/4294967296;
const smooth=(x:number)=>x*x*(3-2*x);
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
function periodic(u:number,v:number,scale:number,seed:number) {
  const x=fract(u)*scale,y=fract(v)*scale,ix=Math.floor(x),iy=Math.floor(y);
  const sample=(a:number,b:number)=>random((a+scale)%scale,(b+scale)%scale,seed);
  const a=smooth(fract(x)),b=smooth(fract(y));
  return mix(mix(sample(ix,iy),sample(ix+1,iy),a),mix(sample(ix,iy+1),sample(ix+1,iy+1),a),b);
}
export function groundMapSize(mobile:boolean){return mobile?256:512;}
export function generateGroundMaps(size:number,kind:"turf"|"aggregate",seed=197) {
  if(!Number.isInteger(size)||size<16)throw new Error("Invalid ground texture size");
  const pixels=new Uint8ClampedArray(size*size*4),linear=new Uint8ClampedArray(pixels.length);
  const grid=kind==="turf"?56:45;
  const joints=new Float32Array(grid*grid*3);
  for(let z=0;z<grid;z++)for(let x=0;x<grid;x++){
    const i=(z*grid+x)*3;
    joints[i]=.14+.72*random(x,z,seed);joints[i+1]=.14+.72*random(x,z,seed+13);
    joints[i+2]=random(x,z,seed+19);
  }
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=(x+.5)/size,v=(y+.5)/size,X=u*grid,Y=v*grid,ix=Math.floor(X),iy=Math.floor(Y);
    let nearest=8,second=8,variation=0,blade=0;
    for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++){
      const cx=ix+k,cy=iy+j,i=(((cy+grid)%grid)*grid+(cx+grid)%grid)*3;
      const dx=X-cx-joints[i],dy=Y-cy-joints[i+1],t=joints[i+2],d=dx*dx+dy*dy;
      if(d<nearest){second=nearest;nearest=d;variation=t;}else if(d<second)second=d;
      if(kind==="turf"){
        const angle=t*Math.PI*2,ax=Math.cos(angle),ay=Math.sin(angle);
        const along=dx*ax+dy*ay,across=dx*ay-dy*ax;
        const width=.105*(1-clamp((along+.2)/.85))+.045;
        const distance=Math.abs(across-.12*along*along);
        if(along>-.20&&along<.65)blade=Math.max(blade,clamp((width-distance)*8));
      }
    }
    const broad=periodic(u,v,9,seed+25)-.5,detail=periodic(u,v,grid,seed+39)-.5,
      grain=periodic(u,v,192,seed+53)-.5;
    const i=(y*size+x)*4;
    if(kind==="turf"){
      const leaf=blade*(.65+.35*variation),dry=clamp((variation-.91)*11)*leaf;
      pixels[i]=69+22*broad+12*detail+25*leaf+30*dry+9*grain;
      pixels[i+1]=98+30*broad+14*detail+31*leaf+15*dry+10*grain;
      pixels[i+2]=47+14*broad+8*detail+13*leaf-5*dry+6*grain;
      linear[i]=111+31*leaf+12*detail+8*grain;linear[i+1]=232-10*leaf+6*detail;
    }else{
      const edge=clamp((Math.sqrt(second)-Math.sqrt(nearest))*9);
      const dome=clamp(1-nearest*.65),stone=edge*(.7+.3*dome);
      const tone=variation-.5,value=112+54*stone+48*tone+15*broad+15*grain;
      pixels[i]=value+8;pixels[i+1]=value+4;pixels[i+2]=value-3;
      linear[i]=94+65*stone+12*grain;linear[i+1]=243-22*stone+9*grain;
    }
    pixels[i+3]=255;linear[i+2]=128;linear[i+3]=255;
  }
  return {pixels,linear};
}
const rect=(x:number,z:number,cx:number,cz:number,w:number,d:number,margin=.16)=>
  Math.abs(x-cx)<w/2+margin&&Math.abs(z-cz)<d/2+margin;
const within=(b:Bounds,x:number,z:number,m=.15)=>x>b.x1-m&&x<b.x2+m&&z>b.z1-m&&z<b.z2+m;
// Match existing slabs, structures and walkways. Microgeometry must never
// stick through interiors, conservatory glazing, stone paths or the fountain.
export function lawnDetailAllowed(x:number,z:number,bounds:Bounds,core:Bounds) {
  if(z>=CAMPUS_GROUNDS.z1)return campusLawnDetailAllowed(x,z);
  if(within(SCREENING,x,z,-.03)||rect(x,z,SCREENING_PATH.x,SCREENING_PATH.z,SCREENING_PATH.width,SCREENING_PATH.depth))return false;
  if(within(MUSIC,x,z,.30)||MUSIC_PATHS.some(p=>rect(x,z,p.x,p.z,p.width,p.depth)))return false;
  if(!within(bounds,x,z,-.25)||within(core,x,z)||within(CONSERVATORY,x,z,.35)||within(WELLNESS,x,z,.35)||within(OBSERVATORY,x,z,.35)||within(ATELIER,x,z,.35)||within(COURT,x,z,.35)||within(LIBRARY,x,z,.35)||within(KOI,x,z,.35)||within(GREENHOUSE,x,z,.35)||within(CHESS,x,z,.35))return false;
  if(rect(x,z,GREENHOUSE_PATH.x,GREENHOUSE_PATH.z,GREENHOUSE_PATH.width,GREENHOUSE_PATH.depth))return false;
  if(rect(x,z,KOI_PATH.x,KOI_PATH.z,KOI_PATH.width,KOI_PATH.depth))return false;
  if(CHESS_PATHS.some(p=>rect(x,z,p.x,p.z,p.width,p.depth)))return false;
  if(rect(x,z,LIBRARY_PATH.x,LIBRARY_PATH.z,LIBRARY_PATH.width,LIBRARY_PATH.depth))return false;
  if(rect(x,z,COURT_PATH.x,COURT_PATH.z,COURT_PATH.width,COURT_PATH.depth))return false;
  if(rect(x,z,ATELIER_PATH.x,ATELIER_PATH.z,ATELIER_PATH.width,ATELIER_PATH.depth))return false;
  if(rect(x,z,OBSERVATORY_PATH.x,OBSERVATORY_PATH.z,OBSERVATORY_PATH.width,OBSERVATORY_PATH.depth))return false;
  if(rect(x,z,WELLNESS_PATH.x,WELLNESS_PATH.z,WELLNESS_PATH.width,WELLNESS_PATH.depth))return false;
  if(rect(x,z,2.76,CONSERVATORY_ENTRY.z,2.62,3.25))return false;
  const radius=Math.hypot(x-18,z-30);
  if(radius<2.85||radius>8.55&&radius<13.35)return false;
  for(const slab of [[18,21,6.5,3.6],[14,-10.99,3.2,2.1],[33.4,5.5,5,3.7],
    [14,-15.7,2.5,9.6],[16,-20.55,4,2.5],[18,-24.95,2.85,8.9],
    [25.2,-15.8,4.84,2.8]]){
    if(rect(x,z,slab[0],slab[1],slab[2],slab[3]))return false;
  }
  return true;
}
export function lawnCell(seedX:number,seedZ:number,index:number) {
  return {
    x:(seedX+random(seedX,seedZ,index*7+301))*2,
    z:(seedZ+random(seedX,seedZ,index*7+302))*2,
    scale:.55+random(seedX,seedZ,index*7+303)*.9,
    yaw:random(seedX,seedZ,index*7+304)*Math.PI*2,
    tint:random(seedX,seedZ,index*7+305)
  };
}
export function lawnMacroTint(x:number,z:number) {
  // Gentle non-repeating mowing and moisture variation in world metres.
  return .83+.085*Math.sin(x*.22+Math.sin(z*.32))+.048*Math.sin(z*.44+x*.19)+.035*Math.sin(x*1.31);
}
