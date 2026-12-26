import test from "node:test";
import assert from "node:assert/strict";
import {CONTROL_ROOMS,TIER_Y,CONTROL_HEIGHT,controlDoorZ} from "../src/rooms/auditorium/layout.ts";
import {cinemaLocal,cinemaWorld} from "../src/rooms/mansion/basement.ts";
import {REFLECTION_ROOMS,chooseBasementProbe,basementReflectionProtection,reflectionFixtureForRow} from "../src/rooms/mansion/reflection-probes.ts";
import {REFLECTION_CAPTURE_POINTS,reflectionProxy} from "../src/rooms/mansion/reflection-capture-layout.ts";
import {interiorReflectionExposure} from "../src/rooms/mansion/reflection-exposure.ts";
import {projectionEnabled,compactStudioProjection,boxReflectionWeight} from "../src/rooms/mansion/box-reflection-model.ts";
import {ReflectionResidency,HD_REFLECTION_LIMIT,HD_REFLECTION_DECODE_LIMIT} from "../src/rooms/mansion/reflection-residency.ts";

test("electrical capture is appended without changing compact room order and its proxy encloses AUD-S",()=>{
 assert.deepEqual(REFLECTION_ROOMS.slice(0,22),["estate","upper","cinema","studio","garden","conservatory","wellness","atelier","library","spa","campus","greenhouse","chess","music","screening","arcade","fitness","reception","art","workshop","terrace","quiet"]);
 const electricalIndex=REFLECTION_ROOMS.indexOf("electrical");
 assert.equal(electricalIndex,22);
 if(REFLECTION_ROOMS.includes("quiet"))assert.ok(REFLECTION_ROOMS.indexOf("quiet")<electricalIndex);
 assert.equal(REFLECTION_ROOMS.filter(r=>r==="electrical").length,1);
 const r=CONTROL_ROOMS[1],x=(r.x1+r.x2)/2,z=(r.z1+r.z2)/2,y=TIER_Y+1.55;
 const expected=cinemaWorld({x,y,z}),capture=REFLECTION_CAPTURE_POINTS.electrical,proxy=reflectionProxy("electrical");
 assert.deepEqual(capture,[expected.x,expected.y,expected.z]);
 const restored=cinemaLocal({x:capture[0],y:capture[1],z:capture[2]});
 assert.ok(Math.hypot(restored.x-x,restored.y-y,restored.z-z)<1e-8);
 assert.notDeepEqual(capture,REFLECTION_CAPTURE_POINTS.studio);
 assert.notDeepEqual(capture,REFLECTION_CAPTURE_POINTS.cinema);
 assert.equal(proxy.capture,capture);
 assert.equal(proxy.strength,.94);
 for(const a of [r.x1,r.x2])for(const b of [r.z1,r.z2])for(const c of [TIER_Y,TIER_Y+CONTROL_HEIGHT]){
  const w=cinemaWorld({x:a,y:c,z:b});
  assert.ok([w.x,w.y,w.z].every((v,i)=>v>proxy.min[i]&&v<proxy.max[i]));
 }
 assert.ok(boxReflectionWeight(capture,.2,proxy)>.9);
 assert.equal(boxReflectionWeight(REFLECTION_CAPTURE_POINTS.studio,.2,proxy),0);
});
test("actual electrical room and threshold select electrical, not studio, hall or another floor",()=>{
 const n=CONTROL_ROOMS[0],s=CONTROL_ROOMS[1],middle=r=>({x:(r.x1+r.x2)/2,z:(r.z1+r.z2)/2,y:TIER_Y+1.6});
 assert.equal(chooseBasementProbe("studio",middle(s)),"electrical");
 assert.equal(chooseBasementProbe("electrical",middle(n)),"studio");
 assert.equal(chooseBasementProbe("electrical",{...middle(s),y:TIER_Y-.4}),"cinema");
 assert.equal(chooseBasementProbe("studio",{...middle(s),y:TIER_Y+CONTROL_HEIGHT+.2}),"cinema");
 const doorway={x:s.doorX,z:controlDoorZ(s)-.12,y:TIER_Y+1.6};
 assert.equal(chooseBasementProbe("electrical",doorway),"electrical");
 assert.equal(chooseBasementProbe("cinema",doorway),"cinema");
 assert.equal(chooseBasementProbe("electrical",{...doorway,z:doorway.z-.5}),"cinema");
 assert.equal(chooseBasementProbe("electrical",{...doorway,x:NaN}),"cinema");
});
test("new electrical HD row cannot deadlock three-slot residency when both old basement rows were loaded",()=>{
 const cache=new ReflectionResidency();
 assert.equal(HD_REFLECTION_LIMIT,3);assert.equal(HD_REFLECTION_DECODE_LIMIT,2);
 for(const room of ["estate","cinema","studio"]){assert.ok(cache.begin(room));assert.ok(cache.finish(room,true).accepted);}
 const protect=basementReflectionProtection("estate","electrical");
 assert.deepEqual(protect,["estate","cinema","electrical"]);
 cache.demand(["electrical"],protect);
 assert.ok(cache.begin("electrical"));assert.deepEqual(cache.finish("electrical",true),{accepted:true,evicted:["studio"]});
 cache.demand(["studio"],basementReflectionProtection("estate","studio"));
 assert.ok(cache.begin("studio"));assert.deepEqual(cache.finish("studio",true),{accepted:true,evicted:["electrical"]});
 assert.equal(cache.stats().resident.length,3);
 assert.deepEqual(basementReflectionProtection("estate","cinema"),["estate","cinema"]);
});
test("electrical fixture and independent reflected exposure use only its native branch; compact projection remains glossy",()=>{
 assert.equal(reflectionFixtureForRow("electrical",{electrical:true,bakeLayer:"fixed"}),true);
 assert.equal(reflectionFixtureForRow("electrical",{studioCeiling:true,bakeLayer:"studioCeiling"}),false);
 assert.equal(reflectionFixtureForRow("studio",{electrical:true,bakeLayer:"fixed"}),false);
 assert.equal(interiorReflectionExposure("electrical",true),1);
 assert.equal(interiorReflectionExposure("electrical",false),.20);
 assert.equal(interiorReflectionExposure("electrical",true,false),1);
 assert.equal(projectionEnabled("electrical","baked",true,compactStudioProjection("glass",.14,0)),true);
 assert.equal(projectionEnabled("electrical","baked",true,compactStudioProjection("wall",.72,0)),false);
 assert.equal(projectionEnabled("electrical","off",true,true),false);
 assert.equal(projectionEnabled("cinema","baked",true,true),false);
});
