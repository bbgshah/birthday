import test from "node:test";
import assert from "node:assert/strict";
import {planPatchSnapshot,cableMode} from "../src/rooms/auditorium/studio/patching.ts";
const p=(key,dir,conn,sig,ch=1)=>({key,def:{dir,conn,sig,ch}});
const map=new Map([
 p("amp.a","out","spk","speaker"),p("amp.b","out","spk","speaker"),p("amp.in","in","spk","speaker"),
 p("speaker.one","in","spk","speaker"),p("speaker.two","in","spk","speaker"),
 p("source.line","out","xlr","line"),p("mic.line","in","combo","mic"),p("wrong.line","in","xlr","digital"),
 p("source.bank","out","pcm","digital",14),p("receiver.bank","in","pcm","digital",14),p("receiver.narrow","in","pcm","digital",8),
].map(port=>[port.key,port]));
test("A snapshot may intentionally fan out, omit every route, or connect a compatible plug with wrong signal type",()=>{
 const routes=["amp.a>speaker.one","amp.a>speaker.two","source.line>mic.line","source.line>wrong.line","source.bank>receiver.bank"];
 const next=planPatchSnapshot(routes,map);
 assert.deepEqual([...next.keys()],routes);
 assert.equal(cableMode(next.get("source.line>mic.line")[0].def.sig,next.get("source.line>mic.line")[1].def.sig),"level");
 assert.equal(cableMode(next.get("source.line>wrong.line")[0].def.sig,next.get("source.line>wrong.line")[1].def.sig),"none");
 assert.equal(planPatchSnapshot([],map).size,0);
});
test("Malformed full patch lists are rejected before any graph mutation",()=>{
 const good="amp.a>speaker.one";
 for(const list of [
  [good,"amp.b>speaker.one"],[good,good],[good,"amp.b>speaker.two.extra"],
  [good,"speaker.two>amp.b"],[good,"amp.a>amp.in"],[good,"source.line>speaker.two"],
  [good,"source.bank>receiver.narrow"],[good,"source.bank>receiver.bank>amp.in"],
  [good,null],[good,"unknown.out>speaker.two"],
 ])assert.equal(planPatchSnapshot(list,map),undefined,JSON.stringify(list));
 assert.equal(planPatchSnapshot([good],map).size,1);
});
