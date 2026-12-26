import assert from "node:assert/strict";
import test from "node:test";
import {GLASS_RAIN,glassRainField,glassRainWeight,rainGlassUV} from "../src/rooms/mansion/glass-rain-model.ts";

test("glass droplet normal field is deterministic, sparse and bounded",()=>{
  const size=512,p=glassRainField(size);
  assert.deepEqual(p,glassRainField(size));
  let covered=0,bent=0,maxCoverage=0;
  for(let i=0;i<p.length;i+=4){
    if(p[i+3]>10)covered++;
    if(Math.abs(p[i]-128)>12||Math.abs(p[i+1]-128)>12)bent++;
    maxCoverage=Math.max(maxCoverage,p[i+3]);
    assert.ok(p[i+2]>=128);
  }
  const fraction=covered/(size*size);
  assert.ok(fraction>.015&&fraction<.18,`coverage ${fraction}`);
  assert.ok(bent>500);
  assert.ok(maxCoverage>220);
});
test("pane UVs retain identical metric scale with independent stable phase",()=>{
  for(const [w,h] of [[1,2],[2.3,3.7],[.5,6.8]]){
    const a=rainGlassUV(0,0,w,h,23),b=rainGlassUV(1,1,w,h,23);
    assert.ok(Math.abs((b[0]-a[0])*GLASS_RAIN.tile-w)<1e-12);
    assert.ok(Math.abs((b[1]-a[1])*GLASS_RAIN.tile-h)<1e-12);
    assert.notDeepEqual(a,rainGlassUV(0,0,w,h,24));
  }
});
test("rain glazing weighting is bounded, smooth and has exact dry fallback",()=>{
  assert.equal(glassRainWeight(0),0);
  assert.equal(glassRainWeight(GLASS_RAIN.start),0);
  assert.equal(glassRainWeight(GLASS_RAIN.full),1);
  assert.equal(glassRainWeight(4),1);
  for(let i=0;i<100;i++)assert.ok(glassRainWeight(i/100)<=glassRainWeight((i+1)/100));
});
