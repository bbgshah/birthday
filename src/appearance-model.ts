// Device-local, finite palette IDs: never serialize visual preferences into party state.
export const APPEARANCE_KEY="birthday-local-appearance-v1";
export const DESKTOPS=[
 {id:"birthday",name:"Birthday hearts",colors:["#eeb0c8","#f9cadb","#a88cff"]},
 {id:"midnight",name:"Midnight dunes",colors:["#101c32","#224666","#75c3cb"]},
 {id:"sage",name:"Botanical calm",colors:["#263c39","#668c7c","#d2cb98"]},
 {id:"sand",name:"Warm stone",colors:["#493f37","#a27b5d","#ebd6ae"]},
] as const;
export const PHONE_THEMES=[
 {name:"Original rose",background:"radial-gradient(75% 38% at 88% 24%,rgba(214,140,156,.6),transparent 72%),radial-gradient(70% 30% at 6% 52%,rgba(150,58,86,.55),transparent 72%),radial-gradient(80% 32% at 92% 70%,rgba(226,160,176,.28),transparent 72%),radial-gradient(90% 40% at 30% 100%,rgba(30,6,16,.9),transparent 70%),linear-gradient(168deg,#7b3548 0%,#59213a 38%,#3a1424 72%,#240a16 100%)"},
 {name:"Twilight",background:"linear-gradient(160deg,#1d2671,#c33764)"},
 {name:"Ocean",background:"linear-gradient(160deg,#0f2027,#2c5364)"},
 {name:"Orchid",background:"linear-gradient(160deg,#42275a,#734b6d)"},
 {name:"Sunset",background:"linear-gradient(160deg,#f12711,#f5af19)"},
 {name:"Cosmic",background:"radial-gradient(120% 80% at 70% 10%,#7f5af0,#16161a 70%)"},
] as const;
export const FINISHES=[
 {id:"original",name:"Original",cup:0xb5a590,pot:0xd4b48e,frame:0x3a5147},
 {id:"linen",name:"Linen",cup:0xe9dfca,pot:0xe6ddd0,frame:0x7d8178},
 {id:"slate",name:"Slate",cup:0x596474,pot:0x74808a,frame:0x30383e},
 {id:"olive",name:"Olive",cup:0x839078,pot:0x9ca68a,frame:0x465344},
] as const;
type DesktopId=typeof DESKTOPS[number]["id"];type FinishId=typeof FINISHES[number]["id"];
export type Appearance={desktop:DesktopId;phone:number;cup:FinishId;garden:FinishId;widget:boolean;hudSize:"standard"|"compact"};
export const DEFAULT_APPEARANCE:Appearance={desktop:"birthday",phone:0,cup:"original",garden:"original",widget:false,hudSize:"standard"};
const id=<T extends string>(v:unknown,choices:readonly {id:T}[],fallback:T):T=>choices.some(p=>p.id===v)?v as T:fallback;
export function normalizeAppearance(value:unknown):Appearance{
 const v=value&&typeof value==="object"?value as Partial<Appearance>:{};
 return {desktop:id(v.desktop,DESKTOPS,"birthday"),phone:typeof v.phone==="number"&&Number.isInteger(v.phone)&&v.phone>=0&&v.phone<PHONE_THEMES.length?v.phone:0,cup:id(v.cup,FINISHES,"original"),garden:id(v.garden,FINISHES,"original"),widget:v.widget===true,hudSize:v.hudSize==="compact"?"compact":"standard"};
}
export function calendarMonth(date:Date){
 const y=date.getFullYear(),m=date.getMonth(),first=new Date(y,m,1).getDay(),days=new Date(y,m+1,0).getDate();
 return Array.from({length:Math.ceil((first+days)/7)*7},(_,i)=>i<first||i>=first+days?0:i-first+1);
}
