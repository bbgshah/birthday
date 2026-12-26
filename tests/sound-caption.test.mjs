import test from "node:test";
import assert from "node:assert/strict";
import {nearbyCaptionSource,createCaptionGate,SOUND_CAPTION_MS} from "../src/sound-caption-model.ts";
import {normalizeMovement} from "../src/movement-preferences.ts";
test("caption option is off by default, world distance rejects distant or different floors",()=>{
 assert.equal(normalizeMovement(null).captions,false);
 const p={x:18,y:1.6,z:10};
 assert.equal(nearbyCaptionSource({x:23,y:1.2,z:10},p),true);
 assert.equal(nearbyCaptionSource({x:23,y:5.4,z:10},p),false);
 assert.equal(nearbyCaptionSource({x:25,y:1.2,z:10},p),false);
 assert.equal(nearbyCaptionSource({x:NaN,y:1.2,z:10},p),false);
 assert.equal(nearbyCaptionSource(p,null),false);
});
test("nearby bursts deduplicated, explicit cue priority, no queue/replay after reset",()=>{
 const c=createCaptionGate();
 assert.equal(c.accept("Hinged door opening",0,true),true);
 assert.equal(c.accept("Sliding door opening",200,true),false);
 assert.equal(c.accept("Hinged door opening",1000,true),false);
 assert.equal(c.accept("Lift arrived",1500,true),true);
 assert.equal(c.accept("Room power disconnected",1600,false),true);
 assert.equal(c.accept("Lift departing",2450,true),false);
 assert.equal(c.accept("Room power disconnected",2500,false),false);
 assert.equal(c.accept("Sliding door opening",1600+SOUND_CAPTION_MS,true),true);
 c.reset();assert.equal(c.accept("Sliding door opening",4000,true),true);
});
