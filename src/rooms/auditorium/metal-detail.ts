// Directional, periodic microstructure for actual brushed architectural steel.
// The grooves run along U, not across the surface like isotropic paint noise.
export const brushedMetalSize=(mobile:boolean)=>mobile?128:256;
export function brushedMetalAnisotropy(reflections:string,mobile:boolean){
  return reflections === "high" && !mobile ? .62 : 0;
}
function hash(x:number,y:number,seed:number){
  let n=Math.imul(x+seed,374761393)^Math.imul(y-seed,668265263);
  n=Math.imul(n^(n>>>13),1274126177);
  return ((n^(n>>>16))>>>0)/4294967295;
}
const smooth=(t:number)=>t*t*(3-2*t);
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const clamp=(x:number,a:number,b:number)=>Math.min(b,Math.max(a,x));
function periodic(u:number,v:number,nx:number,ny:number,seed:number){
  const x=u*nx,y=v*ny,ix=Math.floor(x),iy=Math.floor(y);
  const sx=smooth(x-ix),sy=smooth(y-iy);
  const at=(a:number,b:number)=>hash((a%nx+nx)%nx,(b%ny+ny)%ny,seed);
  return mix(mix(at(ix,iy),at(ix+1,iy),sx),mix(at(ix,iy+1),at(ix+1,iy+1),sx),sy);
}
export function brushedMetalMaps(size:number){
  const pixels=new Uint8ClampedArray(size*size*4),linear=new Uint8ClampedArray(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=(x+.5)/size,v=(y+.5)/size;
    // Long overlapping abrasions and short, sparse finishing scratches.
    const long=periodic(u,v,4,Math.floor(size*.42),173);
    const fine=periodic(u,v,13,Math.floor(size*.48),513);
    const broad=periodic(u,v,2,14,71);
    const field=.64*long+.24*fine+.12*broad;
    const trough=clamp((.49-field)*2.2,0,1);
    const height=clamp(128+(field-.5)*116,60,196);
    const shade=clamp(235-24*trough+7*(fine-.5),208,246);
    const rough=clamp(196+40*trough+12*(broad-.5),184,241);
    const i=(x+y*size)*4;
    pixels[i]=shade;pixels[i+1]=shade+1;pixels[i+2]=shade+2;pixels[i+3]=255;
    // R = relief, G = linear roughness: the same abrasions become a
    // slightly rougher, darker trough in the metallic BRDF.
    linear[i]=height;linear[i+1]=rough;linear[i+2]=128;linear[i+3]=255;
  }
  return {pixels,linear};
}
