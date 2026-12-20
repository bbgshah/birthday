import test from "node:test";
import assert from "node:assert/strict";
import { access, serviceWalk, serviceFloor } from "../src/rooms/auditorium/service-route.ts";
import { bays, board, pumps, returns } from "../src/rooms/auditorium/plant-route.ts";

test("both plant aisles connect past the lift at ground level",()=>{
  let a=access,b=-4.41;
  for(const [x,z] of [[access,-6.47],[-30,-6.47],[1.65,-6.47],[1.65,17.68],[-30,17.68]]){
    const count=Math.ceil(Math.hypot(x-a,z-b)/.08);
    for(let n=0;n<=count;n++){
      const u=a+(x-a)*n/count,v=b+(z-b)*n/count;
      assert.ok(serviceWalk(u,v,0,.28),u+","+v);
      assert.equal(serviceFloor(u,v),0);
    }
    a=x;b=z;
  }
});

test("plant controls face open floor and equipment blocks passage",()=>{
  const stations=[...bays, {...board,face:-1},
    ...pumps.map(x=>({x,z:19.7,face:-1})),
    ...returns.map(x=>({x,z:-9.19,face:1}))];
  for(const {x,z,face} of stations){
    assert.equal(serviceWalk(x,z,0,.28),false);
    assert.ok(serviceWalk(x,z+face*1.46,0,.28),x+","+z);
  }
});
