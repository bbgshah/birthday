import test from "node:test";
import assert from "node:assert/strict";
import { generateMarbleMaps, marbleTextureSizes } from "../src/rooms/mansion/marble-surface.ts";

test("marble is deterministic, with aligned color and physically bounded roughness", () => {
  const {pixels,linear}=generateMarbleMaps(64);
  const repeat=generateMarbleMaps(64);
  assert.deepEqual(pixels,repeat.pixels);
  assert.deepEqual(linear,repeat.linear);
  assert.notDeepEqual(pixels,generateMarbleMaps(64,1,191).pixels);
  let veined=0, pale=0, veinRoughness=0, paleRoughness=0;
  for(let i=0;i<pixels.length;i+=4){
    assert.equal(pixels[i+3],255);
    assert.equal(linear[i+3],255);
    assert.ok(linear[i+1]>=180&&linear[i+1]<=235);
    if(pixels[i]<205){veined++;veinRoughness+=linear[i+1];}
    if(pixels[i]>235){pale++;paleRoughness+=linear[i+1];}
  }
  assert.ok(veined>40 && pale>80);
  assert.ok(veinRoughness/veined>paleRoughness/pale+8);
});

test("a tile atlas has four distinct slabs and narrow aligned joints", () => {
  const {pixels,linear}=generateMarbleMaps(128,2);
  const at=(x,y,c=0)=>4*(x+y*128)+c;
  let distinct=0;
  for(let y=4;y<60;y++)for(let x=4;x<60;x++)
    if(Math.abs(pixels[at(x,y)]-pixels[at(x+64,y)])>9)distinct++;
  assert.ok(distinct>600);
  assert.ok(pixels[at(63,30)]<pixels[at(60,30)]);
  assert.ok(linear[at(63,30,1)]>linear[at(60,30,1)]);
  assert.throws(()=>generateMarbleMaps(127,2));
});


test("mobile uses a quarter of the stone texels at identical physical slab scale", () => {
  const d=marbleTextureSizes(false), m=marbleTextureSizes(true);
  assert.equal(m.tile*2,d.tile);
  assert.equal(m.stone*2,d.stone);
});
