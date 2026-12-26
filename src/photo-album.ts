// Local-only PNG album. Never upload images or evict the user's photographs
// automatically; a full album allows the current shot to be downloaded.
export type LocalPhoto={id:string;createdAt:number;width:number;height:number;blob:Blob};
export type PhotoSaveResult="saved"|"full"|"too-large"|"unavailable";
export const PHOTO_LIMITS={count:12,bytes:24*1024*1024,perPhoto:8*1024*1024} as const;
type Limits={count:number;bytes:number;perPhoto:number};
type Store={list():Promise<LocalPhoto[]>;add(photo:LocalPhoto):Promise<PhotoSaveResult>;remove(id:string):Promise<void>};
export function photoCapacity(existing:LocalPhoto[],next:LocalPhoto,limits:Limits=PHOTO_LIMITS):PhotoSaveResult{
 if(next.blob.type!=="image/png"||next.blob.size<=0)return "unavailable";
 if(next.blob.size>limits.perPhoto||next.blob.size>limits.bytes)return "too-large";
 if(existing.length>=limits.count||existing.reduce((sum,item)=>sum+item.blob.size,0)+next.blob.size>limits.bytes)return "full";
 return "saved";
}
export function memoryPhotoStore(limits:Limits=PHOTO_LIMITS):Store{
 const photos=new Map<string,LocalPhoto>();
 return {
  async list(){return [...photos.values()].sort((a,b)=>b.createdAt-a.createdAt);},
  async add(photo){const result=photoCapacity([...photos.values()],photo,limits);if(result==="saved")photos.set(photo.id,photo);return result;},
  async remove(id){photos.delete(id);},
 };
}
function openAlbum(factory:IDBFactory):Promise<IDBDatabase>{
 return new Promise((resolve,reject)=>{
  let done=false;
  const request=factory.open("birthday-photo-album-v1",1);
  const timeout=setTimeout(()=>finish(Error("Local storage timeout")),2500);
  function finish(error?:unknown,db?:IDBDatabase){
   if(done){db?.close();return;}
   done=true;clearTimeout(timeout);
   if(error)reject(error);else resolve(db!);
  }
  request.onupgradeneeded=()=>{
   if(!request.result.objectStoreNames.contains("photos"))request.result.createObjectStore("photos",{keyPath:"id"});
  };
  request.onsuccess=()=>finish(undefined,request.result);
  request.onerror=()=>finish(request.error||Error("Local album unavailable"));
  request.onblocked=()=>finish(Error("Local album blocked"));
 });
}
function idbStore(db:IDBDatabase):Store{
 return {
  list(){return new Promise((resolve,reject)=>{
   const transaction=db.transaction("photos","readonly"),request=transaction.objectStore("photos").getAll();
   request.onsuccess=()=>resolve((request.result as LocalPhoto[]).sort((a,b)=>b.createdAt-a.createdAt));
   request.onerror=()=>reject(request.error);
  });},
  add(photo){return new Promise(resolve=>{
   // Serialize budget checking and insertion in one write transaction;
   // simultaneous tabs cannot both pass the same free-space check.
   let result:PhotoSaveResult="unavailable",transaction:IDBTransaction;
   try{transaction=db.transaction("photos","readwrite");}
   catch{resolve(result);return;}
   const store=transaction.objectStore("photos"),request=store.getAll();
   transaction.oncomplete=()=>resolve(result);
   transaction.onabort=transaction.onerror=()=>resolve("unavailable");
   request.onsuccess=()=>{
    try{
     result=photoCapacity(request.result as LocalPhoto[],photo);
     if(result==="saved")store.add(photo);
    }catch{result="unavailable";transaction.abort();}
   };
  });},
  remove(id){return new Promise((resolve,reject)=>{
   const transaction=db.transaction("photos","readwrite");
   transaction.objectStore("photos").delete(id);
   transaction.oncomplete=()=>resolve();
   transaction.onabort=transaction.onerror=()=>reject(transaction.error);
  });},
 };
}
export function createPhotoAlbum(factory?:IDBFactory){
 const fallback=memoryPhotoStore();
 let store:Promise<Store>|undefined,database:IDBDatabase|undefined,closed=false,persistent=false;
 async function storage(){
  if(closed)return fallback;
  return store??=(factory?openAlbum(factory).then(db=>{
   if(closed){db.close();return fallback;}
   database=db;persistent=true;return idbStore(db);
  }).catch(()=>fallback):Promise.resolve(fallback));
 }
 return {
  get persistent(){return persistent;},
  async list(){return (await storage()).list();},
  async add(photo:LocalPhoto){try{return await (await storage()).add(photo);}catch{return "unavailable" as const;}},
  async remove(id:string){await (await storage()).remove(id);},
  close(){closed=true;database?.close();database=undefined;persistent=false;},
 };
}

let sequence=0;
export function makeLocalPhoto(blob:Blob,width:number,height:number,now=Date.now()):LocalPhoto{
 const id=globalThis.crypto?.randomUUID?.()??`${now}-${++sequence}-${Math.random().toString(36).slice(2)}`;
 return {id,createdAt:now,width,height,blob};
}
export function photoFilename(photo:LocalPhoto){
 return "mansion-"+new Date(photo.createdAt).toISOString().replace(/[:.]/g,"-")+".png";
}
