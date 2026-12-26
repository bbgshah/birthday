// East teaching kitchen, an additive spur beyond the occupied campus plots.
export const CHEF_ROOM="chef" as const;
export const CHEF_GROUNDS={x1:57,x2:73,z1:50,z2:71} as const;
export const CHEF_GATE={x:57,z:60.5,width:3} as const;
export const CHEF={x1:59.4,x2:71.4,z1:52,z2:68.7,x:65.4,z:60.35,height:4.1} as const;
export const CHEF_ENTRY={x:CHEF.x1,z:60.5,width:2.7,height:2.80} as const;
export const CHEF_CAPTURE=[62.8,1.65,60.5] as const;
export const CHEF_PATH={x1:56.6,x2:CHEF.x1,z1:59,z2:62} as const;
export const CHEF_APPLIANCES=[
 {id:"palette",label:"Chef island palette display",channel:"tap:chef-palette",point:{x:65.4,y:1,z:56.5},size:[1.25,.24,.75]},
 {id:"presentation",label:"Chef presentation display",channel:"tap:chef-presentation",point:{x:70.27,y:1.27,z:60.5},size:[.24,.67,.82]},
 {id:"pantry",label:"Chef pantry display",channel:"tap:chef-pantry",point:{x:70.27,y:1.35,z:54.5},size:[.24,.88,1.1]},
] as const;
export const CHEF_BOARD={x:65.4,y:1.02,z:60.5} as const;
export const CHEF_SEATS=[63.5,65.4,67.3].map(x=>({x,z:65.75,yaw:0,outZ:64.74}));
export const CHEF_LIGHTS=[62.1,65.4,68.7].flatMap(x=>[55.1,60.35,65.55].map(z=>({x,y:3.63,z,tx:x,tz:z,ty:.9})));
const within=(b:{x1:number;x2:number;z1:number;z2:number},x:number,z:number,m=0)=>x>=b.x1+m&&x<=b.x2-m&&z>=b.z1+m&&z<=b.z2-m;
export function chefGround(x:number,z:number,m=0){return within(CHEF_GROUNDS,x,z,m);}
export function chefSeam(x:number,z:number,m=0){return Math.abs(x-CHEF_GATE.x)<=m+.02&&Math.abs(z-CHEF_GATE.z)<=CHEF_GATE.width/2-m;}
export function chefPath(x:number,z:number,m=0){return within(CHEF_PATH,x,z,-m);}
export function chefInside(p:{x:number;y:number;z:number}){return [p.x,p.y,p.z].every(Number.isFinite)&&within(CHEF,p.x,p.z)&&p.y>.45&&p.y<2.75;}
export function chefWalls(){const b=CHEF,e=CHEF_ENTRY,t=.25,h=b.height;return [
 {x:b.x2-t/2,z:b.z,w:t,d:b.z2-b.z1,bottom:0,top:h},
 ...[b.z1+t/2,b.z2-t/2].map(z=>({x:b.x,z,w:b.x2-b.x1-2*t,d:t,bottom:0,top:h})),
 ...[[b.z1,e.z-e.width/2],[e.z+e.width/2,b.z2]].map(([a,c])=>({x:b.x1+t/2,z:(a+c)/2,w:t,d:c-a,bottom:0,top:h})),
 {x:b.x1+t/2,z:e.z,w:t,d:e.width,bottom:e.height,top:h},
 ];}
export function chefFurniture(){return [
 {x:65.4,z:56.5,w:3.8,d:1.48,bottom:0,top:1.02},
 {x:65.4,z:60.5,w:3.8,d:1.48,bottom:0,top:1.02},
 {x:70.78,z:60.35,w:1.02,d:15.1,bottom:0,top:2.45},
 {x:65.4,z:66.63,w:6.7,d:.8,bottom:0,top:1.02},
 ...CHEF_SEATS.map(p=>({x:p.x,z:p.z,w:.58,d:.62,bottom:0,top:1.08})),
 ];}
export function chefRouteClear(x:number,z:number,margin=.28){return ![...chefWalls(),...chefFurniture()].some(b=>b.bottom<=.34&&b.top>.06&&Math.abs(x-b.x)<=b.w/2+margin&&Math.abs(z-b.z)<=b.d/2+margin);}
// South clerestory has actual opaque jambs; full collision wall remains.
export const CHEF_WINDOWS=[62.25,65.4,68.55].map(x=>({x,z:CHEF.z2-.125,width:2.32,bottom:2.20,top:3.34}));
export function chefOpaqueWalls(){
 const wall=chefWalls(),south=wall.find(w=>w.z===CHEF.z2-.125)!;
 const windows=CHEF_WINDOWS,left=CHEF.x1+.25,right=CHEF.x2-.25;
 const solids=[...wall.filter(w=>w!==south),{...south,top:windows[0].bottom},{...south,bottom:windows[0].top}];
 let start=left;for(const p of windows){const end=p.x-p.width/2;solids.push({...south,x:(start+end)/2,w:end-start,bottom:p.bottom,top:p.top});start=p.x+p.width/2;}
 solids.push({...south,x:(start+right)/2,w:right-start,bottom:windows[0].bottom,top:windows[0].top});return solids;
}
