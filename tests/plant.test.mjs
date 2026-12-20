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

import {feeder,returnTray,lane} from "../src/rooms/auditorium/tray-route.ts";

test("tray lanes stay concentric and clear at each elbow in both detail tiers",()=>{
  for(const steps of [7,12])for(const [path,radius,pitch] of [[feeder,.89,.074],[returnTray,.555,.058]]){
    const routes=Array.from({length:10},(_,i)=>lane(path,(i-4.5)*pitch,radius,steps));
    for(let i=1;i<routes.length;i++){
      routes[i].forEach(([x,z],j)=>{
        const [a,b]=routes[i-1][j];
        assert.ok(Math.abs(Math.hypot(a-x,b-z)-pitch)<1e-8);
        if(path===returnTray)assert.ok(z<=7.58 && x< -36.8);
      });
    }
    if(path===returnTray)for(const route of routes){
      assert.equal(route[0][0],-38.04);
      assert.equal(route.at(-1)[1],7.58);
      assert.ok(Math.abs(route.at(-1)[0]+37.15+route[0][1]+6.19)<1e-8);
    }
  }
});

test("the closed service door stops at the wall and leaves the rear aisle open",()=>{
  for(const x of [-35.84,-34.42])for(let i=-20;i<=20;i++)
    assert.ok(serviceWalk(x,-4+i*.04,0,.28,false));
  assert.equal(serviceWalk(access,-4,0,.28,false),false);
  assert.equal(serviceWalk(access,-4,0,.28,true),true);
  assert.equal(serviceWalk(access+1,-4,0,.28,true),false);
});
