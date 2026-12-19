import test from "node:test";
import assert from "node:assert/strict";
import { aisleX, guardX, rearWall, rearTrack, outerX, flights, rightStair, links, serviceFloor, serviceWalk, roof, stair } from "../src/rooms/auditorium/service-route.ts";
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
    [-34.52,14],[-34.24,14],[-34.24,17],[aisleX,17],[aisleX,-6],[-15,-6]];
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

test("rear cabinets stay outside the lift shaft and clear of the 2.6 m aisle",()=>{
  assert.ok(rearWall-.12>-.55);
  assert.ok(rearTrack-.3>rearWall);
  assert.ok(guardX-rearTrack>.9 && outerX-guardX>=2.6);
  for(let z=-6;z<=17;z+=.08)assert.ok(serviceWalk(aisleX,z,3.4,.28));
});

test("the right stair connects the side deck and roof in both directions",()=>{
  const f=flights.find(r=>r.z===rightStair);
  for(const up of [true,false]){
    let h=up?f.low:f.high;
    const path=[[-15,17],[-15,f.z],[-32,f.z],[-32,16]];
    if(!up)path.reverse();
    for(let i=1;i<path.length;i++){
      const [x,z]=path[i-1], [u,v]=path[i];
      for(let j=0;j<=250;j++){
        const a=x+(u-x)*j/250,b=z+(v-z)*j/250;
        assert.ok(serviceWalk(a,b,h,.28),`blocked at ${a},${b}`);
        h=serviceFloor(a,b,.26,h);
      }
    }
    assert.equal(h,up?roof:f.low);
  }
});
