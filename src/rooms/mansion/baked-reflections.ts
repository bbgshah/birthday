import { CubeTexture, SRGBColorSpace } from "three";


const directions = ["estate", "upper", "cinema", "studio"] as const;
type Environment = typeof directions[number];
export type ReflectionRoom = Environment;
let maps: Record<Environment, CubeTexture> | undefined;
let atlasReady: Promise<void> | undefined;

export function whenBakedReflectionsReady() {
  bakedReflection("estate");
  return atlasReady!;
}

export function bakedReflection(environment: Environment) {
  if (!maps) {
    const face = document.createElement("canvas");
    face.width = face.height = 1;
    const c = face.getContext("2d")!;
    c.fillStyle = "#8c8881";
    c.fillRect(0, 0, 1, 1);
    const blank = () => {
      const map = new CubeTexture(Array.from({ length: 6 }, () => face));
      map.colorSpace = SRGBColorSpace;
      map.needsUpdate = true;
      return map;
    };
    const textures = maps = { estate: blank(), upper: blank(), cinema: blank(), studio: blank() };
    const image = new Image();
    atlasReady = import("../../assets/mansion-reflections.png?url").then(({default:url})=>{
      image.src=url;
      return image.decode();
    }).then(() => {
      const size = image.naturalWidth / 6;
      if (!Number.isInteger(size) || image.naturalHeight !== size * directions.length) return;
      directions.forEach((name, row) => {
        const map = textures[name];
        map.images = Array.from({ length: 6 }, (_, i) => {
          const canvas = document.createElement("canvas");
          canvas.width = canvas.height = size;
          canvas.getContext("2d")!.drawImage(image, i * size, row * size, size, size, 0, 0, size, size);
          return canvas;
        });
        map.needsUpdate = true;
        map.needsPMREMUpdate = true;
      });
    }).catch(error => { console.warn("Using neutral mansion reflections because the atlas could not load", error); });
  }
  return maps[environment];
}
