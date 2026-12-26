import type {Material,Mesh,InstancedMesh} from "three";

// A map jump can remove the last user of many pipelines just before the
// replacement tiles draw. Keep one rendered binding per shared base material
// across that gap. Never keep a parent group, detail layer or GPU geometry.
const seen=new WeakSet<Mesh>();
const pending=new Map<Material,()=>void>();
let retained=0;

function rendered(this:Mesh){
  seen.add(this);
  const release=pending.get(this.material as Material);
  if(release)queueMicrotask(release); // outside the renderer traversal
}

export function trackBatch(mesh:Mesh){
  mesh.onAfterRender=rendered;
}

export function retireBatch(mesh:Mesh){
  mesh.geometry.dispose();
  const m=mesh.material;
  if(!seen.has(mesh)||Array.isArray(m)||pending.has(m)||pending.size>=24){
    mesh.dispose();
    return;
  }
  const inst=mesh as InstancedMesh;
  let bytes=(inst.instanceMatrix?.array.byteLength??0)+(inst.instanceColor?.array.byteLength??0);
  for(const attr of Object.values(mesh.geometry.attributes))bytes+=attr.array.byteLength;
  bytes+=mesh.geometry.index?.array.byteLength??0;
  if(bytes+retained>6*1024*1024){mesh.dispose();return}
  mesh.removeFromParent();
  retained+=bytes;
  const release=()=>{
    if(pending.get(m)!==release)return;
    pending.delete(m);
    retained-=bytes;
    clearTimeout(timer);
    m.removeEventListener("dispose",release);
    mesh.dispose();
  };
  const timer=setTimeout(release,5000);
  pending.set(m,release);
  m.addEventListener("dispose",release);
}
