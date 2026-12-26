import test from "node:test";
import assert from "node:assert/strict";
import {windowSnapAt,windowSnapRect} from "../src/desktop-window-layout.ts";
test("window snap stays inactive on a narrow phone and away from desktop edges",()=>{
  assert.equal(windowSnapAt(0,120,390,820),null);
  assert.equal(windowSnapAt(400,300,800,600),null);
  assert.equal(windowSnapAt(12,220,800,600),"left");
  assert.equal(windowSnapAt(780,220,800,600),"right");
  assert.equal(windowSnapAt(12,15,800,600),"max");
  assert.equal(windowSnapAt(Infinity,0,800,600),null);
});
test("odd-width left and right snap rectangles meet without gap and reflow on resize",()=>{
  const size={width:801,height:601};
  const a=windowSnapRect("left",size),b=windowSnapRect("right",size);
  assert.equal(a.width,b.left);assert.equal(b.left+b.width,size.width);assert.equal(b.height,size.height);
  assert.deepEqual(windowSnapRect("max",{width:640,height:400}),{left:0,top:0,width:640,height:400});
});
