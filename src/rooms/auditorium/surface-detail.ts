// Procedural, periodic PBR finish maps. Color is in sRGB; red is relief,
// green is roughness. No extra lighting, mesh vertices or downloaded assets.
const TAU = 2 * Math.PI;
const clamp = (v:number) => Math.max(0, Math.min(1,v));
const smooth = (v:number) => v*v*(3-2*v);
const mix = (a:number,b:number,t:number) => a+(b-a)*t;
const fract = (v:number) => v-Math.floor(v);
function field(seed:number,cols:number,rows:number) {
  const grid=new Float32Array(cols*rows);
  for(let i=0;i<grid.length;i++) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    grid[i]=seed/4294967296;
  }
  return (u:number,v:number) => {
    const x=fract(u)*cols,y=fract(v)*rows,X=Math.floor(x),Y=Math.floor(y);
    const a=smooth(x-X),b=smooth(y-Y);
    const x1=(X+1)%cols,y1=(Y+1)%rows;
    return mix(mix(grid[X+Y*cols],grid[x1+Y*cols],a),mix(grid[X+y1*cols],grid[x1+y1*cols],a),b);
  };
}
function make(size:number, sample:(u:number,v:number)=>[number,number,number,number,number]) {
  if(!Number.isInteger(size)||size<16)throw new Error("Invalid finish map size");
  const pixels=new Uint8ClampedArray(size*size*4),linear=new Uint8ClampedArray(pixels.length);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++) {
    const [r,g,b,h,roughness]=sample((x+.5)/size,(y+.5)/size),i=(y*size+x)*4;
    pixels[i]=r;pixels[i+1]=g;pixels[i+2]=b;pixels[i+3]=255;
    linear[i]=h;linear[i+1]=roughness;linear[i+2]=128;linear[i+3]=255;
  }
  return {pixels,linear};
}
export function finishMapSizes(mobile:boolean) {
  return mobile?{wood:256,linen:128}:{wood:512,linen:256};
}
export function generateWoodMaps(size:number,seed=734) {
  // Anisotropic lumber grain from warped growth rings, irregular earlywood
  // vessels, ray flecks and a slower heartwood color field. Pores darken and
  // depress the exact same positions, instead of a contradictory random bump.
  const growth=field(seed,5,3),curl=field(seed+31,10,4),fibres=field(seed+67,128,11);
  const pores=field(seed+97,160,42),rays=field(seed+127,34,128),tone=field(seed+211,7,3);
  const micro=field(seed+283,256,192);
  return make(size,(u,v)=>{
    const w=u+.055*Math.sin(TAU*v)+.043*Math.sin(TAU*(u+v))+
      .10*(growth(u,v)-.5)+.032*(curl(u,v)-.5);
    const ring=fract(w*24+.54*growth(w,v));
    const early=Math.pow(clamp(1-ring*2.6),2.1);
    const boundary=Math.pow(clamp(1-Math.min(ring,1-ring)*14),3);
    const f=fibres(w,v)-.5;
    const p=Math.pow(clamp((pores(w,v)-.51)*2.8),2)*(.24+.76*early);
    const ray=Math.pow(clamp((rays(w,v)-.71)*3.7),2);
    const t=tone(w,v)-.5,noise=micro(u,v)-.5;
    const late=Math.exp(-(((ring-.79)/.16)**2));
    const shade=229+25*t+25*f-13*early-11*boundary-43*p+9*ray-9*late+6*noise;
    const height=143+14*f-25*p-10*boundary+5*ray-4*late+4*noise;
    const rough=204+14*early+35*p-7*ray+8*f;
    return [shade,shade-8+4*t,shade-19+7*t,height,rough];
  });
}

export function generateLinenMaps(size:number,seed=823) {
  // 32 warp/weft yarns, flowing over and under each other with slightly
  // variable yarn width and spun-fiber flecks; neutral color preserves tinting.
  const yarns=field(seed,32,32),slubs=field(seed+53,9,16),micro=field(seed+89,128,128);
  return make(size,(u,v)=>{
    const x=u*32,y=v*32,ix=Math.floor(x),iy=Math.floor(y);
    const dx=Math.abs(fract(x)-.5)*2,dy=Math.abs(fract(y)-.5)*2;
    const uneven=yarns(u,v)-.5,slub=slubs(u,v)-.5,detail=micro(u,v)-.5;
    const warp=Math.sqrt(clamp(1-(dx/(.92+.09*uneven))**2));
    const weft=Math.sqrt(clamp(1-(dy/(.92-.09*uneven))**2));
    const warpOver=(ix+iy)%2===0;
    const top=warpOver?Math.max(warp,weft*.63):Math.max(weft,warp*.63);
    const gap=(1-warp)*(1-weft);
    const ridge=warpOver?warp-weft*.28:weft-warp*.28;
    const c=222+10*top-22*gap+10*uneven+6*slub+5*detail+5*ridge;
    return [c,c-9,c-20,110+35*top-15*gap+8*detail,235-7*top+9*gap+4*uneven];
  });
}

// Textured thermoset powder coat: shallow isotropic orange peel and smaller
// grains. Keep reflectance nearly uniform; the relief and roughness carry
// the finish rather than painted speckles on black electronic chassis.
export const powderCoatSize=(mobile:boolean)=>mobile?64:128;
export function generatePowderCoatMaps(size:number,seed=1297){
  const peel=field(seed,19,19),grain=field(seed+37,48,48),fine=field(seed+83,96,96);
  return make(size,(u,v)=>{
    const p=peel(u,v)-.5,g=grain(u,v)-.5,f=fine(u,v)-.5;
    const h=128+40*p+19*g+6*f;
    const shade=241+6*p+5*g+3*f;
    const rough=221+12*p+10*g+4*f;
    return [shade,shade,shade,h,rough];
  });
}
