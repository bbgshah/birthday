// Static horizontal collision bounds, with live predicates kept on the
// original records. The narrow-phase tests remain responsible for door
// state, floor level, edge inclusivity and collision margin.
type Rectangle={x1:number;x2:number;z1:number;z2:number};
const EMPTY:readonly never[]=[];
export function createCollisionGrid<T extends Rectangle>(blocks:readonly T[],cell=2.5,pad=.45){
 if(!Number.isFinite(cell)||cell<=0||!Number.isFinite(pad)||pad<0)throw Error("Invalid collision grid");
 let indexedCount=-1,usable=true;
 let columns=new Map<number,Map<number,T[]>>();
 function rebuild(){
  indexedCount=blocks.length;usable=true;
  columns=new Map();
  for(const b of blocks){
   if(![b.x1,b.x2,b.z1,b.z2].every(Number.isFinite)||b.x1>b.x2||b.z1>b.z2){usable=false;columns.clear();return;}
   const x1=Math.floor((b.x1-pad)/cell),x2=Math.floor((b.x2+pad)/cell),z1=Math.floor((b.z1-pad)/cell),z2=Math.floor((b.z2+pad)/cell);
   // Avoid pathological allocation if a future extension adds an
   // unbounded or extremely large collider. Linear fallback is exact.
   if(![x1,x2,z1,z2].every(Number.isSafeInteger)||(x2-x1+1)*(z2-z1+1)>16384){usable=false;columns.clear();return;}
   for(let x=x1;x<=x2;x++){
    let column=columns.get(x);
    if(!column){column=new Map();columns.set(x,column);}
    for(let z=z1;z<=z2;z++){
     let bucket=column.get(z);
     if(!bucket){bucket=[];column.set(z,bucket);}
     // Source order is preserved, including live door callbacks.
     bucket.push(b);
    }
   }
  }
 }
 return {
  candidates(x:number,z:number,margin:number):readonly T[]{
   if(!Number.isFinite(x)||!Number.isFinite(z)||!Number.isFinite(margin)||margin>pad)return blocks;
   // Auditorium controls register their bounds after the seat layout.
   // Rebuild lazily after append, never for an ordinary door state change.
   if(indexedCount!==blocks.length)rebuild();
   if(!usable)return blocks;
   return columns.get(Math.floor(x/cell))?.get(Math.floor(z/cell))??EMPTY;
  }
 };
}
