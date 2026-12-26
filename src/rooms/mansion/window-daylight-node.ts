import { Vector4 } from "three";
import type { Node } from "three/webgpu";
import { Fn,If,float,min,normalWorld,positionWorld,renderGroup,smoothstep,uniform,vec3 } from "three/tsl";
import {
 SUITE_SKY_ROOMS,SUITE_SKY_IDS,SUITE_SKY_FLOOR,curtainSkyTransmission,SUITE_SKY_GAIN,SUITE_SKY_RESIDUAL,SUITE_SKY_MAX,
 FRONT_BORROWED_SKY,WELLNESS_SKYLIGHT,SPA_PRIVACY_APERTURE,SPA_LOUNGE_Z,SKY_RECT_GAIN,SPA_RECT_GAIN,
} from "./window-daylight-model.ts";
// Render scoped, shared with every material; native curtains refresh only
// when their existing geometry changes, with no added polling or packets.
const defaultTransmission=curtainSkyTransmission(.87);
const side=uniform(new Vector4().setScalar(defaultTransmission)).setGroup(renderGroup);
const back=uniform(new Vector4().setScalar(defaultTransmission)).setGroup(renderGroup);
export function setSuiteWindowExposure(id:string,which:"side"|"back",clearFraction:number){
 const i=SUITE_SKY_IDS.indexOf(id as typeof SUITE_SKY_IDS[number]);if(i<0)return;
 (which==="side"?side:back).value.setComponent(i,curtainSkyTransmission(clearFraction));
}
type F=Node<"float">;
const span=(x:F,lo:number,hi:number)=>smoothstep(lo-.04,lo+.12,x).mul(smoothstep(hi-.12,hi+.04,x).oneMinus());
const p=positionWorld;
export function suiteSkylightNode(west:F,east:F,north:F,south:F){
 const westMask=span(p.x,SUITE_SKY_ROOMS[0].x1,SUITE_SKY_ROOMS[0].x2),eastMask=span(p.x,SUITE_SKY_ROOMS[1].x1,SUITE_SKY_ROOMS[1].x2);
 const rear=span(p.z,SUITE_SKY_ROOMS[0].z1,SUITE_SKY_ROOMS[0].z2),front=span(p.z,SUITE_SKY_ROOMS[2].z1,SUITE_SKY_ROOMS[2].z2);
 const level=smoothstep(SUITE_SKY_FLOOR-.08,SUITE_SKY_FLOOR-.02,p.y).mul(smoothstep(8.64,8.79,p.y).oneMinus());
 const w0=westMask.mul(rear).mul(level),w1=eastMask.mul(rear).mul(level),w2=westMask.mul(front).mul(level),w3=eastMask.mul(front).mul(level);
 const mask=w0.add(w1).add(w2).add(w3).min(1);
 const sideValue=w0.mul(side.x).add(w2.mul(side.z)).mul(west).add(w1.mul(side.y).add(w3.mul(side.w)).mul(east));
 const backValue=w0.mul(back.x).add(w1.mul(back.y)).mul(north)
  .add(w2.mul(back.z).add(w3.mul(back.w)).mul(south).mul(FRONT_BORROWED_SKY));
 return {mask,fill:min(mask.mul(SUITE_SKY_MAX),mask.mul(SUITE_SKY_RESIDUAL).add(sideValue.add(backValue).mul(SUITE_SKY_GAIN)))};
}
function rectWindow(distance:F,u:F,v:F,halfU:number,halfV:number,transmission:number,axis:"y"|"z"){
 const d=distance.max(.12),cu=u.clamp(-halfU,halfU),cv=v.clamp(-halfV,halfV),du=u.sub(cu),dv=v.sub(cv);
 const r2=d.mul(d).add(du.mul(du)).add(dv.mul(dv));
 const weight=r2.add(halfU*halfU).mul(r2.add(halfV*halfV)).sqrt().reciprocal().mul(halfU*halfV);
 const a=du.negate().sub(cu.mul(.24)),b=dv.negate().sub(cv.mul(.24));
 const direction=(axis==="y"?vec3(a,d,b):vec3(a,b,d)).normalize();
 const cosine=normalWorld.dot(direction).clamp(0,1);
 return weight.mul(d.div(r2.sqrt())).mul(cosine.mul(.86).add(.14)).mul(transmission);
}
export function wellnessSkylightNode(mask:F){
 return Fn(()=>{
  const fill=float(0).toVar();
  If(mask.greaterThan(.001),()=>{
   const a=WELLNESS_SKYLIGHT,light=rectWindow(p.y.negate().add(a.y),p.x.sub(a.x),p.z.sub(a.z),a.halfWidth,a.halfDepth,a.transmission,"y");
   fill.assign(light.mul(SKY_RECT_GAIN).add(normalWorld.y.max(0).mul(.10).add(.09)).min(.76).mul(mask));
  });
  return fill;
 })();
}
export function spaPrivacyNode(mask:F){
 return Fn(()=>{
  const fill=float(0).toVar(),lounge=smoothstep(SPA_LOUNGE_Z+.04,SPA_LOUNGE_Z+.25,p.z).mul(mask);
  If(lounge.greaterThan(.001),()=>{
   const a=SPA_PRIVACY_APERTURE,light=rectWindow(p.z.negate().add(a.z),p.x.sub(a.x),p.y.sub(a.y),a.halfWidth,a.halfHeight,a.transmission,"z");
   fill.assign(light.mul(SPA_RECT_GAIN).add(.025).mul(lounge));
  });
  return fill;
 })();
}
