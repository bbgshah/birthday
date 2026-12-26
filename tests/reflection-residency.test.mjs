import test from "node:test";
import assert from "node:assert/strict";
import {ReflectionResidency,HD_REFLECTION_LIMIT,HD_REFLECTION_DECODE_LIMIT} from "../src/rooms/mansion/reflection-residency.ts";
import {chooseEstateProbe,liftReflectionDestination} from "../src/rooms/mansion/reflection-probes.ts";
import {transformedReflectionBounds,boxProjectedDirection} from "../src/rooms/mansion/box-reflection-model.ts";
import {interiorReflectionExposure} from "../src/rooms/mansion/reflection-exposure.ts";

test("HD reflection cache bounds resident and in-flight probes, preserves the last valid and evicts LRU",()=>{
 const cache=new ReflectionResidency();
 assert.equal(HD_REFLECTION_LIMIT,3);assert.equal(HD_REFLECTION_DECODE_LIMIT,2);
 cache.demand(["estate","studio","cinema"]);
 assert.ok(cache.begin("estate"));assert.ok(cache.begin("studio"));
 assert.equal(cache.begin("cinema"),false);
 assert.deepEqual(cache.finish("estate",true),{accepted:true,evicted:[]});
 assert.ok(cache.begin("cinema"));cache.finish("studio",true);cache.finish("cinema",true);
 assert.deepEqual(cache.stats().resident,["estate","studio","cinema"]);
 cache.touch("estate");cache.demand(["suite-l2"],["studio"]);
 assert.ok(cache.begin("suite-l2"));
 assert.deepEqual(cache.finish("suite-l2",true),{accepted:true,evicted:["cinema"]});
 assert.equal(cache.begin("cinema"),false); // unvisited/hidden request
 cache.demand(["cinema"],["suite-l2"]);
 assert.ok(cache.begin("cinema"));
 assert.deepEqual(cache.finish("cinema",true),{accepted:true,evicted:["studio"]});
 assert.equal(cache.stats().resident.length,3);
});

test("late decode, mode release, failed admission and retry never create an extra HD texture",()=>{
 const cache=new ReflectionResidency(2,2);
 cache.demand(["estate","upper"]);cache.begin("estate");cache.begin("upper");
 cache.demand(["estate"],["upper"]);assert.equal(cache.finish("upper",true).accepted,false);
 assert.equal(cache.finish("estate",false).accepted,false);assert.ok(cache.begin("estate"));
 cache.finish("estate",true);cache.demand(["upper"],["estate"]);cache.begin("upper");cache.finish("upper",true);
 cache.demand(["studio"],["estate","upper"]);cache.begin("studio");assert.equal(cache.finish("studio",true).accepted,false);
 cache.demand(["studio"],["estate"]);assert.ok(cache.begin("studio"));
 assert.deepEqual(cache.clear().sort(),["estate","upper"]);
 assert.equal(cache.finish("studio",true).accepted,false);assert.equal(cache.stats().resident.length,0);
 cache.demand(["studio"]);assert.ok(cache.begin("studio"));cache.finish("studio",true);cache.forget("studio");
 assert.ok(cache.begin("studio"));
});

test("reflection selection follows the actual occupied floor, not a seated camera or top stair ray",()=>{
 const core={x1:4,x2:32,z1:-10,z2:20};
 const pick=(previous,eye,zone)=>chooseEstateProbe(previous,eye,18,9,zone,core,4.2);
 assert.equal(pick("estate",5.1,"foyer"),"estate");
 assert.equal(pick("estate",4.1,"gallery"),"upper");
 assert.equal(pick("estate",4.15,"L2"),"upper");
 assert.equal(pick("upper",3.8,"foyer"),"estate");
 assert.equal(liftReflectionDestination(-14,4.2),"cinema");
 assert.equal(liftReflectionDestination(4.2,4.2),"upper");
 assert.equal(liftReflectionDestination(0,4.2),"estate");
 assert.equal(liftReflectionDestination(undefined,4.2),undefined);
});

test("cinema-local proxy corners rotate into ordered world bounds around the capture",()=>{
 const localMin=[-33.3,0,-4],localMax=[-4.3,12,15],transform=([x,y,z])=>[12.5+z,y-14,-6.7-x];
 const {min,max}=transformedReflectionBounds(localMin,localMax,transform);
 assert.ok(min.every((v,i)=>Math.abs(v-[8.5,-14,-2.4][i])<1e-8));
 assert.ok(max.every((v,i)=>Math.abs(v-[27.5,-2,26.6][i])<1e-8));
 const capture=transform([-16.8,5,5.5]);
 assert.ok(capture.every((v,i)=>v>min[i]&&v<max[i]));
 const box={min,max,capture,strength:.65};
 const wallPoint=[max[0],-8,10],a=[16,-9,5],b=[18,-8,15];
 const ray=p=>wallPoint.map((v,i)=>v-p[i]);
 const x=boxProjectedDirection(a,ray(a),box),y=boxProjectedDirection(b,ray(b),box);
 assert.ok(Math.hypot(...x.map((v,i)=>v-y[i]))<1e-4);
});

test("hall and lift have dark-state reflection energy; studio branch controls stay independent",()=>{
 assert.equal(interiorReflectionExposure("cinema",true),1);
 assert.ok(interiorReflectionExposure("cinema",false)<.25);
 assert.equal(interiorReflectionExposure("lift",true),1);
 assert.ok(interiorReflectionExposure("lift",false)<.25);
 const dark=interiorReflectionExposure("studio",false,false),wash=interiorReflectionExposure("studio",false,true),ceiling=interiorReflectionExposure("studio",true,false),lit=interiorReflectionExposure("studio",true,true);
 assert.ok(dark<wash&&wash<ceiling&&ceiling<lit);
 assert.ok(Math.abs(lit-1)<1e-10);
});
