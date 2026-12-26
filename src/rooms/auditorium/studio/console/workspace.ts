// Local monitor UI settings are intentionally separate from shared rack state
// and the physical desktop snapshot. Never save a PIN, media name or controls.
export type WindowLayout={large:boolean;scroll:number;x?:number;y?:number};
export type Workspace={windows:Record<string,WindowLayout>;device:string;rackDevice:string;matrix:"oa"|"ob";channel:number;inspectOnly:boolean};
const key=(right:boolean)=>"birthday-rack-workspace1-"+(right?"video":"audio");
const finite=(n:unknown,min:number,max:number):number|undefined=>typeof n==="number"&&Number.isFinite(n)?Math.min(max,Math.max(min,n)):undefined;
export const defaultWorkspace=(right:boolean):Workspace=>({windows:Object.create(null),device:right?"ms":"mx",rackDevice:right?"ms":"mx",matrix:"oa",channel:0,inspectOnly:true});
export function sanitizeWorkspace(value:unknown,right:boolean,validDevices:readonly string[],validApps:readonly string[]):Workspace{
 const state=defaultWorkspace(right);
 if(!value||typeof value!=="object")return state;
 const v=value as Partial<Workspace>;
 if(typeof v.device==="string"&&validDevices.includes(v.device))state.device=v.device;
 if(typeof v.rackDevice==="string"&&validDevices.includes(v.rackDevice))state.rackDevice=v.rackDevice;
 if(v.matrix==="oa"||v.matrix==="ob")state.matrix=v.matrix;
 if(Number.isInteger(v.channel)&&v.channel!>=0&&v.channel!<42)state.channel=v.channel!;
 if(typeof v.inspectOnly==="boolean")state.inspectOnly=v.inspectOnly;
 if(v.windows&&typeof v.windows==="object")for(const app of validApps.slice(0,64)){
  if(!Object.hasOwn(v.windows,app))continue;
  const w=v.windows[app];
  if(!w||typeof w!=="object")continue;
  const x=finite(w.x,0,1280),y=finite(w.y,0,720);
  state.windows[app]={large:w.large===true,scroll:finite(w.scroll,0,100000)??0,...(x!==undefined&&y!==undefined?{x,y}:{})};
 }
 return state;
}
export function createRackWorkspace(right:boolean,devices:readonly string[],apps:readonly string[],storage?:Pick<Storage,"getItem"|"setItem"|"removeItem">){
 let io=storage;
 if(!io)try{io=localStorage;}catch{/* unavailable */}
 let state=defaultWorkspace(right);
 try{state=sanitizeWorkspace(JSON.parse(io?.getItem(key(right))||"null"),right,devices,apps);}catch{/* reset invalid save */}
 const save=()=>{try{io?.setItem(key(right),JSON.stringify(state));}catch{/* quota or disabled */}};
 return {
  get:()=>state,
  update(next:Partial<Pick<Workspace,"device"|"rackDevice"|"matrix"|"channel"|"inspectOnly">>){state=sanitizeWorkspace({...state,...next},right,devices,apps);save();},
  window(app:string,layout:WindowLayout){if(!apps.includes(app))return;state=sanitizeWorkspace({...state,windows:{...state.windows,[app]:layout}},right,devices,apps);save();},
  reset(){state=defaultWorkspace(right);try{io?.removeItem(key(right));}catch{/* unavailable */}},
 };
}
export type RackWorkspace=ReturnType<typeof createRackWorkspace>;
