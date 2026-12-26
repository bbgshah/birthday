// Independent west-front pavilion, between the existing conservatory and
// west court approach. No basement wall or mansion footprint is changed.
export const SCREENING_ROOM="screening" as const;
export const SCREENING={x1:-2.68,x2:2.88,z1:14.85,z2:19.10,x:.10,z:16.975,height:3.52} as const;
export const SCREENING_WALL=.20;
export const SCREENING_ENTRY={x:1.69,z:SCREENING.z2,width:1.46,height:2.46,travel:1.54} as const;
export const SCREENING_PATH={x:SCREENING_ENTRY.x,z:(SCREENING.z2+19.55)/2,width:1.82,depth:19.55-SCREENING.z2} as const;
export const SCREENING_SCREEN={x:SCREENING.x1+.265,z:SCREENING.z,bottom:.58,width:3.52,height:3.52*9/16} as const;
export const SCREENING_SEATS=[-1,0,1].map(i=>({x:.04,z:SCREENING.z+i*.84}));
export const SCREENING_CONSOLE={x:2.32,z:15.82,w:.70,d:1.30} as const;
export const SCREENING_LIGHTS=[{x:1.55,z:15.61},{x:1.55,z:18.01},{x:-1.1,z:15.31},{x:-1.1,z:18.54}].map(p=>({...p,y:SCREENING.height-.24}));
export type ScreeningBlock={x:number;z:number;w:number;d:number;bottom:number;top:number;door?:boolean};
export function screeningWalls(){
 const b=SCREENING,t=SCREENING_WALL,e=SCREENING_ENTRY;
 const walls:ScreeningBlock[]=[
  {x:b.x1+t/2,z:b.z,w:t,d:b.z2-b.z1,bottom:0,top:b.height},
  {x:b.x2-t/2,z:b.z,w:t,d:b.z2-b.z1,bottom:0,top:b.height},
  {x:b.x,z:b.z1+t/2,w:b.x2-b.x1-2*t,d:t,bottom:0,top:b.height},
 ];
 for(const [a,c] of [[b.x1+t,e.x-e.width/2],[e.x+e.width/2,b.x2-t]])walls.push({x:(a+c)/2,z:b.z2-t/2,w:c-a,d:t,bottom:0,top:b.height});
 walls.push({x:e.x,z:b.z2-t/2,w:e.width,d:t,bottom:e.height,top:b.height});
 return walls;
}
export function screeningBlocks():ScreeningBlock[]{return [...screeningWalls(),
 {x:SCREENING_ENTRY.x,z:SCREENING.z2-.10,w:SCREENING_ENTRY.width,d:.22,bottom:0,top:SCREENING_ENTRY.height,door:true},
 ...SCREENING_SEATS.map(p=>({x:p.x-.05,z:p.z,w:1.12,d:.78,bottom:0,top:1.48})),
 {...SCREENING_CONSOLE,bottom:0,top:1.04},
];}
export function screeningInside(p:{x:number;y:number;z:number}){
 return p.x>=SCREENING.x1&&p.x<=SCREENING.x2&&p.z>=SCREENING.z1&&p.z<=SCREENING.z2&&p.y>=.4&&p.y<=SCREENING.height+.1;
}
export function screeningRouteClear(x:number,z:number,margin=.28,open=false){
 return !screeningBlocks().some(b=>!(b.door&&open)&&b.bottom<1.6&&Math.abs(x-b.x)<=b.w/2+margin&&Math.abs(z-b.z)<=b.d/2+margin);
}
export const screeningDoorX=(progress:number)=>SCREENING_ENTRY.x-SCREENING_ENTRY.travel*Math.max(0,Math.min(1,progress));
export const screeningDoorClear=(progress:number)=>progress>.97;
export const screeningCanvasSize=(mobile:boolean)=>mobile?{w:640,h:360,fps:15}:{w:1280,h:720,fps:24};
export function screeningFit(width:number,height:number,w:number,h:number){
 if(![width,height,w,h].every(n=>Number.isFinite(n)&&n>0))return null;
 const scale=Math.min(w/width,h/height),sw=Math.max(1,Math.round(width*scale)),sh=Math.max(1,Math.round(height*scale));
 return {x:Math.floor((w-sw)/2),y:Math.floor((h-sh)/2),w:sw,h:sh};
}
export function screeningFileKind(file:{type:string;name:string;size:number}){
 if(!Number.isFinite(file.size)||file.size<=0)return null;
 const unspecified=!file.type||file.type==="application/octet-stream";
 if((/^image\/(png|jpeg|webp|avif|gif|bmp|heic|heif)$/i.test(file.type)||unspecified&&/\.(png|jpe?g|webp|avif|gif|bmp|heic|heif)$/i.test(file.name))&&file.size<=32*1024*1024)return "image" as const;
 if(/^video\//i.test(file.type)||unspecified&&/\.(mp4|m4v|mov|webm|mkv|avi|mpe?g)$/i.test(file.name))return "video" as const;
 return null;
}
export function screeningVideoAllowed(w:number,h:number,mobile:boolean){return Number.isFinite(w)&&Number.isFinite(h)&&w>0&&h>0&&w*h<=(mobile?4_194_304:8_294_400);}
