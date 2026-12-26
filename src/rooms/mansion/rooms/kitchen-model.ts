// Fictional plating activity. Fixed symbols only: no real recipes, timing,
// temperature, ingredient or physical appliance instructions.
export const KITCHEN_BOUNDS={x1:4,x2:10.8,z1:-10,z2:-3} as const;
export const KITCHEN_APPLIANCES=[
 {id:"palette",label:"Cooktop palette display",channel:"tap:kitchen-palette",point:{x:7.50,y:.98,z:-7.84},size:[.56,.20,.66]},
 {id:"presentation",label:"Oven presentation display",channel:"tap:kitchen-presentation",point:{x:8.20,y:.68,z:-7.73},size:[.18,.27,1.18]},
 {id:"pantry",label:"Fridge pantry display",channel:"tap:kitchen-pantry",point:{x:5.453,y:1.30,z:-9.28},size:[.18,.76,.57]},
] as const;
export const KITCHEN_BOARD={x:7.52,y:.99,z:-6.95} as const;
export type ApplianceId=typeof KITCHEN_APPLIANCES[number]["id"];
export type KitchenAppliances=Record<ApplianceId,boolean>;
export const initKitchenAppliances=():KitchenAppliances=>({palette:false,presentation:false,pantry:false});
export function kitchenInside(p:{x:number;y:number;z:number}){
 const b=KITCHEN_BOUNDS;return [p.x,p.y,p.z].every(Number.isFinite)&&p.x>=b.x1&&p.x<=b.x2&&p.z>=b.z1&&p.z<=b.z2&&p.y>=.55&&p.y<=2.45;
}
export const PLATING_SYMBOLS=[
 {id:"leaf",label:"Leaf",glyph:"◆",color:"#78cba5"},
 {id:"moon",label:"Moon",glyph:"☾",color:"#b3c8eb"},
 {id:"star",label:"Star",glyph:"✦",color:"#f3cf81"},
 {id:"wave",label:"Wave",glyph:"≈",color:"#74bfc9"},
 {id:"petal",label:"Petal",glyph:"✿",color:"#eaa4ba"},
] as const;
export type PlatingSymbol=typeof PLATING_SYMBOLS[number]["id"];
export const PLATING_CARDS=[
 {title:"Garden constellation",symbols:["leaf","star","moon"]},
 {title:"Moonlit tide",symbols:["moon","wave","petal"]},
 {title:"Bloom and starlight",symbols:["petal","star","leaf"]},
 {title:"Tidal garden",symbols:["wave","leaf","moon"]},
] as const satisfies ReadonlyArray<{title:string;symbols:ReadonlyArray<PlatingSymbol>}>;
export type PlatingState={card:number;symbols:PlatingSymbol[];phase:"compose"|"ready"|"served";completed:number;attempts:number};
export const initialPlating=():PlatingState=>({card:0,symbols:[],phase:"compose",completed:0,attempts:0});
const matches=(s:PlatingState)=>s.symbols.length===3&&PLATING_CARDS[s.card].symbols.every((v,i)=>v===s.symbols[i]);
export type PlatingAction={kind:"symbol";symbol:unknown}|{kind:"clear"}|{kind:"prepare"}|{kind:"present"}|{kind:"next"};
export type PlatingResult={state:PlatingState;message:string};
export function platingStep(s:PlatingState,action:PlatingAction,appliance:KitchenAppliances,powered:boolean):PlatingResult{
 if(!powered)return {state:s,message:"No room supply. Your private plate is saved for this session."};
 switch(action.kind){
  case "symbol":{
   const id=action.symbol;
   if(!appliance.pantry)return {state:s,message:"Switch on the pantry display to choose symbols."};
   if(s.phase!=="compose"||s.symbols.length>=3||!PLATING_SYMBOLS.some(v=>v.id===id))return {state:s,message:"Choose up to three symbols, or clear this plate."};
   return {state:{...s,symbols:[...s.symbols,id as PlatingSymbol]},message:"Symbol added."};
  }
  case "clear":
   if(s.phase==="served")return {state:s,message:"Start the next card to make another plate."};
   return {state:{...s,symbols:[],phase:"compose"},message:"Plate cleared privately."};
  case "prepare":
   if(!appliance.palette)return {state:s,message:"Switch on the palette display to check the pattern."};
   if(s.phase!=="compose")return {state:s,message:"This plate has already been checked."};
   if(!matches(s))return {state:{...s,attempts:Math.min(999,s.attempts+1)},message:"Not quite the card pattern. Clear and try again."};
   return {state:{...s,phase:"ready",attempts:Math.min(999,s.attempts+1)},message:"Pattern matched. Present your virtual plate."};
  case "present":
   if(!appliance.presentation)return {state:s,message:"Switch on the presentation display."};
   if(s.phase!=="ready"||!matches(s))return {state:s,message:"Match the pattern first."};
   return {state:{...s,phase:"served",completed:Math.min(999,s.completed+1)},message:"Virtual plate complete!"};
  case "next":
   if(s.phase!=="served")return {state:s,message:"Complete this card first."};
   return {state:{...s,card:(s.card+1)%PLATING_CARDS.length,symbols:[],phase:"compose"},message:"New private card."};
 }
}
export const kitchenVisible=(state:KitchenAppliances,powered:boolean,inView:boolean)=>powered&&inView&&(state.palette||state.presentation||state.pantry);
