export const STARTUP_STAGES=["modules","renderer","geometry","lighting","warmup","ready"] as const;
export type StartupStage=typeof STARTUP_STAGES[number];
export const startupLabels:Record<StartupStage,string>={
 modules:"Preparing the experience",renderer:"Opening the graphics renderer",geometry:"Building the mansion",
 lighting:"Loading baked lighting",warmup:"Preparing the first room",ready:"Ready"
};
export function startupWatch(now:number,stall=45_000,total=150_000){
 let stage:StartupStage="modules",last=now;
 return {
  report(next:StartupStage,time:number){
   if(STARTUP_STAGES.indexOf(next)<=STARTUP_STAGES.indexOf(stage))return false;
   stage=next;last=time;return true;
  },
  expired(time:number){return time-now>=total?"total":time-last>=stall?"stalled":null;},
  get stage(){return stage;},
  get elapsed(){return last-now;}
 };
}
