// Gallery finishes are prelit rather than shaded by a live BRDF. Keep the
// fine material relief in deterministic, seamless colour tiles so phones
// get the same optical detail with the existing vertex light streams.
export type GalleryFinish="deck"|"steel"|"cloth"|"weave"|"shell";
export function galleryMapSizes(mobile:boolean){
  return mobile?{deck:256,steel:128,cloth:128,weave:64,shell:64}:{deck:512,steel:256,cloth:256,weave:128,shell:128};
}
const fract=(x:number)=>x-Math.floor(x);
const clamp=(x:number,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const wrap=(i:number,n:number)=>((i%n)+n)%n;
function hash(x:number,y:number,s:number){
  let n=Math.imul(x+s,374761393)^Math.imul(y+s,668265263);
  n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;
}
function periodic(u:number,v:number,nx:number,ny:number,seed:number){
  const x=fract(u)*nx,y=fract(v)*ny,ix=Math.floor(x),iy=Math.floor(y),tx=smooth(0,1,fract(x)),ty=smooth(0,1,fract(y));
  const at=(a:number,b:number)=>hash(wrap(a,nx),wrap(b,ny),seed);
  return mix(mix(at(ix,iy),at(ix+1,iy),tx),mix(at(ix,iy+1),at(ix+1,iy+1),tx),ty);
}
// Raised capsule-shaped anti-slip rib, alternating orientation on the
// stamped checker plate. The 16-by-16 cell count keeps the original pitch.
export function treadHeight(u:number,v:number){
  const x=fract(u)*16,y=fract(v)*16,dx=fract(x)-.5,dz=fract(y)-.5;
  const s=(Math.floor(x)+Math.floor(y))%2?1:-1,c=Math.SQRT1_2;
  const along=(dx+dz*s)*c,across=(dz-dx*s)*c;
  const distance=Math.hypot(Math.max(0,Math.abs(along)-.295),across);
  return 1-smooth(.048,.115,distance);
}
function brush(u:number,v:number){
  return 28*(periodic(u,v,4,128,31)-.5)+10*(periodic(u,v,13,64,67)-.5)+6*(periodic(u,v,43,192,83)-.5);
}
function tread(u:number,v:number){
  const d=1/2048,h=treadHeight(u,v);
  const dx=(treadHeight(u+d,v)-treadHeight(u-d,v))*.5,dz=(treadHeight(u,v+d)-treadHeight(u,v-d))*.5;
  // A narrow creased lip and broad crown are the fixed highlight of a
  // stamped plate. Large-scale scuffs break up identical cells.
  const n=Math.hypot(dx*7,dz*7,1),light=(-dx*7*.40-dz*7*.57+.71)/n;
  const rubbed=periodic(u,v,7,9,137),grain=brush(u,v);
  return 181+grain*.68+15*(rubbed-.5)+h*11+62*(light-.71);
}
// Interlaced yarn cross-sections. At each crossing the higher thread
// occludes the lower one; shallow gaps retain a dark textile backing.
function textile(u:number,v:number,twill:boolean){
  const x=fract(u)*16,y=fract(v)*16,ix=Math.floor(x),iy=Math.floor(y);
  const dx=Math.abs(fract(x)-.5),dy=Math.abs(fract(y)-.5);
  const vertical=1-smooth(.27,.44,dx),horizontal=1-smooth(.27,.44,dy);
  const over=twill?((ix+iy)%4<2):((ix+iy)%2===0);
  const fibre=periodic(u,v,128,128,157)-.5;
  const yarnVar=periodic(u,v,16,16,twill?113:101)-.5;
  const verticalShade=170+35*Math.sqrt(Math.max(0,1-(dx/.44)**2))+12*(.5-fract(x));
  const horizontalShade=170+35*Math.sqrt(Math.max(0,1-(dy/.44)**2))+10*(.5-fract(y));
  const lower=over?horizontal:vertical,upper=over?vertical:horizontal;
  const lowerShade=over?horizontalShade:verticalShade,upperShade=over?verticalShade:horizontalShade;
  const base=mix(twill?83:103,lowerShade-22*upper,lower);
  return mix(base,upperShade,upper)+8*yarnVar+8*fibre;
}
function coatedShell(u:number,v:number){
  // Fine orange-peel powder-coat texture baked under a restrained side key.
  const d=1/256,h=(x:number,y:number)=>periodic(x,y,29,29,127)*.72+periodic(x,y,66,66,151)*.28;
  const dx=h(u+d,v)-h(u-d,v),dy=h(u,v+d)-h(u,v-d);
  const shade=231+10*(h(u,v)-.5)+12*(dx-dy);
  return shade;
}
export function galleryColour(kind:GalleryFinish,u:number,v:number):readonly [number,number,number]{
  let g:number,tint:readonly [number,number,number];
  if(kind==="deck"){g=tread(u,v);tint=[-6,2,7];}
  else if(kind==="steel"){g=198+brush(u,v)+9*(periodic(u,v,9,5,109)-.5);tint=[-3,1,3];}
  else if(kind==="cloth"){g=textile(u,v,false);tint=[0,0,2];}
  else if(kind==="weave"){g=textile(u,v,true);tint=[0,0,3];}
  else {g=coatedShell(u,v);tint=[0,0,1];}
  const byte=(v:number)=>Math.round(clamp(v,0,255));
  return [byte(g+tint[0]),byte(g+tint[1]),byte(g+tint[2])];
}
export function generateGalleryPixels(kind:GalleryFinish,size:number){
  if(!Number.isInteger(size)||size<16||size>512)throw Error("Invalid gallery finish size");
  const data=new Uint8ClampedArray(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=(y*size+x)*4;const c=galleryColour(kind,(x+.5)/size,(y+.5)/size);
    data[i]=c[0];data[i+1]=c[1];data[i+2]=c[2];data[i+3]=255;
  }
  return data;
}

export type CabinetFinish="shell"|"cloth"|"cone"|"rubber"|"steel"|"brass";
// Cabinet/rig normals are in authoring space; the existing 65-sample rail
// irradiance is applied afterwards. A fixed strip key on the metals is
// deliberately broad and bounded because this is a baked (not live) lobe.
export function cabinetVertexShade(kind:CabinetFinish,nx:number,ny:number,nz:number){
  const key=Math.max(0,nx*.33+ny*.78+nz*.53);
  const fill=Math.max(0,-nx*.45+ny*.40+nz*.79);
  const metallic=kind==="steel"||kind==="brass";
  if(metallic){
    const strip=Math.max(0,nx*.20+ny*.91+nz*.36);
    return Math.min(1.07,.43+.40*key+.10*fill+.32*strip**8);
  }
  if(kind==="cloth")return .52+.40*key+.06*fill;
  if(kind==="rubber")return .45+.43*key+.08*fill;
  if(kind==="cone")return .39+.57*key+.09*fill;
  return .43+.50*key+.09*fill;
}
