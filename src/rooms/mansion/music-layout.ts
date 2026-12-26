// Detached music pavilion: rehearsal, studio control and isolated booth.
export const MUSIC_ROOM="music" as const;
export const MUSIC={x1:-20,x2:-11.6,z1:-29.5,z2:-15.5,x:-15.8,z:-22.5,height:3.70} as const;
export const MUSIC_ENTRY={x:MUSIC.x2,z:-22.4,width:2.25} as const;
// The connector threads the open gap west of the Observatory, then joins
// the existing Koi east approach without covering an authored building.
export const MUSIC_PATHS=[
 {x:-10.75,z:-22.4,width:1.70,depth:2.25},
 {x:-9.95,z:-15.05,width:2.16,depth:14.7},
] as const;
export const MUSIC_BOOTH_Z=-24.6;
export const MUSIC_REHEARSAL_Z=-20.1;
export const MUSIC_INNER_DOOR={x:-13.02,width:1.35} as const;
export const MUSIC_DESK={x:-16.7,z:-23.58,width:3.5,depth:.85} as const;
export const MUSIC_KEYS={x:-17.1,z:-17.02,width:2.4,depth:.70} as const;
export const MUSIC_MIC={x:-17.4,z:-27.45} as const;
export const MUSIC_LIGHTS=[
 {x:-17.8,z:-27.3,y:3.28},{x:-13.8,z:-27.3,y:3.28},
 {x:-17.8,z:-22.7,y:3.28},{x:-13.8,z:-22.7,y:3.28},
 {x:-17.8,z:-17.7,y:3.28},{x:-13.8,z:-17.7,y:3.28},
] as const;
export function musicRoomAt(x:number,z:number){
 if(x<MUSIC.x1||x>MUSIC.x2||z<MUSIC.z1||z>MUSIC.z2)return null;
 return z<MUSIC_BOOTH_Z?"booth":z>MUSIC_REHEARSAL_Z?"rehearsal":"control";
}
export function musicOuterWalls(){
 const b=MUSIC,e=MUSIC_ENTRY;
 return [
  {axis:"x",at:b.z1,from:b.x1,to:b.x2},{axis:"x",at:b.z2,from:b.x1,to:b.x2},
  {axis:"z",at:b.x1,from:b.z1,to:b.z2},
  {axis:"z",at:b.x2,from:b.z1,to:e.z-e.width/2},{axis:"z",at:b.x2,from:e.z+e.width/2,to:b.z2},
 ] as const;
}

// Thin acoustic walls must be represented explicitly in the directional
// compiler (the generic block threshold skips their 24 cm thickness).
export function musicBakeOccluders(){
 const b=MUSIC;const result:{min:[number,number,number];max:[number,number,number]}[]=[];
 for(const w of musicOuterWalls()){
  if(w.axis==="x")result.push({min:[w.from,0,w.at-.12],max:[w.to,b.height,w.at+.12]});
  else result.push({min:[w.at-.12,0,w.from],max:[w.at+.12,b.height,w.to]});
 }
 result.push({min:[b.x1,b.height-.02,b.z1],max:[b.x2,b.height+.16,b.z2]});
 const vx1=b.x1+1.4,vx2=b.x1+4.22,door=MUSIC_INNER_DOOR;
 for(const z of [MUSIC_BOOTH_Z,MUSIC_REHEARSAL_Z]){
  for(const [a,c] of [[b.x1+.12,vx1],[vx2,door.x-door.width/2],[door.x+door.width/2,b.x2-.12]])
   result.push({min:[a,0,z-.12],max:[c,b.height,z+.12]});
  result.push({min:[vx1,0,z-.12],max:[vx2,.96,z+.12]});
  result.push({min:[vx1,2.62,z-.12],max:[vx2,b.height,z+.12]});
 }
 return result;
}
