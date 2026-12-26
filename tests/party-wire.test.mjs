import test from "node:test";
import assert from "node:assert/strict";
import {validPartyPacket,validUiPacket,sendPartyPacket,validSharedState} from "../src/party-wire.ts";
import {validPhoneFrame} from "../src/phone-frame.ts";
import {applySharedBatch} from "../src/party-state.ts";
import {replay} from "../src/ui-sync.ts";

const guest="guest-a",other="guest-b",movie={id:"movie_1",title:"Test"};
// Construct a minimal header for parser tests; browser JPEG rendering is
// tested with a real canvas rather than treating this as an encoded image.
function jpegHeader(width=144,height=310,marker=0xc0){
  const bytes=[0xff,0xd8,0xff,marker,0,11,8,height>>8,height&255,width>>8,width&255,1,1,0x11,0,
    0xff,0xda,0,8,1,1,0,0,63,0,0,0xff,0xd9];
  return "data:image/jpeg;base64,"+Buffer.from(bytes).toString("base64");
}
const pose={id:guest,n:"Guest",x:1,y:2,z:3,ry:1,phone:false,seated:false,activity:""};
test("healthy party packets and existing shared interactions remain compatible",()=>{
  for(const msg of [
    {k:"hello",id:guest,name:"Guest"},
    {k:"chat",id:guest,text:"Hi"},
    {k:"pose",p:pose},
    {k:"phone",id:guest,frame:jpegHeader()},
    {k:"state",key:"housePower",v:{conservatory:false}},
    {k:"state",key:"studio",v:{s:{gain:1},c:["a>b"]}},
    {k:"action",key:"serve",value:0},
    {k:"ui",root:"pc",tag:"BUTTON",type:"click",path:[0,1]},
    {k:"yid",key:"tv",id:"abcdefghijk"},
    {k:"yid",key:"tv",id:""},
    {k:"yt",key:"tv",s:{id:"abcdefghijk",paused:false,t:1}},
    {k:"cine",s:{drive:null,waiting:null,paused:false,t:0,at:123}},
    {k:"buffer",id:movie.id,round:2,percent:100},
    {k:"transport",command:"seek",id:movie.id,value:3},
    {k:"transport",command:"select",value:movie}
  ]) assert.equal(validPartyPacket(msg,true,guest),true,JSON.stringify(msg));
  assert.equal(validPartyPacket({k:"cine",s:{drive:movie,paused:true,t:20,round:2,waiting:true}},false,"host"),true);
  assert.equal(validPartyPacket({k:"hello",id:other,name:"Other"},false,"host"),true);
  assert.equal(validPartyPacket({k:"bye",id:other},false,"host"),true);
});
test("a peer cannot impersonate players, evict a roster entry, or inject malformed commands",()=>{
  for(const msg of [
    null,[],{}, {k:"unknown"}, {k:"bye",id:other}, {k:"bye",id:guest},
    {k:"hello",id:other,name:"Other"},
    {k:"pose",p:{...pose,id:other}}, {k:"pose",p:{...pose,x:NaN}}, {k:"pose",p:null},
    {k:"chat",id:other,text:"Hi"}, {k:"chat",id:guest,text:[]},
    {k:"phone",id:other,frame:"data:image/jpeg;base64,a"}, {k:"phone",id:guest,frame:"data:text/html,a"},
    {k:"state",key:"housePower",v:[]}, {k:"state",key:null,v:{}},
    {k:"action",key:"serve",value:Infinity},
    {k:"ui",root:"pc",type:"click",path:null,tag:"BUTTON"},
    {k:"ui",root:"phone",type:"click",path:[],tag:"BUTTON"},
    {k:"yid",key:"tv",id:"https://example.com"}, {k:"yt",key:"tv",s:null},
    {k:"cine",s:{paused:false,t:NaN}}, {k:"cine",s:{paused:false,t:9,drive:{id:"bad id"}}},
    {k:"buffer",id:movie.id,round:2,percent:101},
    {k:"transport",command:"seek",id:movie.id,value:"8"},
  ]) assert.equal(validPartyPacket(msg,true,guest),false,JSON.stringify(msg));
  assert.equal(validPartyPacket({k:"transport",command:"toggle",id:movie.id},false,"host"),false);
});
test("malformed screen replay is rejected even without a live DOM",()=>{
  for(const path of [null,{},[-1],[Infinity],["0"],Array(65).fill(0)]) {
    const m={k:"ui",root:"pc",path,tag:"DIV",type:"click"};
    assert.equal(validUiPacket(m),false);
    assert.doesNotThrow(()=>replay(m));
  }
  assert.equal(validUiPacket({k:"ui",root:"pc",path:[1],tag:"INPUT",type:"bad"}),false);
  assert.equal(validUiPacket({k:"ui",root:"tv",path:[1],tag:"INPUT",type:"input",v:42}),false);
});
test("send failures are handled independently without blocking good peers",async()=>{
  const good=[],failures=[];
  const peers=[
    {open:true,send(){throw Error("closed")}},
    {open:true,send(m){good.push(m)}},
    {open:false,send(){throw Error("must not send")}},
    {open:true,send(){return Promise.reject(Error("async pack failed"))}},
    {open:true,send(m){good.push(m);return Promise.resolve()}}
  ];
  const msg={k:"state",key:"housePower",v:{master:true}};
  const accepted=peers.map((p,i)=>sendPartyPacket(p,msg,()=>failures.push(i)));
  await Promise.resolve();
  assert.deepEqual(accepted,[false,true,false,true,true]);
  assert.deepEqual(failures,[0,3]);
  assert.deepEqual(good,[msg,msg]);
});


