// Deterministic, tileable, domain-warped calcite veining. The color and
// linear relief/roughness channels come from the same mineral field.
const TAU = Math.PI * 2;
const clamp = (x: number, low = 0, high = 1) => Math.min(high, Math.max(low, x));
const smooth = (x: number) => x * x * (3 - 2 * x);
const lerp = (a: number, b: number, x: number) => a + (b - a) * x;

function lattice(seed: number, cells: number) {
  const data = new Float32Array(cells * cells);
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    data[i] = seed / 4294967296;
  }
  const mask = cells - 1;
  return (u: number, v: number) => {
    const x=u*cells, y=v*cells, ix=Math.floor(x), iy=Math.floor(y);
    const f=smooth(x-ix), g=smooth(y-iy);
    const a=data[(ix&mask)+((iy&mask)*cells)];
    const b=data[((ix+1)&mask)+((iy&mask)*cells)];
    const c=data[(ix&mask)+(((iy+1)&mask)*cells)];
    const d=data[((ix+1)&mask)+(((iy+1)&mask)*cells)];
    return lerp(lerp(a,b,f),lerp(c,d,f),g);
  };
}

// Original floor grid is 3.5–3.75m slabs. Grout is a few mm, not
// a fat line that doubles in world space when mobile selects fewer texels.
export function marbleJointProfile(edge:number,span:number,slabMetres=3.5){
  const halfPixel=slabMetres/(2*span),distance=edge*slabMetres;
  const lo=Math.max(0,distance-halfPixel),hi=distance+halfPixel;
  // A 6 mm joint plus 12 mm chamfer. Analytical area at the current mip
  // footprint keeps a narrow realistic edge visible without aliasing.
  const integral=(d:number)=>{
    const grout=.006,bevel=.012;
    if(d<=grout)return d;
    if(d>=grout+bevel)return grout+bevel/2;
    const a=d-grout;return grout+a-a*a/(2*bevel);
  };
  return clamp((integral(hi)-integral(lo))/(hi-lo));
}
function slab(seed: number) {
  const broad=lattice(seed,4), medium=lattice(seed+31,8), fine=lattice(seed+71,32);
  const micro=lattice(seed+97,128), warp=lattice(seed+123,4), branch=lattice(seed+231,16);
  return (u: number, v: number, pixels: Uint8ClampedArray, linear: Uint8ClampedArray, i: number, joint: number) => {
    const a=broad(u,v), b=medium(u,v), c=fine(u,v), d=micro(u,v);
    const deformation=(a-.5)*.72+(b-.5)*.20+(c-.5)*.045;
    const phase=TAU*(u+2*v+deformation);
    const seam=Math.abs(Math.sin(phase));
    const vein=Math.pow(clamp(1-seam*4.9),2);
    const halo=Math.pow(clamp(1-seam*1.55),2);
    const alternate=Math.abs(Math.sin(TAU*(3*u-v+(warp(u,v)-.5)*.52+(b-.5)*.12)));
    const filigree=Math.pow(clamp(1-alternate*8.2),2)*clamp((branch(u,v)-.34)*2.1);
    const mineral=vein*(.40+.60*b)+filigree*.44;
    const crystal=(a-.5)*12+(b-.5)*7+(c-.5)*4+(d-.5)*2.6;
    const darkness=halo*13+mineral*61;
    pixels[i]=lerp(241+crystal-darkness,133,joint);
    pixels[i+1]=lerp(232+crystal-darkness*.87,123,joint);
    pixels[i+2]=lerp(217+crystal-darkness*.69,112,joint);
    pixels[i+3]=255;
    // Red: submillimeter relief. Green: roughness modulation. Blue
    // remains neutral; the two maps share a single texture allocation.
    linear[i]=lerp(128+(c-.5)*12+(d-.5)*7-mineral*8,104,joint);
    linear[i+1]=lerp(196+mineral*33+(d-.5)*8,244,joint);
    linear[i+2]=128;
    linear[i+3]=255;
  };
}

export function marbleTextureSizes(mobile: boolean) {
  return mobile ? {tile:512,stone:256} : {tile:1024,stone:512};
}

export function generateMarbleMaps(size: number, slabs = 1, seed = 158) {
  if (!Number.isInteger(size) || size<8 || !Number.isInteger(slabs) || slabs<1 || size%slabs!==0) {
    throw new Error("Marble map dimensions must divide into whole slabs");
  }
  const pixels=new Uint8ClampedArray(size*size*4), linear=new Uint8ClampedArray(pixels.length);
  const span=size/slabs;
  for (let row=0;row<slabs;row++) for (let col=0;col<slabs;col++) {
    const sample=slab(seed+(col+row*slabs)*691);
    for (let y=0;y<span;y++) for (let x=0;x<span;x++) {
      const u=(x+.5)/span, v=(y+.5)/span;
      const edge=Math.min(u,v,1-u,1-v);
      const seam=slabs===1?0:marbleJointProfile(edge,span);
      const i=4*((col*span+x)+(row*span+y)*size);
      sample(u,v,pixels,linear,i,seam);
    }
  }
  return {pixels,linear};
}
