// Eight-by-eight English draughts. Board snapshots are atomic and revisioned;
// local selection is deliberately not shared between party members.
export type Side=1|2;
export type Piece=0|1|2|3|4;
export type BoardState={board:number[];turn:Side;chain:number;winner:0|1|2|3;quiet:number;revision:number};
export type Move={from:number;to:number;capture:number};
const dark=(i:number)=>((Math.floor(i/8)+i%8)&1)===1;
const valid=(i:number)=>Number.isInteger(i)&&i>=0&&i<64&&dark(i);
const side=(p:number):Side|0=>p===1||p===3?1:p===2||p===4?2:0;
const king=(p:number)=>p>=3;
const row=(i:number)=>Math.floor(i/8),col=(i:number)=>i%8;
const other=(s:Side):Side=>s===1?2:1;
function initialBoard(){
 const b=Array<number>(64).fill(0);
 for(let i=0;i<64;i++)if(dark(i))b[i]=row(i)<3?1:row(i)>4?2:0;
 return b;
}
export function initialDraughts(revision=0):BoardState{return {board:initialBoard(),turn:1,chain:-1,winner:0,quiet:0,revision};}
function pieceMoves(state:BoardState,from:number,jumps:boolean):Move[]{
 if(!valid(from)||side(state.board[from])!==state.turn)return [];
 const p=state.board[from],directions=king(p)?[-1,1]:[state.turn===1?1:-1],result:Move[]=[];
 for(const dy of directions)for(const dx of [-1,1]){
  const y=row(from)+dy*(jumps?2:1),x=col(from)+dx*(jumps?2:1);
  if(y<0||y>7||x<0||x>7)continue;
  const to=y*8+x;
  if(state.board[to]!==0)continue;
  const middle=(row(from)+dy)*8+col(from)+dx;
  if(jumps&&side(state.board[middle])!==other(state.turn))continue;
  result.push({from,to,capture:jumps?middle:-1});
 }
 return result;
}
export function legalDraughtsMoves(state:BoardState):Move[]{
 if(state.winner)return [];
 if(state.chain>=0)return pieceMoves(state,state.chain,true);
 const jumps:Move[]=[],steps:Move[]=[];
 for(let i=0;i<64;i++)if(side(state.board[i])===state.turn){
  jumps.push(...pieceMoves(state,i,true));
  steps.push(...pieceMoves(state,i,false));
 }
 return jumps.length?jumps:steps;
}
export function advanceDraughts(state:BoardState,from:number,to:number):BoardState|null{
 if(!valid(from)||!valid(to))return null;
 const move=legalDraughtsMoves(state).find(m=>m.from===from&&m.to===to);
 if(!move)return null;
 const board=state.board.slice(),p=board[from];
 board[from]=0;board[to]=p;
 if(move.capture>=0)board[move.capture]=0;
 const promoted=!king(p)&&row(to)===(state.turn===1?7:0);
 if(promoted)board[to]=p+2;
 const quiet=move.capture>=0||promoted?0:state.quiet+1;
 const next:BoardState={board,turn:state.turn,chain:-1,winner:0,quiet,revision:state.revision+1};
 // Promotion ends the move even if the new king could capture backward.
 if(move.capture>=0&&!promoted&&pieceMoves(next,to,true).length){next.chain=to;return next;}
 next.turn=other(state.turn);
 if(!legalDraughtsMoves(next).length)next.winner=state.turn;
 else if(next.quiet>=80)next.winner=3;
 return next;
}
export function validDraughtsState(v:unknown):v is BoardState{
 if(!v||typeof v!=="object")return false;
 const s=v as BoardState;
 if(!Array.isArray(s.board)||s.board.length!==64||!(s.turn===1||s.turn===2)||
  !Number.isInteger(s.revision)||s.revision<0||s.revision>1e6||
  !Number.isInteger(s.quiet)||s.quiet<0||s.quiet>80||
  !Number.isInteger(s.winner)||s.winner<0||s.winner>3||
  !(s.chain===-1||valid(s.chain)))return false;
 let a=0,b=0;
 for(let i=0;i<64;i++){
  const p=s.board[i];if(!Number.isInteger(p)||p<0||p>4||p!==0&&!dark(i)||p===1&&row(i)===7||p===2&&row(i)===0)return false;
  if(side(p)===1)a++;else if(side(p)===2)b++;
 }
 if(a>12||b>12)return false;
 if(s.chain>=0&&(s.winner!==0||side(s.board[s.chain])!==s.turn||!pieceMoves(s,s.chain,true).length))return false;
 return true;
}
const signature=(s:BoardState)=>s.board.join("")+":"+s.turn+":"+s.chain+":"+s.winner+":"+s.quiet;
function copy(s:BoardState):BoardState{return {...s,board:s.board.slice()};}
export function createDraughtsGame(){
 let state=initialDraughts(),selected=-1;
 function moves(){return legalDraughtsMoves(state);}
 function clear(){selected=state.chain;}
 function accept(from:number,to:number){
  const next=advanceDraughts(state,from,to);if(!next)return false;
  state=next;clear();return true;
 }
 return {
  state:()=>copy(state),selected:()=>selected,legal:moves,
  select(i:number){
   if(!valid(i)||state.winner)return;
   if(state.chain>=0){selected=state.chain;return;}
   if(moves().some(m=>m.from===i))selected=i;
   else if(!moves().some(m=>m.from===selected&&m.to===i))selected=-1;
  },
  target(i:number){return moves().find(m=>m.from===selected&&m.to===i)??null;},
  receive(encoded:number){
   if(!Number.isInteger(encoded)||encoded<0||encoded>=4096)return false;
   return accept(Math.floor(encoded/64),encoded%64);
  },
  reset(){state=initialDraughts(state.revision+1);clear();},
  set(next:unknown,authoritative=false){
   if(!validDraughtsState(next))return;
   if(!authoritative&&next.revision<state.revision)return;
   // Simultaneous same-revision moves converge deterministically rather
   // than ping-ponging competing snapshots through the party mesh.
   if(!authoritative&&next.revision===state.revision&&signature(next)>=signature(state))return;
   if(next.revision===state.revision&&signature(next)===signature(state))return;
   state=copy(next);clear();
  },
 };
}
