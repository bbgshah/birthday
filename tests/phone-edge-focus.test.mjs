import test from "node:test";import assert from "node:assert/strict";
import {phoneEdgeStart,phoneEdgeMotion} from "../src/phone-edge-gesture.ts";
import {phoneTabTarget} from "../src/phone-focus.ts";
import {privatePhoneApp,privatePhoneScreen,sharedMediaStatusVisible} from "../src/phone-privacy.ts";
import {normalizePhoneInput} from "../src/phone-input.ts";
const rect={left:10,right:400,top:5,bottom:850};
test("one-hand gesture reserves only narrow lower side bands, not the system or central movement areas",()=>{
 assert(phoneEdgeStart({x:27,y:790},rect,"either"));
 assert(phoneEdgeStart({x:390,y:790},rect,"right"));
 assert.equal(phoneEdgeStart({x:27,y:790},rect,"right"),false);
 assert.equal(phoneEdgeStart({x:390,y:790},rect,"off"),false);
 assert.equal(phoneEdgeStart({x:200,y:790},rect,"either"),false);
 assert.equal(phoneEdgeStart({x:390,y:840},rect,"either"),false);
 assert.equal(phoneEdgeStart({x:390,y:710},rect,"either"),false);
 assert.equal(normalizePhoneInput({edgeSwipe:"left"}).edgeSwipe,"left");
 assert.equal(normalizePhoneInput({edgeSwipe:"invalid"}).edgeSwipe,"either");
 assert.equal(normalizePhoneInput({hideScreen:1}).hideScreen,false);assert.equal(normalizePhoneInput({hideScreen:true}).hideScreen,true);
});
test("edge swipe requires decisive vertical lift and rejects horizontal, late or downward movement",()=>{
 const p={x:25,y:790};
 assert.equal(phoneEdgeMotion(p,{x:27,y:755},50),"pending");
 assert.equal(phoneEdgeMotion(p,{x:27,y:710},200),"open");
 assert.equal(phoneEdgeMotion(p,{x:60,y:710},200),"cancel");
 assert.equal(phoneEdgeMotion(p,{x:25,y:810},200),"cancel");
 assert.equal(phoneEdgeMotion(p,{x:25,y:710},701),"cancel");
});
test("phone focus wraps only at ends and enters from outside without intercepting inner tab order",()=>{
 const nodes=["a","b","c"];
 assert.equal(phoneTabTarget(nodes,"b",false),undefined);assert.equal(phoneTabTarget(nodes,"b",true),undefined);
 assert.equal(phoneTabTarget(nodes,"c",false),"a");assert.equal(phoneTabTarget(nodes,"a",true),"c");
 assert.equal(phoneTabTarget(nodes,"outside",false),"a");assert.equal(phoneTabTarget(nodes,undefined,true),"c");
 assert.equal(phoneTabTarget([],"a",false),undefined);
});
test("privacy prevents sensitive apps from mirroring while leaving shared media controls public",()=>{
 for(const id of ["phone","messages","camera","photos","safari","maps","settings"])assert.equal(privatePhoneApp(id),true);
 for(const id of ["home","house-map","youtube","music","radio","instructions","timer",null])assert.equal(privatePhoneApp(id),false);
});
test("edge gesture consumes one touch, toggles once, resets on rotate/cancel and never opens for central drag",async()=>{
 const {pocketControls}=await import("../src/rooms/pocket.ts");
 const oldWin=globalThis.window,stage=new EventTarget(),win=new EventTarget(),prior=Object.getOwnPropertyDescriptor(globalThis,"localStorage");
 stage.getBoundingClientRect=()=>rect;globalThis.window=win;
 let mode="either",hideScreen=false,opened=0,canceled=0,at=0;
 Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{getItem:()=>JSON.stringify({edgeSwipe:mode,hideScreen})}});
 const fire=(target,type,data)=>{const e=Object.assign(new Event(type),data);Object.defineProperty(e,"timeStamp",{value:at+=20});target.dispatchEvent(e);};
 const touch=(type,id,x,y,primary=true)=>fire(type==="pointerdown"?stage:win,type,{pointerType:"touch",pointerId:id,clientX:x,clientY:y,isPrimary:primary});
 try{
  pocketControls(stage,()=>true,()=>canceled++,()=>opened++);
  touch("pointerdown",1,25,790);touch("pointermove",1,26,710);touch("pointermove",1,26,690);assert.equal(opened,1);assert(canceled>=1);
  touch("pointerdown",2,200,790);touch("pointermove",2,200,700);assert.equal(opened,1);
  touch("pointerdown",3,25,790);win.dispatchEvent(new Event("resize"));touch("pointermove",3,25,690);assert.equal(opened,1);
  touch("pointerdown",4,25,790);touch("pointercancel",4,25,755);touch("pointermove",4,25,690);assert.equal(opened,1);
  mode="off";touch("pointerdown",5,25,790);touch("pointermove",5,25,690);assert.equal(opened,1);
  assert.equal(privatePhoneScreen({}),false);hideScreen=true;assert.equal(privatePhoneScreen({}),true);
  assert.equal(sharedMediaStatusVisible("Public title"),false);win.Cinema={drive:()=>({id:"media",title:"Public title"}),transmitting:()=>false};assert.equal(sharedMediaStatusVisible("Public title"),false);win.Cinema.transmitting=()=>true;assert.equal(sharedMediaStatusVisible("Public title"),true);assert.equal(sharedMediaStatusVisible("Opening private-file.mov…"),false);
 }finally{globalThis.window=oldWin;if(prior)Object.defineProperty(globalThis,"localStorage",prior);else delete globalThis.localStorage;}
});
