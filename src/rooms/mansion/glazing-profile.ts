// Thin architectural glazing: dielectric IOR and an inexpensive Schlick-like
// view-dependent opacity. This preserves the view through many panes without
// a separate refraction render target. Privacy glass deliberately stays opaque.
export const GLAZING = {
  clear: {color:0xc5e1e2,roughness:.105,ior:1.48,opacity:.105,grazing:.84,depthWrite:false,clearcoat:.33,clearcoatRoughness:.09},
  vision: {color:0xc7dbe5,roughness:.09,ior:1.50,opacity:.145,grazing:.88,depthWrite:false,clearcoat:.4,clearcoatRoughness:.075},
  privacy: {color:0xa1a7aa,roughness:.46,ior:1.48,opacity:.91,grazing:.98,depthWrite:true,clearcoat:.35,clearcoatRoughness:.25},
} as const;
export type GlazingKind=keyof typeof GLAZING;
export const GRAZING_EXPONENT=5;
export function glazingOpacity(kind:GlazingKind,viewCos:number) {
  const p=GLAZING[kind],cos=Math.max(0,Math.min(1,Math.abs(viewCos)));
  return p.opacity+(p.grazing-p.opacity)*(1-cos)**GRAZING_EXPONENT;
}
