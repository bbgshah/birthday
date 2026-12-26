import test from "node:test";
import assert from "node:assert/strict";
import {drawPhoneSnapshot,drawLockedSnapshot,PRIVATE_PHONE_ELEMENTS,SNAPSHOT_WIDTH,SNAPSHOT_HEIGHT} from "../src/phone-snapshot.ts";
const mockContext=()=>{const words=[];return {words,createLinearGradient:()=>({addColorStop(){}}),fillRect(){},beginPath(){},roundRect(){},fill(){},fillText(value){words.push(value);}};};
function screen(mode){
 return {classList:{contains:(name)=>name===mode||name==="os"},visibleApp:"Private app name",querySelector:(selector)=>selector==="#phtime"?{textContent:"08:42"}:null};
}
test("PIN state uses a redacted lock image, not the active app or passcode feedback",()=>{
 const ctx=mockContext();drawPhoneSnapshot(screen("pc"),ctx);
 assert.deepEqual(ctx.words,["08:42","Locked"]);
});
test("the canvas placeholder retains the safe app label on an unlocked screen",()=>{
 const ctx=mockContext();drawLockedSnapshot(screen("os"),ctx);
 assert.deepEqual(ctx.words,["08:42","Private app name"]);
 assert.equal(SNAPSHOT_WIDTH,144);assert.equal(SNAPSHOT_HEIGHT,310);
 for(const selector of ["#phpc",".pk",".pcd","#pho-toast","#phisl .mt","#pho-sw .swcd",".pw.hid","iframe","video","input","[contenteditable]","[data-no-share]"])
  assert.ok(PRIVATE_PHONE_ELEMENTS.split(",").includes(selector));
});
test("a private app always emits generic placeholder, never visible app name",()=>{
 const ctx=mockContext();drawPhoneSnapshot({...screen("os"),visiblePrivateApp:true},ctx);
 assert.deepEqual(ctx.words,["08:42","Private app"]);
});
