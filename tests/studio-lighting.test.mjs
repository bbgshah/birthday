import test from "node:test";
import assert from "node:assert/strict";
import {Euler,Vector3} from "three";
import {CONTROL_ROOMS} from "../src/rooms/auditorium/layout.ts";
import {studioLightPlan,studioBouncePlan,fixtureAim,STUDIO_CEILING_Y,STUDIO_RACK_FRONT,STUDIO_RACK_X} from "../src/rooms/auditorium/studio/light-layout.ts";
import {fixtureFalloff} from "../src/rooms/mansion/fixture-energy.ts";
import {generatePowderCoatMaps,powderCoatSize} from "../src/rooms/auditorium/surface-detail.ts";

const room=CONTROL_ROOMS[0],width=room.x2-room.x1,depth=room.z2-room.z1;
const plan=studioLightPlan(width,depth),bounce=studioBouncePlan(width);
const vec=p=>new Vector3(p.x,p.y,p.z);
function energy(f,p){
  const offset=vec(p).sub(vec(f.position)),distance=offset.length();
  let cone=1;
  if(f.target){
    const aim=vec(f.target).sub(vec(f.position)).normalize();
    const outer=Math.cos(f.angle),inner=Math.cos(f.angle*(1-f.penumbra));
    cone=Math.min(1,Math.max(0,(offset.normalize().dot(aim)-outer)/(inner-outer)));
  }
  return f.intensity*fixtureFalloff(distance,f.range)*cone*cone*(3-2*cone)*1.12;
}
const sample=(c,x,y,z)=>[...plan,...bounce].filter(f=>f.circuit===c).reduce((sum,f)=>sum+energy(f,{x,y,z}),0);

test("six ceiling pools and six task apertures are physically aligned to two independent baked circuits",()=>{
 assert.equal(plan.length,12);
 assert.equal(plan.filter(f=>f.circuit==="studioCeiling").length,6);
 assert.equal(plan.filter(f=>f.circuit==="studioStrip").length,6);
 assert.equal(plan.filter(f=>f.kind==="rack").length,4);
 assert.equal(plan.filter(f=>f.kind==="console").length,2);
 assert.deepEqual(plan.filter(f=>f.kind==="rack").map(f=>f.position.x),STUDIO_RACK_X);
 assert.ok(plan.filter(f=>f.kind==="rack").every(f=>Math.abs(f.target.z-(STUDIO_RACK_FRONT+.035))<1e-8));
 assert.equal(bounce.length,2);
 assert.ok(bounce.every(f=>f.circuit==="studioCeiling"&&f.intensity<3));
 for(const f of plan){
  const {position:p,target:t}=f;
  assert.ok(p.y<STUDIO_CEILING_Y&&p.y>2.8&&t.y<p.y);
  assert.ok(Math.abs(p.x)<width/2&&Math.abs(p.z)<depth/2);
  assert.ok(Math.abs(t.x)<width/2&&Math.abs(t.z)<depth/2);
  const {yaw,pitch}=fixtureAim(f);
  const actual=new Vector3(0,-1,0).applyEuler(new Euler(pitch,yaw,0,"YXZ"));
  const expected=vec(t).sub(vec(p)).normalize();
  assert.ok(actual.dot(expected)>1-1e-8,"The aperture and baked spotlight point in the same direction.");
  assert.ok(f.range>vec(t).distanceTo(vec(p)));
 }
});

test("room circuit covers aisles and corners, while task circuit concentrates energy on the console and rack fronts",()=>{
 assert.ok(sample("studioCeiling",0,.6,0)>2);
 assert.ok(sample("studioCeiling",1.3,1.6,0)>1);
 assert.ok(sample("studioCeiling",-3.3,1.6,-2.5)>.1);
 assert.ok(sample("studioStrip",-1.9,.94,0)>1.25);
 for(const x of STUDIO_RACK_X)assert.ok(sample("studioStrip",x,1.5,STUDIO_RACK_FRONT+.035)>2.5);
 assert.ok(sample("studioStrip",0,.6,0)<.1);
});
test("compact powder coat maps are deterministic and nearly neutral, with correlated fine relief and roughness",()=>{
 assert.equal(powderCoatSize(true),64);assert.equal(powderCoatSize(false),128);
 for(const size of [64,128]){
  const a=generatePowderCoatMaps(size),b=generatePowderCoatMaps(size);
  assert.deepEqual(a,b);assert.equal(a.pixels.length,size*size*4);assert.equal(a.linear.length,size*size*4);
  let min=255,max=0,lo=255,hi=0;
  for(let i=0;i<a.pixels.length;i+=4){
   assert.equal(a.pixels[i],a.pixels[i+1]);assert.equal(a.pixels[i],a.pixels[i+2]);assert.equal(a.pixels[i+3],255);
   assert.equal(a.linear[i+3],255);
   min=Math.min(min,a.pixels[i]);max=Math.max(max,a.pixels[i]);
   lo=Math.min(lo,a.linear[i]);hi=Math.max(hi,a.linear[i]);
  }
  assert.ok(max-min<20&&max-min>2);assert.ok(hi-lo>20&&hi-lo<90);
 }
});
