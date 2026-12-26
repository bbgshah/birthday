import { BufferGeometry,Matrix3,Matrix4,Vector3,type CylinderGeometry } from "three";

const faceNormals=[new Vector3(1,0,0),new Vector3(-1,0,0),new Vector3(0,1,0),new Vector3(0,-1,0),new Vector3(0,0,1),new Vector3(0,0,-1)];
// Use one world-aligned metre scale for adjacent architectural faces.
// Opposing walls can share the same projection; texture seams at a
// ninety-degree corner are hidden by the actual geometric break.
export function masonryUV(x:number,y:number,z:number,nx:number,ny:number,nz:number,tile:number){
  const a=Math.abs(nx),b=Math.abs(ny),c=Math.abs(nz);
  return a>=b&&a>=c?[z/tile,y/tile]:b>=c?[x/tile,z/tile]:[x/tile,y/tile];
}

export function scaleMasonryUV(geometry:BufferGeometry,transform:Matrix4,tile:number){
  const p=geometry.getAttribute("position"),uv=geometry.getAttribute("uv"),index=geometry.index;
  if(!uv||!p||!Number.isFinite(tile)||tile<=0)return;
  // Called after the cloned geometry is transformed by its Batch frame.
  // Box faces retain separate UV vertices, including rounded boxes, so
  // one face axis gives a continuous projection even along the bevels.
  if(geometry.type==="BoxGeometry"&&geometry.groups.length===6&&index){
    const normalMatrix=new Matrix3().getNormalMatrix(transform),normal=new Vector3(),seen=new Uint8Array(p.count);
    for(let face=0;face<6;face++){
      const group=geometry.groups[face];
      normal.copy(faceNormals[face]).applyMatrix3(normalMatrix);
      for(let i=group.start;i<group.start+group.count;i++){
        const v=index.getX(i);
        if(seen[v])continue;
        seen[v]=1;
        const [u,t]=masonryUV(p.getX(v),p.getY(v),p.getZ(v),normal.x,normal.y,normal.z,tile);
        uv.setXY(v,u,t);
      }
    }
  }else if(geometry.type==="CylinderGeometry"&&index&&geometry.groups.length){
    scaleCylinderMasonryUV(geometry as CylinderGeometry,transform,tile);
  }else{
    // Curved details keep their authored unwrap. Use a physical-density
    // repeat estimate instead of applying a discontinuous axis per vertex.
    geometry.computeBoundingBox();
    const size=geometry.boundingBox?.getSize(new Vector3());
    if(!size)return;
    const cylindrical=geometry.type==="CylinderGeometry";
    const width=cylindrical?Math.PI*Math.max(size.x,size.z):Math.max(size.x,size.z,size.y*.25);
    const height=Math.max(size.y,Math.min(size.x,size.z));
    const sx=Math.max(1,cylindrical?Math.round(width/tile):width/tile),sy=Math.max(1,height/tile);
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*sx,uv.getY(i)*sy);
  }
  uv.needsUpdate=true;
}

// Cylinders have three independently authored surface groups. Torso UVs
// wrap periodically around the average tapered circumference, while the
// flat top/bottom are projected in their own physical radial plane. The
// old bounding-box fallback stretched a five-metre shaft's V scale across
// its fifteen-centimetre cap. Matrix basis lengths include actual rod
// stretch/rotation; positions are already in world space.
export function scaleCylinderMasonryUV(geometry:CylinderGeometry,transform:Matrix4,tile:number){
  const p=geometry.getAttribute("position"),uv=geometry.getAttribute("uv"),index=geometry.index;
  if(!p||!uv||!index||!(tile>0)||!Number.isFinite(tile))return;
  const e=transform.elements,ax=new Vector3(e[0],e[1],e[2]),ay=new Vector3(e[4],e[5],e[6]),az=new Vector3(e[8],e[9],e[10]);
  const sx=ax.length(),sy=ay.length(),sz=az.length();
  if(Math.min(sx,sy,sz)<1e-8)return;
  ax.divideScalar(sx);ay.divideScalar(sy);az.divideScalar(sz);
  const {radiusTop,radiusBottom,height,thetaLength}=geometry.parameters;
  const radial=(radiusTop+radiusBottom)/2,a=radial*sx,b=radial*sz;
  // Ramanujan's elliptical perimeter approximation is exact for a circle.
  const circumference=Math.PI*(3*(a+b)-Math.sqrt(Math.max(0,(3*a+b)*(a+3*b))));
  const wrap=circumference*Math.abs(thetaLength)/(2*Math.PI)/tile;
  const repeats=Math.max(.001,Math.abs(thetaLength-2*Math.PI)<1e-5?Math.max(1,Math.round(wrap)):wrap);
  const slant=Math.hypot(height*sy,(radiusTop-radiusBottom)*(sx+sz)/2);
  const phase=(e[12]*ay.x+e[13]*ay.y+e[14]*ay.z-height*sy/2)/tile;
  const seen=new Uint8Array(p.count);
  for(const group of geometry.groups)for(let i=group.start;i<group.start+group.count;i++){
    const k=index.getX(i);if(seen[k])continue;seen[k]=1;
    if(group.materialIndex===0)uv.setXY(k,uv.getX(k)*repeats,phase+uv.getY(k)*slant/tile);
    else{
      const x=p.getX(k),y=p.getY(k),z=p.getZ(k);
      uv.setXY(k,(x*ax.x+y*ax.y+z*ax.z)/tile,(x*az.x+y*az.y+z*az.z)/tile);
    }
  }
  uv.needsUpdate=true;
}
