/** Bound high-resolution cubemap residency and concurrent PNG decoding.
 * Visible and last-valid probes are protected explicitly; a stale result
 * from a room the player left never creates a new canvas or GPU resource. */
export const HD_REFLECTION_LIMIT=3;
export const HD_REFLECTION_DECODE_LIMIT=2;
export class ReflectionResidency<T extends string>{
  private resident=new Set<T>();
  private pending=new Set<T>();
  private desired:Set<T>|undefined;
  private protectedRooms=new Set<T>();
  readonly capacity:number;
  readonly decodeLimit:number;
  constructor(capacity=HD_REFLECTION_LIMIT,decodeLimit=HD_REFLECTION_DECODE_LIMIT){this.capacity=capacity;this.decodeLimit=decodeLimit;}
  demand(desired:Iterable<T>,protectedRooms:Iterable<T>=desired){
    this.desired=new Set(desired);
    this.protectedRooms=new Set(protectedRooms);
    for(const room of this.desired)this.protectedRooms.add(room);
  }
  touch(room:T){if(this.resident.delete(room))this.resident.add(room);}
  canRequest(room:T){
    return (!this.desired||this.desired.has(room))&&!this.resident.has(room)&&!this.pending.has(room)&&this.pending.size<this.decodeLimit;
  }
  begin(room:T){if(!this.canRequest(room))return false;this.pending.add(room);return true;}
  finish(room:T,success:boolean):{accepted:boolean;evicted:T[]}{
    const rejected={accepted:false,evicted:[]};
    if(!this.pending.delete(room)||!success||this.desired&&!this.desired.has(room))return rejected;
    const evicted:T[]=[];
    if(this.resident.size>=this.capacity){
      const victim=[...this.resident].find(candidate=>!this.protectedRooms.has(candidate));
      if(victim===undefined)return rejected;
      this.resident.delete(victim);evicted.push(victim);
    }
    this.resident.add(room);
    return {accepted:true,evicted};
  }
  forget(room:T){this.pending.delete(room);this.resident.delete(room);}
  /** Remove all HD rows on Baked/Off or renderer recovery. In-flight
   * requests may finish, but their images cannot be admitted. */
  clear(){
    this.demand([]);
    const evicted=[...this.resident];this.resident.clear();return evicted;
  }
  stats(){return {resident:[...this.resident],pending:[...this.pending],capacity:this.capacity,decodeLimit:this.decodeLimit};}
}
