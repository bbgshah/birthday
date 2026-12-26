import test from "node:test";
import assert from "node:assert/strict";
import {KITCHEN_APPLIANCES,KITCHEN_BOARD,kitchenInside,initKitchenAppliances,kitchenVisible,initialPlating,platingStep,PLATING_CARDS} from "../src/rooms/mansion/rooms/kitchen-model.ts";
const active={pantry:true,palette:true,presentation:true};
const act=(s,a,p=active,on=true)=>platingStep(s,a,p,on).state;
test("native appliance control targets match existing kitchen fixtures and are unavailable upstairs or outside kitchen",()=>{
 assert.deepEqual(KITCHEN_APPLIANCES.map(v=>v.id),["palette","presentation","pantry"]);
 assert.deepEqual(KITCHEN_APPLIANCES.map(v=>v.point),[{x:7.5,y:.98,z:-7.84},{x:8.2,y:.68,z:-7.73},{x:5.453,y:1.3,z:-9.28}]);
 assert.ok(kitchenInside(KITCHEN_BOARD));
 for(const p of [{x:7,y:5.8,z:-6},{x:18,y:1.6,z:-6},{x:7,y:1.6,z:3},{x:NaN,y:1.6,z:-6}])assert.equal(kitchenInside(p),false);
 assert.ok(kitchenInside({x:6,y:1.6,z:-8}));
});
test("all optional display modes default off; no visible indicators from power loss or leaving native room",()=>{
 const state=initKitchenAppliances();assert.deepEqual(state,{palette:false,presentation:false,pantry:false});
 assert.equal(kitchenVisible(state,true,true),false);
 const wanted={...state,palette:true};
 assert.equal(kitchenVisible(wanted,true,true),true);assert.equal(kitchenVisible(wanted,false,true),false);assert.equal(kitchenVisible(wanted,true,false),false);
});
test("private fictional plating cannot progress without matching symbolic modes and exact card",()=>{
 let s=initialPlating(),off=initKitchenAppliances();
 assert.deepEqual(act(s,{kind:"symbol",symbol:"leaf"},off),s);
 assert.deepEqual(act(s,{kind:"symbol",symbol:"leaf"},active,false),s);
 assert.deepEqual(act(s,{kind:"symbol",symbol:"raw unknown"},active),s);
 s=act(s,{kind:"symbol",symbol:"moon"});assert.equal(s.symbols.length,1);
 s=act(s,{kind:"prepare"});assert.equal(s.phase,"compose");assert.equal(s.attempts,1);
 s=act(s,{kind:"clear"});
 for(const symbol of PLATING_CARDS[0].symbols)s=act(s,{kind:"symbol",symbol});
 assert.equal(s.symbols.length,3);
 assert.deepEqual(act(s,{kind:"symbol",symbol:"leaf"}),s);
 assert.deepEqual(act(s,{kind:"prepare"},{...active,palette:false}),s);
 s=act(s,{kind:"prepare"});assert.equal(s.phase,"ready");
 assert.deepEqual(act(s,{kind:"present"},{...active,presentation:false}),s);
 s=act(s,{kind:"present"});assert.equal(s.completed,1);assert.equal(s.phase,"served");
 assert.deepEqual(act(s,{kind:"present"}),s);
 s=act(s,{kind:"next"});assert.equal(s.card,1);assert.equal(s.completed,1);assert.deepEqual(s.symbols,[]);
});
test("private state bounded, shared appliance flags unchanged by every game action",()=>{
 const shared={...active},initial=initialPlating();let state=initial;
 for(let i=0;i<1100;i++)state=act(state,{kind:"prepare"},shared);
 assert.equal(state.attempts,999);assert.deepEqual(shared,active);assert.deepEqual(initial,initialPlating());
});
