import type {Engine,Port,Dev} from "../engine";
import type {createStemTransport} from "../stem-transport";
import type {createCinemaPlayer} from "../../movie";
import {CHANNELS,CHANNEL_COUNT,LAYOUT,channelGroup} from "../channels";
import {rendererDiagnostics} from "../motion";
import {traceSpeaker,channelLabel,deviceReadiness,type DeviceReadiness} from "./route-model.ts";
import type {RackWorkspace} from "./workspace.ts";

const statusText:Record<DeviceReadiness,string>={"always-on":"Passive / local","off":"Off","waiting-context":"Audio context standby","no-supply":"Upstream supply off","starting":"Starting","ready":"Ready","degraded":"Reduced DSP capability"};
function readiness(e:Engine,d:Dev){
 if(d.def.id==="pow")return d.st.main===1?"ready":"off";
 return deviceReadiness(d.def.stage,d.st.pwr===1,Boolean(e.ctx&&e.ctx.state==="running"),Boolean(e.mains[d.def.stage]),
    !d.def.ready||d.def.ready(d,e),d.def.id==="avp"&&typeof d.n.workState==="string"&&d.n.workState.includes("unavailable"));
}
const el=<K extends keyof HTMLElementTagNameMap>(tag:K,text?:string)=>{const item=document.createElement(tag);if(text)item.textContent=text;return item;};
function setText(node:HTMLElement,text:string){if(node.textContent!==text)node.textContent=text;}
function signalText(e:Engine,p:Port,lane:number){
 const width=p.def.ch??1;
 const index=lane>=0?[lane]:Array.from({length:width},(_,i)=>i);
 if(index.some(i=>i>=width))return "Lane not available";
 const values=index.map(i=>e.meter(p,i));
 const live=values.find(v=>v.state==="signal");
 if(live){const peak=Math.max(...values.filter(v=>v.state==="signal").map(v=>v.peak));return (values.some(v=>v.clip)?"CLIP · ":"")+"Signal · "+peak.toFixed(1)+" dBFS";}
 if(values.some(v=>v.state==="unmeasured"||v.state==="stale"))return "Sampling…";
 if(values.every(v=>v.state==="inactive"))return "Inactive";
 return "Measured silence";
}
export function routingPanel(e:Engine,movie:ReturnType<typeof createCinemaPlayer>,stems:ReturnType<typeof createStemTransport>,workspace:RackWorkspace,resetWorkspace:()=>void){
 const panel=el("section");panel.className="rack-routing";panel.setAttribute("aria-label","Rack routing and audio diagnostics");
 const title=el("h2","Signal path / diagnostics"),diagnostics=el("div");diagnostics.className="rack-diagnostics";
 const summary=el("p");summary.setAttribute("role","status");
 const ready=el("div");ready.className="rack-ready-grid";
 const channels=el("div");channels.className="rack-channel-grid";
 const path=el("ol");path.className="rack-signal-path";
 const channelSelect=el("select");channelSelect.setAttribute("aria-label","Inspect speaker");
 const channelButtons=CHANNELS.map((name,i)=>{
  channelSelect.add(new Option(name+" · "+channelGroup(i),String(i)));
  const button=el("button",name);button.type="button";button.setAttribute("aria-label","Inspect speaker "+name);
  button.onclick=()=>selectChannel(i);channels.append(button);return button;
 });
 const label=el("label","Speaker path ");label.append(channelSelect);
 channelSelect.onchange=()=>selectChannel(Number(channelSelect.value));
 const edit=el("div");edit.className="rack-patch-editor";
 const inspect=el("input");inspect.type="checkbox";inspect.checked=workspace.get().inspectOnly;
 const inspectLabel=el("label"," Inspect only (no patch changes)");inspectLabel.prepend(inspect);
 const from=el("select"),to=el("select"),connect=el("button","Connect"),disconnect=el("button","Disconnect input"),message=el("p");
 from.setAttribute("aria-label","Patch output port");to.setAttribute("aria-label","Patch input port");message.setAttribute("role","status");
 const outPorts=e.devs.flatMap(d=>d.ports.filter(p=>p.def.dir==="out"));
 const inPorts=e.devs.flatMap(d=>d.ports.filter(p=>p.def.dir==="in"));
 for(const p of outPorts)from.add(new Option(p.label,p.key));
 for(const p of inPorts)to.add(new Option(p.label,p.key));
 const byPort=new Map([...outPorts,...inPorts].map(p=>[p.key,p]));
 const check=()=>{
  const a=byPort.get(from.value),b=byPort.get(to.value);
  const result=a&&b?e.check(a,b):undefined;
  connect.disabled=inspect.checked||!result?.ok;disconnect.disabled=inspect.checked||!b?.cables.length;
  from.disabled=to.disabled=false;
  const actual=b?.cables[0];
  setText(message,inspect.checked?("Read-only • "+(actual?"Input patched from "+actual.a.label:"Input unpatched")):result?.ok?"Patch available.":result?.msg||"Select an output and input.");
 };
 inspect.onchange=()=>{workspace.update({inspectOnly:inspect.checked});check();};
 from.onchange=to.onchange=check;
 connect.onclick=()=>{if(inspect.checked)return;const a=byPort.get(from.value),b=byPort.get(to.value);if(!a||!b)return;e.ensure();const result=e.plug(a,b);refresh(true);setText(message,result.ok?(result.msg||"Connected "+a.label+" to "+b.label):result.msg);};
 disconnect.onclick=()=>{if(inspect.checked)return;const b=byPort.get(to.value),c=b?.cables[0];if(c){e.unplug(c);refresh(true);setText(message,"Disconnected "+b.label);}};
 edit.append(el("h3","Patch editor"),inspectLabel,from,to,connect,disconnect,message);
 const reset=el("button","Restore default workspace");reset.onclick=()=>{workspace.reset();resetWorkspace();panel.scrollTop=0;inspect.checked=true;selectChannel(0,false);check();};
 panel.append(title,diagnostics,el("h3","Rack readiness · this device"),ready,el("h3","Inspect a physical speaker"),label,channels,summary,path,edit,reset);
 let selected=workspace.get().channel,signature="",last=-Infinity;
 const readyRows=e.devs.map(d=>{const row=el("div"),name=el("strong",d.def.name),status=el("span");row.append(name,status);ready.append(row);return {d,row,status};});
 const readings:{node:HTMLElement;port:Port;lane:number}[]=[];
 function selectChannel(index:number,store=true){if(!Number.isInteger(index)||index<0||index>=CHANNEL_COUNT)return;selected=index;channelSelect.value=String(index);if(store)workspace.update({channel:index});signature="";refresh(true);}
 function refresh(force=false,measure=true){
  if(panel.hidden)return;
  const now=performance.now();if(!force&&now-last<150)return;last=now;
  const avp=e.dev("avp"),dcp=e.dev("dcp"),matrix=e.dev("vmx");
  const cableRows=e.cables.map(c=>({from:c.a.key,to:c.b.key,mode:c.mode}));
  const state={avpInput:avp.st.in,testTone:avp.st.tt,matrixA:matrix.st.a,matrixB:matrix.st.b,dcpInput:dcp.st.in};
  const key=JSON.stringify([selected,state,cableRows]);
  if(key!==signature){
   signature=key;readings.length=0;path.replaceChildren();
   const trace=traceSpeaker(cableRows,selected,state);
   const mapped=channelLabel(trace.rendererChannel);
   setText(summary,"Physical "+CHANNELS[selected]+" • renderer "+mapped+
    (trace.rendererChannel===undefined?"":trace.rendererChannel!==selected?" • CROSS-PATCHED":" • matched")+" • "+trace.reason);
   for(const step of trace.steps.slice().reverse()){
    const p=byPort.get(step.port),li=el("li"),meter=el("span");
    const text=el("strong",(p?.label??step.port)+(step.lane>=0&&(p?.def.ch??1)>1?" · lane "+(step.lane+1):step.lane<0?" · mixed source":"")+(step.mode&&step.mode!=="ok"?" · "+step.mode:""));
    li.append(text,meter);path.append(li);if(p)readings.push({node:meter,port:p,lane:step.lane});
   }
   for(const [i,button] of channelButtons.entries()){
    const port=e.dev("spk").ports[i];button.setAttribute("aria-pressed",String(i===selected));
    button.dataset.patched=port.cables.length?"1":"0";
   }
   check();
  }
  for(const {d,row,status} of readyRows){const s=readiness(e,d);row.dataset.status=s;setText(status,statusText[s]);}
  for(const item of readings)setText(item.node,measure?signalText(e,item.port,item.lane):"Measurements local to open monitor");
  const dsp=rendererDiagnostics(),clock=e.latency(),ctx=e.ctx,pcm=stems.state(),v=movie.media();
  const selection=avp.def.ctls.find(c=>c.id==="in");
  const inputName=selection?.k==="select"?selection.opts[avp.st.in]:"Unknown input";
  const lines=[
    "Requested power and patch are shared; context, DSP and signal measurements are local.",
    "Virtual speaker layout "+LAYOUT+" / "+CHANNEL_COUNT+" independent feeds",
    ctx?"Browser AudioContext "+ctx.sampleRate+" Hz · "+ctx.state+" · destination "+ctx.destination.channelCount+" ch (max "+ctx.destination.maxChannelCount+")":"Audio context has not started",
    "AVP input "+inputName+" · "+(avp.st.mu?"Muted":"Programme enabled"),
    "Object renderer "+dsp.mode+" · upmix "+(dsp.upmixRequested?"requested":"not requested")+(dsp.mode==="worklet"?" · native multichannel activity bypass is automatic":""),
    String(avp.n.workState??"Stem DSP on standby"),
    clock?"Reported latency: base "+(clock.baseMs??"unavailable")+" ms · output "+(clock.outputMs??"unavailable")+" ms · quantum "+clock.quantumMs?.toFixed(2)+" ms":"Latency unavailable",
    pcm.channelCount&&pcm.sampleRate?"PCM loaded: "+pcm.channelCount+" channels at "+pcm.sampleRate+" Hz · "+pcm.status:"No discrete PCM programme loaded",
    v?.error?"Media decoder error":v&&v.readyState>=3?"Browser media buffered for playback":v&&v.readyState>=1?"Media metadata ready; buffering":v?.currentSrc?"Media not prepared":"No browser media selected",
    "Browser media source channel count/sample rate are not reported by HTML media; the HDMI bus is configured for eight virtual channels.",
  ];
  setText(diagnostics,lines.join("\n"));
 }
 function show(sample=true){panel.hidden=false;selected=workspace.get().channel;channelSelect.value=String(selected);inspect.checked=workspace.get().inspectOnly;signature="";refresh(true,sample);}
 panel.hidden=true;
 return {panel,show,refresh};
}
