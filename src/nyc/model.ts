import { CITY_SITE, cityToEstate, onApproach, withinProperty } from "./site.ts";
export type Ring=number[];
export type Poly=Ring[];
export type Building=[height:number,base:number,year:number,id:number,approx:number,poly:Poly];
export type Center=[name:string,kind:number,width:number,points:Ring];
export type Bridge=[name:string,width:number,fromLevel:number,toLevel:number,points:Ring];
export type Tile={v:1;id:string;grid:number[];land:number[];coast:Poly[];b:Building[];roads:Poly[];walk:Poly[];path:Poly[];parks:Poly[];centers:Center[];bridges:Bridge[];trees:number[][]};
export type TileRef=[pack:string,offset:number,length:number,buildingCount:number,treeCount:number];
export type FarBuilding=[x:number,z:number,width:number,depth:number,height:number,base:number];
export type Manifest={version:1;tileSize:number;gridStep:number;bounds:number[];site:{x:number;z:number;y:number;theta:number};tiles:Record<string,TileRef>;skyline:Record<string,FarBuilding[]>;packSizes:Record<string,number>;stats:Record<string,number>};
export const TILE=512;
export const GRID=32;
export function tileID(x:number,z:number){return Math.floor(x/TILE)+","+Math.floor(z/TILE)}
export function tileOrigin(id:string){const [x,z]=id.split(",").map(Number);return {x:x*TILE,z:z*TILE}}
export function clamp(value:number,lo:number,hi:number){return Math.min(hi,Math.max(lo,value))}
export function tileHeight(tile:Tile,x:number,z:number){
  const n=TILE/GRID+1;
  const fx=clamp(x/GRID,0,n-1),fz=clamp(z/GRID,0,n-1);
  const ix=Math.min(n-2,Math.floor(fx)),iz=Math.min(n-2,Math.floor(fz));
  const dx=fx-ix,dz=fz-iz;
  const h=(i:number,j:number)=>tile.grid[j*n+i]/10;
  const a=h(ix,iz),b=h(ix+1,iz),c=h(ix+1,iz+1),d=h(ix,iz+1);
  // Match the same diagonal used by the rendered terrain triangles.
  return dx>=dz?a+(b-a)*dx+(c-b)*dz:a+(c-d)*dx+(d-a)*dz;
}
export function insideRing(r:Ring,x:number,z:number){
  const xx=x*10,zz=z*10;let inside=false;
  for(let i=0,j=r.length-2;i<r.length;j=i,i+=2){
    const xi=r[i],zi=r[i+1],xj=r[j],zj=r[j+1];
    if((zi>zz)!==(zj>zz)&&xx<(xj-xi)*(zz-zi)/(zj-zi)+xi)inside=!inside;
  }
  return inside;
}
export function insidePolygon(poly:Poly,x:number,z:number){return !!poly.length&&insideRing(poly[0],x,z)&&!poly.slice(1).some(r=>insideRing(r,x,z))}
export function tileIsLand(tile:Tile,x:number,z:number){
  if(x<0||z<0||x>=TILE||z>=TILE)return false;
  const n=TILE/GRID,i=Math.floor(z/GRID)*n+Math.floor(x/GRID);
  return tile.land.includes(i)||tile.coast.some(p=>insidePolygon(p,x,z));
}
export function distanceToSegment(x:number,z:number,ax:number,az:number,bx:number,bz:number){
  const dx=bx-ax,dz=bz-az,t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1),0,1);
  return {distance:Math.hypot(x-ax-t*dx,z-az-t*dz),x:ax+t*dx,z:az+t*dz,t};
}
export function nearestStreet(tiles:Iterable<Tile>,x:number,z:number){
  let best:{name:string;distance:number;x:number;z:number;kind:number}|null=null;
  for(const t of tiles){
    const o=tileOrigin(t.id);
    for(const [name,kind,,r] of t.centers){
      if(!name)continue;
      for(let i=2;i<r.length;i+=2){
        const a=distanceToSegment(x,z,o.x+r[i-2]/10,o.z+r[i-1]/10,o.x+r[i]/10,o.z+r[i+1]/10);
        if(!best||a.distance<best.distance)best={name,kind,distance:a.distance,x:a.x,z:a.z};
      }
    }
  }
  return best;
}
export function buildingBounds(poly:Poly){
  let x1=Infinity,z1=Infinity,x2=-Infinity,z2=-Infinity;
  for(let i=0;i<(poly[0]?.length??0);i+=2){const x=poly[0][i]/10,z=poly[0][i+1]/10;x1=Math.min(x1,x);z1=Math.min(z1,z);x2=Math.max(x2,x);z2=Math.max(z2,z)}
  return{x1,z1,x2,z2};
}
export type BuildingCollision={poly:Poly;bounds:ReturnType<typeof buildingBounds>};
export function intersectsBuilding(b:BuildingCollision,x:number,z:number,radius=.32){
  const {x1,z1,x2,z2}=b.bounds;
  if(x<x1-radius||x>x2+radius||z<z1-radius||z>z2+radius)return false;
  if(insidePolygon(b.poly,x,z))return true;
  for(const r of b.poly)for(let i=0;i<r.length;i+=2){
    const j=(i+2)%r.length;
    if(distanceToSegment(x,z,r[i]/10,r[i+1]/10,r[j]/10,r[j+1]/10).distance<radius)return true;
  }
  return false;
}
export function insideMansionShell(x:number,z:number){
  const p=cityToEstate(x,z);return p.x>3.65&&p.x<32.35&&p.z>-10.35&&p.z<20.35;
}
export function surfaceAt(tiles:ReadonlyMap<string,Tile>,x:number,z:number):number|null{
  if(withinProperty(x,z)||onApproach(x,z))return CITY_SITE.y;
  const t=tiles.get(tileID(x,z));
  if(!t)return null;
  const o=tileOrigin(t.id),lx=x-o.x,lz=z-o.z;
  // Actual bridge horizontal geometry; level classes are ordinal, so deck
  // height is an explicitly illustrative offset, not a survey.
  let bridgeY:number|null=null;
  for(const [,width,lo,hi,r] of t.bridges){
    for(let i=2;i<r.length;i+=2){
      const p=distanceToSegment(lx,lz,r[i-2]/10,r[i-1]/10,r[i]/10,r[i+1]/10);
      if(p.distance<Math.max(2.5,width/20)){const grade=Math.max(0,Math.min(3,(lo+hi)/2-13));bridgeY=Math.max(bridgeY??-Infinity,Math.max(4,tileHeight(t,lx,lz))+grade*3.5+3)}
    }
  }
  return bridgeY??(tileIsLand(t,lx,lz)?tileHeight(t,lx,lz):null);
}
export function moveWithCollision(pos:{x:number;z:number},dx:number,dz:number,allowed:(x:number,z:number)=>boolean){
  // Short sweep steps prevent tunneling through thin building walls.
  const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.2));
  let x=pos.x,z=pos.z;
  for(let i=0;i<steps;i++){
    const sx=dx/steps,sz=dz/steps;
    if(allowed(x+sx,z+sz)){x+=sx;z+=sz;continue}
    if(allowed(x+sx,z))x+=sx;
    if(allowed(x,z+sz))z+=sz;
  }
  return{x,z};
}
export function nearbyTiles(m:Manifest,x:number,z:number,radius:number,limit:number){
  const cx=Math.floor(x/TILE),cz=Math.floor(z/TILE),out:{id:string;distance:number}[]=[];
  for(let dz=-radius;dz<=radius;dz++)for(let dx=-radius;dx<=radius;dx++){
    const id=(cx+dx)+","+(cz+dz);if(!m.tiles[id])continue;
    const distance=Math.hypot((cx+dx+.5)*TILE-x,(cz+dz+.5)*TILE-z);
    out.push({id,distance});
  }
  return out.sort((a,b)=>a.distance-b.distance).slice(0,limit).map(x=>x.id);
}
export function pixelRatioFor(width:number,height:number,dpr:number,mobile:boolean,quality=1){
  const budget=mobile?950000:2500000;
  return Math.max(.5,Math.min(dpr,quality*Math.sqrt(budget/Math.max(1,width*height)),mobile?1.55:2));
}
// Deterministic visual material selection, never a measured facade attribute.
export function appearance(b:Building){
  const [h,,year,id]=b;
  const index=(id*2654435761>>>0)%101;
  if(h>850&&year>=1980)return {material:"glass" as const,tint:.76+index/420};
  if(year>0&&year<1940)return {material:(index%5===0?"stone":"brick") as "stone"|"brick",tint:.76+index/390};
  return {material:(index%4===0?"glass":"stone") as "glass"|"stone",tint:.8+index/440};
}
