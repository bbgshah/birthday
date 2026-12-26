import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {CityStartupDetail} from "../src/nyc/startup-detail.ts";
test("base near-detail stays disabled through the first two submissions and busy fallback fences",()=>{
 const s=new CityStartupDetail();let checks=0;
 const ready=()=>{checks++;return true;};
 for(const quality of ["Auto","Detail","Performance"])assert.deepEqual(s.policy(quality,quality==="Performance"),{low:quality==="Performance",near:false,realism:false});
 assert.equal(s.tryRelease(0,ready),false);assert.equal(s.tryRelease(1,ready),false);assert.equal(checks,0);
 assert.equal(s.tryRelease(2,()=>false),false);assert.equal(s.policy("Detail",false).near,false);
 assert.equal(s.tryRelease(2,ready),true);assert.equal(checks,1);
 assert.equal(s.tryRelease(50,ready),false);assert.equal(checks,1);
});
test("active quality after release preserves Auto, Detail and Performance/fallback policy",()=>{
 const s=new CityStartupDetail();
 assert.deepEqual(s.policy("Performance",true),{low:true,near:false,realism:false});
 assert.equal(s.tryRelease(2,()=>true),true);
 assert.deepEqual(s.policy("Performance",true),{low:true,near:true,realism:false});
 assert.deepEqual(s.policy("Auto",true),{low:true,near:true,realism:false});
 assert.deepEqual(s.policy("Auto",false),{low:false,near:true,realism:true});
 assert.deepEqual(s.policy("Detail",false),{low:false,near:true,realism:true});
});
test("boot and manual quality share one gate; street and estate retain unchanged collision policy",()=>{
 const main=readFileSync(new URL("../src/nyc/main.ts",import.meta.url),"utf8");
 const world=readFileSync(new URL("../src/nyc/world.ts",import.meta.url),"utf8");
 assert.match(main,/applyDetailPolicy\(\);await world\.initialize\(\);await world\.waitAt/);
 assert.match(main,/startupDetail\.tryRelease\(output\.drawMetrics\.read\(\)\.drawSerial,\(\)=>output\.backlog\.ready&&fallbackReady\(\)\)/);
 assert.match(main,/reduced=low;applyDetailPolicy\(\);resize\(\)/);
 assert.match(world,/private nearDetailsEnabled=true/);
 assert.match(world,/const wanted=this\.lowDetail\|\|!this\.nearDetailsEnabled\?\[\]:/);
 assert.match(world,/setDetailPolicy\(low:boolean,realism:boolean,near=true\)/);
});
