import test from "node:test";
import assert from "node:assert/strict";
import {mountRoomCanvas,ensureRoomCanvas,replaceRoomCanvasSlot} from "../src/rooms/canvas-mount.ts";
function fixture(){
 const stage={children:[],querySelector(){return this.children.find(c=>c.id==="gl")??null;},
  prepend(c){c.parentNode=this;this.children.unshift(c);}};
 function canvas(id="gl"){return {id,parentNode:null,replaceWith(next){const p=this.parentNode;if(!p)return;const i=p.children.indexOf(this);p.children[i]=next;next.parentNode=p;this.parentNode=null;}};}
 return {stage,canvas};
}
test("replacement canvas keeps stage identity and layer order",()=>{
 const {stage,canvas}=fixture(),old=canvas(),next=canvas(""),overlay=canvas("tv");
 stage.prepend(overlay);stage.prepend(old);mountRoomCanvas(stage,old,next);
 assert.deepEqual(stage.children,[next,overlay]);assert.equal(next.id,"gl");
});
test("a renderer that already detached its canvas cannot leave the stage canvasless",()=>{
 const {stage,canvas}=fixture(),old=canvas(),next=canvas(""),overlay=canvas("tv");
 stage.prepend(overlay);mountRoomCanvas(stage,old,next);
 assert.deepEqual(stage.children,[next,overlay]);
 const newer=canvas("");mountRoomCanvas(stage,old,newer);assert.deepEqual(stage.children,[newer,overlay]);
 mountRoomCanvas(stage,newer,newer);assert.deepEqual(stage.children,[newer,overlay]);
});


test("failed initialization creates a fresh context-free canvas on retry without changing layers",()=>{
 const {stage,canvas}=fixture(),old=canvas(),overlay=canvas("tv");
 stage.prepend(overlay);stage.prepend(old);
 const next=replaceRoomCanvasSlot(stage,()=>canvas(""));
 assert.notEqual(old,next);
 assert.deepEqual(stage.children,[next,overlay]);assert.equal(next.id,"gl");
 assert.equal(ensureRoomCanvas(stage,()=>{throw Error("duplicate canvas allocation")}),next);
});
test("recovery restores a detached slot while the renderer is opening",()=>{
 const {stage,canvas}=fixture(),old=canvas(),overlay=canvas("tv");
 stage.prepend(overlay);
 const placeholder=ensureRoomCanvas(stage,()=>canvas(""));
 assert.deepEqual(stage.children,[placeholder,overlay]);
 const next=canvas("");
 mountRoomCanvas(stage,old,next);
 assert.deepEqual(stage.children,[next,overlay]);assert.equal(next.id,"gl");
});
