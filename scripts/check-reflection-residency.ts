import {bakedReflection,reflectionCacheStats,releaseHighReflections,requestHighReflection,setHighReflectionDemand,whenBakedReflectionsReady,type ReflectionRoom} from "../src/rooms/mansion/baked-reflections";

// Actual browser-backed image decode, canvas split and texture dispose
// check. Deliberately use room traversal order rather than preloading all.
export async function checkReflectionResidency(){
 const until=async(ready:()=>boolean,description:string)=>{
  const end=performance.now()+25000;
  while(!ready()&&performance.now()<end)await new Promise(resolve=>setTimeout(resolve,30));
  if(!ready())throw Error(description);
 };
 const check=(condition:boolean,message:string)=>{if(!condition)throw Error(message);};
 const load=async(room:ReflectionRoom,protect:ReflectionRoom[]=[])=>{
  setHighReflectionDemand([room],protect);requestHighReflection(room);
  await until(()=>{requestHighReflection(room);return reflectionCacheStats().resident.includes(room);},"HD did not decode: "+room);
  check(reflectionCacheStats().resident.length<=3,"HD capacity exceeded");
  return bakedReflection(room,false);
 };
 const base=bakedReflection("estate");await whenBakedReflectionsReady();
 check(base.userData.reflectionResolution===128,"Estate compact not available");
 let disposed=0;base.addEventListener("dispose",()=>disposed++);
 check(await load("estate")===base,"HD replaced the base handle");
 const suite=await load("suite-l2",["estate"]);
 await load("studio",["suite-l2"]);
 const garden=await load("garden",["suite-l2"]);
 check(disposed===1&&base.userData.reflectionResolution===128,"Dropped HD did not restore compact base");
 check(bakedReflection("estate",false)===base,"Stable base handle was lost");
 check(suite===bakedReflection("suite-l2",false),"Last valid protected suite was removed");
 setHighReflectionDemand(["koi"]);requestHighReflection("koi");
 setHighReflectionDemand(["garden"]);
 await until(()=>!reflectionCacheStats().pending.includes("koi"),"Stale HD decode did not settle");
 check(!reflectionCacheStats().resident.includes("koi")&&bakedReflection("koi",false)===garden,"Stale room allocated an HD capture");
 const walked=reflectionCacheStats();
 releaseHighReflections();
 check(reflectionCacheStats().resident.length===0,"Mode change retained HD rows");
 check(bakedReflection("suite-l2",false)===bakedReflection("upper",false),"Evicted detail did not return to its parent");
 check((await load("estate"))===base&&base.userData.reflectionResolution===256,"Evicted capture could not reload using the same base handle");
 releaseHighReflections();
 return {walked,disposed,baseAfterRelease:base.userData.reflectionResolution};
}
