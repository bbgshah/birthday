// Normalised Henyey-Greenstein forward scattering: a finite broad
// aerosol aureole, independent of the much smaller solar disc.
export const MIE_G=.74;
export function aerosolPhase(cosine:number){
 const mu=Math.max(-1,Math.min(1,cosine));
 return (1-MIE_G)**3/(1+MIE_G*MIE_G-2*MIE_G*mu)**1.5;
}
export function rayleighPhase(cosine:number){
 const mu=Math.max(-1,Math.min(1,cosine));return .5*(1+mu*mu);
}
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const smooth=(t:number)=>{t=clamp(t);return t*t*(3-2*t);};
const wrap=(x:number,n:number)=>((x%n)+n)%n;
function hash(x:number,y:number,seed:number){
 let n=Math.imul(x+seed,374761393)^Math.imul(y+seed,668265263);
 n=Math.imul(n^(n>>>13),1274126177);
 return ((n^(n>>>16))>>>0)/4294967295;
}
function periodic(u:number,v:number,nx:number,ny:number,seed:number){
 const x=u*nx,y=v*ny,i=Math.floor(x),j=Math.floor(y),a=smooth(x-i),b=smooth(y-j);
 const at=(x:number,y:number)=>hash(wrap(x,nx),wrap(y,ny),seed);
 return mix(mix(at(i,j),at(i+1,j),a),mix(at(i,j+1),at(i+1,j+1),a),b);
}
// An anisotropic, seamless field of ice-cloud filaments. Continental-scale
// coverage and curved wind-shear ridges share an otherwise unused alpha
// channel in the existing sky texture; no new asset or render target.
export function cirrusAt(u:number,v:number){
 const bend=.13*(periodic(u,v,4,5,157)-.5)+.036*(periodic(u,v,9,13,173)-.5);
 const envelope=periodic(u,v,4,5,201)*.65+periodic(u,v,9,8,217)*.35;
 const ribbon=1-Math.abs(2*periodic(u,v+bend,5,26,231)-1);
 const fibres=1-Math.abs(2*periodic(u,v+bend,11,62,249)-1);
 return clamp((ribbon**3*.69+fibres**4*.31)*smooth((envelope-.18)/.62));
}
export function cirrusField(size:number){
 const pixels=new Uint8Array(size*size);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++)pixels[x+y*size]=Math.round(255*cirrusAt(x/size,y/size));
 return pixels;
}
