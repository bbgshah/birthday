// An open water garden between the conservatory and observatory, on the
// formerly unused western lawn. The central aisle connects to the house.
export const KOI_ROOM="koi" as const;
export const KOI={x1:-20.4,x2:-11.2,z1:-12.8,z2:-2.6,x:-15.8,z:-7.7,height:2.6} as const;
export const KOI_ENTRY={x:KOI.x2,z:KOI.z,width:2.6} as const;
export const KOI_PATH={x:(KOI_ENTRY.x+2.9)/2,z:KOI_ENTRY.z,width:2.9-KOI_ENTRY.x,depth:2.6} as const;
export const KOI_PONDS=[-10.7,-4.7].map((z,i)=>({x:-14.8,z,width:5.7,depth:3.2,feedDirection:i===0?1:-1,water:.43}));
export const KOI_SEATS=[-11.5,-9.9,-5.5,-3.9].map(z=>({x:-19.35,z}));
export const KOI_LIGHTS=[-12.2,-3.2].flatMap(z=>[-19.94,-11.64].map(x=>({x,y:2.13,z})));
export const KOI_CONTROL={x:-19.55,z:-7.7} as const;
