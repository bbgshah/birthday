import test from "node:test";
import assert from "node:assert/strict";
import {gunzipSync} from "node:zlib";
import {readFileSync} from "node:fs";
import {parseLightProbeData} from "../src/rooms/mansion/probe-format.ts";
import {LIGHT_LAYERS} from "../src/rooms/mansion/light-fixtures.ts";
const raw=gunzipSync(readFileSync(new URL("../src/assets/mansion-lighting.bin",import.meta.url)));
const exact=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
test("runtime parser validates every shipped volume before accepting texture bytes",()=>{
 const {volumes,galleryOffset}=parseLightProbeData(exact(raw));
 assert.deepEqual(volumes.map(v=>v.layout.layer),[...LIGHT_LAYERS]);
 assert.ok(galleryOffset<raw.length);
 for(const [i,v] of volumes.entries())if(i)assert.equal(v.offset,volumes[i-1].offset+volumes[i-1].layout.bytes);
});
function alter(fn){
 const n=raw.readUInt32LE(0),layouts=JSON.parse(raw.subarray(4,4+n).toString());
 fn(layouts);const header=Buffer.from(JSON.stringify(layouts)),length=Buffer.alloc(4);length.writeUInt32LE(header.length);
 return exact(Buffer.concat([length,header,raw.subarray(4+n)]));
}
test("runtime rejects duplicate, truncated, nonnumeric or excessive probe volume",()=>{
 assert.throws(()=>parseLightProbeData(alter(l=>l[1].layer=l[0].layer)));
 assert.throws(()=>parseLightProbeData(alter(l=>l[0].size[0]=4096)));
 assert.throws(()=>parseLightProbeData(alter(l=>l[0].origin[0]="NaN")));
 assert.throws(()=>parseLightProbeData(alter(l=>l[0].step=0)));
 assert.throws(()=>parseLightProbeData(alter(l=>l.pop())));
 assert.throws(()=>parseLightProbeData(exact(raw.subarray(0,100))));
});