test("phone header rejects oversized bitmap dimensions and malformed frames before image decode",()=>{
  assert.equal(validPhoneFrame(jpegHeader()),true);
  assert.equal(validPhoneFrame(jpegHeader(144,310,0xc2)),true);
  for(const invalid of [jpegHeader(65535,65535),jpegHeader(310,144),jpegHeader(144,310,0xc3),
    "data:image/jpeg;base64,abcdef","data:image/jpeg;base64,%%%%",
    jpegHeader().slice(0,-4),"data:image/jpeg;base64,"+"A".repeat(24001)]){
    assert.equal(validPhoneFrame(invalid),false);
    assert.equal(validPartyPacket({k:"phone",id:guest,frame:invalid},true,guest),false);
  }
});
test("finite but absurd pose coordinates and excessive shared state are rejected",()=>{
  for(const p of [{...pose,x:1e200},{...pose,y:513},{...pose,z:-513},{...pose,ry:1e20}])
    assert.equal(validPartyPacket({k:"pose",p},true,guest),false);
  assert.equal(validPartyPacket({k:"pose",p:{...pose,x:57,y:-40,z:-110,ry:Math.PI}},true,guest),true);
  const cyclic={};cyclic.self=cyclic;
  let deep={leaf:true};for(let i=0;i<15;i++)deep={child:deep};
  for(const bad of [cyclic,deep,{a:Array(2049).fill(1)},{num:Infinity},{num:1e50},
    {str:"a".repeat(16385)},JSON.parse('{"__proto__":{"bad":true}}'),
    {a:Array(128).fill("x".repeat(1300))}]){
    assert.equal(validSharedState(bad),false);
    assert.equal(validPartyPacket({k:"state",key:"studio",v:bad},true,guest),false);
  }
  assert.equal(validSharedState({power:true,layout:{x:12,y:-2},cables:["a>b"],slots:[null,{gain:.2}]}),true);
});
test("a failed interactive channel is discarded while healthy and deferred channels remain independent",()=>{
  const state={on:false,settings:{gain:1}},updates=[{on:true},{settings:{gain:.4}}];
  const failure=applySharedBatch({set(){throw Error("obsolete fixture")}},state,updates);
  assert.equal(failure.status,"rejected");
  assert.deepEqual(applySharedBatch({set(){return false}},state,updates),{status:"deferred"});
  let result;
  assert.deepEqual(applySharedBatch({set(v){result=v;}},state,updates),{status:"applied"});
  assert.deepEqual(result,{on:true,settings:{gain:.4}});
  assert.deepEqual(state,{on:false,settings:{gain:1}});
});
