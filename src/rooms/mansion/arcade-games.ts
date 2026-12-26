// Local cabinet challenges. The monotonic cabinet clock excludes inactive
// time and is never sourced from another player's wall clock.
export type ArcadeGame="pulse"|"memory"|"reaction";
export type ArcadePhase="idle"|"wait"|"show"|"play"|"feedback"|"done";
export type ArcadeRound={game:ArcadeGame;phase:ArcadePhase;score:number;best:number;round:number;cue:number;meter:number;message:string};
const MAX_ROUNDS=5;
export function createArcadeGame(game:ArcadeGame,random=Math.random){
 let phase:ArcadePhase="idle",t=0,at=0,deadline=0,round=0,score=0,best=0,cue=-1,pattern:number[]=[],index=0,message="Press START";
 function nextInt(n:number){const value=random();return Math.floor(Math.min(.999999,Math.max(0,Number.isFinite(value)?value:0))*n);}
 function finish(){phase="done";cue=-1;best=Math.max(best,score);message="Round complete · START to replay";}
 function begin(){
  round++;cue=-1;index=0;at=t;
  if(game==="memory"){pattern.push(nextInt(4));phase="show";deadline=t+pattern.length*.78;message="Watch the sequence";cue=pattern[0];}
  else if(game==="reaction"){phase="wait";deadline=t+1.15+nextInt(2000)/1000;message="Wait for a lit button";}
  else {phase="play";deadline=t+3;message="Stop the marker in the centre";}
 }
 function result(points:number,text:string){
  score+=points;best=Math.max(best,score);phase="feedback";at=t;deadline=t+1.05;cue=-1;message=text;
 }
 function tick(dt:number){
  if(!Number.isFinite(dt)||dt<=0||phase==="idle"||phase==="done")return;
  t+=Math.min(dt,.1);
  if(phase==="feedback"&&t>=deadline){if(round>=MAX_ROUNDS)finish();else begin();}
  else if(game==="memory"&&phase==="show"){
   if(t>=deadline){phase="play";at=t;deadline=t+Math.max(5,pattern.length*2);cue=-1;message="Repeat the sequence";}
   else {const elapsed=t-at,slot=Math.floor(elapsed/.78);cue=elapsed% .78<.48?pattern[slot]:-1;}
  } else if(game==="reaction"&&phase==="wait"&&t>=deadline){
   phase="play";at=t;deadline=t+1.5;cue=nextInt(4);message="NOW!";
  } else if(phase==="play"&&t>=deadline){
   if(game==="memory"){message="Time up";finish();}else result(0,"Too late · 0");
  }
 }
 function press(button:number){
  if(!Number.isInteger(button)||button<0||button>4)return false;
  if(button===4){if(phase!=="idle"&&phase!=="done")return false;round=0;score=0;pattern=[];begin();return true;}
  if(game==="reaction"&&phase==="wait"){result(0,"Too early · 0");return true;}
  if(phase!=="play")return false;
  if(game==="memory"){
   if(button!==pattern[index]){finish();message="Sequence missed · START to replay";return true;}
   index++;score+=20;best=Math.max(best,score);if(index===pattern.length)result(30,"Sequence correct +30");else message="Correct · "+index+" / "+pattern.length;
  }else if(game==="reaction"){
   const ms=Math.round((t-at)*1000);
   result(button===cue?Math.max(5,100-Math.floor(ms/12)):0,button===cue?ms+" ms reaction":"Wrong button · 0");
  }else{
   const points=Math.round(100*Math.max(0,1-Math.abs(pulseMeter()-.5)*4));
   result(points,points+" points · "+(points>90?"Perfect!":points>50?"Great":"Try the centre"));
  }
  return true;
 }
 function pulseMeter(){const p=(t-at)*(1.25+round*.14);return Math.abs(p%2-1);}
 function view():ArcadeRound{return {game,phase,score,best,round,cue,meter:game==="pulse"&&phase==="play"?pulseMeter():0,message};}
 function stop(){phase="idle";cue=-1;message="Press START";score=0;round=0;pattern=[];}
 return {tick,press,view,stop};
}
