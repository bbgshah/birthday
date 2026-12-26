import {BANK_WIDTH,CHANNELS,CHANNEL_COUNT} from "../channels.ts";
export type RouteCable={from:string;to:string;mode:"ok"|"level"|"none"};
export type RouteState={avpInput:number;testTone:number;matrixA:number;matrixB:number;dcpInput:number};
export type RouteStep={port:string;lane:number;kind:"input"|"output";mode?:"ok"|"level"|"none"};
export type SpeakerTrace={speaker:number;steps:RouteStep[];rendererChannel?:number;complete:boolean;reason:string};
const numbered=(port:string,prefix:string)=>{const m=port.match(new RegExp("^"+prefix+"(\\d+)$"));return m?Number(m[1]):-1;};
// Follow only explicit cables and documented internal fixed bank/amp
// mappings. Do not guess how a stereo programme's object render is mixed.
export function traceSpeaker(cables:readonly RouteCable[],speaker:number,state:RouteState):SpeakerTrace{
 const trace:SpeakerTrace={speaker,steps:[],complete:false,reason:"Unpatched speaker"};
 if(!Number.isInteger(speaker)||speaker<0||speaker>=CHANNEL_COUNT){trace.reason="Unknown speaker";return trace;}
 const incoming=new Map(cables.map(c=>[c.to,c]));
 let target="spk.s"+(speaker+1),lane=0;
 const seen=new Set<string>();
 for(let i=0;i<12;i++){
  if(seen.has(target)){trace.reason="Routing loop";return trace;}
  seen.add(target);trace.steps.push({port:target,lane,kind:"input"});
  const wire=incoming.get(target);
  if(!wire){trace.reason="Nothing patched to "+target;return trace;}
  trace.steps.push({port:wire.from,lane,kind:"output",mode:wire.mode});
  if(wire.mode==="none"){trace.reason="Incompatible signal on "+wire.from;return trace;}
  const [device,port]=wire.from.split(".");
  const pa=numbered(port,"o"),bank=numbered(port,"p");
  if(device==="pa"&&pa>=1&&pa<=CHANNEL_COUNT){target="pa.i"+pa;lane=0;continue;}
  if(device==="io"&&pa>=1&&pa<=CHANNEL_COUNT){target="io.b"+Math.floor((pa-1)/BANK_WIDTH);lane=(pa-1)%BANK_WIDTH;continue;}
  if(device==="avp"&&bank>=0&&bank<3){
   trace.rendererChannel=bank*BANK_WIDTH+lane;
   if(state.testTone){
    trace.complete=true;
    // A fixed calibration selection feeds exactly one renderer lane. A
    // physical speaker may be cross-patched to another lane: the graph is
    // still routable, but that lane is not currently selected for the tone.
    const selected=state.testTone-2;
    trace.reason=state.testTone===1?"AV processor calibration tone":
      "AV processor calibration tone · "+channelLabel(selected)+" selected"+
      (selected===trace.rendererChannel?"":"; "+channelLabel(trace.rendererChannel)+" not selected");
    return trace;
   }
   if(state.avpInput===6){target="avp.b"+bank;continue;}
   const named=["h1","h2","h3","h4","coax","opt"];
   if(state.avpInput===7){trace.reason="AVP stereo line inputs (object render)";return trace;}
   if(!named[state.avpInput]){trace.reason="Unknown AVP source";return trace;}
   target="avp."+named[state.avpInput];
   // The AVP object path can mix input channels; follow the source but
   // use lane -1 to express that there is no one-to-one source lane.
   lane=-1;continue;
  }
  if(device==="dcp"&&(port==="ho"||pa>=1&&pa<=8)){
   const input=["h1","h2","coax"][state.dcpInput];
   if(!input){trace.reason="Unknown cinema processor source";return trace;}
   target="dcp."+input;continue;
  }
  if(device==="vmx"&&(port==="oa"||port==="ob")){
   const input=port==="oa"?state.matrixA:state.matrixB;
   if(!Number.isInteger(input)||input<0||input>3){trace.reason="Unknown matrix source";return trace;}
   target="vmx.i"+(input+1);continue;
  }
  trace.complete=true;trace.reason="Source "+wire.from;return trace;
 }
 trace.reason="Routing depth limit";return trace;
}
export function channelLabel(index:number|undefined){return index===undefined?"Unresolved":CHANNELS[index]??"Unknown";}
export type DeviceReadiness="always-on"|"off"|"waiting-context"|"no-supply"|"starting"|"ready"|"degraded";
export function deviceReadiness(stage:number,requested:boolean,context:boolean,supply:boolean,ready:boolean,degraded=false):DeviceReadiness{
 if(stage===0)return "always-on";
 if(!requested)return "off";
 if(!supply)return "no-supply";
 if(!context)return "waiting-context";
 if(!ready)return "starting";
 return degraded?"degraded":"ready";
}
