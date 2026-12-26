// Close-up industrial surfaces are distinct from the gallery's large
// prelit architecture. A paired periodic reflectance/linear surface map
// lets chips, polished handling wear, and machining marks agree.
export type PlantFinish="enamel"|"machined";
export const plantFinishSize=(compact:boolean)=>compact?128:256;
export const plantTextureBudget=(compact:boolean)=>{
 const size=plantFinishSize(compact),textures=compact?2:4;
 return {size,textures,bytes:size*size*4*textures};
};
const clamp=(n:number,a=0,b=1)=>Math.max(a,Math.min(b,n));
const fract=(n:number)=>n-Math.floor(n);
const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const wrap=(n:number,m:number)=>(n%m+m)%m;
function hash(x:number,y:number,seed:number){
 let n=Math.imul(x+seed,374761393)^Math.imul(y-seed,668265263);
 n=Math.imul(n^(n>>>13),1274126177);
 return ((n^(n>>>16))>>>0)/4294967295;
}
function field(u:number,v:number,w:number,h:number,seed:number){
 const x=fract(u)*w,y=fract(v)*h,ix=Math.floor(x),iy=Math.floor(y),tx=smooth(0,1,fract(x)),ty=smooth(0,1,fract(y));
 const sample=(x:number,y:number)=>hash(wrap(x,w),wrap(y,h),seed);
 return mix(mix(sample(ix,iy),sample(ix+1,iy),tx),mix(sample(ix,iy+1),sample(ix+1,iy+1),tx),ty);
}
function delta(a:number,b:number){const d=fract(a-b+.5)-.5;return d;}
const scratches=Object.fromEntries((["enamel","machined"] as const).map(kind=>{
 const count=kind==="enamel"?12:18;
 return [kind,Array.from({length:count},(_,i)=>{
  const angle=kind==="machined"?(hash(i,3,13)-.5)*.14:(hash(i,3,13)-.5)*1.6;
  return {x:hash(i,1,310),y:hash(i,2,341),c:Math.cos(angle),s:Math.sin(angle),
    length:.025+.13*hash(i,4,134),width:.0025+.002*hash(i,5,17),depth:.58+.42*hash(i,7,97)};
 })] as const;
})) as Record<PlantFinish,{x:number;y:number;c:number;s:number;length:number;width:number;depth:number}[]>;
function scratch(u:number,v:number,kind:PlantFinish){
 // Sparse finite tapered scratches, not an infinite striped texture.
 let depth=0;
 for(const g of scratches[kind]){
  const x=delta(u,g.x),y=delta(v,g.y),along=x*g.c+y*g.s,across=-x*g.s+y*g.c;
  if(Math.abs(along)>=g.length||Math.abs(across)>=g.width)continue;
  const edge=(1-smooth(.64,1,Math.abs(along)/g.length))*(1-smooth(.22,1,Math.abs(across)/g.width));
  depth=Math.max(depth,edge*g.depth);
 }
 return depth;
}
// A sparse deposit, worn through its centre. A weak ridge envelope means
// fingerprints are visible only as microfacet changes, not coloured stamps.
function rubbed(u:number,v:number){
 const x=delta(u,.37),y=delta(v,.65),radius=Math.hypot(x*.73,y*1.2);
 const pressure=(1-smooth(.04,.19,radius))*smooth(.0,.025,radius);
 const ridge=.55+.45*Math.cos(radius*2*Math.PI*30+.8*Math.sin(x*43));
 return pressure*(.38+.62*ridge);
}
export function plantFinishSample(kind:PlantFinish,u:number,v:number){
 const coarse=field(u,v,8,9,52),grain=field(u,v,47,43,99),micro=field(u,v,101,103,128),mark=scratch(u,v,kind);
 const handling=rubbed(u,v);
 if(kind==="enamel"){
  const chips=smooth(.80,.96,field(u,v,23,21,179))*smooth(.58,.79,coarse);
  const bare=clamp(Math.max(chips,mark*.49)*1.22,0,.92);
  const worn=clamp(handling*.40+bare*.48),powder=(grain-.5)*8+(micro-.5)*3;
  // Paint stays the authored red; rare worn chips expose grey alloy.
  const color=[mix(202+powder+9*worn,145,bare),mix(67+powder*.4+4*worn,151,bare),mix(50+powder*.25,154,bare)];
  const height=clamp(128+22*(grain-.5)+10*(micro-.5)-42*bare-13*mark,58,176);
  const rough=clamp(180+17*(grain-.5)-34*handling+37*bare,125,228);
  return {color,height,rough,metal:mix(.04,.94,bare),bare,mark,handling};
 }
 const broad=field(u,v,3,22,63),brush=field(u,v,5,103,71),fine=field(u,v,17,137,89);
 const streak=.58*brush+.29*fine+.13*broad;
 const pit=smooth(.87,.98,micro)*.34;
 const tint=clamp(1.0+.15*(streak-.5)-.07*mark-.09*pit-.026*handling,.82,1.08);
 const color=[102*tint,125*tint,140*tint];
 const height=clamp(128+52*(streak-.5)-28*mark-14*pit,58,190);
 const rough=clamp(137+36*(.5-streak)+45*mark+28*pit+23*handling,103,229);
 return {color,height,rough,metal:.94,bare:1,mark,handling};
}
export function plantFinishMaps(kind:PlantFinish,size:number,compact=false){
 if(!Number.isInteger(size)||size<32||size>256)throw Error("Bad plant finish size");
 const color=new Uint8ClampedArray(size*size*4),linear=compact?null:new Uint8ClampedArray(color.length);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=(x+y*size)*4,p=plantFinishSample(kind,(x+.5)/size,(y+.5)/size);
  color.set([p.color[0],p.color[1],p.color[2],255],i);
  // R=micro height; G=roughness; B=metal coverage. Color stays sRGB;
  // the packed data must never be decoded through the sRGB curve.
  linear?.set([p.height,p.rough,255*p.metal,255],i);
 }
 return {color,linear};
}
// Known native UV face orientation: metal brushing runs along U. Planar
// textures repeat in physical dimensions instead of once per tiny blade.
export function metricFinishUV(u:number,v:number,width:number,height:number,tile:number,alignLong=false){
 return alignLong&&height>width?[v*height/tile,u*width/tile] as const:[u*width/tile,v*height/tile] as const;
}
// Match previous authored red/blue-grey while giving the PBR layer only
// modest reflection energy, preserving legibility of live instrument text.
export function plantOptics(mode:string,compact:boolean,powered:boolean){
 const scale=powered?1:.12;
 return {anisotropy:mode==="high"&&!compact?.56:0,metal:mode==="off"||compact?0:(mode==="high"?.63:.46)*scale,
   paint:mode==="off"||compact?0:(mode==="high"?.42:.31)*scale,display:mode==="off"||compact?0:(mode==="high"?.21:.15)*scale};
}
