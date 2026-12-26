// Native two-player chess. a8 = 0, h1 = 63; signed pieces identify color.
// Pure deterministic rules, no DOM, timers, network or outside engines.
export const PAWN=1,KNIGHT=2,BISHOP=3,ROOK=4,QUEEN=5,KING=6;
export type Side=1|-1;
export type Promotion=2|3|4|5;
export type ChessMove={from:number;to:number;promotion?:Promotion};
type Result="playing"|"white-mate"|"black-mate"|"stalemate"|"repetition"|"fifty-move"|"insufficient";
export type ChessState={
 board:number[];turn:Side;rights:number;ep:number;halfmove:number;ply:number;revision:number;result:Result;history:string[];
};
const allPromotions:Promotion[]=[QUEEN,ROOK,BISHOP,KNIGHT];
const offsetsKnight=[[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]];
const diag=[[1,1],[1,-1],[-1,1],[-1,-1]],straight=[[1,0],[-1,0],[0,1],[0,-1]],neighbors=[...diag,...straight];
const inside=(r:number,c:number)=>r>=0&&r<8&&c>=0&&c<8;
const index=(r:number,c:number)=>r*8+c;
const row=(i:number)=>Math.floor(i/8),col=(i:number)=>i%8;
const signedSide=(p:number)=>Math.sign(p);
const validSquare=(i:unknown):i is number=>Number.isInteger(i)&&Number(i)>=0&&Number(i)<64;
const kingHome=(side:Side)=>side===1?60:4;
const kingBits=(side:Side)=>side===1?3:12;
const rookRights=(i:number)=>i===63?1:i===56?2:i===7?4:i===0?8:0;
export const squareName=(i:number)=>String.fromCharCode(97+col(i))+(8-row(i));
export function parseSquare(s:string){
 if(!/^[a-h][1-8]$/.test(s))return -1;
 return index(8-Number(s[1]),s.charCodeAt(0)-97);
}

export function chessAttacked(board:number[],at:number,by:Side){
 const r=row(at),c=col(at);
 for(const dc of [-1,1]){
  const rr=r+by,cc=c+dc;
  if(inside(rr,cc)&&board[index(rr,cc)]===by*PAWN)return true;
 }
 for(const [dr,dc] of offsetsKnight){
  if(inside(r+dr,c+dc)&&board[index(r+dr,c+dc)]===by*KNIGHT)return true;
 }
 for(const [dr,dc] of neighbors){
  for(let rr=r+dr,cc=c+dc,d=1;inside(rr,cc);rr+=dr,cc+=dc,d++){
   const p=board[index(rr,cc)];if(!p)continue;
   if(signedSide(p)===by){
    const a=Math.abs(p);
    if(a===QUEEN||a===(dr&&dc?BISHOP:ROOK)||d===1&&a===KING)return true;
   }
   break;
  }
 }
 return false;
}
export function chessCheck(state:ChessState,side=state.turn){
 const king=state.board.indexOf(side*KING);
 return king<0||chessAttacked(state.board,king,-side as Side);
}

function pseudo(state:ChessState):ChessMove[]{
 const {board,turn:side,rights,ep}=state,moves:ChessMove[]=[];
 function add(from:number,to:number){
  const piece=board[from];
  if(board[to]*side>0||Math.abs(board[to])===KING)return false;
  if(Math.abs(piece)===PAWN&&(row(to)===0||row(to)===7))for(const promotion of allPromotions)moves.push({from,to,promotion});
  else moves.push({from,to});
  return board[to]===0;
 }
 for(let from=0;from<64;from++){
  const piece=board[from];if(piece*side<=0)continue;
  const r=row(from),c=col(from),kind=Math.abs(piece);
  if(kind===PAWN){
   const rr=r-side;
   if(inside(rr,c)&&board[index(rr,c)]===0){
    add(from,index(rr,c));
    if(r===(side===1?6:1)&&board[index(r-2*side,c)]===0)add(from,index(r-2*side,c));
   }
   for(const dc of [-1,1])if(inside(rr,c+dc)){
    const to=index(rr,c+dc),captured=index(r,c+dc);
    if(board[to]*side<0||to===ep&&board[to]===0&&board[captured]===-side*PAWN)add(from,to);
   }
   continue;
  }
  const axes=kind===KNIGHT?offsetsKnight:kind===BISHOP?diag:kind===ROOK?straight:neighbors;
  for(const [dr,dc] of axes){
   for(let rr=r+dr,cc=c+dc;inside(rr,cc);rr+=dr,cc+=dc){
    const to=index(rr,cc),empty=add(from,to);
    if(!empty||kind===KNIGHT||kind===KING)break;
   }
  }
  if(kind===KING&&from===kingHome(side)&&!chessCheck(state,side)){
   for(const wing of [1,-1]){
    const rook=from+(wing===1?3:-4),bit=rookRights(rook),across=from+wing,destination=from+2*wing;
    if(!(rights&bit)||board[rook]!==side*ROOK||board[across]||board[destination]||wing===-1&&board[from-3])continue;
    // The king may not cross or end on an attacked square. Move it off
    // the original square when checking the intermediate path (discovered ray).
    const trial=board.slice();trial[from]=0;trial[across]=side*KING;
    if(chessAttacked(trial,across,-side as Side))continue;
    moves.push({from,to:destination});
   }
  }
 }
 return moves;
}

