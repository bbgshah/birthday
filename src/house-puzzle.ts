import {sharedPanel,partyAction} from "./party-state.ts";
import {puzzleBoard,puzzleTap,puzzleReset,encodePuzzleTap,validPuzzleState,type PuzzleState} from "./house-puzzle-model.ts";
export const PUZZLE_CHANNEL="tap:house-puzzle-board";
let state:PuzzleState={round:1,board:puzzleBoard(1),moves:0};
let tapAction:((n:number)=>void)|undefined,resetAction:((n:number)=>void)|undefined;
export function getHousePuzzle(){return {...state};}
export function installHousePuzzle(){
 sharedPanel(PUZZLE_CHANNEL,()=>getHousePuzzle(),value=>{if(validPuzzleState(value))state={...value};},"host");
 tapAction=partyAction("house-puzzle-tap",value=>{const next=puzzleTap(state,value);if(!next)return false;state=next;return true;});
 resetAction=partyAction("house-puzzle-reset",value=>{const next=puzzleReset(state,value);if(!next)return false;state=next;return true;});
}
export function tapHousePuzzle(cell:number){const encoded=encodePuzzleTap(state.round,cell);if(Number.isFinite(encoded))tapAction?.(encoded);}
export function resetHousePuzzle(){resetAction?.(state.round);}
