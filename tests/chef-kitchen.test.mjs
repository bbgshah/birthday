import test from 'node:test';
import assert from 'node:assert/strict';
import {CHEF,CHEF_GATE,CHEF_GROUNDS,CHEF_ENTRY,CHEF_APPLIANCES,CHEF_CAPTURE,CHEF_LIGHTS,CHEF_SEATS,chefWalls,chefFurniture,chefRouteClear,chefInside} from '../src/rooms/mansion/chef-layout.ts';
import {CAMPUS_PLOTS,campusWithin,withinEstateCampus,campusPathAt,campusLawnDetailAllowed} from '../src/rooms/mansion/campus-layout.ts';
import {ANNEX_LIGHTS,annexAtPoint,annexSupplyBounds} from '../src/rooms/mansion/annex-lighting.ts';
import {chooseEstateProbe,REFLECTION_ROOMS} from '../src/rooms/mansion/reflection-probes.ts';
import {reflectionCircuit,reflectionExposure} from '../src/rooms/mansion/reflection-exposure.ts';
import {nextRoute} from '../src/house-map-model.ts';
import {initKitchenAppliances,initialPlating,platingStep,PLATING_CARDS,kitchenVisible} from '../src/rooms/mansion/rooms/kitchen-model.ts';
const old={x1:-21,x2:57,z1:-38,z2:42};
test('preserve all occupied plots, traversable east gate only and bounded new grounds',()=>{
 for(const b of Object.values(CAMPUS_PLOTS))assert.ok(b.x2<CHEF.x1);
 for(let x=56.35;x<=59.2;x+=.02)assert.ok(withinEstateCampus(old,x,CHEF_GATE.z,.28)&&campusWithin(x,CHEF_GATE.z,.28)&&campusPathAt(x,CHEF_GATE.z),x);
 for(const z of [50.5,55,62.6,68.5])assert.equal(withinEstateCampus(old,57,z,.28),false);
 for(const [x,z] of [[74,60.5],[70,71],[70,50],[61,40],[61,76]])assert.equal(withinEstateCampus(old,x,z,.28),false);
 assert.ok(withinEstateCampus(old,72.5,70.5,.28));assert.equal(campusLawnDetailAllowed(CHEF.x,CHEF.z),false);
});
test('teaching kitchen walls, seating, fixtures and routes agree with native geometry',()=>{
 assert.equal(CHEF_LIGHTS.length,9);assert.equal(CHEF_SEATS.length,3);
 for(let x=59.05;x<=62.8;x+=.08)assert.ok(chefRouteClear(x,60.5),x);
 assert.ok(!chefRouteClear(65.4,56.5)&&!chefRouteClear(70.78,60.5)&&!chefRouteClear(59.53,57));
 for(const p of CHEF_SEATS)assert.ok(chefRouteClear(p.x,p.outZ));
 for(const a of CHEF_APPLIANCES){assert.ok(chefInside({x:a.point.x,y:1.6,z:a.point.z}));assert.match(a.channel,/^tap:chef-/);}
 assert.ok(chefRouteClear(CHEF_CAPTURE[0],CHEF_CAPTURE[2]));
 assert.ok(chefWalls().every(w=>w.top>w.bottom));assert.ok(chefFurniture().every(w=>w.top>w.bottom));
});
test('chef has independent bake ownership, compact row and neutral boundary hold',()=>{
 assert.equal(ANNEX_LIGHTS.chef.bounds,CHEF);assert.equal(annexAtPoint(65,1.6,60.5),'chef');assert.equal(annexAtPoint(56.3,1.6,60.5),null);
 const b=annexSupplyBounds('chef');assert.ok(b.x2<73&&b.x1>57);assert.ok(REFLECTION_ROOMS.includes('chef'));
 assert.equal(chooseEstateProbe('campus',1.6,64,60.5,'chef',old,4.2),'chef');assert.equal(chooseEstateProbe('chef',1.6,59.2,60.5,'campus',old,4.2),'chef');
 assert.equal(reflectionCircuit('chef',65,60.5),'chef');assert.equal(reflectionExposure('chef',0,false),.16);
});
test('map points to gate before east pavilion and not through existing fence',()=>{
 const chef={id:'chef',name:'Chef',floor:'G',kind:'outdoor',bounds:CHEF,entrance:CHEF_ENTRY};
 const campus={id:'campus',name:'Campus',floor:'G',kind:'hub',bounds:{x1:-21,x2:57,z1:42,z2:78}};
 const p={lift:{x:18,z:0},front:{x:18,z:20},veranda:{x:18,z:-10},west:{x:4,z:5},east:{x:32,z:5},legacyDoor:{x:18,z:0},campusGate:{x:18,z:42}};
 assert.equal(nextRoute({zone:'campus',floor:0,x:50,z:58},chef,[chef,campus],p).waypoint.id,'chef-gate');
 assert.equal(nextRoute({zone:'campus',floor:0,x:58,z:60.5},campus,[chef,campus],p).waypoint.id,'chef-gate');
});
test('private symbolic plates reused, distinct bounded shared mode state',()=>{
 const main=initKitchenAppliances(),chef=initKitchenAppliances();chef.palette=chef.presentation=chef.pantry=true;assert.equal(kitchenVisible(main,true,true),false);
 let plate=initialPlating();for(const symbol of PLATING_CARDS[0].symbols)plate=platingStep(plate,{kind:'symbol',symbol},chef,true).state;
 plate=platingStep(plate,{kind:'prepare'},chef,true).state;plate=platingStep(plate,{kind:'present'},chef,false).state;assert.equal(plate.completed,0);
 plate=platingStep(plate,{kind:'present'},chef,true).state;assert.equal(plate.completed,1);assert.deepEqual(main,{palette:false,presentation:false,pantry:false});
});
