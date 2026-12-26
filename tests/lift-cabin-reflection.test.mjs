import test from "node:test";
import assert from "node:assert/strict";
import {LIFT,BASEMENT_Y} from "../src/rooms/mansion/basement.ts";
import {LIFT_CABIN_HEIGHT,LIFT_CABIN_CAPTURE,LIFT_CABIN_PROXY,LIFT_LEAF,liftLeafPlacement,chooseLiftCabinCapture,liftCabinProjectionWeight,liftCabinProxyAt,liftCabinHDProtection} from "../src/rooms/mansion/lift-reflection-model.ts";
import {REFLECTION_ROOMS} from "../src/rooms/mansion/reflection-probes.ts";
import {REFLECTION_CAPTURE_POINTS,reflectionProxy} from "../src/rooms/mansion/reflection-capture-layout.ts";
import {boxProjectedDirection,projectionEnabled,compactStudioProjection} from "../src/rooms/mansion/box-reflection-model.ts";
import {ReflectionResidency} from "../src/rooms/mansion/reflection-residency.ts";

test("closed cabin capture appends after electrical, uses real leaf poses and sealed authored bounds",()=>{
 const electricalIndex=REFLECTION_ROOMS.indexOf("electrical");
 assert.equal(electricalIndex,22);
 assert.equal(REFLECTION_ROOMS[electricalIndex+1],"lift-cabin");
 if(REFLECTION_ROOMS.includes("quiet"))assert.ok(REFLECTION_ROOMS.indexOf("quiet")<electricalIndex);
 assert.equal(REFLECTION_ROOMS.filter(r=>r==="lift-cabin").length,1);
 assert.equal(REFLECTION_CAPTURE_POINTS["lift-cabin"],LIFT_CABIN_CAPTURE);
 assert.equal(reflectionProxy("lift-cabin"),LIFT_CABIN_PROXY);
 assert.deepEqual(LIFT_CABIN_CAPTURE,[LIFT.center,1.55,(LIFT.z1+LIFT.z2)/2]);
 const openingLeft=liftLeafPlacement(-1,0),openingRight=liftLeafPlacement(1,0);
 assert.equal(openingLeft.scaleX,1);assert.equal(openingRight.scaleX,1);
 const actualWidth=LIFT_LEAF.half+LIFT_LEAF.overlap-LIFT_LEAF.seam;
 assert.ok(Math.abs((openingRight.x-actualWidth/2)-(LIFT.center+LIFT_LEAF.seam))<1e-9);
 assert.ok(Math.abs((openingLeft.x+actualWidth/2)-(LIFT.center-LIFT_LEAF.seam))<1e-9);
 assert.equal(liftLeafPlacement(-1,1).visible,false);assert.equal(liftLeafPlacement(1,1).visible,false);
 assert.ok(LIFT_CABIN_PROXY.min[1]<0&&LIFT_CABIN_PROXY.max[1]>LIFT_CABIN_HEIGHT);
});
test("cabin proxy translates exactly with native lift world height, so fixed car reflections do not swim",()=>{
 const point=[LIFT.center-1.1,.2,LIFT.z1+.4],ray=[.18,.82,.51],base=boxProjectedDirection(point,ray,liftCabinProxyAt([0,0,0]));
 for(const h of [BASEMENT_Y,-11.2,-5.7,0,2.15,4.2]){
  const proxy=liftCabinProxyAt([0,h,0]);
  assert.equal(proxy.capture[1],LIFT_CABIN_CAPTURE[1]+h);
  assert.equal(proxy.min[1],LIFT_CABIN_PROXY.min[1]+h);
  assert.equal(proxy.max[1],LIFT_CABIN_PROXY.max[1]+h);
  const translated=boxProjectedDirection([point[0],point[1]+h,point[2]],ray,proxy);
  assert.ok(Math.hypot(...base.map((v,i)=>v-translated[i]))<1e-10, h);
 }
});
test("sealed local cube never applies outside cabin or with an open front/rear while hysteresis prevents flicker",()=>{
 assert.equal(chooseLiftCabinCapture(false,true,0,0),true);
 assert.equal(chooseLiftCabinCapture(false,true,.20,0),false);
 assert.equal(chooseLiftCabinCapture(true,true,.20,0),true);
 assert.equal(chooseLiftCabinCapture(true,true,.33,0),false);
 assert.equal(chooseLiftCabinCapture(true,true,0,.7),false);
 assert.equal(chooseLiftCabinCapture(true,false,0,0),false);
 assert.equal(chooseLiftCabinCapture(true,true,NaN,0),false);
 assert.equal(liftCabinProjectionWeight(0,0),1);
 assert.equal(liftCabinProjectionWeight(.32,0),0);
 assert.equal(liftCabinProjectionWeight(0,.42),0);
 assert.ok(liftCabinProjectionWeight(.1,0)>liftCabinProjectionWeight(.2,0));
 assert.equal(projectionEnabled("lift-cabin","baked",true,compactStudioProjection("finish",.24,.82)),true);
 assert.equal(projectionEnabled("lift","baked",true,true),false);
});
test("cabin and destination can prewarm without blocking bounded HD residency",()=>{
 const cache=new ReflectionResidency();
 for(const row of ["estate","cinema","studio"]){assert.ok(cache.begin(row));assert.ok(cache.finish(row,true).accepted);}
 const protectedRows=liftCabinHDProtection("estate","upper","lift-cabin");
 assert.deepEqual(protectedRows,["estate","upper","lift-cabin"]);
 cache.demand(["upper","lift-cabin"],protectedRows);
 assert.ok(cache.begin("lift-cabin"));assert.ok(cache.begin("upper"));assert.equal(cache.canRequest("electrical"),false);
 assert.deepEqual(cache.finish("lift-cabin",true),{accepted:true,evicted:["cinema"]});
 assert.deepEqual(cache.finish("upper",true),{accepted:true,evicted:["studio"]});
 assert.equal(cache.stats().resident.length,3);
});
