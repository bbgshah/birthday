import test from "node:test";
import assert from "node:assert/strict";
import {PAWN,KNIGHT,BISHOP,ROOK,QUEEN,KING,initialChess,advanceChess,legalChessMoves,chessCheck,parseSquare,encodeChessMove,decodeChessMove,validChessState,createChessGame} from "../src/rooms/mansion/chess-rules.ts";
import {annexSupplyBounds,annexAtPoint,annexLightFade} from "../src/rooms/mansion/annex-lighting.ts";
import {CHESS,CHESS_PATHS,CHESS_ENTRY,CHESS_TABLE,CHESS_SEATS,CHESS_LIGHTS,chessWalls} from "../src/rooms/mansion/chess-layout.ts";
import {CORE_BOUNDS as C} from "../src/rooms/mansion/core-bounds.ts";
import {ATELIER,ATELIER_PATH} from "../src/rooms/mansion/atelier-layout.ts";
import {WELLNESS} from "../src/rooms/mansion/wellness-layout.ts";
import {LIBRARY} from "../src/rooms/mansion/library-layout.ts";
import {CONSERVATORY} from "../src/rooms/mansion/conservatory-layout.ts";
import {OBSERVATORY} from "../src/rooms/mansion/observatory-layout.ts";
import {KOI} from "../src/rooms/mansion/koi-layout.ts";
import {COURT} from "../src/rooms/mansion/court-layout.ts";

const sq=parseSquare;
const m=(from,to,promotion)=>({from:sq(from),to:sq(to),...(promotion?{promotion}:{})});
function play(state,...moves){
 for(const [from,to,promotion] of moves){
  const next=advanceChess(state,m(from,to,promotion));
  assert.ok(next,from+to);state=next;
 }
 return state;
}
function puzzle(pieces,turn=1,rights=0,ep=-1){
 const state={...initialChess(),board:Array(64).fill(0),turn,rights,ep};
 for(const [at,piece] of Object.entries(pieces))state.board[sq(at)]=piece;
 return state;
}
const can=(s,from,to,promotion)=>legalChessMoves(s).some(v=>JSON.stringify(v)===JSON.stringify(m(from,to,promotion)));

