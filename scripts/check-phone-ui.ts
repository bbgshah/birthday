import {housePower} from "../src/rooms/mansion/power";
import {normalizePhoneInput,PHONE_INPUT_KEY} from "../src/phone-input.ts";

export async function checkPhoneUI(){
  const realFetch=window.fetch;
  window.fetch=(input,init)=>typeof input==="string"&&input.includes("open-meteo")
    ?Promise.resolve(new Response(JSON.stringify({current:{weather_code:0,is_day:1,temperature_2m:20},daily:{temperature_2m_max:[21],temperature_2m_min:[18]}})))
    :realFetch(input,init);
  await import("../src/phone");
  await import("../src/phoneos");
  const host=window as unknown as {PhoneIntro:{open(cb:()=>void):void;close():void;place(q:number[][]):void;active():boolean};Room:unknown;Cinema:unknown};
  let zone="grounds";
  host.Room={rooms:{current:()=>zone},camera:{position:{x:0,y:1.62,z:0}},state:{},toggle(){}};
  const wait=(ms:number)=>new Promise(r=>setTimeout(r,ms));
  const el=(s:string)=>document.querySelector<HTMLElement>(s)!;
  async function until(predicate:()=>unknown,message:string){const end=performance.now()+6500;while(!predicate()){if(performance.now()>end)throw Error(message);await wait(40);}}
  const assert=(v:unknown,msg:string)=>{if(!v)throw Error(msg);};
  const scrub=()=>el("#phscr");
  // Half-size affine projection exercises actual transformed DOM rather
  // than accidental identity conversion. Max/portrait and angled mapping
  // use the same inverse math in the unit suite.
  const q=[[40,20],[236.5,20],[236.5,443],[40,443]];
  const open=async()=>{host.PhoneIntro.open(()=>{});host.PhoneIntro.place(q);await wait(720);};
  function gesture(dy:number,cancel=false){
    const hb=el("#pho-hb");
    const ev=(name:string,y:number)=>hb.dispatchEvent(new PointerEvent(name,{bubbles:true,pointerId:10,isPrimary:true,pointerType:"touch",button:0,clientX:137,clientY:y}));
    ev("pointerdown",430);ev("pointermove",430-dy/2);
    if(cancel)window.dispatchEvent(new Event("resize"));
    ev("pointerup",430-dy/2);
  }
  const click=(s:string)=>el(s).click();
  async function enterPin(){
    for(const d of "0201")click(`#phpc [data-d="${d}"]`);
    await wait(180);
  }
  try{
    await open();gesture(120,true);assert(!scrub().classList.contains("pc"),"Canceled rotation swipe opened PIN");
    gesture(120);assert(scrub().classList.contains("pc"),"Projected swipe did not open PIN");
    // A correct but pending PIN must not unlock the next handset session.
    for(const d of "0201")click(`#phpc [data-d="${d}"]`);
    host.PhoneIntro.close();await wait(900);
    assert(!host.PhoneIntro.active()&&!scrub().classList.contains("os"),"Lowering leaked a pending unlock");
    await open();gesture(120);await enterPin();
    assert(scrub().classList.contains("os"),"Fresh unlock failed");
    click('.ic[data-id="home"]');await wait(720);
    assert(el(".phone-home").isConnected,"Home app not created");
    const first=el(".phone-home");housePower.set("master",false);await wait(25);
    assert(el(".home-supply").textContent?.includes("No supply"),"Home did not reflect upstream loss");
    housePower.set("master",true);await wait(25);
    assert(el(".home-supply").textContent?.includes("On"),"Home did not restore supply");
    const search=el(".home-search") as HTMLInputElement;
    search.value="studio";search.dispatchEvent(new Event("input",{bubbles:true}));
    assert(!el(".home-power-directory").hasAttribute("hidden"),"Breaker directory unavailable");
    assert([...document.querySelectorAll<HTMLElement>(".home-breaker-row:not([hidden])")].every(row=>row.textContent?.toLowerCase().includes("studio")),"Search returned mismatched names");
    // Simulate visibility suspension using the normal DOM event. Home
    // must release the one shared transport when backgrounded and reattach
    // precisely that node on return, not create an independent player.
    let releases=0,attachments=0;
    const controls=document.createElement("div");controls.className="test-media-controls";
    host.Cinema={controls,atLanding:true,syncTransport(){attachments++;},releasePhone(){releases++;controls.remove();}};
    zone="auditorium";housePower.set("auditorium",false);housePower.set("auditorium",true);
    assert(controls.isConnected&&attachments===1,"Shared Home media not attached");
    Object.defineProperty(document,"hidden",{value:true,configurable:true});
    document.dispatchEvent(new Event("visibilitychange"));
    assert(!controls.isConnected&&releases===1,"Hidden tab retained shared controls");
    Object.defineProperty(document,"hidden",{value:false,configurable:true});
    document.dispatchEvent(new Event("visibilitychange"));
    assert(controls.isConnected&&attachments===2,"Visible tab failed to restore shared controls");
    Reflect.deleteProperty(document,"hidden");
    host.PhoneIntro.close();await wait(900);
    await open();gesture(120);await enterPin();await wait(460);
    assert(el(".phone-home")===first&&!(first.closest(".pw") as HTMLElement).inert,"Active app state was recreated instead of resumed");
    // Escape dismisses the immediate app layer instead of closing the phone.
    window.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}));
    await wait(650);assert(scrub().classList.contains("os")&&(first.closest(".pw") as HTMLElement).inert,"Escape did not return Home safely");
    await until(()=>!el('.ic[data-id="instructions"]').closest("[inert]"),"Home transition did not complete");
    click('.ic[data-id="instructions"]');
    await until(()=>el(".phone-input-options select"),"Instructions accessibility controls did not mount");
    const pref=el(".phone-input-options select") as HTMLSelectElement;
    pref.value="KeyO";pref.dispatchEvent(new Event("change",{bubbles:true}));
    assert(normalizePhoneInput(JSON.parse(localStorage.getItem(PHONE_INPUT_KEY)||"null")).shortcut==="KeyO","Phone shortcut not persisted");
    assert(el("#phscr").style.getPropertyValue("--phone-font-scale")!=="","Phone accessibility scale not applied");
    const edge=el('[aria-label="One-hand phone swipe"]') as HTMLSelectElement;
    assert(!!edge,"One-hand phone setting missing");edge.value="left";edge.dispatchEvent(new Event("change",{bubbles:true}));
    assert(normalizePhoneInput(JSON.parse(localStorage.getItem(PHONE_INPUT_KEY)||"null")).edgeSwipe==="left","Edge preference not persisted");
    // Shift+Enter on the existing bottom bar opens the switcher without
    // requiring a hold gesture; keyboard cards are reachable and closable.
    const hb=el("#pho-hb");hb.focus();hb.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",shiftKey:true,bubbles:true}));
    await until(()=>el("#pho-sw").classList.contains("on"),"Keyboard switcher failed");
    assert(document.activeElement?.closest(".swc"),"Switcher did not focus a card");
    window.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}));await until(()=>!el("#pho-sw").classList.contains("on"),"Escape did not dismiss switcher");
    return {edgePreference:true,keyboardSwitcher:true,rotationCanceled:true,scaledUnlock:true,pendingPinCanceled:true,appResumed:true,upstreamStatus:true,breakerSearch:true,escapeHome:true,prefsPersisted:true,visibilityReleasedAndRestored:true};
  }finally{host.PhoneIntro.close();window.fetch=realFetch;housePower.set("master",true);}
}
