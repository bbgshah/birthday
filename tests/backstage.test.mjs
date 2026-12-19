import test from "node:test";
import assert from "node:assert/strict";
import { links, serviceFloor, serviceWalk, roof, stair } from "../src/rooms/auditorium/service-route.ts";
import { flightsBack, returns, level, edge, rim } from "../src/rooms/auditorium/backstage-route.ts";
import { AUDITORIUM, WALL } from "../src/rooms/auditorium/layout.ts";
import { HALL } from "../src/rooms/auditorium/hall-speakers.ts";

test("walk from the gallery stairhead to each screen deck and back without changing floors through a slab",()=>{
  const route=[[-32,stair],[-32,landing(0)]];
  function landing(i){return (returns[i].t+returns[i].b)/2;}
  for(const [i,f] of flightsBack.entries()){
    route.push([f.x,landing(i)],[f.x,landing(i+1)]);
    if(i===1)continue;
    const z=i===3?14:landing(i+1);
    route.push([edge+.55,landing(i+1)],[edge+.55,z]);
    for(const speaker of HALL.slice(0,5)){
      route.push([edge+.55,speaker.z],[rim(speaker.z)-.65,speaker.z],[edge+.55,speaker.z]);
    }
    route.push([edge+.55,z],[edge+.55,landing(i+1)],[f.x,landing(i+1)]);
  }
  let [x,z]=route[0],h=roof;
  function walk(points){
    for(const [tx,tz] of points){
      const count=Math.ceil(Math.hypot(tx-x,tz-z)/.075);
      const x0=x,z0=z;
      for(let j=1;j<=count;j++){
        x=x0+(tx-x0)*j/count;
        z=z0+(tz-z0)*j/count;
        assert.ok(serviceWalk(x,z,h,.28),`blocked at ${x},${z} level ${h}`);
        const y=serviceFloor(x,z,.26,h);
        assert.ok(Math.abs(y-h)<.06);
        h=y;
      }
    }
  }
  walk(route);
  assert.equal(h,0);
  walk(route.reverse());
  assert.equal(h,roof);
  assert.equal(serviceWalk(edge+.5,5,2*level,.28),false);
  assert.equal(serviceWalk(rim(5),5,level,.28),false);
});

test("the service circuit joins both ends of the curved deck around the lift",()=>{
  const path=[[-15,-6],[-34.24,-6],[-34.24,-3.1],[-34.52,-3.1],
    [-34.52,14],[-34.24,14],[-34.24,17],[1,17],[1,-6],[-15,-6]];
  let h=3.4;
  for(const points of [path,[...path].reverse()]){
    let [x,z]=points[0];
    for(const [u,v] of points.slice(1)){
      const count=Math.ceil(Math.hypot(u-x,v-z)/.07);
      for(let j=1;j<=count;j++){
        const a=x+(u-x)*j/count,b=z+(v-z)*j/count;
        assert.ok(serviceWalk(a,b,h,.28),`blocked at ${a},${b},${h}`);
        const next=serviceFloor(a,b,.26,h);
        assert.ok(Math.abs(next-h)<.02);
        h=next;
      }
      x=u; z=v;
    }
  }
  assert.equal(serviceWalk(-2,5.5,3.4,.28),false);
});

test("screen links clear the hall walls and stair columns with room for guards",()=>{
  for(const {l,r,start,end} of links){
    assert.ok(l>=edge+.12 && r<=AUDITORIUM.x1-WALL-.1);
    assert.ok(r-l>=1.1);
    const z=(start+end)/2;
    assert.equal(serviceWalk(-32.2,z,level,.28),false);
    assert.equal(serviceWalk((l+r)/2,z,level,.28),true);
  }
});
