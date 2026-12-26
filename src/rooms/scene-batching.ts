import { Matrix4, Mesh, Object3D, type Material } from "three";
import { mergeGeometries } from "./auditorium/prop";
import { staticMaterialKey } from "./static-material-key.ts";

type StaticMesh = Mesh<Mesh["geometry"], Material>;

function isStaticMesh(object: Object3D): object is StaticMesh {
  const mesh = object as Mesh & {isInstancedMesh?:boolean;isSkinnedMesh?:boolean};
  return mesh.isMesh && mesh.visible && Boolean(mesh.userData.st) && !Array.isArray(mesh.material) &&
    mesh.material.visible && !mesh.material.transparent && mesh.material.opacity===1 &&
    !mesh.isInstancedMesh && !mesh.isSkinnedMesh && !mesh.morphTargetInfluences?.length &&
    mesh.onBeforeRender===Object3D.prototype.onBeforeRender && mesh.onAfterRender===Object3D.prototype.onAfterRender &&
    Object.keys(mesh.userData).every(key=>key==="st");
}

function deduplicateMaterials(objects: StaticMesh[]) {
  const materials = new Map<string, Material>();
  const keys = new Map<Material,string|undefined>();
  for (const object of objects) {
    const material=object.material;
    if(!keys.has(material))keys.set(material,staticMaterialKey(material));
    const key=keys.get(material);
    if(key===undefined)continue;
    const original = materials.get(key);
    if (original) object.material = original;
    else materials.set(key, material);
  }
}

function mergeByMaterial(objects: StaticMesh[], parent: Object3D) {
  const groups = new Map<string, StaticMesh[]>();
  for (const mesh of objects) {
    const key=[mesh.material.uuid,mesh.renderOrder,mesh.layers.mask,mesh.castShadow,mesh.receiveShadow,mesh.frustumCulled].join(":");
    const existing = groups.get(key);
    if (existing) existing.push(mesh);
    else groups.set(key, [mesh]);
  }
  const inverse = parent.matrixWorld.clone().invert(), transform = new Matrix4();
  for (const meshes of groups.values()) {
    if (meshes.length < 2) continue;
    const first=meshes[0],material=first.material;
    const geometries = meshes.map(mesh =>
      mesh.geometry.clone().applyMatrix4(transform.multiplyMatrices(inverse, mesh.matrixWorld)),
    );
    const merged = new Mesh(mergeGeometries(geometries), material);
    merged.matrixAutoUpdate = false;
    merged.castShadow=first.castShadow;
    merged.receiveShadow=first.receiveShadow;
    merged.frustumCulled=first.frustumCulled;
    merged.layers.mask=first.layers.mask;
    merged.renderOrder=first.renderOrder;
    merged.name=first.name;
    parent.add(merged);
    for (const geometry of geometries) geometry.dispose();
    for (const mesh of meshes) mesh.removeFromParent();
  }
}

// Keep moving rooms and rigs in their own coordinate frames.
export function batchRoomGeometry(scene: Object3D, independentRoots: Object3D[], localRoots: Object3D[]) {
  scene.updateMatrixWorld(true);
  const independent = new Set([...independentRoots,...localRoots]);
  const staticMeshes: StaticMesh[] = [];
  function collect(object: Object3D) {
    if (independent.has(object) || !object.visible) return;
    if (isStaticMesh(object) && object.material.visible) staticMeshes.push(object);
    for (const child of object.children) collect(child);
  }
  collect(scene);
  deduplicateMaterials(staticMeshes);
  mergeByMaterial(staticMeshes, scene);
  for (const root of localRoots) {
    const local=root.children.filter(isStaticMesh);
    deduplicateMaterials(local);
    mergeByMaterial(local,root);
  }
  // Newly added batches have matrixAutoUpdate=false; publish their world
  // transforms before the interaction and lighting systems read them.
  scene.updateMatrixWorld(true);
}
