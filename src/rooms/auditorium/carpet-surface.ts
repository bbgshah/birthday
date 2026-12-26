// Commercial wool broadloom: one continuous metre-scale finish for the
// carpet, raised deck and bound rug. Albedo, relief and roughness derive
// from the same irregular tuft crowns rather than unrelated pixel noise.
export const CARPET_TILE_METRES=1.15;
export const carpetMapSize=(mobile:boolean)=>mobile?256:512;
const clamp=(t:number)=>Math.max(0,Math.min(1,t));
const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const wrap=(x:number,n:number)=>((x%n)+n)%n;
function hash(x:number,y:number,seed:number){
 let n=Math.imul(x+seed,374761393)^Math.imul(y+seed,668265263);
 n=Math.imul(n^(n>>>13),1274126177);
 return ((n^(n>>>16))>>>0)/4294967295;
}
const fract=(v:number)=>v-Math.floor(v);
const stripe=(v:number)=>1-smooth(.035,.09,Math.min(fract(v),1-fract(v)));
export function generateCarpetMaps(size:number){
 const GRID=128,tufts=new Float32Array(GRID*GRID*6);
 for(let y=0;y<GRID;y++)for(let x=0;x<GRID;x++){
  const i=6*(x+y*GRID);
  tufts[i]=.24+.52*hash(x,y,11);tufts[i+1]=.24+.52*hash(x,y,29);
  const angle=(hash(x,y,43)-.5)*1.25+(y%2?.18:-.18);
  tufts[i+2]=Math.cos(angle);tufts[i+3]=Math.sin(angle);
  tufts[i+4]=.82+.35*hash(x,y,71);tufts[i+5]=hash(x,y,97);
 }
 const color=new Uint8ClampedArray(size*size*4),linear=new Uint8ClampedArray(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=(x+.5)/size,v=(y+.5)/size,X=u*GRID,Y=v*GRID,ix=Math.floor(X),iy=Math.floor(Y);
  let height=0,variation=.5;
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
   const cx=ix+dx,cy=iy+dy,k=6*(wrap(cx,GRID)+wrap(cy,GRID)*GRID);
   const px=X-cx-tufts[k],py=Y-cy-tufts[k+1],a=px*tufts[k+2]+py*tufts[k+3],b=-px*tufts[k+3]+py*tufts[k+2];
   const radius=tufts[k+4],along=a/(.55*radius),cross=(Math.abs(b)-.105*radius)/(.30*radius);
   const distance=along*along+cross*cross;
   if(distance>1.12)continue;
   // A rounded two-lobed loop pile crown with soft occluded gaps.
   const tuft=(1-smooth(.10,1.12,distance))*(.84+.16*tufts[k+5]);
   if(tuft>height){height=tuft;variation=tufts[k+5];}
  }
  const diamond=Math.max(stripe((u+v)*4),stripe((u-v)*4)),grain=hash(x,y,151)-.5;
  const value=185+33*height+10*variation+12*diamond+5*grain,i=4*(x+y*size);
  color.set([value,value-4,value-9,255],i);
  linear.set([98+102*height+7*grain,226+21*height+4*variation,128,255],i);
 }
 return {color,linear};
}
// Coincident world positions have identical UVs even where adjacent
// rectangular slabs, landings, risers or the bound wool rug meet.
export function carpetUV(x:number,y:number,z:number,nx:number,ny:number,nz:number,tile=CARPET_TILE_METRES):[number,number]{
 if(Math.abs(ny)>=Math.max(Math.abs(nx),Math.abs(nz)))return [x/tile,z/tile];
 return Math.abs(nz)>=Math.abs(nx)?[x/tile,y/tile]:[z/tile,y/tile];
}
