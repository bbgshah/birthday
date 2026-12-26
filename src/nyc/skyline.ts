import * as THREE from "three";
import type {Manifest} from "./model.ts";

type Span={start:number;rows:Manifest["skyline"][string];hidden:boolean};
export class SkylineResidency {
  private readonly spans=new Map<string,Span>();
  private readonly obj=new THREE.Object3D();
  private readonly mesh:THREE.InstancedMesh;
  constructor(mesh:THREE.InstancedMesh,skyline:Manifest["skyline"],loaded:ReadonlySet<string>){
    this.mesh=mesh;
    let start=0;
    for(const [id,rows] of Object.entries(skyline)){
      const span={start,rows,hidden:loaded.has(id)};
      this.spans.set(id,span);this.fill(span);start+=rows.length;
    }
    mesh.instanceMatrix.needsUpdate=true;
  }
  private fill(span:Span){
    const {obj,mesh}=this;
    let i=span.start;
    for(const [x,z,w,d,h,base] of span.rows){
      obj.position.set(x/10,(base+h/2)/10,z/10);
      if(span.hidden)obj.scale.set(0,0,0);else obj.scale.set(w/10,h/10,d/10);
      obj.updateMatrix();mesh.setMatrixAt(i++,obj.matrix);
    }
  }
  setLoaded(id:string,loaded:boolean){
    const span=this.spans.get(id);
    if(!span||span.hidden===loaded||!span.rows.length)return;
    span.hidden=loaded;this.fill(span);
    // Attribute ranges are component offsets/counts, not bytes or instances.
    // Both renderer backends consume/clear ranges after upload; leave pending
    // ranges intact so multiple residency changes before a draw are retained.
    this.mesh.instanceMatrix.addUpdateRange(span.start*16,span.rows.length*16);
    this.mesh.instanceMatrix.needsUpdate=true;
  }
}
