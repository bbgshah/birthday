import { Material, type MeshStandardMaterial } from "three";

// Only genuinely interchangeable, plain static PBR materials can be
// canonicalized. Rich physical materials, textures and authored metadata
// can have different lighting, depth or behaviour even when colors match.
export function staticMaterialKey(material: Material): string | undefined {
  const m=material as MeshStandardMaterial;
  if(m.type!=="MeshStandardMaterial"||!m.isMeshStandardMaterial||m.transparent||m.alphaTest>0||
    m.name||Object.keys(m.userData).length||m.clippingPlanes?.length||m.stencilWrite||
    m.onBeforeCompile!==Material.prototype.onBeforeCompile||
    m.customProgramCacheKey!==Material.prototype.customProgramCacheKey||
    Object.keys(m.defines??{}).some(key=>key!=="STANDARD")||
    Object.values(m).some(value=>value&&typeof value==="object"&&value.isTexture===true))return;
  return JSON.stringify([
    m.color.r,m.color.g,m.color.b,m.roughness,m.metalness,
    m.emissive.r,m.emissive.g,m.emissive.b,m.emissiveIntensity,
    m.side,m.shadowSide,m.opacity,m.alphaHash,m.alphaToCoverage,
    m.depthTest,m.depthWrite,m.depthFunc,m.colorWrite,m.blending,m.blendSrc,m.blendDst,m.blendEquation,
    m.blendSrcAlpha,m.blendDstAlpha,m.blendEquationAlpha,m.blendColor.r,m.blendColor.g,m.blendColor.b,m.blendAlpha,
    m.premultipliedAlpha,m.toneMapped,m.fog,m.flatShading,m.vertexColors,m.dithering,
    m.wireframe,m.wireframeLinewidth,m.polygonOffset,m.polygonOffsetFactor,m.polygonOffsetUnits,
  ]);
}
