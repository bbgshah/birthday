import test from "node:test";
import assert from "node:assert/strict";
import {comparisonRole,comparisonRooms,comparisonSummary} from "../src/house-map-comparison.ts";
import {directory} from "../src/house-map-model.ts";
import {CHEF,CHEF_ENTRY} from "../src/rooms/mansion/chef-layout.ts";
const base=[
 {id:"grounds",name:"Grounds",kind:"hub",floor:"G",bounds:{x1:-21,x2:57,z1:-38,z2:42}},
 {id:"campus",name:"Campus",kind:"hub",floor:"G",bounds:{x1:0,x2:57,z1:44,z2:74}},
 {id:"AUD-N",name:"AV control",kind:"service",floor:"B",bounds:{x1:1,x2:2,z1:1,z2:2}},
 {id:"AUD-S",name:"Electrical",kind:"service",floor:"B",bounds:{x1:2,x2:3,z1:1,z2:2}},
];
test("core plan keeps original areas and excludes known/new registered extensions without changing source map",()=>{
 const rooms=directory(["chef","future-rooftop","future-cellar","unmapped-wing"],id=>({
  chef:{...CHEF,floor:0,entrance:{...CHEF_ENTRY,y:0}},
  "future-rooftop":{floor:9,x1:4,x2:12,z1:3,z2:8},
  "future-cellar":{floor:-17,entrance:{x:22,y:-17,z:12}},
 }[id]),base,id=>id);
 const snapshot=JSON.stringify(rooms);
 assert.deepEqual(comparisonRooms(rooms,"reference").map(r=>r.id),["grounds","AUD-N","AUD-S"]);
 assert.equal(comparisonRole(rooms.find(r=>r.id==="chef")),"extension");
 assert.equal(comparisonRole(rooms.find(r=>r.id==="future-rooftop")),"extension");
 assert.equal(comparisonRole(rooms.find(r=>r.id==="future-cellar")),"extension");
 assert.equal(comparisonRooms(rooms,"expanded").length,rooms.length);
 assert.equal(comparisonRooms(rooms,"normal").length,rooms.length);
 assert.deepEqual(comparisonSummary(rooms),{core:3,extensions:4,unmapped:1});
 assert.equal(JSON.stringify(rooms),snapshot);
});
