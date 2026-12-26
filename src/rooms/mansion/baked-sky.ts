import {aerosolPhase,rayleighPhase,skyField} from "./sky-scattering.ts";
type V3=readonly [number,number,number];
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const norm=(v:V3):V3=>{const d=Math.hypot(...v)||1;return [v[0]/d,v[1]/d,v[2]/d];};
const srgbToLinear=(v:number)=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
const linearToSRGB=(v:number)=>{v=clamp(v);return v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055;};
const rgb=(hex:number):V3=>[srgbToLinear((hex>>16&255)/255),srgbToLinear((hex>>8&255)/255),srgbToLinear((hex&255)/255)];
const horizon=rgb(0xa7c4dc),sun=rgb(0xffeed5),earth=rgb(0x9aab9a);
export const BAKED_SKY_SUN=norm([35,37,26]);
export const BAKED_SKY_TIME=24000;
const N=256,wrap=(n:number)=>((n%N)+N)%N;
export function sampleSkyField(field:Uint8Array,u:number,v:number,channel:0|3){
 const x=u*N-.5,y=v*N-.5,i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j;
 const at=(x:number,y:number)=>field[4*(wrap(x)+wrap(y)*N)+channel]/255;
 return mix(mix(at(i,j),at(i+1,j),a),mix(at(i,j+1),at(i+1,j+1),a),b);
}
// Stable representative daylight, consistent with the live sky's clear
// palette, two cloud channels, directional light lobes and disk. The bake's
// light direction is fixed, so this sample is deterministic across builds.
export function bakedSkyColor(direction:V3,field:Uint8Array):V3{
 const ray=norm(direction),e=Math.max(0,ray[1]);
 if(ray[1]<0)return horizon.map((v,i)=>mix(v,earth[i],smooth(0,.9,-ray[1]))) as unknown as V3;
 const cosine=ray[0]*BAKED_SKY_SUN[0]+ray[1]*BAKED_SKY_SUN[1]+ray[2]*BAKED_SKY_SUN[2],align=Math.max(0,cosine);
 const rayleigh=rayleighPhase(cosine),mie=aerosolPhase(cosine);
 const drift=BAKED_SKY_TIME*.000002,highX=-BAKED_SKY_TIME*.00000064,highY=BAKED_SKY_TIME*.00000034;
 const u=ray[0]/(e+.18)*.21+drift,v=ray[2]/(e+.18)*.21;
 const density=sampleSkyField(field,u,v,0),sunward=sampleSkyField(field,u+BAKED_SKY_SUN[0]*.035,v+BAKED_SKY_SUN[2]*.035,0);
 const slope=clamp((density-sunward)*8+.5),shape=smooth(.417,.625,density),veil=shape*smooth(.01,.23,e);
 const hx=ray[0]/(e+.42),hy=ray[2]/(e+.42);
 const high=sampleSkyField(field,(hx*.87-hy*.5)*.32+highX,(hx*.5+hy*.87)*.32+highY,3);
 const highVeil=smooth(.17,.61,high)*smooth(.02,.25,e);
 const aerosol=mie*((1-smooth(.05,.65,e))*.60+.40)*.24;
 const silver=align**16*(1-shape)*.77;
 const sunDisk=smooth(.99991,.99998,align)*5,glow=align**18*.13+align**180*.18+align**550*.65;
 const solar=(glow+sunDisk)*1.12*(1-veil*.85)*(1-highVeil*.27);
 const clear=[.075,.31,.90],shaded=[.22,.30,.46],ice=[.60,.73,.91];
 return [0,1,2].map(i=>{
  const air=mix(horizon[i],clear[i]*mix(.88,1.10,rayleigh),smooth(0,.85,e))+sun[i]*aerosol;
  const cloud=mix(shaded[i],sun[i]*1.32,slope)+sun[i]*silver;
  const cirrus=mix(ice[i],sun[i],.63)+sun[i]*mie*.15;
  return mix(mix(air,cirrus,highVeil*.48),cloud,veil*.88)+sun[i]*solar;
 }) as unknown as V3;
}
export function bakeSkyPixels(width=1024,height=512){
 const pixels=new Uint8Array(width*height*4),field=skyField(N);
 // Match Three's back-facing sphere UVs; DataTexture rows rise from the
 // nadir to the zenith. The longitude is seamless.
 for(let y=0;y<height;y++){
  const theta=Math.PI*(1-(y+.5)/height),sy=Math.sin(theta),cy=Math.cos(theta);
  for(let x=0;x<width;x++){
   const phi=2*Math.PI*(x+.5)/width,color=bakedSkyColor([-Math.cos(phi)*sy,cy,Math.sin(phi)*sy],field);
   const i=4*(x+y*width);
   pixels[i]=Math.round(255*linearToSRGB(color[0]));
   pixels[i+1]=Math.round(255*linearToSRGB(color[1]));
   pixels[i+2]=Math.round(255*linearToSRGB(color[2]));
   pixels[i+3]=255;
  }
 }
 return pixels;
}
