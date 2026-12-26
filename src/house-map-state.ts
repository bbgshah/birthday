export const MAP_PREF_KEY="birthday-house-map-v1";
export type MapPreferences={target:string;guidance:boolean;interactionHints:boolean;tour:"off"|"guided"|"discovery";completed:string[];revealed:boolean};
export const DEFAULT_MAP_PREF:MapPreferences={target:"",guidance:false,interactionHints:false,tour:"off",completed:[],revealed:false};
const validId=(v:unknown):v is string=>typeof v==="string"&&/^[\w-]{1,60}$/.test(v);
export function normalizeMapPrefs(v:unknown):MapPreferences{
 const p=v&&typeof v==="object"?v as Partial<MapPreferences>:{};
 return {target:validId(p.target)?p.target:"",guidance:p.guidance===true,interactionHints:p.interactionHints===true,tour:p.tour==="guided"||p.tour==="discovery"?p.tour:"off",
 completed:Array.isArray(p.completed)?[...new Set(p.completed.filter(validId))].slice(0,128):[],revealed:p.revealed===true};
}
let live:MapPreferences|undefined;
export function mapPrefs(){
 if(!live){try{live=normalizeMapPrefs(JSON.parse(localStorage.getItem(MAP_PREF_KEY)||"null"));}catch{live=normalizeMapPrefs(null);}}
 return {...live,completed:[...live.completed]};
}
export function setMapPrefs(patch:Partial<MapPreferences>){
 live=normalizeMapPrefs({...mapPrefs(),...patch});
 try{localStorage.setItem(MAP_PREF_KEY,JSON.stringify(live));}catch{}
 if(typeof window!=="undefined")window.dispatchEvent(new Event("house-map:preferences"));
}
export const TOUR_STOPS=[
 {id:"foyer",clue:"Find the two curved staircases surrounding the open rotunda.",detail:"The curved stairs connect the estate's ground and upper galleries."},
 {id:"westGames",clue:"Find the green cloth table with six dark pockets.",detail:"The west games room has the billiards table."},
 {id:"gallery",clue:"Reach the upper walkway overlooking the rotunda.",detail:"Explore the glass-balustrade gallery and suite entrances."},
 {id:"L2",clue:"Find the upstairs suite named for the garden.",detail:"The garden suite features its own fixtures and desk."},
 {id:"L1",clue:"Use the rear lift landing to reach the original birthday bedroom.",detail:"The original room opens to the birthday balcony."},
 {id:"L1-balcony",clue:"Find the birthday cake and interactive candles on the enclosed balcony.",detail:"The original birthday balcony offers a quiet moment beside the cake."},
 {id:"auditorium",clue:"Find the curved cinema screen on the basement floor.",detail:"The auditorium uses a wide curved screen and spatial loudspeaker system."},
 {id:"speaker-gallery",clue:"Look behind the auditorium for the rail-mounted speakers.",detail:"The service gallery has wiring, machinery and moving loudspeaker mounts."},
 {id:"conservatory",clue:"Find the glass reading pavilion on the western garden path.",detail:"The conservatory overlooks the garden."},
 {id:"koi",clue:"Find two raised ponds with moving fish.",detail:"The koi courtyard has native pond circulation and seating."},
 {id:"library",clue:"Find the draughts table in the north library.",detail:"The library offers a shared physical board game."},
 {id:"observatory",clue:"Follow the garden walkway to the open-air telescope.",detail:"The observatory terrace faces the sky."},
 {id:"atelier",clue:"Find the polished turning sculpture in a garden gallery.",detail:"The atelier displays original abstract art."},
] as const;
