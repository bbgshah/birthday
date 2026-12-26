import test from "node:test";
import assert from "node:assert/strict";
import { shouldPreloadGallery,GalleryLoadGate } from "../src/rooms/auditorium/gallery-preload.ts";
import { access } from "../src/rooms/auditorium/service-route.ts";
import { AUDITORIUM } from "../src/rooms/auditorium/layout.ts";

test("gallery starts loading before the service threshold without loading from the estate",()=>{
 const p={x:access,y:1.6,z:AUDITORIUM.z1+5};
 assert.equal(shouldPreloadGallery("auditorium",p,access),true);
 assert.equal(shouldPreloadGallery("foyer",p,access),false);
 assert.equal(shouldPreloadGallery("auditorium",{...p,y:7.5},access),false);
 assert.equal(shouldPreloadGallery("auditorium",{...p,x:access-7},access),false);
 assert.equal(shouldPreloadGallery("speaker-gallery",{x:0,y:9,z:0},access),true);
});
test("gallery loading prevents overlapping construction and retries failed requests after cooldown",()=>{
 const gate=new GalleryLoadGate();
 assert.equal(gate.begin(0),true);assert.equal(gate.begin(500),false);
 gate.finish(false,1000);
 assert.equal(gate.begin(5999),false);assert.equal(gate.begin(6000),true);
 gate.finish(true,6100);
 assert.equal(gate.begin(100000),false);
});
