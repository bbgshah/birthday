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

test("screen rear connects both aisles and the full rear rack row",()=>{
  function walk(points){
    let [x,z]=points[0];
    for(const [a,b] of points.slice(1)){
      const count=Math.ceil(Math.hypot(a-x,b-z)/.05);
      for(let j=0;j<=count;j++){
        const u=x+(a-x)*j/count,v=z+(b-z)*j/count;
        assert.ok(serviceWalk(u,v,0,.28),u+","+v);
      }
      x=a;z=b;
    }
  }
  walk([[-30,-6.75],[-34.46,-6.75],[-34.46,15.9],[-32.7,15.9],[-32.7,17.72],[-30,17.72]]);
  walk([[-34.45,-6.75],[-35.83,-6.75],[-35.83,-8.4],[-35.83,6.43]]);
  walk([[-32.7,17.72],[-35.83,17.72],[-35.83,18.8]]);
});
