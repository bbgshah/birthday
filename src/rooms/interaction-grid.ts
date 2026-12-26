// The hit targets authored through the room builder are world-space boxes.
// Moving device rigs and any unknown bounds deliberately remain in the
// fallback list. Availability/door state and exact raycasts stay live.
type Bounds = { x: number; z: number; halfWidth: number; halfDepth: number; range: number };
type Entry<T> = { target: T; order: number };
export function createInteractionGrid<T>(cellSize = 4) {
  if(!Number.isFinite(cellSize)||cellSize<=0)throw Error("Invalid interaction grid");
  const columns = new Map<number, Map<number, Entry<T>[]>>();
  const fallback: Entry<T>[] = [];
  const all: Entry<T>[] = [];
  function register(target:T, bounds?:Bounds) {
    const entry = { target, order: all.length };
    all.push(entry);
    if (!bounds || !Object.values(bounds).every(Number.isFinite) ||
        bounds.range < 0 || bounds.halfWidth < 0 || bounds.halfDepth < 0) { fallback.push(entry); return; }
    const xRadius = bounds.halfWidth + bounds.range + .001;
    const zRadius = bounds.halfDepth + bounds.range + .001;
    const x1 = Math.floor((bounds.x-xRadius)/cellSize),x2 = Math.floor((bounds.x+xRadius)/cellSize);
    const z1 = Math.floor((bounds.z-zRadius)/cellSize),z2 = Math.floor((bounds.z+zRadius)/cellSize);
    if (![x1,x2,z1,z2].every(Number.isSafeInteger) || (x2-x1+1)*(z2-z1+1)>128) { fallback.push(entry); return; }
    for(let x=x1;x<=x2;x++){
      let c=columns.get(x);
      if(!c){c=new Map();columns.set(x,c);}
      for(let z=z1;z<=z2;z++){
        let list=c.get(z);
        if(!list){list=[];c.set(z,list);}
        list.push(entry);
      }
    }
  }
  return {
    register,
    candidates(x:number,z:number):T[]{
      if(!Number.isFinite(x)||!Number.isFinite(z))return all.map(e=>e.target);
      const local=columns.get(Math.floor(x/cellSize))?.get(Math.floor(z/cellSize))??[];
      // Preserve registration order for ties in the exact raycast.
      return [...local,...fallback].sort((a,b)=>a.order-b.order).map(e=>e.target);
    },
  };
}

// Ignore unreachable hits before applying priority. A far-away marker must
// not block a real nearby interaction just because it sorts first by priority.
export function reachableHit<T extends { distance:number; object:{userData:{r:number;pri?:unknown}} }>(hits:readonly T[]) {
  let first:T|null=null;
  for(const hit of hits) {
    if(hit.distance>hit.object.userData.r)continue;
    if(hit.object.userData.pri)return hit;
    first??=hit;
  }
  return first;
}
