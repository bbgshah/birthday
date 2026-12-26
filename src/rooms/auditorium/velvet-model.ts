// Woven velvet differs from flat diagonally striped linen. A dense upright
// nap has restrained short fibres, tiny pockets, and directionally coherent
// pile compression; the hem retains its existing authored colour.
const f=(x:number)=>x-Math.floor(x);
const clamp=(x:number,a=0,b=1)=>Math.max(a,Math.min(b,x));
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
function noise(u:number,v:number,w:number,h:number,seed:number){
 const hash=(a:number,b:number)=>{a=(a%w+w)%w;b=(b%h+h)%h;let n=Math.imul(a+seed,374761393)^Math.imul(b+seed,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;};
 const x=f(u)*w,y=f(v)*h,i=Math.floor(x),j=Math.floor(y),a=f(x),b=f(y),t=a*a*(3-2*a),q=b*b*(3-2*b);
 return mix(mix(hash(i,j),hash(i+1,j),t),mix(hash(i,j+1),hash(i+1,j+1),t),q);
}
export const velvetMapSize=(mobile:boolean)=>mobile?96:192;
export const VELVET_TILE_METRES=.36;
export function velvetSample(u:number,v:number){
 const pile=noise(u,v,43,15,13),fibre=noise(u+.003*(pile-.5),v,101,73,67),nap=noise(u,v,7,19,139);
 const backing=Math.max(0,.36-fibre)*Math.max(0,.52-pile);
 const compression=.70*pile+.30*nap;
 // sRGB reflectance, shallow micro-height, and local roughness. All modest
 // so the cloth reads as the existing brown/gold rather than new drapery.
 const reflectance=clamp(246+12*(compression-.5)-13*backing+3*(fibre-.5),229,253);
 const height=clamp(128+32*(compression-.5)+15*(fibre-.5)-15*backing,101,158);
 const rough=clamp(218-24*(compression-.5)+20*backing+8*(fibre-.5),192,238);
 return [reflectance,height,rough] as const;
}
export function velvetMaps(size:number,mobile:boolean){
 if(!Number.isInteger(size)||size<32||size>256)throw Error("Invalid velvet map size");
 const color=new Uint8ClampedArray(size*size*4),linear=mobile?null:new Uint8ClampedArray(color.length);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const [c,h,r]=velvetSample((x+.5)/size,(y+.5)/size),i=(x+y*size)*4;
  color.set([c,c,c,255],i);linear?.set([h,r,128,255],i);
 }
 return {color,linear};
}
export function velvetUV(u:number,v:number,cutWidth:number,cutHeight:number){
 return [u*cutWidth/VELVET_TILE_METRES,(1-v)*cutHeight/VELVET_TILE_METRES] as const;
}
