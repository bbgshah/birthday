// Original 4 × 4 cooperative lights puzzle. XOR neighbor toggles commute,
// while the round is included in each tap so delayed actions from an older
// board cannot disturb a restarted puzzle.
export const PUZZLE_CELLS=16,MAX_ROUND=1_000_000;
export const PUZZLE_MASKS=Array.from({length:16},(_,cell)=>{
 const x=cell%4,y=Math.floor(cell/4);let mask=1<<cell;
 if(x>0)mask|=1<<(cell-1);if(x<3)mask|=1<<(cell+1);
 if(y>0)mask|=1<<(cell-4);if(y<3)mask|=1<<(cell+4);
 return mask;
});
const patterns=[[0,5,10,15],[2,4,9,11,12],[1,3,6,8,13],[0,3,5,7,9,14]];
export type PuzzleState={round:number;board:number;moves:number};
export function puzzleBoard(round:number){
 return patterns[(round-1)%patterns.length].reduce((board,cell)=>board^PUZZLE_MASKS[cell],0);
}
export function validPuzzleState(v:unknown):v is PuzzleState{
 const s=v as PuzzleState;
 return !!s&&Number.isInteger(s.round)&&s.round>=1&&s.round<=MAX_ROUND
 &&Number.isInteger(s.board)&&s.board>=0&&s.board<65536&&Number.isInteger(s.moves)&&s.moves>=0&&s.moves<=1_000_000;
}
export function encodePuzzleTap(round:number,cell:number){
 return Number.isInteger(round)&&round>=1&&round<=MAX_ROUND&&Number.isInteger(cell)&&cell>=0&&cell<16?round*16+cell:NaN;
}
export function puzzleTap(state:PuzzleState,encoded:number):PuzzleState|null{
 if(!Number.isInteger(encoded)||encoded<16||state.board===0||state.moves>=1_000_000)return null;
 const round=Math.floor(encoded/16),cell=encoded%16;
 if(round!==state.round)return null;
 return {...state,board:state.board^PUZZLE_MASKS[cell],moves:state.moves+1};
}
export function puzzleReset(state:PuzzleState,expectedRound:number):PuzzleState|null{
 if(expectedRound!==state.round||state.round>=MAX_ROUND)return null;
 const round=state.round+1;return {round,board:puzzleBoard(round),moves:0};
}