function movedBoard(state:ChessState,move:ChessMove){
 const board=state.board.slice(),piece=board[move.from],side=state.turn,kind=Math.abs(piece);
 board[move.from]=0;
 if(kind===PAWN&&move.to===state.ep&&board[move.to]===0&&col(move.from)!==col(move.to))board[move.to+side*8]=0;
 if(kind===KING&&Math.abs(move.to-move.from)===2){
  const kingSide=move.to>move.from,rook=move.from+(kingSide?3:-4),rookTo=move.from+(kingSide?1:-1);
  board[rookTo]=board[rook];board[rook]=0;
 }
 board[move.to]=move.promotion?side*move.promotion:piece;
 return board;
}
export function legalChessMoves(state:ChessState,ignoreResult=false):ChessMove[]{
 if(!ignoreResult&&state.result!=="playing")return [];
 const side=state.turn,foe=-side as Side;
 return pseudo(state).filter(move=>{
  const board=movedBoard(state,move),king=board.indexOf(side*KING);
  return king>=0&&!chessAttacked(board,king,foe);
 });
}
function epForKey(state:ChessState){
 if(state.ep<0)return -1;
 // En-passant matters for repetition only if the active side can legally capture.
 const side=state.turn,to=state.ep,r=row(to)+side,c=col(to);
 for(const dc of [-1,1])if(inside(r,c+dc)){
  const from=index(r,c+dc);
  if(state.board[from]!==side*PAWN)continue;
  const board=movedBoard(state,{from,to});
  if(!chessAttacked(board,board.indexOf(side*KING),-side as Side))return to;
 }
 return -1;
}
function positionKey(state:ChessState){
 return state.board.map(n=>".pnbrqkPNBRQK"[n<0?6-n:n]).join("")+":"+state.turn+":"+state.rights+":"+epForKey(state);
}
function insufficient(board:number[]){
 const others=board.map((p,i)=>({kind:Math.abs(p),i})).filter(p=>p.kind!==0&&p.kind!==KING);
 if(!others.length)return true;
 if(others.length===1)return [KNIGHT,BISHOP].includes(others[0].kind);
 // All bishops confined to one square color; no mating material possible.
 return others.every(x=>x.kind===BISHOP&&(row(x.i)+col(x.i))%2===(row(others[0].i)+col(others[0].i))%2);
}
function evaluate(state:ChessState):Result{
 const legal=legalChessMoves(state,true);
 if(!legal.length)return chessCheck(state)?state.turn===1?"black-mate":"white-mate":"stalemate";
 if(insufficient(state.board))return "insufficient";
 // Casual native table automatically resolves the ordinary draw thresholds.
 if(state.halfmove>=100)return "fifty-move";
 const key=positionKey(state);
 if(state.history.filter(x=>x===key).length>=3)return "repetition";
 return "playing";
}
export function initialChess(revision=0):ChessState {
 const back=[ROOK,KNIGHT,BISHOP,QUEEN,KING,BISHOP,KNIGHT,ROOK];
 const state:ChessState={board:[...back.map(x=>-x),...Array(8).fill(-PAWN),...Array(32).fill(0),...Array(8).fill(PAWN),...back],turn:1,rights:15,ep:-1,halfmove:0,ply:0,revision,result:"playing",history:[]};
 state.history=[positionKey(state)];
 return state;
}
function sameMove(a:ChessMove,b:ChessMove){return a.from===b.from&&a.to===b.to&&a.promotion===b.promotion;}
export function advanceChess(state:ChessState,move:ChessMove):ChessState|null{
 if(!legalChessMoves(state).some(m=>sameMove(m,move)))return null;
 const {board,turn,rights}=state,kind=Math.abs(board[move.from]);
 const capture=board[move.to]!==0||kind===PAWN&&move.to===state.ep&&col(move.from)!==col(move.to);
 let nextRights=rights;
 if(kind===KING)nextRights&=~kingBits(turn);
 if(kind===ROOK)nextRights&=~rookRights(move.from);
 if(Math.abs(board[move.to])===ROOK)nextRights&=~rookRights(move.to);
 const irreversible=kind===PAWN||capture||nextRights!==rights;
 const next:ChessState={board:movedBoard(state,move),turn:-turn as Side,rights:nextRights,
  ep:kind===PAWN&&Math.abs(move.to-move.from)===16?(move.to+move.from)/2:-1,
  halfmove:kind===PAWN||capture?0:state.halfmove+1,ply:state.ply+1,revision:state.revision+1,
  result:"playing",history:irreversible?[]:state.history.slice(-100)};
 next.history.push(positionKey(next));next.result=evaluate(next);
 return next;
}
const integer=(n:unknown,min:number,max:number)=>Number.isInteger(n)&&Number(n)>=min&&Number(n)<=max;
export function validChessState(value:unknown):value is ChessState {
 if(!value||typeof value!=="object")return false;
 const s=value as ChessState;
 if(!Array.isArray(s.board)||s.board.length!==64||!s.board.every(n=>integer(n,-KING,KING))||
  (s.turn!==1&&s.turn!==-1)||!integer(s.rights,0,15)||!integer(s.ep,-1,63)||!integer(s.halfmove,0,100)||
  !integer(s.ply,0,1e6)||!integer(s.revision,s.ply,1e6)||!Array.isArray(s.history)||s.history.length<1||s.history.length>101||
  !s.history.every(v=>typeof v==="string"&&v.length<=80&&/^[.pnbrqkPNBRQK]{64}:-?1:\d{1,2}:-?\d{1,2}$/.test(v)))return false;
 for(const side of [-1,1] as Side[]){
  const pieces=s.board.filter(p=>p*side>0);
  if(pieces.length>16||pieces.filter(p=>p===side*KING).length!==1||pieces.filter(p=>p===side*PAWN).length>8)return false;
  if((s.rights&kingBits(side))&&s.board[kingHome(side)]!==side*KING)return false;
 }
 if(s.board.slice(0,8).concat(s.board.slice(56)).some(p=>Math.abs(p)===PAWN))return false;
 for(const [at,p] of [[63,ROOK],[56,ROOK],[7,-ROOK],[0,-ROOK]])if((s.rights&rookRights(at))&&s.board[at]!==p)return false;
 if(s.ep>=0&&(row(s.ep)!==(s.turn===1?2:5)||s.board[s.ep]!==0||s.board[s.ep+s.turn*8]!==-s.turn*PAWN||s.board[s.ep-s.turn*8]!==0))return false;
 if(chessCheck(s,-s.turn as Side)||s.history.at(-1)!==positionKey(s))return false;
 return s.result===evaluate(s);
}
function copy(s:ChessState):ChessState{return {...s,board:s.board.slice(),history:s.history.slice()};}

