import type { Texture } from "three";

function imageSize(image: unknown): [number,number] | undefined {
  if (!image || typeof image !== "object") return;
  const data = image as { width?: number; height?: number; naturalWidth?: number; naturalHeight?: number;
    videoWidth?: number; videoHeight?: number; complete?: boolean };
  if (data.complete === false) return;
  const width = data.videoWidth ?? data.naturalWidth ?? data.width;
  const height = data.videoHeight ?? data.naturalHeight ?? data.height;
  if (typeof width !== "number" || typeof height !== "number" ||
    !Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return;
  return [width,height];
}

// TextureLoader exposes a Texture immediately, but its source.image remains
// null until decode finishes. Three's renderer assumes a versioned texture
// has an image; forcing needsUpdate here before decode can abort the frame.
// Set sampler configuration now, then let the loader upload on completion.
export function readyForSamplerUpdate(image: unknown) {
  if (!Array.isArray(image)) return !!imageSize(image);
  if (image.length !== 6) return false;
  const first = imageSize(image[0]);
  if (!first || first[0] !== first[1]) return false;
  return image.every(face => {
    const size = imageSize(face);
    return !!size && size[0] === first[0] && size[1] === first[1];
  });
}

export function setTextureAnisotropy(texture: Texture, level: number) {
  if (texture.anisotropy === level) return;
  texture.anisotropy = level;
  if (!readyForSamplerUpdate(texture.image)) return;
  texture.needsUpdate = true;
}
