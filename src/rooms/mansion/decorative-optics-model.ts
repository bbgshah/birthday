// Cut crystal and thick drinkware are solid/hollow optical objects rather
// than thin architectural windows. Native geometry supplies their relief
// and interfaces; the existing bounded gallery/estate IBL supplies sheen.
export type DecorativeOptic="crystal"|"tumbler"|"water";
export const DECORATIVE_OPTICS={
 crystal:{ior:1.62,color:0xe3edf0,roughness:.073,opacity:.18,grazing:.86,clearcoat:.22,diffuseTint:.035},
 tumbler:{ior:1.50,color:0xd8e9e7,roughness:.095,opacity:.11,grazing:.76,clearcoat:.16,diffuseTint:.022},
 water:{ior:1.333,color:0xc8e9e8,roughness:.082,opacity:.06,grazing:.60,clearcoat:.06,diffuseTint:.012},
} as const;
export function decorativeOptics(kind:DecorativeOptic,compact:boolean){
 const p=DECORATIVE_OPTICS[kind];
 return {...p,roughness:p.roughness+(compact?.035:0),clearcoat:compact?0:p.clearcoat,metalness:0,
  f0:((p.ior-1)/(p.ior+1))**2};
}
// Same grazing envelope as the existing inexpensive non-architectural
// glazing runtime. Not a refractive render-pass or chromatic caustic.
export function decorativeOpacity(kind:DecorativeOptic,viewCos:number){
 const p=DECORATIVE_OPTICS[kind],c=Math.max(0,Math.min(1,Math.abs(viewCos)));
 return p.opacity+(p.grazing-p.opacity)*(1-c)**5;
}
export const crystalSides=(compact:boolean)=>compact?8:12;
export const tumblerSides=(compact:boolean)=>compact?16:32;
type P=[number,number,number];
type UV=[number,number];
const point=(r:number,y:number,a:number):P=>[Math.sin(a)*r,y,Math.cos(a)*r];
// Same overall envelope as the previous chandelier drop, but triangular
// cuts on alternating rings give true planes instead of smooth lathe normals.
// Each emitted triangle has its own vertices for stable planar normals.
export function crystalCutMesh(compact:boolean){
 const sides=crystalSides(compact),tau=2*Math.PI;
 const rings=[{r:.60,y:-.69},{r:1,y:-.22},{r:.73,y:.39},{r:.24,y:.82}];
 const pos:number[]=[],uv:number[]=[];
 const emit=(a:P,b:P,c:P,ua:UV,ub:UV,uc:UV)=>{
  pos.push(...a,...b,...c);uv.push(...ua,...ub,...uc);
 };
 const vertex=(r:number,i:number)=>point(rings[r].r,rings[r].y,(i+(r%2?.5:0))*tau/sides);
 const tex=(r:number,i:number):UV=>[(i+(r%2?.5:0))/sides,(rings[r].y+.9)/1.9];
 const bottom:P=[0,-.9,0],top:P=[0,1,0];
 for(let i=0;i<sides;i++){
  emit(bottom,vertex(0,i+1),vertex(0,i),[(i+.5)/sides,0],tex(0,i+1),tex(0,i));
  for(let r=0;r<rings.length-1;r++){
   const a=vertex(r,i),b=vertex(r,i+1),c=vertex(r+1,i),d=vertex(r+1,i+1);
   if((r+i)%2===0){emit(a,b,d,tex(r,i),tex(r,i+1),tex(r+1,i+1));emit(a,d,c,tex(r,i),tex(r+1,i+1),tex(r+1,i));}
   else{emit(a,b,c,tex(r,i),tex(r,i+1),tex(r+1,i));emit(b,d,c,tex(r,i+1),tex(r+1,i+1),tex(r+1,i));}
  }
  emit(vertex(3,i),vertex(3,i+1),top,tex(3,i),tex(3,i+1),[(i+.5)/sides,1]);
 }
 return {positions:new Float32Array(pos),uvs:new Float32Array(uv),sides};
}
// Rounded lip, 14mm heel, then interior rim and base. Outer lower body
// has shallow triangular cut fluting; inner surface remains smooth and
// leaves >4mm glass even at the deepest cut. Maximum radius 90mm,
// height 120mm: exactly the previous solid cylinder's footprint.
export const TUMBLER={height:.120,radius:.090,base:.014,waterY:.073,waterRadius:.0775} as const;
export const TUMBLER_PROFILE=[
 {r:0,y:0,cut:0},{r:.064,y:0,cut:0},{r:.071,y:.003,cut:0},{r:.073,y:.012,cut:0},
 {r:.075,y:.027,cut:.0015},{r:.080,y:.055,cut:.0019},{r:.085,y:.085,cut:.0014},
 {r:.0875,y:.110,cut:0},{r:.090,y:.117,cut:0},{r:.089,y:.120,cut:0},
 {r:.085,y:.120,cut:0},{r:.0835,y:.116,cut:0},{r:.0825,y:.110,cut:0},
 {r:.0793,y:.085,cut:0},{r:.074,y:.055,cut:0},{r:.069,y:.027,cut:0},
 {r:.067,y:.017,cut:0},{r:.064,y:.014,cut:0},{r:0,y:.014,cut:0},
] as const;
export function tumblerRadius(ring:number,side:number,sides:number){
 const p=TUMBLER_PROFILE[ring],index=((side%sides)+sides)%sides;
 const cut=ring%2===0?index%2:1-index%2;
 return p.r-p.cut*cut;
}
export function tumblerMesh(compact:boolean){
 const sides=tumblerSides(compact),rings=TUMBLER_PROFILE.length,positions:number[]=[],uvs:number[]=[],indices:number[]=[];
 for(let j=0;j<rings;j++)for(let i=0;i<=sides;i++){
  const p=TUMBLER_PROFILE[j],a=(i===sides?0:i)*Math.PI*2/sides;
  positions.push(...point(tumblerRadius(j,i,sides),p.y,a));uvs.push(i/sides,j/(rings-1));
  if(j>=rings-1||i>=sides)continue;
  const lo=j*(sides+1)+i,hi=lo+sides+1;
  if(p.r>0)indices.push(lo,lo+1,hi+1);
  if(TUMBLER_PROFILE[j+1].r>0)indices.push(lo,hi+1,hi);
 }
 return {positions:new Float32Array(positions),uvs:new Float32Array(uvs),indices:new Uint16Array(indices),sides,rings};
}
// One existing joint-free mineral tile per metre. This is shared for the
// small counter pieces and the island, not once per mesh or aspect ratio.
export const COUNTER_METRES_PER_TILE=1.05;
