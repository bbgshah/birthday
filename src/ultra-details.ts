import { BoxGeometry, BufferGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial } from "three";
import type { Scene } from "three";

/** Fine architectural detail in the furnished bedroom, kept separate from interactive meshes. */
export function createUltraDetails(scene: Scene, roomHeight: number) {
  const detail = new Group();
  detail.name = "Ultra bedroom details";
  const trim = new MeshStandardMaterial({ color: 0xe9c9bc, roughness: .62, metalness: .02 });
  const seam = new MeshStandardMaterial({ color: 0xb88c85, roughness: .8 });
  const screw = new MeshStandardMaterial({ color: 0x927870, roughness: .32, metalness: .72 });

  function add(geometry: BufferGeometry, material: MeshStandardMaterial, x: number, y: number, z: number) {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    detail.add(mesh);
    return mesh;
  }

  const longRail = new BoxGeometry(7.94, .045, .045);
  const sideRail = new BoxGeometry(.045, .045, 7.94);
  for (const y of [roomHeight - .10, roomHeight - .18]) {
    for (const z of [-3.965, 3.965]) add(longRail, trim, 0, y, z);
    for (const x of [-3.965, 3.965]) add(sideRail, trim, x, y, 0);
  }

  // Keep the moulding above every doorway so it never blocks an opening.
  const inlay = new BoxGeometry(7.92, .008, .008);
  for (const z of [-3.94, 3.94]) add(inlay, seam, 0, roomHeight - .14, z);
  const sideInlay = new BoxGeometry(.008, .008, 7.92);
  for (const x of [-3.94, 3.94]) add(sideInlay, seam, x, roomHeight - .14, 0);

  // Small fasteners give the existing TV housing dimensional highlights.
  const fastener = new CylinderGeometry(.006, .006, .002, 16);
  for (const y of [.62, 1.78]) {
    for (const z of [-.54, 1.54]) {
      const head = add(fastener, screw, -3.655, y, z);
      head.rotation.z = Math.PI / 2;
    }
  }
  detail.visible = false;
  scene.add(detail);
  return detail;
}
