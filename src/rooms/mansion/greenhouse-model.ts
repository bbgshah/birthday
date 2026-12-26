import type {GreenhouseSpecies} from "./greenhouse-layout.ts";
const TAU=Math.PI*2,clamp=(x:number)=>Math.max(0,Math.min(1,x)),fract=(v:number)=>v-Math.floor(v);
const rand=(x:number,y:number,seed=417)=>{
 let n=Math.imul(x+seed,374761393)+Math.imul(y,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296;
};
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
function periodic(u:number,v:number,n:number,seed:number) {
 const x=fract(u)*n,y=fract(v)*n,ix=Math.floor(x),iy=Math.floor(y),fx=fract(x),fy=fract(y);
 const a=fx*fx*(3-2*fx),b=fy*fy*(3-2*fy),s=(i:number,j:number)=>rand((i+n)%n,(j+n)%n,seed);
 return mix(mix(s(ix,iy),s(ix+1,iy),a),mix(s(ix,iy+1),s(ix+1,iy+1),a),b);
}
export function greenhouseMaterialMaps(size:number,kind:"paver"|"soil"|"leaf"){
 if(!Number.isInteger(size)||size<32||size>512)throw Error("Invalid greenhouse material map size");
 const color=new Uint8ClampedArray(size*size*4),linear=new Uint8ClampedArray(color.length);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=(x+.5)/size,v=(y+.5)/size,n=periodic(u,v,18,91)-.5,f=periodic(u,v,62,153)-.5,i=4*(x+y*size);
  if(kind==="paver"){
   // 600mm unit with a 5mm deep grout line and slightly honed edges.
   const seam=clamp(1-Math.min(u,v,1-u,1-v)/.013),h=128+18*n+8*f-48*seam;
   const tint=183+22*n+8*f-63*seam;
   color.set([tint+12,tint+3,tint-11,255],i);linear.set([h,215+24*seam+12*f,128,255],i);
  }else if(kind==="soil"){
   const granule=periodic(u,v,40,107),fiber=Math.abs(Math.sin(TAU*(u*18+v*7+periodic(u,v,5,169))));
   const humus=74+42*n+26*granule+9*f+6*fiber;
   color.set([humus+11,humus-3,humus-15,255],i);linear.set([113+56*granule+18*f,235-12*granule,128,255],i);
  }else{
   // Standard midrib + repeated branching veins follow the leaf UVs.
   const center=clamp(1-Math.abs(u-.5)*60);
   const vein=clamp(1-Math.abs(Math.sin(TAU*(v*6-Math.abs(u-.5)*3.3)))*11)*(1-Math.abs(u-.5)*1.4);
   const shade=202+22*n+10*f+28*center+12*vein;
   color.set([shade-8,shade+6,shade-19,255],i);linear.set([132+17*center+9*vein+7*f,211-13*vein+10*n,128,255],i);
  }
 }
 return {color,linear};
}
// Metric leaf mesh: curved blade with raised midrib and scalloped/lobed
// silhouette. Monstera opens real notches along the outside edge rather
// than drawing pale holes on solid planes.
export function greenhouseLeaf(species:GreenhouseSpecies,segments:number){
 if(!Number.isInteger(segments)||segments<5)throw Error("Leaf needs at least five segments");
 const columns=5,positions:number[]=[],uv:number[]=[],indices:number[]=[];
 for(let i=0;i<=segments;i++){
  const t=i/segments;
  const broad=Math.sin(Math.PI*t)**.74;
  const lobed=species==="monstera"&&i>1&&i<segments-1?(i%2?.66:1):1;
  const width=(species==="fern"?.10:species==="succulent"?.23:species==="orchid"?.18:.28)*broad*lobed;
  const bow=species==="succulent"?.37:species==="orchid"?.25:.18;
  for(let j=0;j<columns;j++){
   const a=j/2-1,y=bow*Math.sin(Math.PI*t)-.17*t*t+.042*broad*(1-Math.abs(a));
   positions.push(a*width,y,t);uv.push(j/(columns-1),t);
  }
 }
 for(let i=0;i<segments;i++)for(let j=0;j<columns-1;j++){
  if(species==="monstera"&&i>1&&i<segments-2&&i%3===1&&(j===0||j===3))continue;
  const a=i*columns+j,b=a+columns;indices.push(a,b,a+1,a+1,b,b+1);
 }
 return {positions,uv,indices};
}
export function irrigationDroplet(index:number,count:number,seconds:number){
 if(count<1||index<0||index>=count)throw Error("Invalid irrigation droplet");
 const side=Math.floor(index/4)%2?1:-1,bed=index%4;
 const phase=fract(seconds*.96+index*.61803398875),angle=index*2.399963;
 return {bed,phase,x:.75*side+.13*Math.sin(angle),z:((Math.floor(index/4)+.5)/Math.ceil(count/4)-.5)*1.75,
  y:2.56-phase*phase*1.89,scale:.65+.35*phase};
}
export function ventilationAngle(fraction:number,closed:number){return closed-.42*clamp(fraction);}
