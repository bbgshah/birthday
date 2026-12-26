// Deterministic physically scaled finish samples. Color bytes are sRGB
// reflectance; packed linear data is R=height, G=roughness, B=metalness.
export const SRGB_TO_LINEAR=(x:number)=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
export const LINEAR_TO_SRGB=(x:number)=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
export const NEUTRAL_SWATCHES=[.02,.04,.18,.5,.9,1] as const;
export const LINEAR_SWATCHES=NEUTRAL_SWATCHES.map(linear=>({linear,srgb:Math.round(255*LINEAR_TO_SRGB(linear))}));
export const FINISH_SAMPLES={
  touchSteel:{metres:.12,desktop:128,mobile:64},
  brassRecess:{metres:.045,desktop:128,mobile:64},
  endGrain:{metres:.18,desktop:128,mobile:64},
} as const;
export type DetailFinish=keyof typeof FINISH_SAMPLES;
const TAU=Math.PI*2;
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const frac=(v:number)=>v-Math.floor(v);
const smooth=(v:number)=>v*v*(3-2*v);
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
function hash(x:number,y:number,seed:number) {
  let n=Math.imul(x+seed,374761393)+Math.imul(y,668265263);
  n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296;
}
function noise(u:number,v:number,width:number,height:number,seed:number) {
  const x=frac(u)*width,y=frac(v)*height,ix=Math.floor(x),iy=Math.floor(y);
  const sample=(a:number,b:number)=>hash((a+width)%width,(b+height)%height,seed);
  return mix(mix(sample(ix,iy),sample(ix+1,iy),smooth(frac(x))),
    mix(sample(ix,iy+1),sample(ix+1,iy+1),smooth(frac(x))),smooth(frac(y)));
}
export function detailMapSize(kind:DetailFinish,mobile:boolean){return FINISH_SAMPLES[kind][mobile?"mobile":"desktop"];}
export function surfaceProfile(kind:DetailFinish,u:number,v:number,seed=463) {
  u=frac(u);v=frac(v);
  const low=noise(u,v,4,4,seed),fine=noise(u,v,36,36,seed+37)-.5;
  if(kind==="touchSteel"){
    // Long hairline scratches along the axis, plus oily ridges in a
    // localized, tapered thumb/contact region. Bare steel remains metallic.
    const scratches=noise(u,v,64,3,seed+71)-.5;
    const x=(u-.52)/.34,y=(v-.5)/.4,r=Math.hypot(x,y);
    const ridge=Math.sin(TAU*(7*r+x*.4+.23*low))*.5+.5;
    const finger=clamp(1-r)**1.5*ridge;
    return {color:[229+scratches*14-finger*8,233+scratches*14-finger*8,236+scratches*14-finger*7],
      height:128+scratches*20+fine*3,roughness:.44+scratches*.14+finger*.28,metalness:1};
  }
  if(kind==="brassRecess"){
    // Oxide islands only used on sheltered collars and recessed fasteners.
    // Metalness falls where oxide sits on the conductor.
    const oxide=smooth(clamp((low+noise(u,v,13,13,seed+23)*.45-.88)*3.2));
    return {color:[mix(203,81,oxide)+fine*14,mix(152,98,oxide)+fine*11,mix(80,67,oxide)+fine*9],
      height:128+fine*14+oxide*8,roughness:mix(.43,.91,oxide)+fine*.07,metalness:mix(1,.06,oxide)};
  }
  // End grain: curved growth rings at the cut end, visible pore pits.
  // Periodic sinusoidal domain prevents discontinuities at UV tile edges.
  const rings=Math.abs(Math.sin(TAU*(9*u+Math.sin(TAU*v)*.48+.31*low)));
  const pores=clamp((noise(u,v,40,40,seed+99)-.77)*4.2);
  return {color:[118+rings*56+fine*13-pores*24,78+rings*38+fine*10-pores*18,52+rings*27+fine*8-pores*14],
    height:122+rings*18-pores*22,roughness:.57-rings*.125+pores*.18,metalness:0};
}
export function generateDetailMaps(size:number,kind:DetailFinish){
  if(!Number.isInteger(size)||size<32||size>512)throw Error("Invalid finish detail size");
  const pixels=new Uint8ClampedArray(size*size*4),linear=new Uint8ClampedArray(pixels.length);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const p=surfaceProfile(kind,(x+.5)/size,(y+.5)/size),i=4*(x+y*size);
    pixels.set([...p.color,255],i);
    linear[i]=p.height;linear[i+1]=255*clamp(p.roughness);linear[i+2]=255*clamp(p.metalness);linear[i+3]=255;
  }
  return {pixels,linear};
}
