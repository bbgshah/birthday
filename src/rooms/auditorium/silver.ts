import { MeshStandardMaterial } from "three";

export function silverSteel() {
  return new MeshStandardMaterial({ color: 0xd0d1d4, roughness: .32, metalness: .9 });
}
