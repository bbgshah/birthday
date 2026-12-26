import test from "node:test";
import assert from "node:assert/strict";
import {LIBRARY as l,LIBRARY_ENTRY as e,LIBRARY_PATH as path,LIBRARY_LIGHTS,DRAUGHTS_TABLE,libraryWalls} from "../src/rooms/mansion/library-layout.ts";
import {initialDraughts,legalDraughtsMoves,advanceDraughts,createDraughtsGame,validDraughtsState} from "../src/rooms/mansion/draughts.ts";
import {lawnDetailAllowed} from "../src/rooms/mansion/ground-surface.ts";
import {annexSupplyBounds} from "../src/rooms/mansion/annex-lighting.ts";
import {chooseEstateProbe} from "../src/rooms/mansion/reflection-probes.ts";
import {reflectionCircuit} from "../src/rooms/mansion/reflection-exposure.ts";
const core={x1:4,x2:32,z1:-10,z2:20},grounds={x1:-21,x2:57,z1:-38,z2:42};
test("library expands the north lawn and leaves both grounds and wellness circuits independent",()=>{
 assert.ok(Math.abs((l.x2-l.x1)*(l.z2-l.z1)-135)<1e-9&&l.z2<core.z1);
 assert.ok(Math.abs(path.x-path.width/2-19.425)<1e-8);
 assert.ok(Math.abs(path.x+path.width/2-e.x)<1e-8);
 const west=libraryWalls().filter(w=>w.axis==="z"&&w.at===e.x);
 assert.equal(west.length,2);assert.equal(west[0].to,e.z-e.width/2);assert.equal(west[1].from,e.z+e.width/2);
 assert.equal(lawnDetailAllowed(l.x,l.z,grounds,core),false);
 assert.equal(lawnDetailAllowed(path.x,path.z,grounds,core),false);
 const supply=annexSupplyBounds("library"),wellness=annexSupplyBounds("wellness");
 assert.ok(supply.x1>19.57+2.6&&supply.x2<wellness.x1&&supply.z2<core.z1);
 assert.ok(LIBRARY_LIGHTS.every(p=>p.x>l.x1&&p.x<l.x2&&p.y<l.height));
 assert.ok(DRAUGHTS_TABLE.cell*8<2);
 assert.equal(chooseEstateProbe("garden",1.6,l.x,l.z,"library",core,4.2),"library");
 assert.equal(reflectionCircuit("library",l.x,l.z),"library");
});
const empty=()=>({...initialDraughts(),board:Array(64).fill(0)});
test("draughts enforces a forced capture and a consecutive jump by the same piece",()=>{
 const s=empty();s.board[17]=1;s.board[21]=1;s.board[26]=2;s.board[44]=2;s.board[56]=2;
 assert.deepEqual(legalDraughtsMoves(s),[{from:17,to:35,capture:26}]);
 assert.equal(advanceDraughts(s,21,28),null);
 const a=advanceDraughts(s,17,35);assert.equal(a.board[26],0);assert.equal(a.chain,35);assert.equal(a.turn,1);
 assert.deepEqual(legalDraughtsMoves(a),[{from:35,to:53,capture:44}]);
 const b=advanceDraughts(a,35,53);assert.equal(b.board[44],0);assert.equal(b.turn,2);assert.equal(b.chain,-1);assert.equal(b.revision,2);
});
test("promotion ends the move, kings capture backward, and an immobilized opponent loses",()=>{
 const p=empty();p.board[42]=1;p.board[51]=2;p.board[53]=2;
 const crowned=advanceDraughts(p,42,60);assert.equal(crowned.board[60],3);assert.equal(crowned.turn,2);assert.equal(crowned.chain,-1);
 const k=empty();k.board[35]=3;k.board[26]=2;
 const win=advanceDraughts(k,35,17);assert.equal(win.winner,1);assert.equal(legalDraughtsMoves(win).length,0);
 const draw=empty();draw.board[35]=3;draw.board[10]=4;draw.quiet=79;
 const m=legalDraughtsMoves(draw)[0];assert.equal(advanceDraughts(draw,m.from,m.to).winner,3);
});
test("local and remote checkers moves reproduce the same board, reset rejects stale state",()=>{
 const a=createDraughtsGame(),b=createDraughtsGame();assert.equal(a.legal().length,7);
 a.select(17);assert.equal(a.selected(),17);const m=a.target(24);assert.ok(m);
 assert.equal(a.receive(m.from*64+m.to),true);assert.equal(b.receive(m.from*64+m.to),true);
 assert.deepEqual(a.state(),b.state());
 const stale=a.state();a.reset();assert.equal(a.state().revision,2);a.set(stale);assert.equal(a.state().revision,2);
 const invalid=a.state();invalid.board[0]=1;assert.equal(validDraughtsState(invalid),false);
 const x=createDraughtsGame(),y=createDraughtsGame();x.receive(17*64+24);y.receive(19*64+26);
 const xs=x.state(),ys=y.state();x.set(ys);y.set(xs);assert.deepEqual(x.state(),y.state());
});
test("library pendants are included in the actual baked fixed directional field",async()=>{
 const {readFileSync}=await import("node:fs"),{gunzipSync}=await import("node:zlib");
 const raw=gunzipSync(readFileSync(new URL("../src/assets/mansion-lighting.bin",import.meta.url)));
 const start=4+raw.readUInt32LE(0),fixed=JSON.parse(raw.subarray(4,start))[0],[w,h,d]=fixed.size;
 function energy(p){const [x,y,z]=p.map((a,i)=>Math.floor((a-fixed.origin[i])/fixed.step));return x<0||x>=w||y<0||y>=h||z<0||z>=d?0:24*(raw[start+4*(x+w*(y+h*z))+3]/255)**2;}
 for(const p of LIBRARY_LIGHTS)assert.ok(energy([p.x,1.6,p.z])>.4);
 assert.equal(energy([l.x,-.4,l.z1-2]),0);
});

test("complete deterministic draughts games maintain valid state and terminate",()=>{
 for(let seed=1;seed<=20;seed++){
  let r=seed,state=initialDraughts(),turns=0;
  while(!state.winner&&turns<1000){
   const moves=legalDraughtsMoves(state);assert.ok(moves.length);
   r=(Math.imul(r,1664525)+1013904223)>>>0;
   const m=moves[r%moves.length],next=advanceDraughts(state,m.from,m.to);assert.ok(next);
   state=next;assert.ok(validDraughtsState(state));turns++;
  }
  assert.ok(state.winner&&turns<1000);
  assert.equal(state.revision,turns);
 }
});
