import type { Texture } from "three";

// TextureLoader exposes a Texture immediately, but its source.image remains
// null until decode finishes. Three's renderer assumes a versioned texture
// has an image; forcing needsUpdate here before decode can abort the frame.
// Set sampler configuration now, then let the loader upload on completion.
export function setTextureAnisotropy(texture: Texture, level: number) {
  if (texture.anisotropy === level) return;
  texture.anisotropy = level;
  const image = texture.image as { complete?: boolean } | null | undefined;
  if (image == null || image.complete === false) return;
  texture.needsUpdate = true;
}
