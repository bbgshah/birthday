import test from "node:test";import assert from "node:assert/strict";
import {OrthographicCamera,Vector3} from "three";
import {CASTER_ENVELOPES,casterTouchesShadow,createSunCasterRevisions} from "../src/rooms/mansion/shadow-casters.ts";
import {estateShadowFocus} from "../src/rooms/mansion/shadow-focus.ts";
import {shadowRefreshGate} from "../src/rooms/mansion/shadow-refresh.ts";
const projection=(zone,x,z,angle)=>{
 const f=estateShadowFocus(zone,x,z,angle);
 const center={x:f.x,y:0,z:f.z},light={x:f.x+35*Math.cos(angle),y:8+34*Math.sin(angle),z:f.z+26};
 return {center,light,radius:f.radius};
};
test("Known distant regions never invalidate cached shadow map unless swept envelope intersects light space",()=>{
 const p=projection("arcade",-7,70,Math.PI/2),r=createSunCasterRevisions(),g=shadowRefreshGate();
 let seen=0;
 function update(now){seen=Math.max(seen,r.relevant(p));return g.shouldRefresh(true,Math.PI/2,seen,now);}
 assert.equal(update(0),true);
 assert.equal(casterTouchesShadow(CASTER_ENVELOPES.observatory,p),false);
 assert.equal(casterTouchesShadow(CASTER_ENVELOPES.greenhouse,p),false);
 for(let t=100;t<=10000;t+=100){r.moved("observatory");r.moved("greenhouse");assert.equal(update(t),false);}
 r.moved();assert.equal(update(10100),true);
 const local=projection("observatory",-3.5,-21.75,Math.PI/2);
 assert.equal(casterTouchesShadow(CASTER_ENVELOPES.observatory,local),true);
 assert.ok(r.relevant(local)>0);
});
test("Projected conservative guard contains every Three orthographic corner/range, including low sun, raised roofs and long shadows",()=>{
 let count=0,excluded=0;
 for(const [zone,x,z] of [["grounds",18,5],["grounds",47,72],["grounds",-15,-25],["arcade",0,72],["foyer",18,5],["greenhouse",9,-27],["observatory",-3,-21],["atelier",42,28],["screening",0,17]])
 for(let i=0;i<=36;i++){
  const angle=Math.PI*i/36,p=projection(zone,x,z,angle),camera=new OrthographicCamera(-p.radius,p.radius,p.radius,-p.radius,.5,150);
  camera.position.copy(p.light);camera.lookAt(new Vector3(p.center.x,p.center.y,p.center.z));camera.updateMatrixWorld();camera.updateProjectionMatrix();
  for(const bounds of Object.values(CASTER_ENVELOPES)){
   const min=[Infinity,Infinity],max=[-Infinity,-Infinity];
   for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){
    const v=new Vector3(x,y,z).project(camera);min[0]=Math.min(min[0],v.x);min[1]=Math.min(min[1],v.y);max[0]=Math.max(max[0],v.x);max[1]=Math.max(max[1],v.y);
   }
   const overlap=min[0]<=1&&max[0]>=-1&&min[1]<=1&&max[1]>=-1;
   const actual=casterTouchesShadow(bounds,p);
   if(overlap)assert.equal(actual,true,"must never skip a potentially relevant caster");
   if(!actual)excluded++;count++;
  }
 }
 assert.equal(count,1332);assert.ok(excluded>100);
});
test("Global unknown events, nearby scoped events and invalid projection remain refreshing",()=>{
 const p=projection("atelier",42.5,28.5,Math.PI/2),r=createSunCasterRevisions();
 assert.equal(r.relevant(p),0);
 r.moved("atelier");assert.equal(r.relevant(p),1);
 r.moved();assert.equal(r.relevant(p),2);
 r.moved("observatory");
 assert.equal(r.relevant({...p,light:{x:NaN,y:0,z:0}}),3);
 assert.equal(r.relevant({...p,light:{...p.center}}),3);
});

test("Real Three directional-light shadow needsUpdate stays unset for excluded motion and captures after focus move",async()=>{
 const {DirectionalLight,Group}=await import("three"),{createEstateSunShadows,markEstateSunCasterMoved}=await import("../src/rooms/mansion/sun-shadows.ts");
 const light=new DirectionalLight(),shadows=createEstateSunShadows(light,new Group());
 function frame(zone,x,z,angle=Math.PI/2){
  const f=shadows.focus(true,zone,{x,z},angle);
  light.target.position.set(f.x,0,f.z);light.position.set(f.x+35*Math.cos(angle),8+34*Math.sin(angle),f.z+26);
  shadows.update(true,angle);
 }
 shadows.setEnabled(true);frame("arcade",-7,70);assert.equal(light.shadow.needsUpdate,true);light.shadow.needsUpdate=false;
 // Wait past the existing caster throttle to ensure this is relevance, not rate limit.
 await new Promise(r=>setTimeout(r,120));
 markEstateSunCasterMoved("observatory");frame("arcade",-7,70);assert.equal(light.shadow.needsUpdate,false);
 frame("observatory",-3.5,-21.75);assert.equal(light.shadow.needsUpdate,true);light.shadow.needsUpdate=false;
 await new Promise(r=>setTimeout(r,120));
 markEstateSunCasterMoved("observatory");frame("observatory",-3.5,-21.75);assert.equal(light.shadow.needsUpdate,true);light.shadow.needsUpdate=false;
 shadows.setEnabled(false);markEstateSunCasterMoved();frame("observatory",-3.5,-21.75);assert.equal(light.shadow.needsUpdate,false);
});
