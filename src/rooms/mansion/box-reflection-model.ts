export const BOX_REFLECTION={edgeIn:.06,edgeOut:-.15,glossy:.42,matte:.88,epsilon:.0001} as const;
type V3=readonly [number,number,number];
type Box={min:V3;max:V3;capture:V3;strength:number};
const norm=(v:V3):V3=>{const d=Math.hypot(...v)||1;return [v[0]/d,v[1]/d,v[2]/d];};
const smooth=(a:number,b:number,x:number)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
// Numerical reference for the shader: reflect toward the proxy wall,
// then look up that wall from the cubemap's actual capture point.
export function boxProjectedDirection(point:V3,ray:V3,box:Box):V3{
 const n=norm(ray),safe=n.map(x=>x>=0?Math.max(x,BOX_REFLECTION.epsilon):Math.min(x,-BOX_REFLECTION.epsilon));
 const t=Math.max(0,Math.min(...n.map((x,i)=>((x>=0?box.max[i]:box.min[i])-point[i])/safe[i])));
 return norm([point[0]+n[0]*t-box.capture[0]+n[0]*BOX_REFLECTION.epsilon,
  point[1]+n[1]*t-box.capture[1]+n[1]*BOX_REFLECTION.epsilon,
  point[2]+n[2]*t-box.capture[2]+n[2]*BOX_REFLECTION.epsilon]);
}
export function boxReflectionWeight(point:V3,roughness:number,box:Box){
 const edge=Math.min(...point.map((x,i)=>Math.min(x-box.min[i],box.max[i]-x)));
 return smooth(BOX_REFLECTION.edgeOut,BOX_REFLECTION.edgeIn,edge)*(1-smooth(BOX_REFLECTION.glossy,BOX_REFLECTION.matte,roughness))*box.strength;
}
