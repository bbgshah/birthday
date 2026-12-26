// New detached reading and games pavilion on the undeveloped north lawn.
export const LIBRARY_ROOM="library" as const;
export const LIBRARY={x1:23.8,x2:33.8,z1:-32,z2:-18.5,x:28.8,z:-25.25,height:4.25} as const;
export const LIBRARY_ENTRY={x:LIBRARY.x1,z:-24.95,width:2.6} as const;
// Join the current rear walkway (x=18, width=2.85) without moving it.
export const LIBRARY_PATH={x:(19.425+LIBRARY_ENTRY.x)/2,z:LIBRARY_ENTRY.z,width:LIBRARY_ENTRY.x-19.425,depth:2.65} as const;
export const DRAUGHTS_TABLE={x:28.8,z:-25.25,y:.845,cell:.145} as const;
export const LIBRARY_LIGHTS=[-29,-25,-21].flatMap(z=>[26,31.6].map(x=>({x,y:3.65,z})));
export const LIBRARY_SEATS=[{x:25.35,z:-20.8,yaw:Math.PI/2},{x:32.25,z:-20.8,yaw:-Math.PI/2}] as const;
type Wall={axis:"x"|"z";at:number;from:number;to:number;solid?:boolean};
export function libraryWalls():Wall[]{
 const b=LIBRARY,d=LIBRARY_ENTRY;
 return [{axis:"x",at:b.z1,from:b.x1,to:b.x2,solid:true},{axis:"x",at:b.z2,from:b.x1,to:b.x2},
 {axis:"z",at:b.x2,from:b.z1,to:b.z2},{axis:"z",at:b.x1,from:b.z1,to:d.z-d.width/2},{axis:"z",at:b.x1,from:d.z+d.width/2,to:b.z2}];
}
