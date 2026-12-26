import test from "node:test";
import assert from "node:assert/strict";
import {finishMapSizes,generateWoodMaps,generateLinenMaps} from "../src/rooms/auditorium/surface-detail.ts";

const stats = (values) => {
  const avg=values.reduce((a,b)=>a+b,0)/values.length;
  const variance=values.reduce((a,b)=>a+(b-avg)**2,0)/values.length;
  return {avg,variance};
};
const channel=(pixels,n)=>Array.from(pixels).filter((_,i)=>i%4===n);
function correlation(a,b) {
  const x=stats(a),y=stats(b);
  return a.reduce((sum,v,i)=>sum+(v-x.avg)*(b[i]-y.avg),0)/a.length/Math.sqrt(x.variance*y.variance);
}
test("wood and linen provide deterministic, opaque sRGB and matching linear maps",()=>{
  for(const create of [generateWoodMaps,generateLinenMaps]){
    const size=128,a=create(size),b=create(size),c=create(size,321);
    assert.deepEqual(a,b);
    assert.notDeepEqual(a.pixels,c.pixels);
    assert.equal(a.pixels.length,size*size*4);
    assert.equal(a.linear.length,a.pixels.length);
    assert.ok(channel(a.pixels,3).every(v=>v===255));
    assert.ok(channel(a.linear,2).every(v=>v===128));
    assert.ok(channel(a.linear,3).every(v=>v===255));
    const color=channel(a.pixels,0),height=channel(a.linear,0),rough=channel(a.linear,1);
    assert.ok(stats(color).avg>=208 && stats(color).avg<=235);
    assert.ok(stats(color).variance>10 && stats(height).variance>8 && stats(rough).variance>1);
    assert.ok(correlation(color,height)>.35,"dark fibers and gaps correspond to depressed relief");
    assert.ok(correlation(height,rough)<-.25,"low pores and gaps are rougher");
  }
});
test("both finish fields wrap without an exceptional edge discontinuity",()=>{
  for(const make of [generateWoodMaps,generateLinenMaps]){
    const s=256,m=make(s).pixels;
    const delta=(a,b)=>Math.abs(m[4*a]-m[4*b]);
    let seamX=0,seamY=0,normalX=0,normalY=0;
    for(let i=0;i<s;i++){
      seamX+=delta(i*s,i*s+s-1);
      seamY+=delta(i,(s-1)*s+i);
      for(let j=1;j<s;j++){
        normalX+=delta(i*s+j,i*s+j-1);
        normalY+=delta(j*s+i,(j-1)*s+i);
      }
    }
    assert.ok(seamX/s<normalX/s/(s-1)*2.3+1);
    assert.ok(seamY/s<normalY/s/(s-1)*2.3+1);
  }
});
test("mobile finish maps use a quarter of the desktop texels",()=>{
  const d=finishMapSizes(false),m=finishMapSizes(true);
  for(const key of ["wood","linen"])assert.equal(m[key]*2,d[key]);
  assert.throws(()=>generateWoodMaps(7),/size/);
});
