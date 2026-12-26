import test from "node:test";
import assert from "node:assert/strict";
import {compareReceipt} from "../scripts/bake-receipt.mjs";
const a={version:1,inputs:[{path:"fixture.ts",bytes:1,sha256:"a"}],outputs:[{path:"probes.bin",bytes:4,sha256:"b"}]};
test("bake receipt detects same-length source changes and asset corruption",()=>{
 assert.deepEqual(compareReceipt(a,structuredClone(a)),[]);
 const b=structuredClone(a);b.inputs[0].sha256="c";b.outputs[0].sha256="d";
 assert.deepEqual(compareReceipt(a,b),["inputs: fixture.ts","outputs: probes.bin"]);
});
test("bake receipt rejects removed or newly added inputs and different schemas",()=>{
 const b=structuredClone(a);b.inputs=[{path:"new.ts",bytes:1,sha256:"x"}];
 assert.deepEqual(compareReceipt(a,b),["inputs: new.ts","inputs: removed fixture.ts"]);
 assert.deepEqual(compareReceipt(a,{...b,version:2}),["receipt version"]);
});
