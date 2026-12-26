import test from "node:test";
import assert from "node:assert/strict";
import { manualDoorTarget,cinemaDoorKey,readyDoorTarget } from "../src/rooms/door-hold.ts";
test("a synced close request cannot shut an open door onto local or remote crossing players",()=>{
 assert.equal(manualDoorTarget(false,false,false,true),0);
 assert.equal(manualDoorTarget(false,true,false,true),1);
 assert.equal(manualDoorTarget(false,false,true,true),1);
 assert.equal(manualDoorTarget(false,false,true,false),0);
 assert.equal(manualDoorTarget(true,false,false,false),1);
});
test("cinema door snapshots have stable isolated keys for separate doors and floors",()=>{
 assert.equal(cinemaDoorKey(-7.05,-4.1,0),"door:cinema:-7.05:-4.1:0");
 assert.notEqual(cinemaDoorKey(-7.05,-4.1,0),cinemaDoorKey(-7.05,-4.1,6.4));
 assert.notEqual(cinemaDoorKey(-7.05,-4.1,0),cinemaDoorKey(-5.5,2.3,0));
});

test("gallery loading seals the slider while preserving local and shared open requests",()=>{
 let wanted=true; // manual or remote synchronized toggle
 assert.equal(readyDoorTarget(Number(wanted),false),0);
 assert.equal(readyDoorTarget(Number(wanted),true),1);
 wanted=false;
 assert.equal(readyDoorTarget(Number(wanted),true),0);
 for(const crossing of [true,false]){
  assert.equal(readyDoorTarget(Number(crossing),false),0);
  assert.equal(readyDoorTarget(Number(crossing),true),Number(crossing));
 }
});
