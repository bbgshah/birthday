// Existing recreational controls have local interaction ranges. Apply the
// same floor and room constraints at the host with a small motion margin
// for the 100 ms pose cadence. Shared Home and media controls may be remote
// by design; this gate is only for physical momentary game actions.
import {CHESS,CHESS_TABLE} from "./rooms/mansion/chess-layout.ts";
import {COURT,SHOT} from "./rooms/mansion/court-layout.ts";
import {LIBRARY,DRAUGHTS_TABLE} from "./rooms/mansion/library-layout.ts";
import {PIANO} from "./rooms/auditorium/layout.ts";
type Point={x:number;y:number;z:number};
const near=(p:Point,x:number,z:number,r:number)=>Math.hypot(p.x-x,p.z-z)<=r;
const inside=(p:Point,b:{x1:number;x2:number;z1:number;z2:number})=>
  p.x>=b.x1-.45&&p.x<=b.x2+.45&&p.z>=b.z1-.45&&p.z<=b.z2+.45;
const ground=(p:Point)=>p.y>=.6&&p.y<=2.45;
export function physicalActionAllowed(key:string,value:number,p?:Point,toCinema?:(p:Point)=>Point){
  // A delayed release must still stop a sounding note, even if the player
  // has left the piano or their pose expired while a key was held.
  if(key==="piano"&&value<0)return true;
  const physical=["serve","billiards","west-court-shot","west-court-reset","north-library-draughts","north-library-draughts-reset","southeast-chess-move","southeast-chess-reset","piano"].includes(key);
  if(!physical)return true; // retain extensibility for nonphysical actions
  if(!p)return false;
  switch(key){
    case "serve":return ground(p)&&near(p,28.55,5.75,3.6);
    case "billiards":return ground(p)&&near(p,7.55,4.8,3.6);
    case "west-court-shot":return ground(p)&&inside(p,COURT)&&near(p,SHOT.x,SHOT.z,4.3);
    case "west-court-reset":return ground(p)&&inside(p,COURT)&&near(p,-7.1,COURT.z-.94,3.3);
    case "north-library-draughts":
    case "north-library-draughts-reset":return ground(p)&&inside(p,LIBRARY)&&near(p,DRAUGHTS_TABLE.x,DRAUGHTS_TABLE.z,4.0);
    case "southeast-chess-move":
    case "southeast-chess-reset":return ground(p)&&inside(p,CHESS)&&near(p,CHESS_TABLE.x,CHESS_TABLE.z,4.1);
    case "piano":{
      const local=toCinema?.(p);
      return !!local&&ground(local)&&near(local,PIANO.x+1.85,PIANO.z,4.4);
    }
    default:return true;
  }
}

// These persistent game objects are derived by the host from accepted
// actions. Guest score/board deltas may never resurrect a prior round.
export function authoritativeGameChannel(key:string){
  if(key==="west-court-shot"||key==="west-court-reset")return "tap:west-court-score";
  if(key==="southeast-chess-move"||key==="southeast-chess-reset")return "tap:southeast-chess-board";
  if(key==="north-library-draughts"||key==="north-library-draughts-reset")return "tap:north-library-board";
  if(key==="house-puzzle-tap"||key==="house-puzzle-reset")return "tap:house-puzzle-board";
}
export const hostGameChannel=(key:string)=>key==="tap:west-court-score"||key==="tap:north-library-board"||key==="tap:southeast-chess-board"||key==="tap:house-puzzle-board";
