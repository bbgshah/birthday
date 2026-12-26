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
