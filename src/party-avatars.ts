import * as THREE from "three";

export type Pose = { id: string; n: string; x: number; y: number; z: number; ry: number };
type Avatar = {
  model: THREE.Group;
  limbs: THREE.Group[];
  goal: THREE.Vector3;
  yaw: number;
  stride: number;
};

const shirts = [0xe84a6a, 0x3d8bfd, 0x2fbf71, 0xf5a524, 0x9b5de5, 0x14b8c4];

function part(parent: THREE.Object3D, geometry: THREE.BufferGeometry, color: number, x: number, y: number, z = 0) {
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color }));
  mesh.position.set(x, y, z);
  parent.add(mesh);
}

function nameTag(name: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  ctx.font = "600 60px system-ui";
  const width = Math.min(500, ctx.measureText(name).width + 56);
  ctx.fillStyle = "rgba(0,0,0,.65)";
  ctx.fillRect((512 - width) / 2, 16, width, 96);
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(name, 256, 66, 470);
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas) }));
  tag.scale.set(.9, .225, 1);
  tag.position.y = 2.02;
  return tag;
}

export function createAvatar(pose: Pose) {
  const model = new THREE.Group();
  model.name = "Party player";
  const shirt = shirts[[...pose.id].reduce((n, ch) => n + ch.charCodeAt(0), 0) % shirts.length];
  const skin = 0xe0ac7e;
  part(model, new THREE.CapsuleGeometry(.2, .34, 4, 10), shirt, 0, 1.12);
  part(model, new THREE.SphereGeometry(.17, 16, 12), skin, 0, 1.63);
  part(model, new THREE.SphereGeometry(.18, 16, 8, 0, Math.PI * 2, 0, Math.PI * .42), 0x2b1b12, 0, 1.65);
  for (const x of [-.06, .06]) part(model, new THREE.SphereGeometry(.022, 8, 6), 0x111111, x, 1.65, -.16);
  const limbs = [[-.27, 1.36, .5, shirt], [.27, 1.36, .5, shirt], [-.11, .82, .7, 0x283044], [.11, .82, .7, 0x283044]].map(([x, y, len, color]) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    part(pivot, new THREE.CapsuleGeometry(.07, len, 4, 8), color, 0, -len / 2 - .03);
    model.add(pivot);
    return pivot;
  });
  model.add(nameTag(pose.n));
  const avatar: Avatar = { model, limbs, goal: new THREE.Vector3(), yaw: pose.ry, stride: 0 };
  moveAvatar(avatar, pose);
  model.position.copy(avatar.goal);
  model.rotation.y = avatar.yaw;
  return avatar;
}

export function moveAvatar(avatar: Avatar, pose: Pose) {
  avatar.goal.set(pose.x, pose.y - 1.6, pose.z);
  avatar.yaw = pose.ry;
  if (avatar.model.position.distanceToSquared(avatar.goal) > 36) avatar.model.position.copy(avatar.goal);
}

// Animate between network updates and settle the limbs when the player stops.
export function stepAvatar(avatar: Avatar, dt: number) {
  const { model, limbs, goal, yaw } = avatar;
  const x = model.position.x, z = model.position.z;
  const blend = 1 - Math.exp(-18 * dt);
  model.position.lerp(goal, blend);
  const turn = yaw - model.rotation.y;
  model.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * blend;
  const moved = Math.hypot(model.position.x - x, model.position.z - z);
  avatar.stride += moved * 7;
  const swing = Math.sin(avatar.stride) * Math.min(.64, moved / Math.max(dt, .001) * .34);
  limbs.forEach((limb, i) => {
    const angle = (i === 0 || i === 3 ? 1 : -1) * swing;
    limb.rotation.x += (angle - limb.rotation.x) * blend;
  });
}

export function disposeAvatar(avatar: Avatar) {
  avatar.model.removeFromParent();
  avatar.model.traverse(node => {
    if (node instanceof THREE.Mesh) {
      node.geometry.dispose();
      if (node.material instanceof THREE.Material) node.material.dispose();
    } else if (node instanceof THREE.Sprite) {
      node.material.map?.dispose();
      node.material.dispose();
    }
  });
}
