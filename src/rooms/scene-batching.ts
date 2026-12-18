import { Matrix4, Mesh, type Material, type MeshStandardMaterial, type Object3D } from "three";
import { mergeGeometries } from "./auditorium/prop";

type StaticMesh = Mesh<Mesh["geometry"], Material>;

function isStaticMesh(object: Object3D): object is StaticMesh {
  const mesh = object as Mesh;
  return mesh.isMesh && Boolean(mesh.userData.st) && !Array.isArray(mesh.material);
}

function deduplicateMaterials(objects: StaticMesh[]) {
  const materials = new Map<string, Material>();
  for (const object of objects) {
    const material = object.material as MeshStandardMaterial;
    if (!material.isMeshStandardMaterial || material.map || material.emissiveMap) continue;
    const key = [material.color.getHex(), material.roughness, material.metalness, material.side,
      material.transparent, material.opacity, material.emissive.getHex(), material.emissiveIntensity, material.flatShading].join();
    const original = materials.get(key);
    if (original) object.material = original;
    else materials.set(key, material);
  }
}

function mergeByMaterial(objects: StaticMesh[], parent: Object3D) {
  const groups = new Map<Material, StaticMesh[]>();
  for (const mesh of objects) {
    const existing = groups.get(mesh.material);
    if (existing) existing.push(mesh);
    else groups.set(mesh.material, [mesh]);
  }
  const inverse = parent.matrixWorld.clone().invert(), transform = new Matrix4();
  for (const [material, meshes] of groups) {
    if (meshes.length < 2) continue;
    const geometries = meshes.map(mesh =>
      mesh.geometry.clone().applyMatrix4(transform.multiplyMatrices(inverse, mesh.matrixWorld)),
    );
    const merged = new Mesh(mergeGeometries(geometries), material);
    merged.matrixAutoUpdate = false;
    parent.add(merged);
    for (const geometry of geometries) geometry.dispose();
    for (const mesh of meshes) mesh.removeFromParent();
  }
}

// Keep moving rooms and rigs in their own coordinate frames.
export function batchRoomGeometry(scene: Object3D, independentRoots: Object3D[], localRoots: Object3D[]) {
  scene.updateMatrixWorld(true);
  const independent = new Set(independentRoots);
  const staticMeshes: StaticMesh[] = [];
  function collect(object: Object3D) {
    if (independent.has(object)) return;
    if (isStaticMesh(object) && object.material.visible) staticMeshes.push(object);
    for (const child of object.children) collect(child);
  }
  collect(scene);
  deduplicateMaterials(staticMeshes);
  mergeByMaterial(staticMeshes, scene);
  for (const root of localRoots) mergeByMaterial(root.children.filter(isStaticMesh), root);
}
