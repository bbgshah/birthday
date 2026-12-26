import { CustomBlending,OneFactor, OneMinusSrcAlphaFactor,AddEquation } from "three";
import {type MeshPhysicalNodeMaterial} from "three/webgpu";
import {float, materialColor, normalView, positionViewDirection} from "three/tsl";
import {GLASS_OPTICS,type OpticalGlassKind} from "./glass-optics.ts";

// Conventional straight-alpha blending attenuates the outgoing PBR
// reflection twice: once by the dielectric BRDF and once by opacity.
// Blend the reflected radiance directly, attenuating only the background
// by the slab reflection/absorption. No extra texture or rendering pass.
export function applyArchitecturalOptics(target:MeshPhysicalNodeMaterial,kind:OpticalGlassKind,compact:boolean){
  const p=GLASS_OPTICS[kind];
  const c=normalView.dot(positionViewDirection).abs().clamp(0,1);
  const ct=c.mul(c).oneMinus().div(p.ior*p.ior).oneMinus().max(0).sqrt();
  const rs=c.sub(ct.mul(p.ior)).div(c.add(ct.mul(p.ior)));
  const rp=c.mul(p.ior).sub(ct).div(c.mul(p.ior).add(ct));
  const f0=((p.ior-1)/(p.ior+1))**2;
  const f=compact?c.oneMinus().pow(5).mul(1-f0).add(f0):rs.mul(rs).add(rp.mul(rp)).mul(.5);
  const reflected=f.mul(2).div(f.add(1));
  const opacity=reflected.add(reflected.oneMinus().mul(p.absorption).div(ct)).min(.985);
  target.opacityNode=opacity;
  // The low-energy diffuse tint is just a residual haze, not painted
  // translucent plastic. Keep the authored IBL and direct specular lobes.
  target.colorNode=materialColor.rgb.mul(float(p.tint));
  target.roughness=p.roughness;
  // A second internal interface contributes near normal incidence. The
  // bounded 0.8 coat restores much of that reflection without double-alpha.
  target.clearcoat=.8;
  target.clearcoatRoughness=p.roughness;
  target.blending=CustomBlending;
  target.blendEquation=target.blendEquationAlpha=AddEquation;
  target.blendSrc=target.blendSrcAlpha=OneFactor;
  target.blendDst=target.blendDstAlpha=OneMinusSrcAlphaFactor;
  target.premultipliedAlpha=false;
  target.userData.architecturalGlassOptics=true;
  return opacity;
}
