import test from "node:test";
import assert from "node:assert/strict";
import {atlasUV,meterReadout,meterModes,pilotTint,breakerCap,pumpHead,pressureNeedleAngle} from "../src/rooms/auditorium/instrument-model.ts";

test("all shared screen, nameplate and legend cells have inset UV gutters",()=>{
 for(const [columns,rows,width,height] of [[4,6,256,128],[4,6,256,80],[4,4,128,64],[4,4,256,128],[4,1,256,128]]){
  for(let i=0;i<columns*rows;i++){
   const [left,bottom]=atlasUV(i,0,0,columns,rows,width,height);
   const [right,top]=atlasUV(i,1,1,columns,rows,width,height);
   const x=i%columns,y=Math.floor(i/columns);
   assert.ok(left>x/columns&&right<(x+1)/columns&&left<right);
   assert.ok(bottom>1-(y+1)/rows&&top<1-y/rows&&bottom<top);
   assert.ok(Math.abs((right-left)*columns*width-(width-2))<1e-6);
   assert.ok(Math.abs((top-bottom)*rows*height-(height-2))<1e-6);
  }
 }
});
test("three real meter pages retain voltage/current, three phase, power/frequency and lamp-test values",()=>{
 assert.deepEqual(meterModes,["V / A","3 PHASE","kW / Hz"]);
 assert.deepEqual(meterReadout(0,true,false,230.5,4.2,0,0).values,["230.5 V","4.2 A"]);
 assert.deepEqual(meterReadout(1,true,false,230.5,4.2,0,0).values,["231.5","230.1","229.8"]);
 assert.deepEqual(meterReadout(2,true,false,230.5,4.2,0,.1).values,["0.97 kW","50.00 Hz"]);
 assert.deepEqual(meterReadout(0,false,false,0,0,0,0).values,["0.0 V","0.0 A"]);
 assert.deepEqual(meterReadout(1,false,false,0,0,0,0).values,["0.0","0.0","0.0"]);
 assert.deepEqual(meterReadout(2,false,false,0,0,0,0).values,["0.00 kW","0 Hz"]);
 for(const mode of [0,1,2])assert.deepEqual(meterReadout(mode,false,true,0,0,0,0).values,["888.8 V","88.8 A"]);
});
test("phase indicators and physical breaker caps reflect the existing electrical states",()=>{
 for(let k=0;k<3;k++){
  assert.equal(pilotTint(false,false,k),0x252b32);
  assert.equal(pilotTint(true,false,k),pilotTint(false,true,k));
 }
 assert.deepEqual([0,1,2].map(k=>pilotTint(true,false,k)),[0xff3922,0xffb929,0x358fff]);
 assert.equal(breakerCap("On"),0x83c7a7);
 assert.equal(breakerCap("No supply"),0xcc946c);
 assert.equal(breakerCap("Off"),0x615e5c);
});

test("live analogue gauge uses the same pump head as the digital panel",()=>{
 assert.deepEqual([0,1,2,3,4].map(pumpHead),[0,2.25,2.7,3.1500000000000004,3.6]);
 assert.equal(pressureNeedleAngle(0),3*Math.PI/4);
 assert.equal(pressureNeedleAngle(3),0);
 assert.equal(pressureNeedleAngle(6),-3*Math.PI/4);
 assert.equal(pressureNeedleAngle(20),pressureNeedleAngle(6));
 assert.equal(pressureNeedleAngle(NaN),pressureNeedleAngle(0));
 for(let n=1;n<5;n++)assert.ok(pressureNeedleAngle(pumpHead(n))<pressureNeedleAngle(pumpHead(n-1)));
});
