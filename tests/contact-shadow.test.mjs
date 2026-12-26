import test from "node:test";
import assert from "node:assert/strict";
import { CONTACT_PROFILES,CONTACT_TILE,contactAtlas,contactOpacity,contactPoint } from "../src/rooms/mansion/contact-shadow-model.ts";

test("contact occlusion has a stronger compact foot lobe and no hard edge",()=>{
  assert.ok(contactOpacity("soft",0,0)<contactOpacity("base",0,0));
  assert.ok(contactOpacity("base",0,0)<contactOpacity("foot",0,0));
  for(const kind of CONTACT_PROFILES){
    let last=1;
    for(let i=0;i<=100;i++){
      const alpha=contactOpacity(kind,i/100,0);
      assert.ok(alpha>=0&&alpha<=last+1e-12);last=alpha;
    }
    assert.equal(last,0);
    assert.equal(contactOpacity(kind,-1,-1),0);
  }
  assert.ok(contactOpacity("foot",.8,.3)<contactOpacity("soft",.8,.3));
});

test("one shared silhouette atlas has transparent boundaries and neutral pixels",()=>{
  const {width,height,pixels}=contactAtlas();
  assert.equal(width,CONTACT_TILE*3);assert.equal(height,CONTACT_TILE);
  for(let i=0;i<3;i++)for(let y=0;y<height;y++){
    const at=x=>4*(y*width+i*CONTACT_TILE+x);
    for(const x of [0,1,CONTACT_TILE-2,CONTACT_TILE-1])assert.equal(pixels[at(x)+3],0);
    assert.equal(pixels[at(0)],255);
  }
});

test("furniture foot coordinates follow the same rotations as the batch frame",()=>{
  assert.deepEqual(contactPoint(5,8,0,.2,-.3),{x:5.2,z:7.7});
  const turn=contactPoint(5,8,Math.PI/2,.2,-.3);
  assert.ok(Math.abs(turn.x-4.7)<1e-9&&Math.abs(turn.z-7.8)<1e-9);
  const back=contactPoint(5,8,Math.PI,.2,-.3);
  assert.ok(Math.abs(back.x-4.8)<1e-9&&Math.abs(back.z-8.3)<1e-9);
});


test("rotated contact stamps stay horizontal and align with the furniture footprint",async()=>{
 const {Euler,Vector3}=await import("three"),{contactStampRotation,contactPoint}=await import("../src/rooms/mansion/contact-shadow-model.ts");
 for(const yaw of [0,.31,Math.PI/2,Math.PI,-Math.PI/2,2.71]){
  const rotation=new Euler(...contactStampRotation(yaw),"YXZ"),normal=new Vector3(0,0,1).applyEuler(rotation),right=new Vector3(1,0,0).applyEuler(rotation),expected=contactPoint(0,0,yaw,1,0);
  assert.ok(Math.abs(normal.y-1)<1e-10&&Math.abs(normal.x)<1e-10&&Math.abs(normal.z)<1e-10);
  assert.ok(Math.abs(right.x-expected.x)<1e-10&&Math.abs(right.z-expected.z)<1e-10);
 }
});
