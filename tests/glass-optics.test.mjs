import test from "node:test";
import assert from "node:assert/strict";
import {GLASS_OPTICS,glassSheetOpacity,interfaceReflectance} from "../src/rooms/mansion/glass-optics.ts";
test("parallel dielectric interfaces obey Snell/Fresnel and preserve frontal transparency",()=>{
  for(const kind of ["clear","vision"]){
    const p=GLASS_OPTICS[kind],f=((p.ior-1)/(p.ior+1))**2;
    assert.ok(Math.abs(interfaceReflectance(1,p.ior)-f)<1e-12);
    assert.ok(Math.abs(interfaceReflectance(0,p.ior)-1)<1e-12);
    for(const compact of [false,true]){
      const a=glassSheetOpacity(kind,1,compact);
      assert.ok(a>.07&&a<.12);
      assert.ok(glassSheetOpacity(kind,.1,compact)>.65);
      assert.ok(glassSheetOpacity(kind,0,compact)<1);
      for(let i=1;i<=100;i++){
        const c=i/100;
        assert.equal(glassSheetOpacity(kind,c,compact),glassSheetOpacity(kind,-c,compact));
        assert.ok(glassSheetOpacity(kind,c,compact)<=glassSheetOpacity(kind,c-.01,compact)+1e-9);
      }
    }
  }
});