// A revision is part of each action. A delayed move/reset can never mutate
// a newer round; the host's complete board snapshot rolls back optimistic
// selections and moves after simultaneous-player contention.
export function encodeChessMove(move:ChessMove,revision:number){
 return (revision*6+(move.promotion??0))*4096+move.from*64+move.to;
}
export function decodeChessMove(value:number):{move:ChessMove;revision:number}|undefined{
 if(!Number.isSafeInteger(value)||value<0)return;
 const head=Math.floor(value/4096),promotion=head%6,revision=Math.floor(head/6),cells=value%4096;
 if(promotion===1||revision>1e6)return;
 return {move:{from:Math.floor(cells/64),to:cells%64,...(promotion?{promotion:promotion as Promotion}:{})},revision};
}
export function createChessGame(){
 let state=initialChess(),selection=-1,legal=legalChessMoves(state);
 const replace=(next:ChessState)=>{state=next;selection=-1;legal=legalChessMoves(next);};
 return {
  state:()=>copy(state),selected:()=>selection,legal:()=>legal.map(m=>({...m})),
  select(i:number){if(!validSquare(i))return;if(legal.some(m=>m.from===i))selection=i;else if(!legal.some(m=>m.from===selection&&m.to===i))selection=-1;},
  targets(i:number){return legal.filter(m=>m.from===selection&&m.to===i).map(m=>({...m}));},
  receive(value:number){
   const packet=decodeChessMove(value);
   if(!packet||packet.revision!==state.revision)return false;
   const next=advanceChess(state,packet.move);if(!next)return false;
   replace(next);return true;
  },
  reset(revision:number){if(revision!==state.revision)return false;replace(initialChess(state.revision+1));return true;},
  set(next:unknown,authoritative=false){
   if(!validChessState(next))return false;
   if(!authoritative&&next.revision<state.revision)return false;
   if(JSON.stringify(next)===JSON.stringify(state))return true;
   replace(copy(next));return true;
  }
 };
}