test("chess lounge occupies only clear southeast lawn and joins the existing atelier approach",()=>{
 assert.equal(CHESS.x2-CHESS.x1,12);assert.ok(CHESS.x2<57&&CHESS.z2<42&&CHESS.z1>12);
 for(const other of [C,ATELIER,WELLNESS,LIBRARY,CONSERVATORY,OBSERVATORY,KOI,COURT])
  assert.ok(CHESS.x2<other.x1||CHESS.x1>other.x2||CHESS.z2<other.z1||CHESS.z1>other.z2,"overlap");
 assert.ok(CHESS_PATHS[0].z+CHESS_PATHS[0].depth/2>=ATELIER_PATH.z-ATELIER_PATH.depth/2);
 assert.ok(CHESS_PATHS[0].x-CHESS_PATHS[0].width/2>=C.x2);
 assert.ok(CHESS_PATHS[1].x+CHESS_PATHS[1].width/2>=CHESS_ENTRY.x);
 assert.ok(chessWalls().filter(w=>w.axis==="z"&&w.at===CHESS.x1).every(w=>w.to<=CHESS_ENTRY.z-CHESS_ENTRY.width/2||w.from>=CHESS_ENTRY.z+CHESS_ENTRY.width/2));
 assert.equal(CHESS_SEATS.length,2);assert.ok(CHESS_LIGHTS.every(p=>p.x>CHESS.x1&&p.x<CHESS.x2&&p.z>CHESS.z1&&p.z<CHESS.z2&&p.y<CHESS.height));
 assert.ok(CHESS_TABLE.cell*8<1.6);
 const supply=annexSupplyBounds("chess"),atelierSupply=annexSupplyBounds("atelier");
 assert.ok(supply.z2<atelierSupply.z1,"independent baked breaker padded regions cannot overlap");
 assert.equal(annexAtPoint(CHESS.x,3.34,CHESS.z),"chess");
 assert.equal(annexLightFade("chess",CHESS.x,1,ATELIER.z1),0);
});
test("standard chess starts with 20 legal moves and 400 legal replies",()=>{
 const start=initialChess();assert.ok(validChessState(start));
 const first=legalChessMoves(start);assert.equal(first.length,20);
 let count=0;
 for(const move of first){const next=advanceChess(start,move);assert.ok(validChessState(next));count+=legalChessMoves(next).length;}
 assert.equal(count,400);
 assert.equal(advanceChess(start,m("e2","e5")),null);
 assert.equal(advanceChess(start,m("a1","a4")),null);
 assert.equal(advanceChess(start,m("e7","e5")),null);
});
test("Fool's mate ends the round and forbids further moves",()=>{
 const end=play(initialChess(),["f2","f3"],["e7","e5"],["g2","g4"],["d8","h4"]);
 assert.equal(end.result,"black-mate");assert.ok(chessCheck(end));assert.equal(legalChessMoves(end).length,0);assert.ok(validChessState(end));
});
test("both castle sides move the rook, rights cannot return and crossing check is illegal",()=>{
 const s=puzzle({e1:KING,a1:ROOK,h1:ROOK,e8:-KING},1,3);
 assert.ok(can(s,"e1","g1"));assert.ok(can(s,"e1","c1"));
 const k=advanceChess(s,m("e1","g1"));assert.equal(k.board[sq("g1")],KING);assert.equal(k.board[sq("f1")],ROOK);assert.equal(k.board[sq("h1")],0);assert.equal(k.rights&3,0);
 const q=advanceChess(s,m("e1","c1"));assert.equal(q.board[sq("c1")],KING);assert.equal(q.board[sq("d1")],ROOK);
 const attacked=puzzle({e1:KING,h1:ROOK,e8:-KING,f8:-ROOK},1,1);
 assert.equal(can(attacked,"e1","g1"),false);
 const pinned=puzzle({e1:KING,h1:ROOK,a8:-KING,e8:-ROOK},1,1);
 assert.ok(chessCheck(pinned));assert.equal(can(pinned,"e1","g1"),false);
});
test("en passant is immediate, removes adjacent pawn and cannot expose one's king",()=>{
 const s=play(initialChess(),["e2","e4"],["a7","a6"],["e4","e5"],["d7","d5"]);
 assert.ok(can(s,"e5","d6"));assert.ok(validChessState(s));
 const next=advanceChess(s,m("e5","d6"));assert.equal(next.board[sq("d5")],0);assert.equal(next.board[sq("d6")],PAWN);assert.equal(next.ep,-1);assert.ok(validChessState(next));
 const late=play(s,["h2","h3"],["a6","a5"]);
 assert.equal(can(late,"e5","d6"),false);
 const exposed=puzzle({e1:KING,e5:PAWN,d5:-PAWN,e8:-ROOK,a8:-KING},1,0,sq("d6"));
 assert.equal(can(exposed,"e5","d6"),false);
});
test("promotion supports all four pieces, including underpromotion, and no unchosen pawn promotion",()=>{
 const s=puzzle({e1:KING,e8:-KING,a7:PAWN});
 const options=legalChessMoves(s).filter(v=>v.from===sq("a7")&&v.to===sq("a8"));
 assert.deepEqual(options.map(v=>v.promotion).sort(),[KNIGHT,BISHOP,ROOK,QUEEN]);
 assert.equal(advanceChess(s,m("a7","a8")),null);
 assert.equal(advanceChess(s,m("a7","a8",KNIGHT)).board[sq("a8")],KNIGHT);
});
test("stalemate and casual threefold repetition resolve deterministically",()=>{
 const stalemate=puzzle({c6:KING,c7:QUEEN,a8:-KING});
 const end=advanceChess(stalemate,m("c7","b6"));
 assert.equal(end.result,"stalemate");
 let s=initialChess();
 for(let i=0;i<2;i++)s=play(s,["g1","f3"],["g8","f6"],["f3","g1"],["f6","g8"]);
 assert.equal(s.result,"repetition");assert.ok(validChessState(s));
});
test("snapshots and action revisions reject stale moves, reset and malformed boards",()=>{
 const host=createChessGame(),guest=createChessGame();
 const move=encodeChessMove(m("e2","e4"),0);
 assert.deepEqual(decodeChessMove(move),{move:m("e2","e4"),revision:0});
 assert.ok(host.receive(move));assert.ok(guest.receive(encodeChessMove(m("d2","d4"),0)));
 assert.equal(host.receive(move),false);assert.equal(host.reset(0),false);
 assert.ok(guest.set(host.state(),true));assert.deepEqual(guest.state(),host.state());
 const malformed=host.state();malformed.board[60]=KING;malformed.board[61]=KING;
 assert.equal(guest.set(malformed,true),false);
 assert.ok(host.reset(1));assert.ok(guest.set(host.state(),true));assert.deepEqual(guest.state(),host.state());
 assert.equal(guest.receive(move),false);
});

