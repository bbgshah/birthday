// Three's common Renderer.Info resets frame totals on its own RAF, which
// need not coincide with our game RAF or an asynchronous diagnostics poll.
// Measure deltas only inside the synchronous actual room draw, without
// mutating info.reset/autoReset (frameCalls also identifies GPU timestamps).
type Counters={calls:number;frameCalls:number;drawCalls:number;triangles:number};
type Info={frame:number;render:Counters};
type Sample={
 drawSerial:number;drawCalls:number|null;triangles:number|null;
 renderInvocations:number|null;drawMode:"off"|"contact"|"ssao-fxaa"|null;
};
const unavailable=(serial=0):Sample=>({drawSerial:serial,drawCalls:null,triangles:null,renderInvocations:null,drawMode:null});
const valid=(n:number)=>Number.isFinite(n)&&n>=0;
const mode=(m:unknown):Sample["drawMode"]=>m==="off"||m==="contact"||m==="ssao-fxaa"?m:null;
export function createDrawMetrics(info:Info){
 let sample=unavailable(),serial=0,retired=false;
 return {
  // Keep the last submitted frame during throttling/idle and after the
  // renderer clears raw info. A lost/retired renderer cannot present it as
  // current data. A replacement renderer owns a fresh empty measurement.
  read(healthy=true):Sample{return healthy&&!retired?{...sample}:unavailable();},
  draw(render:()=>void,getMode:()=>unknown){
   if(retired){render();return;}
   const {frame}=info;
   const before={...info.render};
   try{render();}catch(error){sample=unavailable();throw error;}
   if(retired)return;
   const after=info.render,invocations=after.calls-before.calls;
   if(!Number.isSafeInteger(invocations)||invocations<=0){
    sample=unavailable(serial);return;
   }
   // Cumulative render.calls proves a room submission advanced. Any
   // unexpected internal info reset/version mismatch makes draw counts
   // unavailable instead of reporting zero or an accumulated prior frame.
   serial++;
   const sameWindow=frame===info.frame&&valid(before.frameCalls)&&
     after.frameCalls-before.frameCalls===invocations;
   const draws=after.drawCalls-before.drawCalls,triangles=after.triangles-before.triangles;
   const drawCalls=sameWindow&&valid(before.drawCalls)&&Number.isSafeInteger(draws)&&draws>0?draws:null;
   let actualMode:Sample["drawMode"]=null;
   try{actualMode=mode(getMode());}catch{/* optional diagnostics cannot affect rendering */}
   sample={drawSerial:serial,drawCalls,triangles:drawCalls!==null&&valid(before.triangles)&&valid(triangles)?triangles:null,
     renderInvocations:invocations,drawMode:actualMode};
  },
  retire(){retired=true;sample=unavailable();}
 };
}
