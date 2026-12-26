import {BufferGeometry,Float32BufferAttribute,Vector3} from "three";

// Closed hollow rectangle with mitred corner runs. The front/back rings
// share exact corner coordinates, so gasket banks have no overlapping
// rectangles or visible inside gaps.
export function gasketFrame(width:number,height:number,depth:number,band:number) {
  if(![width,height,depth,band].every(Number.isFinite)||Math.min(width,height)<=2*band||depth<=0||band<=0)
    throw Error("Invalid glazing gasket dimensions");
  const x=width/2,y=height/2,z=depth/2;
  const outer=[[-x,-y],[x,-y],[x,y],[-x,y]],inner=[[-x+band,-y+band],[x-band,-y+band],[x-band,y-band],[-x+band,y-band]];
  const p:number[]=[],n:number[]=[],uv:number[]=[],idx:number[]=[];
  function face(a:number[],b:number[],c:number[],d:number[]){
    const s=p.length/3;
    const normal=new Vector3(...b as [number,number,number]).sub(new Vector3(...a as [number,number,number]))
      .cross(new Vector3(...c as [number,number,number]).sub(new Vector3(...a as [number,number,number]))).normalize();
    for(const point of [a,b,c,d]){p.push(...point);n.push(normal.x,normal.y,normal.z);}
    uv.push(0,0,1,0,1,1,0,1);idx.push(s,s+1,s+2,s,s+2,s+3);
  }
  for(let i=0;i<4;i++){
    const j=(i+1)%4,o=outer[i],o1=outer[j],a=inner[i],a1=inner[j];
    face([...o,z],[...o1,z],[...a1,z],[...a,z]);
    face([...o,-z],[...a,-z],[...a1,-z],[...o1,-z]);
    face([...o,-z],[...o1,-z],[...o1,z],[...o,z]);
    face([...a,-z],[...a,z],[...a1,z],[...a1,-z]);
  }
  const g=new BufferGeometry();
  g.setAttribute("position",new Float32BufferAttribute(p,3));g.setAttribute("normal",new Float32BufferAttribute(n,3));
  g.setAttribute("uv",new Float32BufferAttribute(uv,2));g.setIndex(idx);return g;
}

// Project the whole building's marble to one 28 x 30 m atlas reference.
// Top/bottom faces use aligned metric slab joints independent of mesh bounds.
export function floorAtlasUV(g:BufferGeometry,worldX:number,worldZ:number,originX:number,originZ:number){
  const p=g.getAttribute("position"),n=g.getAttribute("normal"),uv=g.getAttribute("uv");
  if(!p||!n||!uv)return g;
  for(let i=0;i<uv.count;i++)if(Math.abs(n.getY(i))>.97)
    uv.setXY(i,(worldX+p.getX(i)-originX)/28,(originZ-worldZ-p.getZ(i))/30);
  uv.needsUpdate=true;return g;
}
// Slab seam aligned with original atlas: avoid a synthetic hard
// material transition in the middle of an uninterrupted marble tile.
export function floorWearStrips(left:number,right:number,origin:number){
  const boundaries=[left,origin+10.5,origin+17.5,right].filter(v=>v>=left&&v<=right);
  const cuts=[...new Set(boundaries)].sort((a,b)=>a-b);
  return cuts.slice(0,-1).map((a,i)=>({a,b:cuts[i+1],worn:(a+cuts[i+1])/2>origin+10.5&&(a+cuts[i+1])/2<origin+17.5}));
}
