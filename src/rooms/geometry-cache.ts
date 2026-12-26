// An LRU cache of source geometry, not a GPU resource owner. Evicting or
// clearing a key only releases our reference: a mesh may still use it.
export class GeometryCache<T> {
  private items=new Map<string,{value:T;bytes:number}>();
  private used=0;
  private readonly maxBytes:number;
  private readonly maxEntries:number;
  constructor(maxBytes:number,maxEntries:number){this.maxBytes=maxBytes;this.maxEntries=maxEntries;}
  get(key:string){
    const item=this.items.get(key);
    if(!item)return undefined;
    this.items.delete(key);this.items.set(key,item);
    return item.value;
  }
  set(key:string,value:T,bytes:number){
    const previous=this.items.get(key);
    if(previous){this.items.delete(key);this.used-=previous.bytes;}
    if(!Number.isFinite(bytes)||bytes<0||bytes>this.maxBytes||this.maxEntries<1)return value;
    while(this.items.size>=this.maxEntries||this.used+bytes>this.maxBytes){
      const oldest=this.items.keys().next();
      if(oldest.done)break;
      const item=this.items.get(oldest.value)!;
      this.used-=item.bytes;this.items.delete(oldest.value);
    }
    this.items.set(key,{value,bytes});this.used+=bytes;
    return value;
  }
  stats(){return {entries:this.items.size,bytes:this.used};}
  clear(){const previous=this.stats();this.items.clear();this.used=0;return previous;}
}
type BinaryAttribute={array?:{byteLength:number};data?:{array:{byteLength:number}}};
export function geometryByteSize(geometry:{attributes:Record<string,BinaryAttribute>;index:BinaryAttribute|null}){
  const arrays=new Set<{byteLength:number}>();
  for(const attribute of [...Object.values(geometry.attributes),geometry.index]){
    const array=attribute?.data?.array??attribute?.array;
    if(array)arrays.add(array);
  }
  return [...arrays].reduce((n,array)=>n+array.byteLength,0);
}
