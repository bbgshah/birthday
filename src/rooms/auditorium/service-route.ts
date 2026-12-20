import {AUDITORIUM as A,WALL,DECK_Y,LOWER_BAYS} from "./layout.ts";
import {rails} from "./studio/objects.ts";
import { edge,backstageFloor,topDeck,level as screenLevel,halfSpan } from "./backstage-route.ts";
import { plantFloor } from "./plant-route.ts";
export const access=LOWER_BAYS[0].x1+3.25;
export const north=A.z1-2,south=A.z2+2,stair=north-2.7,roof=topDeck;
export const rightStair=south+2.7;
// Local lift shaft ends at x=-.55. Mount the gallery hardware outside it.
// Acoustic coordinates remain on the auditorium wall.
export const rearWall=-.35, rearTrack=rearWall+.36, guardX=1.1, outerX=3.7;
export const aisleX=(guardX+outerX)/2;
const climb={start:-16,end:-31,low:DECK_Y,high:roof,count:51};
export const flights=[
  {start:-8,end:-14,low:0,high:DECK_Y,count:20,z:stair},
  {...climb,z:stair},{...climb,z:rightStair}
];
// Graded links bridge the 365 mm offset to the curved screen run.
// Stay between the switchback columns and the outside of the end wall.
export const linkLeft=edge+.16;
const linkRight=A.x1-WALL-.14;
export const links=[-1,1].map(side=>({
  side, start:A.z+side*halfSpan, end:side<0?north+1:south-1,
  l:linkLeft, r:linkRight, low:screenLevel, high:DECK_Y
}));
export const decks=[
  [-8,-6,stair-1,A.z1,0],[-16,-14,stair-1,north-1,DECK_Y],
  [-16,-14,south+1,rightStair+1,DECK_Y],
  [linkLeft,outerX,north-1,north+1,DECK_Y],[linkLeft,outerX,south-1,south+1,DECK_Y],
  [guardX,outerX,north+1,south-1,DECK_Y],
  [-33,-31,stair-1,rightStair+1,roof],[-31,-9,north,south,roof]
];
export function serviceFloor(x:number,z:number,m=.26,level=0){
  for(const link of links){
    const u=(z-link.start)/(link.end-link.start);
    if(x<link.l||x>link.r||u<0||u>1)continue;
    const y=link.low+u*(link.high-link.low);
    if(Math.abs(level-y)<.55)return y;
  }
  const back=backstageFloor(x,z,level);
  if(back!==undefined)return back;
  for(const r of flights) if(level>=r.low-.55 && Math.abs(z-r.z)<=1-m && x<=r.start && x>=r.end)
    return r.low+(r.high-r.low)*(r.start-x)/(r.start-r.end);
  if(Math.abs(level)<.35 && plantFloor(x,z)===0)return 0;
  for(const [l,r,t,b,h] of decks){
    if(Math.abs(level-h)>.6||x<l||x>r||z<t||z>b)continue;
    if(h===roof)for(const rail of rails){
      const p=rail.home;
      if(p.y>A.height&&Math.abs(z-p.z)<.36+m&&Math.abs(x-p.x)<rail.travel+.5+m)return;
    }
    return h;
  }
}
export function serviceWalk(x:number,z:number,h:number,m:number,doorOpen=false){
  // The wall ends at the screen corner. Keep the rear aisle outside its span.
  if(h<.45 && x>A.x1-WALL-m && x<A.x2 && Math.abs(z-A.z1)<m)
    return doorOpen && Math.abs(x-access)<.84-m;
  const y=serviceFloor(x,z,m,h);
  if(y===undefined||Math.abs(y-h)>.35)return false;
  for(const [dx,dz] of [[m,0],[-m,0],[0,m],[0,-m]]){
    if(z+dz>A.z1 && Math.abs(x-access)<.83-m && y===0)continue;
    const v=serviceFloor(x+dx,z+dz,0,h);
    if(v===undefined||Math.abs(y-v)>.36)return false;
  }
  return true;
}
