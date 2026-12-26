import test from "node:test";
import assert from "node:assert/strict";
import { GeometryCache,geometryByteSize } from "../src/rooms/geometry-cache.ts";

test("geometry cache enforces both byte and entry limits with LRU reuse",()=>{
  const cache=new GeometryCache(100,3),a={name:"a"},b={name:"b"},c={name:"c"};
  cache.set("a",a,35);cache.set("b",b,35);assert.equal(cache.get("a"),a);
  cache.set("c",c,35);
  assert.equal(cache.get("b"),undefined);assert.equal(cache.get("a"),a);assert.equal(cache.get("c"),c);
  cache.set("d",{},10);cache.set("e",{},10);
  assert.equal(cache.get("a"),undefined);assert.equal(cache.stats().entries,3);assert.ok(cache.stats().bytes<=100);
  cache.set("oversize",a,101);assert.equal(cache.get("oversize"),undefined);
});
test("clear and eviction leave external geometry references unmodified",()=>{
  const cache=new GeometryCache(30,1),live={positions:new Float32Array([1,2,3]),dispose(){throw Error("do not dispose")} };
  cache.set("live",live,12);cache.set("next",{},18);
  assert.equal(cache.get("live"),undefined);assert.deepEqual([...live.positions],[1,2,3]);
  assert.deepEqual(cache.clear(),{entries:1,bytes:18});assert.deepEqual(cache.stats(),{entries:0,bytes:0});
});
test("source buffer accounting does not count shared interleaved arrays twice",()=>{
  const shared=new Float32Array(9),uv=new Float32Array(6),index=new Uint16Array(3);
  const size=geometryByteSize({attributes:{position:{data:{array:shared}},normal:{data:{array:shared}},uv:{array:uv}},index:{array:index}});
  assert.equal(size,shared.byteLength+uv.byteLength+index.byteLength);
});
