import test from "node:test";
import assert from "node:assert/strict";
import {GLAZING,glazingOpacity} from "../src/rooms/mansion/glazing-profile.ts";
test("clear and architectural glass transmit frontal views and reflect more at grazing angles",()=>{
  for(const kind of ["clear","vision"]){
    const p=GLAZING[kind];assert.ok(p.ior>=1.45&&p.ior<=1.52);
    assert.ok(p.opacity<.18&&p.grazing>.8&&!p.depthWrite);
    assert.equal(glazingOpacity(kind,1),p.opacity);
    assert.equal(glazingOpacity(kind,-1),p.opacity);
    assert.ok(glazingOpacity(kind,.5)<.2);
    assert.ok(glazingOpacity(kind,.1)>.5);
    assert.ok(Math.abs(glazingOpacity(kind,0)-p.grazing)<1e-8);
    for(let i=0;i<100;i++)assert.ok(glazingOpacity(kind,i/100)>=glazingOpacity(kind,(i+1)/100));
  }
});
test("frosted privacy glazing remains substantially obscured from either side",()=>{
  const p=GLAZING.privacy;assert.ok(p.depthWrite&&p.roughness>.4);
  for(let i=-100;i<=100;i++)assert.ok(glazingOpacity("privacy",i/100)>=.9);
});
