import test from "node:test";
import assert from "node:assert/strict";
import { serviceFloor, serviceWalk, roof, stair } from "../src/rooms/auditorium/service-route.ts";
import { flightsBack, returns, level, edge, rim } from "../src/rooms/auditorium/backstage-route.ts";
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
