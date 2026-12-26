export const BOX_REFLECTION={edgeIn:.06,edgeOut:-.15,glossy:.42,matte:.88,epsilon:.0001,parallelEpsilon:1e-7,parallelDistance:1e6} as const;
type V3=readonly [number,number,number];
type Box={min:V3;max:V3;capture:V3;strength:number};
const norm=(v:V3):V3=>{const d=Math.hypot(...v)||1;return [v[0]/d,v[1]/d,v[2]/d];};
const smooth=(a:number,b:number,x:number)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
// Finite slab intersection, including parallel rays on walls. Treat a
// direction component smaller than epsilon as parallel; never divide an
// exactly coplanar ray into an artificial zero-distance wall intersection.
export function boxRayExit(point:V3,ray:V3,box:Box):number|null{
 if(![...point,...ray].every(Number.isFinite)||Math.hypot(...ray)<1e-12)return null;
 const n=norm(ray);
 let entry:number=-BOX_REFLECTION.parallelDistance,exit:number=BOX_REFLECTION.parallelDistance;
 for(let i=0;i<3;i++){
  if(Math.abs(n[i])<BOX_REFLECTION.parallelEpsilon){
   if(point[i]<box.min[i]||point[i]>box.max[i])return null;
   continue;
  }
  const a=(box.min[i]-point[i])/n[i],b=(box.max[i]-point[i])/n[i];
  entry=Math.max(entry,Math.min(a,b));exit=Math.min(exit,Math.max(a,b));
 }
 return exit>=Math.max(0,entry)?Math.max(0,exit):null;
}
// Numerical reference for the shader: reflect toward the proxy wall,
// then look up that wall from the cubemap's actual capture point.
export function boxProjectedDirection(point:V3,ray:V3,box:Box):V3{
 const n=norm(ray),t=boxRayExit(point,ray,box);
 if(t===null)return n;
 return norm([point[0]+n[0]*t-box.capture[0]+n[0]*BOX_REFLECTION.epsilon,
  point[1]+n[1]*t-box.capture[1]+n[1]*BOX_REFLECTION.epsilon,
  point[2]+n[2]*t-box.capture[2]+n[2]*BOX_REFLECTION.epsilon]);
}
// Compact enclosed control-room projection uses the same existing cached PMREM lookup as High.
// Limit it to the nearby sealed control rooms' genuinely glossy surfaces;
// no extra HD decode, camera capture, or full-screen render on phones.
export function compactStudioProjection(kind:string,roughness:number,metalness:number){
 return kind==="glass"?roughness<=.36:
   kind==="floor"?roughness<=.34:
   kind==="finish"&&metalness>=.5&&roughness<=.42;
}
export function projectionEnabled(owner:string,quality:"off"|"baked"|"high"|undefined,mobile:boolean,compact:boolean){
 return quality==="high"&&!mobile||quality!==undefined&&quality!=="off"&&(owner==="studio"||owner==="electrical"||owner==="lift-cabin")&&compact;
}
export function boxReflectionWeight(point:V3,roughness:number,box:Box){
 const edge=Math.min(...point.map((x,i)=>Math.min(x-box.min[i],box.max[i]-x)));
 return smooth(BOX_REFLECTION.edgeOut,BOX_REFLECTION.edgeIn,edge)*(1-smooth(BOX_REFLECTION.glossy,BOX_REFLECTION.matte,roughness))*box.strength;
}

// World-oriented bounds for a rotated local room. Evaluate all corners so
// a 90° cinema transform (local X -> negative world Z) cannot reverse axes.
export function transformedReflectionBounds(min:V3,max:V3,transform:(point:V3)=>V3){
 const low:[number,number,number]=[Infinity,Infinity,Infinity],high:[number,number,number]=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<8;i++){
  const p=transform([i&1?max[0]:min[0],i&2?max[1]:min[1],i&4?max[2]:min[2]]);
  for(let k=0;k<3;k++){low[k]=Math.min(low[k],p[k]);high[k]=Math.max(high[k],p[k]);}
 }
 return {min:low,max:high};
}
