import { Quaternion, Vector3 } from "three";
import type { Camera } from "three";

export function createCaptureGate(stillInterval: number, movingInterval: number) {
  const position = new Vector3();
  const rotation = new Quaternion();
  const projection = new Float32Array(16);
  let time = -Infinity;
  let width = 0;
  let height = 0;
  let settings: object | undefined;

  return (camera: Camera, now: number, w: number, h: number, quality: object, capture: () => void) => {
    // Compare against the capture pose so tiny idle camera movements don't force a new pass.
    const moved = position.distanceToSquared(camera.position) > .025 ** 2 ||
      1 - Math.abs(rotation.dot(camera.quaternion)) > .00004;
    const projectionChanged = camera.projectionMatrix.elements.some(
      (value, i) => Math.fround(value) !== projection[i],
    );
    const invalid = settings !== quality || w !== width || h !== height || projectionChanged;
    if (!invalid && now - time < (moved ? movingInterval : stillInterval)) return;
    capture();
    position.copy(camera.position);
    rotation.copy(camera.quaternion);
    projection.set(camera.projectionMatrix.elements);
    width = w;
    height = h;
    settings = quality;
    time = now;
  };
}
