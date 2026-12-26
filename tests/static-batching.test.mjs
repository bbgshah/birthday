import test from "node:test";
import assert from "node:assert/strict";
import { MeshStandardMaterial, MeshPhysicalMaterial, Texture } from "three";
import { staticMaterialKey } from "../src/rooms/static-material-key.ts";

test("only visually interchangeable plain materials are deduplicated", () => {
  const a=new MeshStandardMaterial({color:0xd1bfa6,roughness:.7});
  const b=a.clone();
  assert.ok(staticMaterialKey(a));
  assert.equal(staticMaterialKey(a),staticMaterialKey(b));
  b.depthWrite=false;
  assert.notEqual(staticMaterialKey(a),staticMaterialKey(b));
  b.depthWrite=true;
  b.toneMapped=false;
  assert.notEqual(staticMaterialKey(a),staticMaterialKey(b));
  const physical=new MeshPhysicalMaterial({color:0xd1bfa6,clearcoat:.65});
  assert.equal(staticMaterialKey(physical),undefined);
  b.toneMapped=true;b.bumpMap=new Texture();
  assert.equal(staticMaterialKey(b),undefined);
  b.bumpMap=null;b.userData={fabric:1};
  assert.equal(staticMaterialKey(b),undefined);
  b.userData={};b.transparent=true;
  assert.equal(staticMaterialKey(b),undefined);
});
