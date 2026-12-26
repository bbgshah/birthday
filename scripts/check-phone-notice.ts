import {sanitizedPhoneCopy} from "../src/phone-snapshot.ts";
export async function checkPhoneNotice(){
 const realFetch=window.fetch,realAudio=window.Audio;
 type Deferred={resolve:()=>void;reject:()=>void};
 const plays:Deferred[]=[];
 class FakeAudio extends EventTarget{
  src=""; paused=true;
  play(){this.paused=false;return new Promise<void>((resolve,reject)=>plays.push({resolve,reject:()=>reject(Error("late radio failure"))}));}
  pause(){this.paused=true;}
  hasAttribute(name:string){return name==="src"&&!!this.src;}
  removeAttribute(name:string){if(name==="src")this.src="";}
  load(){}
 }
 Object.defineProperty(window,"Audio",{configurable:true,value:FakeAudio});
 window.fetch=(input)=>{
  const u=String(input);
  if(u.includes("open-meteo"))return Promise.resolve(new Response(JSON.stringify({current:{weather_code:0,is_day:1,temperature_2m:20},daily:{temperature_2m_max:[21],temperature_2m_min:[18]}})));
  if(u.includes("radio-browser"))return Promise.resolve(new Response(JSON.stringify([{name:"Station One",url_resolved:"https://radio.invalid/one"},{name:"Station Two",url_resolved:"https://radio.invalid/two"}])));
  return Promise.reject(Error("External network disabled in fixture"));
 };
 document.documentElement.classList.add("gentle-motion");
 await import("../src/phone");await import("../src/phoneos");
 const host=window as unknown as {PhoneIntro:{open(cb:()=>void):void;close():void;place(q:number[][]):void;active():boolean};Room:unknown};
 host.Room={rooms:{current:()=>"grounds"},camera:{position:{x:0,y:1.62,z:0}},state:{},toggle(){}};
 const q=<T extends HTMLElement=HTMLElement>(s:string)=>document.querySelector<T>(s)!;
 const assert=(v:unknown,m:string)=>{if(!v)throw Error(m);};
 const wait=(ms:number)=>new Promise(r=>setTimeout(r,ms));
 const until=async(fn:()=>unknown,msg:string)=>{const end=performance.now()+5500;while(!fn()){if(performance.now()>end)throw Error(msg);await wait(30);}};
 const key=(el:EventTarget,k:string,shiftKey=false)=>el.dispatchEvent(new KeyboardEvent("keydown",{key:k,shiftKey,bubbles:true,cancelable:true}));
 const open=async()=>{host.PhoneIntro.open(()=>{});host.PhoneIntro.place([[40,20],[236.5,20],[236.5,443],[40,443]]);await wait(720);key(q("#pho-hb"),"Enter");for(const d of "0201")q(`#phpc [data-d="${d}"]`).click();await until(()=>q("#phscr").classList.contains("os"),"Phone unlock failed");};
 const home=async()=>{key(window,"Escape");await until(()=>!q('.ic[data-id="radio"]').closest("[inert]"),"Home did not settle");};
 const radio=()=>q('.pw:not(.hid) .rs');
 const notice=()=>q("#pho-toast");
 const visible=()=>notice().classList.contains("on");
 const tapStation=(i:number)=>q(`.rs [data-i="${i}"]`).click();
 try{
  await open();q('.ic[data-id="radio"]').click();await until(()=>q('.rs [data-i="0"]'),"Radio stations missing");
  tapStation(0);assert(plays.length===1,"Radio did not start play");await home();
  plays[0].reject();await wait(50);
  assert(!visible()&&!notice().textContent,"Late radio failure was shown on Home");
  q('.ic[data-id="radio"]').click();await until(()=>radio(),"Radio did not reopen from icon");
  tapStation(0);plays[1].reject();await until(visible,"Current station failure not shown");
  assert(!sanitizedPhoneCopy(q("#phscr")).textContent?.includes("This station could not be played"),"Local notice leaked into mirror");
  await home();assert(!visible()&&!notice().textContent,"Returning Home retained active notice");
  key(q("#pho-hb"),"Enter",true);await until(()=>q('.swc[data-id="radio"]'),"Switcher missing radio card");
  key(q('.swc[data-id="radio"]'),"Enter");await until(()=>radio(),"Radio did not reopen from switcher");
  tapStation(0);tapStation(1);plays[3].resolve();await wait(30);plays[2].reject();await wait(30);
  assert(!visible()&&q(".npb b").textContent==="Station Two","Older station callback overrode current station");
  tapStation(0);q(".npb .st").click();plays[4].resolve();await wait(30);
  assert(!q(".npb").classList.contains("on"),"Stopped station replayed stale playing state");
  tapStation(1);host.PhoneIntro.close();await wait(900);plays[5].reject();await wait(30);
  assert(!visible()&&!notice().textContent,"Late radio error leaked into lowered handset");
  await open();await until(()=>radio(),"Locked app did not resume");
  tapStation(0);Object.defineProperty(document,"hidden",{configurable:true,value:true});document.dispatchEvent(new Event("visibilitychange"));plays[6].reject();await wait(30);
  Object.defineProperty(document,"hidden",{configurable:true,value:false});document.dispatchEvent(new Event("visibilitychange"));assert(!visible()&&!notice().textContent,"Hidden tab replayed stale notice");
  assert(!notice().textContent?.includes("0201")&&!q("#phmsg").textContent?.includes("0201"),"PIN leaked into notification text");
  return {homeLateBlocked:true,currentFailureVisible:true,mirrorPrivate:true,homeCleared:true,switcherReopen:true,latestStationOnly:true,stopInvalidates:true,loweredCleared:true,hiddenCleared:true,noPin:true};
 }finally{host.PhoneIntro.close();window.fetch=realFetch;Object.defineProperty(window,"Audio",{configurable:true,value:realAudio});Reflect.deleteProperty(document,"hidden");}
}
