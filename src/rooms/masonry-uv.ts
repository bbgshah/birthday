import { BufferGeometry,Matrix3,Matrix4,Vector3 } from "three";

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
