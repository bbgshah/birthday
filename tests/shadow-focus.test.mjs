import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_SHADOW_FOCUS,estateShadowFocus,sameShadowFocus,shadowFocusBias } from "../src/rooms/mansion/shadow-focus.ts";

test("focused mid-day shadow texels improve resolution without changing map size",()=>{
 const core=estateShadowFocus("foyer",18,6,Math.PI/2);
 assert.equal(core.radius,26);
 assert.ok(core.radius*2/2048<.026);
 assert.ok(core.radius<DEFAULT_SHADOW_FOCUS.radius/2);
 const low=estateShadowFocus("foyer",18,6,.08);
 assert.equal(low.radius,42);
 assert.ok(shadowFocusBias(core.radius).normal<.065);
 assert.ok(shadowFocusBias(core.radius).filter>=2.4);
});
test("garden focus snaps, holds near cell borders and moves only when necessary",()=>{
 const initial=estateShadowFocus("grounds",17,32,Math.PI/2);
 assert.deepEqual(initial,{group:"grounds",x:16,z:32,radius:34});
 const near=estateShadowFocus("grounds",21.9,36,Math.PI/2,initial);
 assert.ok(sameShadowFocus(initial,near));
 const moved=estateShadowFocus("grounds",23,36,Math.PI/2,near);
 assert.equal(moved.x,24);assert.equal(moved.z,40);
 assert.equal(sameShadowFocus(initial,moved),false);
 const gallery=estateShadowFocus("atelier",43,28,Math.PI/2,moved);
 assert.deepEqual(gallery,{group:"atelier",x:42.5,z:28.5,radius:26});
 const terrace=estateShadowFocus("observatory",-3,-21,Math.PI/2);
 assert.equal(terrace.radius,34);
});

test("open thresholds retain the prior map until the player clears the door",()=>{
 const inside=estateShadowFocus("foyer",18,19,Math.PI/2);
 assert.ok(sameShadowFocus(inside,estateShadowFocus("grounds",18,20.3,Math.PI/2,inside)));
 const outside=estateShadowFocus("grounds",18,22,Math.PI/2,inside);
 assert.equal(outside.group,"grounds");
 assert.ok(sameShadowFocus(outside,estateShadowFocus("foyer",18,19.8,Math.PI/2,outside)));
 assert.equal(estateShadowFocus("foyer",18,18.9,Math.PI/2,outside).group,"mansion");
});
