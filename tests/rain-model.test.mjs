import test from "node:test";
import assert from "node:assert/strict";
import {rainBudget,easeRain,rainSheltered,rainyDayStrength} from "../src/rooms/mansion/rain-model.ts";
import {sampleRoomEnvironment} from "../src/rooms/mansion/environment-audio.ts";
test("rain quality is bounded by device and dry weather converges without negatives",()=>{
 assert.ok(rainBudget(false,"ultra")>rainBudget(false,"high"));
 assert.ok(rainBudget(true,"ultra")<=210&&rainBudget(true,"low")<rainBudget(true,"high"));
 let value=0;for(let i=0;i<180;i++)value=easeRain(value,true,1/60);
 assert.equal(value,1);
 for(let i=0;i<180;i++)value=easeRain(value,false,1/60);
 assert.equal(value,0);
 assert.equal(rainyDayStrength(1.12,0),1.12);assert.ok(rainyDayStrength(1.12,1)<.6);
});
test("covered rooms exclude rain below roofs, while open garden and terrace receive it",()=>{
 const b=[{x1:4,x2:32,z1:-10,z2:20,roof:9.05},{x1:-8.5,x2:1.5,z1:-1.5,z2:12.5,roof:4.85},{x1:37.5,x2:49.5,z1:-25,z2:-10,roof:3.72}];
 assert.equal(rainSheltered(18,1.6,5,b),true);
 assert.equal(rainSheltered(18,10,5,b),false);
 assert.equal(rainSheltered(-3.5,1.6,5.5,b),true);
 assert.equal(rainSheltered(43.5,1.6,-17,b),true);
 assert.equal(rainSheltered(-3.5,1.6,-21.75,b),false);
 assert.equal(rainSheltered(18,1.6,30,b),false);
});
test("rain sound follows shared weather and sheltered/underground ambience rules",()=>{
 const channels={"tap:weather-rain":{get:()=>({open:true})}};
 const point={x:18,y:1.6,z:27};
 const outside=sampleRoomEnvironment("grounds",point,channels).water.find(s=>s.id==="estate-rain");
 const inside=sampleRoomEnvironment("foyer",point,channels).water.find(s=>s.id==="estate-rain");
 assert.ok(outside.gain>inside.gain&&outside.cutoff>inside.cutoff);
 assert.equal(outside.position,null);
 assert.equal(sampleRoomEnvironment("auditorium",{...point,y:-8},channels).water.some(s=>s.id==="estate-rain"),false);
 assert.equal(sampleRoomEnvironment("grounds",point,undefined).water.some(s=>s.id==="estate-rain"),false);
});
