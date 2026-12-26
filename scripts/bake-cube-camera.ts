import { Group, PerspectiveCamera, Vector3 } from "three";

// CubeTexture images are static, left-handed cubemap faces. Three flips
// the X sampling convention for image cube textures. A CubeCamera is
// intended for render-target textures: its negative FOV additionally
// turns a direct canvas capture upside down. Use positive-FOV cameras
// in the image texture convention instead.
const SIDES = [
  { direction:[-1,0,0], up:[0,1,0] },
  { direction:[1,0,0], up:[0,1,0] },
  { direction:[0,1,0], up:[0,0,-1] },
  { direction:[0,-1,0], up:[0,0,1] },
  { direction:[0,0,1], up:[0,1,0] },
  { direction:[0,0,-1], up:[0,1,0] },
] as const;

export function staticCubemapCameras(near: number, far: number) {
  const root=new Group();
  for (const {direction,up} of SIDES) {
    const camera=new PerspectiveCamera(90,1,near,far);
    camera.up.set(up[0],up[1],up[2]);
    camera.lookAt(new Vector3(direction[0],direction[1],direction[2]));
    root.add(camera);
  }
  return root;
}
