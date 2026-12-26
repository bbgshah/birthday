// Incoherent dielectric slab (two parallel interfaces). No refraction
// render target: unchanged view rays are a good approximation for thin panes.
export type OpticalGlassKind = "clear"|"vision";
export const GLASS_OPTICS = {
 clear:{ior:1.48,absorption:.018,roughness:.052,tint:.012},
 vision:{ior:1.50,absorption:.024,roughness:.064,tint:.016},
} as const;

export function interfaceReflectance(cosine:number,ior:number,compact=false){
  const c=Math.min(1,Math.max(0,Math.abs(cosine)));
  const f0=((ior-1)/(ior+1))**2;
  if(compact)return f0+(1-f0)*(1-c)**5;
  const ct=Math.sqrt(Math.max(0,1-(1-c*c)/(ior*ior)));
  const rs=(c-ior*ct)/(c+ior*ct),rp=(ior*c-ct)/(ior*c+ct);
  return .5*(rs*rs+rp*rp);
}
export function glassSheetOpacity(kind:OpticalGlassKind,viewCos:number,compact=false){
  const p=GLASS_OPTICS[kind], c=Math.min(1,Math.max(0,Math.abs(viewCos))),f=interfaceReflectance(c,p.ior,compact);
  // Sum internal reflection bounces in the parallel slab. The small
  // absorption is amplified along oblique transmitted paths, not by the
  // grazing angle in air (Snell's law bounds the internal path length).
  const ct=Math.sqrt(Math.max(0,1-(1-c*c)/(p.ior*p.ior)));
  const reflected=2*f/(1+f);
  return Math.min(.985,reflected+(1-reflected)*p.absorption/ct);
}
