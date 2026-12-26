import test from "node:test";
import assert from "node:assert/strict";
import {generateGroundMaps,groundMapSize,lawnDetailAllowed,lawnCell,lawnMacroTint} from "../src/rooms/mansion/ground-surface.ts";
const bounds={x1:-21,x2:57,z1:-38,z2:42},core={x1:4,x2:32,z1:-10,z2:20};
test("ground maps deterministically correlate relief with grass and stone color",()=>{
  for(const kind of ["turf","aggregate"]){
    const s=96,a=generateGroundMaps(s,kind),b=generateGroundMaps(s,kind),c=generateGroundMaps(s,kind,823);
    assert.deepEqual(a,b);
    assert.notDeepEqual(a.pixels,c.pixels);
    assert.equal(a.pixels.length,s*s*4);
    let total=0,h=0,hh=0,corr=0;
    for(let i=0;i<a.pixels.length;i+=4){assert.equal(a.pixels[i+3],255);assert.equal(a.linear[i+3],255);total+=a.pixels[i];h+=a.linear[i];hh+=a.linear[i]**2;corr+=a.pixels[i]*a.linear[i];}
    assert.ok(hh/(s*s)-(h/(s*s))**2>10);
    assert.ok(corr/(s*s)-(total/(s*s))*(h/(s*s))>5);
  }
  assert.equal(groundMapSize(false),2*groundMapSize(true));
});
test("microgeometry never overlaps interiors, annex, stairs, fountain or hard paths",()=>{
  for(const p of [[18,1],[-3.5,5.5],[2.75,5.5],[18,30],[18,40],[18,21],[14,-15],[18,-28],[25.2,-15.8],[33.4,5.5],[-21,0],[43.5,-17],[43.5,-7],[-10,-15],[-14,-19],[8.5,-29.6]])assert.equal(lawnDetailAllowed(...p,bounds,core),false,String(p));
  for(const p of [[-12,5],[2.5,2],[34.5,14],[-10,-31],[0,25]])assert.equal(lawnDetailAllowed(...p,bounds,core),true,String(p));
  assert.ok(lawnMacroTint(-12,5)>.6 && lawnMacroTint(-12,5)<1.1);
  const a=lawnCell(-4,7,14);assert.deepEqual(a,lawnCell(-4,7,14));assert.notDeepEqual(a,lawnCell(-4,7,15));
  assert.ok(a.x>=-8&&a.x<-6&&a.z>=14&&a.z<16);
});
