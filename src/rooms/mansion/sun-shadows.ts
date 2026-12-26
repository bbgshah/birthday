import { Box3, type DirectionalLight, type Group, type Mesh, type MeshStandardMaterial } from "three";

// Keep the shadow map tied to the estate rather than the camera. The sun
// moves with the civil clock, so static architectural shadows can be cached.
export function createEstateSunShadows(light: DirectionalLight, estate: Group) {
  const camera = light.shadow.camera;
  camera.left = camera.bottom = -56;
  camera.right = camera.top = 56;
  camera.near = .5;
  camera.far = 150;
  camera.updateProjectionMatrix();
  light.shadow.mapSize.set(2048,2048);
  light.shadow.normalBias = .065;
  light.shadow.bias = -.00016;
  light.shadow.radius = 2.4;
  light.shadow.intensity = .88;
  light.shadow.autoUpdate = false;

  let enabled = false;
  let lastAngle = NaN;
  let lastVisible = false;
  let meshes: Mesh[] | undefined;
  function collect() {
    const result: Mesh[] = [];
    estate.traverse(object => {
      const mesh = object as Mesh;
      if (!mesh.isMesh) return;
      // The landscape plus architectural envelope cast outdoor shadows.
      // Opaque furniture inside the house does not need to join the pass.
      let garden = false;
      for (let node = object.parent; node && node !== estate; node = node.parent) {
        if (node.name === "Garden") { garden = true; break; }
      }
      if (!garden && object.name !== "Garden" && object.name !== "Mansion architecture") return;
      const list = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as MeshStandardMaterial[];
      if (!list.every(m => m.isMeshStandardMaterial && !m.transparent && m.alphaTest === 0)) return;
      result.push(mesh);
    });
    return result;
  }
  return {
    setEnabled(next: boolean, refresh = false) {
      if (enabled !== next) {
        enabled = next;
        light.castShadow = next;
        meshes ??= collect();
        estate.updateMatrixWorld(true);
        const worldBounds = new Box3();
        for (const mesh of meshes) {
          mesh.geometry.computeBoundingBox();
          const bounds = mesh.geometry.boundingBox;
          if (bounds) worldBounds.copy(bounds).applyMatrix4(mesh.matrixWorld);
          // A flat lawn receives shadows but never needs to cast one.
          mesh.castShadow = next && (!bounds || worldBounds.max.y - worldBounds.min.y > .08);
          mesh.receiveShadow = next;
          for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) material.needsUpdate = true;
        }
        lastAngle = NaN;
      }
      if (enabled && refresh) lastAngle = NaN;
    },
    update(visible: boolean, angle: number) {
      if (enabled && visible && (!lastVisible || !Number.isFinite(lastAngle) || Math.abs(angle-lastAngle) > .004)) {
        light.shadow.needsUpdate = true;
        lastAngle = angle;
      }
      lastVisible = visible;
    },
  };
}
