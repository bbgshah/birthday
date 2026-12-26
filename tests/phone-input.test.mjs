import test from "node:test";
import assert from "node:assert/strict";
import {normalizePhoneInput,DEFAULT_PHONE_INPUT,phoneInput} from "../src/phone-input.ts";
test("phone preferences are bounded and safe when storage is unavailable",()=>{
  assert.deepEqual(phoneInput(),DEFAULT_PHONE_INPUT);
  assert.deepEqual(normalizePhoneInput({shortcut:"KeyP",fontScale:"1.5",tapFeedback:1}),DEFAULT_PHONE_INPUT);
  assert.deepEqual(normalizePhoneInput({shortcut:"KeyO",fontScale:9,tapFeedback:true,largeTargets:true}),{shortcut:"KeyO",fontScale:1.35,tapFeedback:true,largeTargets:true,locationIndicator:false,locationArrivalOnly:false,edgeSwipe:"either",hideScreen:false,haptics:"subtle"});
  assert.deepEqual(normalizePhoneInput({shortcut:"KeyW",fontScale:0}),DEFAULT_PHONE_INPUT);
});

test("pocket gestures reject pre-pair look drift, third touch, cancel and modified shortcut",async()=>{
  const {pocketControls}=await import("../src/rooms/pocket.ts");
  const stage=new EventTarget(),win=new EventTarget(),oldWin=globalThis.window;
  const oldStorage=Object.getOwnPropertyDescriptor(globalThis,"localStorage");
  globalThis.window=win;
  Object.defineProperty(globalThis,"localStorage",{value:{getItem:()=>JSON.stringify({shortcut:"KeyO"})},configurable:true});
  let opened=0,at=0;
  const dispatch=(target,type,data)=>{
    const e=Object.assign(new Event(type),data);
    Object.defineProperty(e,"timeStamp",{value:at+=10});target.dispatchEvent(e);
  };
  const touch=(type,id,x,y)=>dispatch(type==="pointerdown"?stage:win,type,{pointerType:"touch",pointerId:id,clientX:x,clientY:y,isPrimary:id===1});
  try{
    pocketControls(stage,()=>true,()=>{},()=>opened++);
    touch("pointerdown",1,20,220);touch("pointermove",1,100,200);
    touch("pointerdown",2,40,220);touch("pointermove",1,20,130);touch("pointermove",2,40,130);
    assert.equal(opened,0);
    touch("pointerdown",1,20,220);touch("pointerdown",2,40,220);touch("pointerdown",3,60,220);
    touch("pointermove",1,20,130);touch("pointermove",2,40,130);touch("pointermove",3,60,130);
    assert.equal(opened,0);
    touch("pointerdown",1,20,220);touch("pointerdown",2,40,220);touch("pointercancel",1,20,210);touch("pointermove",2,40,130);
    assert.equal(opened,0);
    dispatch(win,"keydown",{code:"KeyP"});dispatch(win,"keydown",{code:"KeyO",shiftKey:true});dispatch(win,"keydown",{code:"KeyO",isComposing:true});
    assert.equal(opened,0);
    dispatch(win,"keydown",{code:"KeyO"});assert.equal(opened,1);
  }finally{
    globalThis.window=oldWin;
    if(oldStorage)Object.defineProperty(globalThis,"localStorage",oldStorage);else delete globalThis.localStorage;
  }
});
