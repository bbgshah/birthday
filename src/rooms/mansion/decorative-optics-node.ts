import {CustomBlending,OneFactor,OneMinusSrcAlphaFactor,AddEquation} from "three";
import type {MeshPhysicalNodeMaterial} from "three/webgpu";
import {materialColor,normalView,positionViewDirection,float} from "three/tsl";
import {DECORATIVE_OPTICS,type DecorativeOptic} from "./decorative-optics-model.ts";

// Thick pieces have actual outer/inner surfaces. The existing dielectric
// BRDF supplies Fresnel specular; blend its reflected radiance directly
// rather than attenuating it a second time by straight alpha. Low residual
// diffuse tint only represents unresolved internal scattering, never paint.
// This is a bounded view-through approximation, not architectural optics.
export function applyDecorativeOptics(target:MeshPhysicalNodeMaterial,kind:DecorativeOptic){
 const p=DECORATIVE_OPTICS[kind];
 const grazing=normalView.dot(positionViewDirection).abs().clamp(0,1).oneMinus();
 target.opacityNode=grazing.pow(5).mul(p.grazing-p.opacity).add(p.opacity).min(p.grazing);
 target.colorNode=materialColor.rgb.mul(float(p.diffuseTint));
 target.blending=CustomBlending;
 target.blendEquation=target.blendEquationAlpha=AddEquation;
 target.blendSrc=target.blendSrcAlpha=OneFactor;
 target.blendDst=target.blendDstAlpha=OneMinusSrcAlphaFactor;
 target.premultipliedAlpha=false;
}
