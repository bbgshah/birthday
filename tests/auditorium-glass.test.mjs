import test from "node:test";
import assert from "node:assert/strict";
import {DoubleSide,MeshStandardMaterial,CustomBlending,OneFactor,OneMinusSrcAlphaFactor} from "three";
import {MeshPhysicalNodeMaterial} from "three/webgpu";
import {auditoriumGlass} from "../src/rooms/auditorium/architectural-glass.ts";
import {GLASS_OPTICS,glassSheetOpacity} from "../src/rooms/mansion/glass-optics.ts";
import {applyArchitecturalOptics} from "../src/rooms/mansion/glass-optics-node.ts";

// These are all inputs read from source glazing by scripts/bake-reflections.ts.
function captureInputs(m){
  return {color:m.color.getHex(),map:m.map,vertexColors:m.vertexColors,roughness:Math.max(.38,m.roughness),
    emissive:m.emissive.getHex(),emissiveIntensity:m.emissiveIntensity,side:m.side,
    transparent:m.transparent,depthWrite:m.depthWrite,opacity:m.opacity};
}
test("auditorium glazing preserves authored capture and tags only the physical vision material",()=>{
  const old=new MeshStandardMaterial({color:0xd9c8b0,transparent:true,opacity:.17,roughness:.13,depthWrite:false,side:DoubleSide});
  const m=auditoriumGlass();
  assert.deepEqual(captureInputs(m),captureInputs(old));
  assert.equal(m.roughness,.13);assert.equal(m.ior,GLASS_OPTICS.vision.ior);
  assert.ok(m.isMeshPhysicalMaterial&&m.forceSinglePass&&m.clearcoat>0);
  assert.equal(m.userData.glazing,"vision");assert.equal(m.userData.architecturalGlazing,true);
  assert.equal(m.userData.rainGlazing,undefined);
  assert.equal(m.transmission,0);assert.equal(m.depthWrite,false);
  old.dispose();m.dispose();
});
test("auditorium vision glass shares the runtime single-pass dielectric path on desktop and mobile",()=>{
  const source=auditoriumGlass(),capture=captureInputs(source);
  for(const compact of [false,true]){
    const target=new MeshPhysicalNodeMaterial().copy(source);
    const opacity=applyArchitecturalOptics(target,source.userData.glazing,compact);
    assert.equal(target.opacityNode,opacity);assert.ok(target.colorNode);
    assert.equal(target.userData.architecturalGlassOptics,true);
    assert.equal(target.blending,CustomBlending);assert.equal(target.blendSrc,OneFactor);
    assert.equal(target.blendDst,OneMinusSrcAlphaFactor);assert.equal(target.roughness,GLASS_OPTICS.vision.roughness);
    assert.equal(target.depthWrite,false);assert.equal(target.forceSinglePass,true);assert.equal(target.transmission,0);
    assert.ok(glassSheetOpacity("vision",1,compact)<.12);
    assert.ok(glassSheetOpacity("vision",.1,compact)>.65);
    target.dispose();
  }
  assert.deepEqual(captureInputs(source),capture);assert.equal(source.userData.architecturalGlassOptics,undefined);
  source.dispose();
});
