import {ATELIER} from "./atelier-layout.ts";
import {GREENHOUSE} from "./greenhouse-layout.ts";
import {OBSERVATORY} from "./observatory-layout.ts";
import {SCREENING} from "./screening-layout.ts";

type XYZ={x:number;y:number;z:number};
export type CasterScope="atelier"|"greenhouse"|"observatory"|"screening";
type Bounds={min:XYZ;max:XYZ};

// Swept envelopes intentionally enclose the whole authored pavilion plus
// 2.5 m in every direction. This includes a screening door sliding into its
// pocket, a rotating sculpture/telescope, and roof vents tilted open. Unknown
// motion (notably tree LOD and mansion curtains) remains global.
const roomBounds=(b:{x1:number;x2:number;z1:number;z2:number;height:number})=>({
 min:{x:b.x1-2.5,y:-2.5,z:b.z1-2.5},
 max:{x:b.x2+2.5,y:b.height+2.5,z:b.z2+2.5}
});
export const CASTER_ENVELOPES:Readonly<Record<CasterScope,Bounds>>={
 atelier:roomBounds(ATELIER),
 greenhouse:roomBounds({...GREENHOUSE,height:GREENHOUSE.ridge}),
 observatory:roomBounds(OBSERVATORY),
 screening:roomBounds(SCREENING)
};

type Projection={center:XYZ;light:XYZ;radius:number};
const finite=(a:XYZ)=>Number.isFinite(a.x)&&Number.isFinite(a.y)&&Number.isFinite(a.z);
const dot=(a:XYZ,b:XYZ)=>a.x*b.x+a.y*b.y+a.z*b.z;
// Orthographic sunlight visibility is NOT camera visibility: distant
// geometry can cast long shadows across an occupied room. Project the
// complete swept world bounds onto the light's right/up basis and ignore
// depth entirely. Filtering and tiny between-capture changes receive a
// 2 m additional light-space guard. Invalid projection always refreshes.
export function casterTouchesShadow(bounds:Bounds,{center,light,radius}:Projection):boolean{
 if(!finite(center)||!finite(light)||!Number.isFinite(radius)||radius<=0)return true;
 const sx=light.x-center.x,sy=light.y-center.y,sz=light.z-center.z;
 const len=Math.hypot(sx,sy,sz),side=Math.hypot(sx,sz);
 if(len<1e-6||side<1e-6)return true; // undefined camera up basis
 const z={x:sx/len,y:sy/len,z:sz/len},right={x:sz/side,y:0,z:-sx/side};
 const up={x:z.y*right.z,y:z.z*right.x-z.x*right.z,z:-z.y*right.x};
 const p={x:(bounds.min.x+bounds.max.x)/2-center.x,y:(bounds.min.y+bounds.max.y)/2-center.y,z:(bounds.min.z+bounds.max.z)/2-center.z};
 const half={x:(bounds.max.x-bounds.min.x)/2,y:(bounds.max.y-bounds.min.y)/2,z:(bounds.max.z-bounds.min.z)/2};
 const overlaps=(axis:XYZ)=>Math.abs(dot(p,axis))<=radius+2+Math.abs(axis.x)*half.x+Math.abs(axis.y)*half.y+Math.abs(axis.z)*half.z;
 return overlaps(right)&&overlaps(up);
}

export function createSunCasterRevisions(){
 let revision=0,global=0;
 const scoped:Record<CasterScope,number>={atelier:0,greenhouse:0,observatory:0,screening:0};
 return {
  moved(scope?:CasterScope){if(scope&&Object.hasOwn(scoped,scope))scoped[scope]=++revision;else global=++revision;},
  relevant(projection:Projection){
   let result=global;
   for(const scope of Object.keys(scoped) as CasterScope[])
    if(scoped[scope]>result&&casterTouchesShadow(CASTER_ENVELOPES[scope],projection))result=scoped[scope];
   return result;
  }
 };
}