test("all physical piece profiles are finite and compact geometry materially reduces vertices",async()=>{
 const {chessPieceGeometry,PIECE_HEIGHTS}=await import("../src/rooms/mansion/chess-pieces.ts");
 let desktop=0,mobile=0;
 for(let k=1;k<=6;k++){
  const hi=chessPieceGeometry(k,false),lo=chessPieceGeometry(k,true);
  for(const [g,compact] of [[hi,false],[lo,true]]){
   const p=g.getAttribute("position"),n=g.getAttribute("normal");
   assert.ok(p.array.every(Number.isFinite)&&n.array.every(Number.isFinite),"finite kind "+k);
   g.computeBoundingBox();
   const b=g.boundingBox;
   assert.ok(b.min.y>=-.003&&b.max.y>PIECE_HEIGHTS[k]*.8&&b.max.y<PIECE_HEIGHTS[k]+.012);
   assert.ok(b.max.x-b.min.x<.14&&b.max.z-b.min.z<.14,"piece fits its square");
   if(compact)mobile+=p.count;else desktop+=p.count;
   g.dispose();
  }
 }
 assert.ok(mobile<desktop*.65,"compact piece tessellation");
 console.log("Chess piece geometry vertices",desktop,mobile);
});

test("draw thresholds, legal random games and capture history remain valid",()=>{
 const fifty=puzzle({e1:KING,e8:-KING,a1:ROOK,h8:-ROOK});fifty.halfmove=99;
 assert.equal(advanceChess(fifty,m("a1","a2")).result,"fifty-move");
 const material=puzzle({e1:KING,e8:-KING,b1:BISHOP,c2:-KNIGHT});
 assert.equal(advanceChess(material,m("b1","c2")).result,"insufficient");
 let seed=42;
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 for(let round=0;round<3;round++){
  let state=initialChess();
  for(let i=0;i<50&&state.result==="playing";i++){
   const moves=legalChessMoves(state);
   const next=advanceChess(state,moves[Math.floor(random()*moves.length)]);
   assert.ok(next&&validChessState(next),"generated legal state remains valid");
   state=next;
  }
 }
});
test("new lawn exclusion, region probe and action ownership agree",async()=>{
 const {lawnDetailAllowed}=await import("../src/rooms/mansion/ground-surface.ts");
 const {chooseEstateProbe}=await import("../src/rooms/mansion/reflection-probes.ts");
 const {reflectionCircuit}=await import("../src/rooms/mansion/reflection-exposure.ts");
 const {authoritativeGameChannel,hostGameChannel,physicalActionAllowed}=await import("../src/party-action-policy.ts");
 const ground={x1:-21,x2:57,z1:-38,z2:42};
 assert.equal(lawnDetailAllowed(CHESS.x,CHESS.z,ground,C),false);
 for(const path of CHESS_PATHS)assert.equal(lawnDetailAllowed(path.x,path.z,ground,C),false);
 assert.equal(chooseEstateProbe("garden",1.6,CHESS.x,CHESS.z,"chess",C,4.2),"chess");
 assert.equal(chooseEstateProbe("chess",1.6,CHESS.x1-.1,CHESS.z,"grounds",C,4.2),"chess");
 assert.equal(reflectionCircuit("chess",CHESS.x,CHESS.z),"chess");
 assert.ok(hostGameChannel(authoritativeGameChannel("southeast-chess-move")));
 assert.ok(physicalActionAllowed("southeast-chess-move",0,{x:CHESS_TABLE.x,y:1.4,z:CHESS_TABLE.z}));
 assert.equal(physicalActionAllowed("southeast-chess-move",0,{x:18,y:1.6,z:18}),false);
});
