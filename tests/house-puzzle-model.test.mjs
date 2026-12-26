import test from "node:test";
import assert from "node:assert/strict";
import {puzzleBoard,puzzleTap,puzzleReset,encodePuzzleTap,validPuzzleState,PUZZLE_MASKS} from "../src/house-puzzle-model.ts";
test("cooperative corner/edge toggles only adjacent cells; simultaneous taps commute",()=>{
 assert.equal(PUZZLE_MASKS[0],(1<<0)|(1<<1)|(1<<4));
 assert.equal(PUZZLE_MASKS[5],(1<<1)|(1<<4)|(1<<5)|(1<<6)|(1<<9));
 const state={board:puzzleBoard(1),round:1,moves:0},a=encodePuzzleTap(1,0),b=encodePuzzleTap(1,15);
 assert.deepEqual(puzzleTap(puzzleTap(state,a),b),puzzleTap(puzzleTap(state,b),a));
});
test("known solvable pattern, stale rounds and invalid payload handling",()=>{
 let state={board:puzzleBoard(1),round:1,moves:0};
 for(const cell of [0,5,10,15])state=puzzleTap(state,encodePuzzleTap(1,cell));
 assert.equal(state.board,0);assert.equal(state.moves,4);
 assert.equal(puzzleTap(state,encodePuzzleTap(1,0)),null);
 state=puzzleReset(state,1);assert.equal(state.round,2);assert.ok(state.board);
 assert.equal(puzzleTap(state,encodePuzzleTap(1,0)),null);
 assert.equal(puzzleReset(state,1),null);
 assert.equal(puzzleTap(state,NaN),null);
 assert.equal(validPuzzleState({...state,board:1e8}),false);
});
test("native puzzle uses party actions and host-only board snapshots",async()=>{
 const old=globalThis.window,oldCustom=globalThis.CustomEvent;
 globalThis.window=new EventTarget();if(!globalThis.CustomEvent)globalThis.CustomEvent=class extends Event{constructor(t,o){super(t);this.detail=o?.detail;}};
 try{
  const {installHousePuzzle,getHousePuzzle,tapHousePuzzle,PUZZLE_CHANNEL}=await import("../src/house-puzzle.ts");
  const {receiveAction}=await import("../src/party-state.ts");
  installHousePuzzle();const before=getHousePuzzle(),panel=window.SyncShared[PUZZLE_CHANNEL];
  let outgoing;window.addEventListener("party:action",e=>outgoing=e.detail);
  tapHousePuzzle(0);assert.equal(outgoing.key,"house-puzzle-tap");assert.equal(getHousePuzzle().moves,before.moves+1);
  assert.deepEqual(panel.guestPatch({board:0}),{});
  const host={...before,round:3,board:puzzleBoard(3),moves:1};panel.set(host);assert.deepEqual(getHousePuzzle(),host);
  assert.equal(receiveAction("house-puzzle-tap",encodePuzzleTap(1,2)),false);
 }finally{globalThis.window=old;globalThis.CustomEvent=oldCustom;}
});
