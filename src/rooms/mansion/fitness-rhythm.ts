// A purely virtual, deterministic button-timing score, not a fitness regimen.
export const RHYTHM_BEATS=12,BEAT_SECONDS=.85,HIT_WINDOW=.19;
export const ROUND_SECONDS=RHYTHM_BEATS*BEAT_SECONDS;
export type RhythmState={active:boolean;elapsed:number;hits:number;lastBeat:number;complete:boolean};
export function createFitnessRhythm(){
 let state:RhythmState={active:false,elapsed:0,hits:0,lastBeat:-1,complete:false};
 return{
  state:()=>({...state}),
  start(){state={active:true,elapsed:0,hits:0,lastBeat:-1,complete:false};},
  cancel(){state={active:false,elapsed:0,hits:0,lastBeat:-1,complete:false};},
  step(dt:number){
   if(!state.active||!Number.isFinite(dt)||dt<=0)return;
   state.elapsed=Math.min(ROUND_SECONDS,state.elapsed+Math.min(dt,.15));
   if(state.elapsed>=ROUND_SECONDS){state.active=false;state.complete=true;}
  },
  tap(){
   if(!state.active)return false;
   const beat=Math.floor(state.elapsed/BEAT_SECONDS);
   if(beat>=RHYTHM_BEATS||beat===state.lastBeat||Math.abs(state.elapsed-(beat+.5)*BEAT_SECONDS)>HIT_WINDOW)return false;
   state.lastBeat=beat;state.hits++;return true;
  },
  phase(){return state.active?(state.elapsed%BEAT_SECONDS)/BEAT_SECONDS:0;},
 };
}
