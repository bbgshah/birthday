// One physical metric for gallery conduits. The baked strip runs around
// the tube; the long axis uses its actual cumulative centreline length,
// not uniform frame count or the length of a cached unit cylinder.
export const GALLERY_METRES_PER_TILE=.60;
export type TubePoint={x:number;y:number;z:number};
export function galleryTubeUV(pts:readonly TubePoint[],radius:number,radial:number){
 const repeat=Math.max(1,Math.round(Math.PI*2*radius/GALLERY_METRES_PER_TILE)),ring=radial+1;
 const uv=new Float32Array(pts.length*ring*2);let length=0;
 for(let i=0;i<pts.length;i++){
  if(i){const a=pts[i-1],b=pts[i];length+=Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z);}
  for(let j=0;j<ring;j++){const k=2*(i*ring+j);uv[k]=j/radial*repeat;uv[k+1]=length/GALLERY_METRES_PER_TILE;}
 }
 return {uv,repeat,length};
}
export function galleryRodV(v:number,axialScale:number){
 return v*axialScale;
}
// The old prelit strip PNG is not periodic across U (its endpoint values
// differ). Fold one strip forward and back on circular surfaces to retain
// its authored finish without a visible axial discontinuity.
export function galleryStripAround(normalizedU:number){
 const u=Math.max(0,Math.min(1,normalizedU));
 return 1-Math.abs(2*u-1);
}
export function galleryPeriodicRepeats(circumference:number){
 return Math.max(1,Math.round(circumference/GALLERY_METRES_PER_TILE));
}
