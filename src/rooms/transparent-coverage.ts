import { Box3, Frustum, Matrix4, Vector3, type Material, type Mesh, type Object3D, type PerspectiveCamera } from "three";

// An intentionally conservative screen rectangle estimate, not an occlusion
// query or a GPU fragment count. Hidden roots and off-screen panes never
// contribute; overlapping panes count independently.
export function clippedRectArea(x1:number,y1:number,x2:number,y2:number) {
  return Math.max(0,Math.min(1,x2)-Math.max(-1,x1))*
    Math.max(0,Math.min(1,y2)-Math.max(-1,y1))/4;
}
function transparentWeight(material:Material) {
  const physical=material as Material&{transmission?:number};
  if(!material.visible||!material.colorWrite||!material.transparent||material.opacity<=.001)return 0;
  return physical.transmission&&physical.transmission>.01?1.5:1;
}
export function createTransparentCoverage(interval=900) {
  const frustum=new Frustum(),viewProjection=new Matrix4(),worldBox=new Box3(),corner=new Vector3();
  let next=-Infinity,sample={layers:0,panes:0,instancedSkipped:0};
  return {
    get stats(){return sample;},
    measure(scene:Object3D,camera:PerspectiveCamera,now:number,enabled:boolean){
      if(!enabled){sample={layers:0,panes:0,instancedSkipped:0};next=-Infinity;return sample;}
      if(now<next)return sample;
      next=now+interval;
      viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(viewProjection,camera.coordinateSystem);
      let layers=0,panes=0,instancedSkipped=0;
      scene.traverseVisible(object=>{
        const mesh=object as Mesh;
        if(!mesh.isMesh||!mesh.geometry||!mesh.layers.test(camera.layers))return;
        let weight=0;
        if(Array.isArray(mesh.material)){
          for(const material of mesh.material)weight=Math.max(weight,transparentWeight(material));
        }else weight=transparentWeight(mesh.material);
        if(!weight)return;
        // Dynamic particle instance bounds can require walking every matrix.
        // Do not add that cost to the frame just to estimate overdraw.
        if((mesh as Mesh&{isInstancedMesh?:boolean}).isInstancedMesh){instancedSkipped++;return;}
        const geometry=mesh.geometry;
        // Small panels are cheap to bound. Never scan a giant transparent
        // mesh's vertex stream just for this optional diagnostic.
        if(!geometry.boundingBox&&(geometry.getAttribute("position")?.count??0)<=2048)geometry.computeBoundingBox();
        if(geometry.boundingBox)worldBox.copy(geometry.boundingBox);
        else if(geometry.boundingSphere){
          const sphere=geometry.boundingSphere;
          worldBox.min.copy(sphere.center).addScalar(-sphere.radius);
          worldBox.max.copy(sphere.center).addScalar(sphere.radius);
        }else return;
        worldBox.applyMatrix4(mesh.matrixWorld);
        if(worldBox.isEmpty()||!frustum.intersectsBox(worldBox))return;
        let x1=Infinity,y1=Infinity,x2=-Infinity,y2=-Infinity,near=false;
        for(let i=0;i<8;i++){
          corner.set(i&1?worldBox.max.x:worldBox.min.x,i&2?worldBox.max.y:worldBox.min.y,i&4?worldBox.max.z:worldBox.min.z);
          corner.applyMatrix4(camera.matrixWorldInverse);
          if(corner.z>=-camera.near){near=true;continue;}
          corner.applyMatrix4(camera.projectionMatrix);
          x1=Math.min(x1,corner.x);x2=Math.max(x2,corner.x);y1=Math.min(y1,corner.y);y2=Math.max(y2,corner.y);
        }
        const area=near?1:clippedRectArea(x1,y1,x2,y2);
        if(area>0){layers+=weight*area;panes++;}
      });
      sample={layers:Math.round(layers*100)/100,panes,instancedSkipped};
      return sample;
    },
  };
}
