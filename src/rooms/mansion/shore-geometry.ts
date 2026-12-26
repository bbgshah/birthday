import * as THREE from "three";
import {shoreAlpha} from "./outdoor-model.ts";

// Surface tension at the inner lip. Three feathered radial rows, one
// small mesh: no SSR, sample buffers, transmission render or lights.
export function shoreGeometry(width:number,depth:number,band:number,circle=false){
  if(![width,depth,band].every(Number.isFinite)||band<=0||2*band>=Math.min(width,depth))throw Error("Invalid shoreline bounds");
  const p:number[]=[],c:number[]=[],idx:number[]=[];
  const rows=3,segments=circle?48:32;
  const corners=[[-1,-1],[1,-1],[1,1],[-1,1],[-1,-1]];
  for(let i=0;i<=segments;i++){
    const t=i/segments,a=t*Math.PI*2;
    const side=Math.min(3,Math.floor(i/8)),f=(i-side*8)/8;
    const dx=circle?Math.cos(a):corners[side][0]+(corners[side+1][0]-corners[side][0])*f;
    const dz=circle?Math.sin(a):corners[side][1]+(corners[side+1][1]-corners[side][1])*f;
    // Exact rectangular corners, not a radial sample that cuts them off.
    for(let j=0;j<rows;j++){
      const inset=j/(rows-1);
      p.push(dx*(width/2-band*inset),.002,dz*(depth/2-band*inset));c.push(1,1,1,shoreAlpha(inset,0,t));
    }
    if(i<segments)for(let j=0;j<rows-1;j++){
      const a=i*rows+j,b=a+rows;idx.push(a,b,a+1,a+1,b,b+1);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute("position",new THREE.Float32BufferAttribute(p,3));
  g.setAttribute("color",new THREE.Float32BufferAttribute(c,4));g.setIndex(idx);return g;
}
