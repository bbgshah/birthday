// Offline-only scalar diffuse transport. The existing RGBA volume encodes
// direction.xyz + total radiant energy, not independent RGB illumination.
// Deriving linear luminance from authored swatches improves material energy
// without inventing per-voxel chroma or increasing mobile texture bandwidth.
export type Triple=[number,number,number];
export type TransportGrid={size:Triple;origin:Triple;step:number};
export type TransportBox={min:Triple;max:Triple};
const linear=(n:number)=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4;
const swatches={
 plaster:0xe6dacc,trim:0xfff3dc,limestone:0xd4a17d,marble:0xfffbf0,
 walnut:0x80543a,linen:0xfff1dc,stone:0xfffbf0,iron:0x232529,
 turf:0x658351,carpet:0x45404a,leather:0x33242b,oak:0x704a30,
 powder:0x334047,artChalk:0xe4e2d8,plant:0x4f734e,deck:0x80543a,
 screenFabric:0x24252a
} as const;
type Finish=keyof typeof swatches;
type Mix=Partial<Record<Finish,number>>;
const pale:Mix={plaster:.55,trim:.16,marble:.15,walnut:.14};
const finishByRegion:Record<string,Mix>={
 foyer:{plaster:.52,trim:.18,marble:.22,walnut:.08},
 gallery:{plaster:.52,trim:.18,marble:.22,walnut:.08},
 kitchen:{plaster:.38,marble:.24,walnut:.27,iron:.11},
 chef:{plaster:.40,stone:.30,walnut:.20,iron:.10},
 westGames:{plaster:.44,walnut:.32,carpet:.15,trim:.09},
 eastGames:{plaster:.50,walnut:.26,marble:.14,iron:.10},
 westLounge:{plaster:.45,walnut:.26,linen:.18,carpet:.11},
 eastLounge:{plaster:.45,walnut:.26,linen:.18,carpet:.11},
 bath:{marble:.56,plaster:.32,trim:.12},
 studio:{powder:.42,walnut:.23,screenFabric:.23,trim:.12},
 music:{screenFabric:.36,walnut:.34,trim:.20,carpet:.10},
 screening:{screenFabric:.44,carpet:.24,leather:.22,walnut:.10},
 art:{artChalk:.65,oak:.20,limestone:.15},
 workshop:{powder:.31,plaster:.32,walnut:.14,stone:.23},
 fitness:{plaster:.30,powder:.31,carpet:.27,trim:.12},
 arcade:{powder:.40,screenFabric:.29,carpet:.20,trim:.11},
 conservatory:{stone:.34,plant:.30,limestone:.26,trim:.10},
 greenhouse:{plant:.47,stone:.30,limestone:.13,trim:.10},
 wellness:{walnut:.45,stone:.24,linen:.18,trim:.13},
 spa:{walnut:.52,stone:.28,trim:.20},
 atelier:{plaster:.48,walnut:.25,stone:.27},
 library:{walnut:.52,plaster:.30,linen:.18},
 chess:{walnut:.32,plaster:.37,stone:.31},
 koi:{stone:.46,plant:.30,limestone:.24},
 terrace:{stone:.58,iron:.18,plant:.14,linen:.10},
 quiet:{deck:.46,stone:.31,plant:.23},
 campus:{stone:.46,turf:.34,limestone:.20},
 grounds:{turf:.56,plant:.24,stone:.20},
 court:{stone:.54,turf:.30,iron:.16},
 reception:{plaster:.50,marble:.24,walnut:.26},
 observatory:{stone:.50,iron:.30,plant:.20},
};
export function finishReflectance(room:string){
 const mix=finishByRegion[room]??pale;let total=0,r=0,g=0,b=0;
 for(const [key,weight] of Object.entries(mix)){
  const hex=swatches[key as Finish];if(!(weight>0)||hex===undefined)continue;
  total+=weight;r+=weight*linear(((hex>>16)&255)/255);g+=weight*linear(((hex>>8)&255)/255);b+=weight*linear((hex&255)/255);
 }
 const rgb:[number,number,number]=[r/total,g/total,b/total];
 // The non-unit clamp also accounts for absorbing furnishings absent from a
 // simplified wall/floor swatch mix; never permit an amplifying reflector.
 const luminance=Math.max(.04,Math.min(.82,.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]));
 return {rgb,luminance};
}
export const TRANSPORT_GAIN=.18;
export const TRANSPORT_SEED_CAP=5;
export function transportEnergyBound(albedo:number){
 const ratio=TRANSPORT_GAIN*Math.max(0,Math.min(.82,albedo));
 return TRANSPORT_SEED_CAP*(ratio+ratio*ratio);
}
const inGrid=(v:number,n:number)=>v>=0&&v<n;
// Rasterise only near each solid. One 3-bit mask per cell records whether
// the positive X, Y, Z segment between neighboring probe centers intersects
// an opaque axis-aligned authored volume (including thin walls).
export function transportLinks(grid:TransportGrid,boxes:readonly TransportBox[]){
 const [nx,ny,nz]=grid.size,[ox,oy,oz]=grid.origin,h=grid.step,n=nx*ny*nz;
 const links=new Uint8Array(n);
 const counts=[nx,ny,nz],origin=[ox,oy,oz];
 for(const b of boxes){
  if(b.min.some((m,i)=>!Number.isFinite(m)||!Number.isFinite(b.max[i])||b.max[i]<m))continue;
  for(let axis=0;axis<3;axis++){
   const lo=[0,0,0],hi=[0,0,0];
   for(let d=0;d<3;d++){
    // Segment start center lies in [min-step,max] along its axis; on
    // transverse axes it must lie inside the box's cross section.
    const lower=(b.min[d]-origin[d])/h-.5-(d===axis?1:0);
    const upper=(b.max[d]-origin[d])/h-.5;
    lo[d]=Math.max(0,Math.ceil(lower-1e-8));hi[d]=Math.min(counts[d]-1-(d===axis?1:0),Math.floor(upper+1e-8));
   }
   for(let z=lo[2];z<=hi[2];z++)for(let y=lo[1];y<=hi[1];y++)for(let x=lo[0];x<=hi[0];x++)links[x+nx*(y+ny*z)]|=1<<axis;
  }
 }
 return links;
}
// A receiver needs a one-cell same-owner halo to prevent an additional
// radiance lobe from being trilinearly sampled into an adjacent circuit.
// Donor cells can lie on the same-owner boundary; only the new output is
// conservatively eroded. Zero denotes inactive/non-transport space.
export function transportReceivers(grid:TransportGrid,owners:Uint16Array,active:Uint8Array,links?:Uint8Array){
 const [nx,ny,nz]=grid.size,n=nx*ny*nz;
 const valid=new Uint8Array(n);
 for(let z=1;z<nz-1;z++)for(let y=1;y<ny-1;y++)for(let x=1;x<nx-1;x++){
  const i=x+nx*(y+ny*z),owner=owners[i];if(!owner||!active[i])continue;
  if(links&&((links[i]&7)||(links[i-1]&1)||(links[i-nx]&2)||(links[i-nx*ny]&4)))continue;
  let same=true;
  for(let dz=-1;dz<=1&&same;dz++)for(let dy=-1;dy<=1&&same;dy++)for(let dx=-1;dx<=1;dx++){
   if(owners[i+dx+nx*(dy+ny*dz)]!==owner){same=false;break;}
  }
  if(same)valid[i]=1;
 }
 return valid;
}
export function sameOwnerSeed(owners:Uint16Array,index:number,sourceOwner:number,energy:number){
 return sourceOwner>0&&owners[index]===sourceOwner&&Number.isFinite(energy)?Math.max(0,energy):0;
}
// Fixed normalized stencil retains the old one/two horizontal-cell reach.
// Every path crossing an opaque edge or a different owner contributes zero;
// never renormalize after an obstruction (that would amplify dark recesses).
export function diffuseTransport(grid:TransportGrid,owners:Uint16Array,receivers:Uint8Array,links:Uint8Array,seed:Float32Array,albedo:ArrayLike<number>){
 const [nx,ny,nz]=grid.size,n=nx*ny*nz;
 const first=new Float32Array(n),second=new Float32Array(n);
 const strides=[1,nx,nx*ny],counts=[nx,ny,nz];
 function pass(input:Float32Array,output:Float32Array){
  for(let z=1;z<nz-1;z++)for(let y=1;y<ny-1;y++)for(let x=1;x<nx-1;x++){
   const i=x+nx*(y+ny*z),own=owners[i];if(!receivers[i]||!own)continue;
   const coord=[x,y,z];let sum=0;
   for(let axis=0;axis<3;axis++)for(const sign of [-1,1]){
    const stride=strides[axis]*sign,bit=1<<axis,j=i+stride;
    const firstEdge=sign>0?i:j;
    if(!inGrid(coord[axis]+sign,counts[axis])||owners[j]!==own||(links[firstEdge]&bit))continue;
    const e=input[j];
    if(Number.isFinite(e))sum+=Math.max(0,Math.min(TRANSPORT_SEED_CAP,e));
    if(axis===1||!inGrid(coord[axis]+2*sign,counts[axis]))continue;
    const k=j+stride,secondEdge=sign>0?j:k;
    if(owners[k]!==own||(links[secondEdge]&bit))continue;
    const far=input[k];if(Number.isFinite(far))sum+=.5*Math.max(0,Math.min(TRANSPORT_SEED_CAP,far));
   }
   const rho=Math.max(0,Math.min(.82,Number(albedo[own])||0));
   output[i]=sum/8*TRANSPORT_GAIN*rho;
  }
 }
 pass(seed,first);pass(first,second);
 return {first,second};
}
