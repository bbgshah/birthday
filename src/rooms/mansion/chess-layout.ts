// Southeast tabletop lounge occupies the vacant lawn between the east
// tree avenue and the art atelier. The mansion and prior pavilions remain
// unchanged. A flush L-shaped connection begins at the atelier approach.
import {ATELIER_PATH} from "./atelier-layout.ts";
export const CHESS_ROOM="chess" as const;
export const CHESS={x1:36.8,x2:48.8,z1:13.55,z2:19.15,x:42.8,z:16.35,height:3.85} as const;
export const CHESS_ENTRY={x:CHESS.x1,z:CHESS.z,width:2.52} as const;
const pathNorth=CHESS.z-1.28,pathSouth=ATELIER_PATH.z-ATELIER_PATH.depth/2;
export const CHESS_PATHS=[
 {x:34.5,z:(pathNorth+pathSouth)/2,width:2.6,depth:pathSouth-pathNorth},
 {x:(35.8+CHESS.x1)/2,z:CHESS.z,width:CHESS.x1-35.8,depth:2.56}
] as const;
export const CHESS_TABLE={x:CHESS.x,z:CHESS.z,y:.87,cell:.171} as const;
export const CHESS_SEATS=[{x:CHESS.x,z:CHESS.z-1.24,yaw:Math.PI,side:-1},{x:CHESS.x,z:CHESS.z+1.24,yaw:0,side:1}] as const;
export const CHESS_LIGHTS=[-3.65,0,3.65].flatMap(dx=>[-1.95,1.95].map(dz=>({x:CHESS.x+dx,y:3.34,z:CHESS.z+dz})));
type Wall={axis:"x"|"z";at:number;from:number;to:number;solid?:boolean};
export function chessWalls():Wall[]{
 const b=CHESS,d=CHESS_ENTRY;
 return [{axis:"x",at:b.z1,from:b.x1,to:b.x2},{axis:"x",at:b.z2,from:b.x1,to:b.x2},
 {axis:"z",at:b.x2,from:b.z1,to:b.z2,solid:true},{axis:"z",at:b.x1,from:b.z1,to:d.z-d.width/2},{axis:"z",at:b.x1,from:d.z+d.width/2,to:b.z2}];
}
