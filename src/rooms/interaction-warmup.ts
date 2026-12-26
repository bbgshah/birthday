// Optional idle prewarm: no work is queued during startup or active input.
// A compile is not cancelable once handed to Three; cancellation prevents
// future dispatches and ignores late results rather than racing a new GPU.
export const INTERACTION_WARMUP_POLICY={stableMs:1200,cooldownMs:600,minIdleMs:8,maxReservations:6,maxJobs:2} as const;
type IdleSlice={timeRemaining():number};
type Hooks<T>={
 now:()=>number;
 request:(callback:(deadline:IdleSlice)=>void)=>number;
 cancel:(id:number)=>void;
 eligible:(key:string)=>boolean;
 compile:(job:T)=>Promise<boolean|void>;
};
export function createInteractionWarmup<T>(tasks:readonly T[],hooks:Hooks<T>){
 const jobs=tasks.slice(0,INTERACTION_WARMUP_POLICY.maxJobs);
 let key:string|undefined,stableAt:number|undefined,scheduled:number|undefined,busy=false,stopped=false;
 let reservations=0,attempted=0,completed=0,skipped=0,failed=0,nextAt=0;
 let stopReason="";
 function cancelScheduled(){if(scheduled!==undefined){const id=scheduled;scheduled=undefined;try{hooks.cancel(id);}catch{/* optional idle work */}}}
 function stop(reason="canceled"){
  if(stopped)return;
  stopped=true;stopReason=reason;cancelScheduled();jobs.length=0;
 }
 function resetStable(){key=undefined;stableAt=undefined;cancelScheduled();}
 function eligible(zone:string){try{return hooks.eligible(zone);}catch{stop("eligibility failed");return false;}}
 function dispatch(deadline:IdleSlice,expected:string){
  scheduled=undefined;
  if(stopped||busy||!jobs.length)return;
  let idle=0;try{idle=deadline.timeRemaining();}catch{/* fail closed */}
  if(key!==expected||!eligible(expected)||!(idle>=INTERACTION_WARMUP_POLICY.minIdleMs)){
   resetStable();
   if(reservations>=INTERACTION_WARMUP_POLICY.maxReservations)stop("no-idle-budget");
   return;
  }
  const job=jobs.shift()!;
  busy=true;attempted++;
  // Re-check before invoking a native operation, including a callback
  // canceled after dispatch but before its microtask was run.
  void Promise.resolve().then(()=>{
   if(stopped||!eligible(expected)){stop("conditions-changed");return false;}
   return hooks.compile(job);
  }).then(result=>{
   if(stopped)return;
   if(result===false)skipped++;else completed++;
  },()=>{
   if(stopped)return;
   failed++;stop("compile-failed");
  }).finally(()=>{
   busy=false;
   if(stopped)return;
   try{nextAt=hooks.now()+INTERACTION_WARMUP_POLICY.cooldownMs;}catch{stop("clock unavailable");return;}
   if(!jobs.length)stop("complete");
  });
 }
 function observe(now:number,zone:string,healthy:boolean){
  if(stopped||!jobs.length||!Number.isFinite(now))return;
  if(!healthy||!eligible(zone)){resetStable();return;}
  if(zone!==key){resetStable();key=zone;stableAt=now;}
  if(stableAt===undefined)stableAt=now;
  if(busy||scheduled!==undefined||now-stableAt<INTERACTION_WARMUP_POLICY.stableMs||now<nextAt)return;
  if(reservations>=INTERACTION_WARMUP_POLICY.maxReservations){stop("no-idle-budget");return;}
  reservations++;
  nextAt=now+INTERACTION_WARMUP_POLICY.cooldownMs;
  try{scheduled=hooks.request(deadline=>dispatch(deadline,zone));}catch{stop("idle scheduling failed");}
 }
 return{
  observe,stop,pause:resetStable,
  get running(){return !stopped&&(jobs.length>0||busy||scheduled!==undefined);},
  stats:()=>({scheduled:scheduled!==undefined,inFlight:busy,remaining:jobs.length,attempted,completed,skipped,failed,reservations,stopped,stopReason}),
 };
}
