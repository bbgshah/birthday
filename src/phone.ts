// @ts-nocheck
import { roomControls } from "./phone-house";
import {isMobileScreen} from "./video-render";
import {phoneInput,phoneGestureLabel,phoneShortcutLabel} from "./phone-input.ts";
import {createRoomArrival} from "./room-arrival.ts";
import {roomLocationLabel} from "./phone-home-model.ts";
import {phoneProjection} from "./phone-projection.ts";
import {requestPhoneHaptic} from "./phone-haptics.ts";
import {focusSafely,keepPhoneTab} from "./phone-focus.ts";
import "./phone.css";
export {};
// Pocket access raises runtime.ts' PHN model into a
// holding pose. The iPhone lock-screen DOM is drawn ON that model's screen: runtime.ts projects the four screen
// corners every frame (PhoneIntro.place) and this file maps the DOM onto them with a matrix3d homography.
// Double-tapping maximizes the held phone. The side control locks it or puts it away.
(function () {
  var protectedPhone=isMobileScreen(navigator);

  var wrap = document.createElement("div");
  wrap.innerHTML =
    '<div id="phmsg"><span></span><button id="phmx" type="button" aria-label="Dismiss hint">×</button></div><div id="ph">' +
    '<div id="phdev"><div id="phscr"><div id="phwp"></div><div id="phisl"><div class="cmp"><img class="art" alt=""><div class="wv"><i></i><i></i><i></i><i></i></div></div><div class="ex"><div class="top"><img class="art" alt=""><div class="mt"><b></b><span></span></div><div class="wv"><i></i><i></i><i></i><i></i></div></div><div class="ctl"><button data-c="prev" aria-label="Previous"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M11 6v12L2.5 12zM21 6v12l-8.5-6z"/></svg></button><button data-c="pp" aria-label="Play/Pause"></button><button data-c="next" aria-label="Next"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 6v12l8.5-6zM3 6v12l8.5-6z"/></svg></button></div></div></div><div id="phlk">' +
    '<div id="phsb"><span class="car"></span><div class="r"><span id="phsig"></span>' +
    '<svg viewBox="0 0 18.3 13.6" style="width:calc(var(--p)*18.3);height:calc(var(--p)*13.6)" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"><path d="M1.09 4.94A11.4 11.4 0 0 1 17.21 4.94"/><path d="M4.06 7.91A7.2 7.2 0 0 1 14.24 7.91"/><path d="M9.15 13L6.46 10.31A3.8 3.8 0 0 1 11.84 10.31Z" fill="#fff" stroke-width="1.2" stroke-linejoin="round"/></svg>' +
    '<span id="phbat"></span></div></div>' +
    '<div id="phdate"></div><div id="phtime"></div>' +
    '<div id="phwg">' +
    '<div class="wd" id="phww"><div class="wh"><span>Bellerose</span><i class="wx"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.3M12 19.2v2.3M2.5 12h2.3M19.2 12h2.3M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6"/></svg></i></div><div class="wtp">--°</div><div class="wcn">Loading…</div></div>' +
    '<div class="wd" id="phwl" role="button" tabindex="0" aria-label="Lights"><div class="wi"><svg viewBox="0 0 24 24"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/></svg></div><div class="wl"><b>Lights</b><span>Off</span></div></div>' +
    '</div>' +
    '<div id="phbtn"><div class="c"><svg width="22" height="22" viewBox="0 0 24 24" fill="#fff"><path fill-rule="evenodd" d="M8.500 1.500h7a.8.8 0 0 1 .8.8v3.400c0 .6-.3 1.100-.8 1.500l-.4.300V21a1.700 1.700 0 0 1-1.700 1.700H9.600A1.700 1.700 0 0 1 7.900 21V7.500l-.4-.3a1.900 1.900 0 0 1-.8-1.500V2.300a.8.8 0 0 1 .8-.8zM12 10.200a1.300 1.300 0 0 0-1.300 1.300v1.800a1.300 1.300 0 0 0 2.600 0v-1.800A1.300 1.300 0 0 0 12 10.200z"/></svg></div>' +
    '<div class="c" id="phx" role="button" tabindex="0" aria-label="Close phone"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.600" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></div>' +
    '<div class="c"><svg width="24" height="24" viewBox="0 0 24 24" fill="#fff"><path fill-rule="evenodd" d="M9.200 3.500h5.600l1.300 2H19a2.500 2.500 0 0 1 2.500 2.500v9.500A2.500 2.500 0 0 1 19 20H5a2.500 2.500 0 0 1-2.500-2.500V8A2.500 2.500 0 0 1 5 5.500h3.900zM12 8.300a4.400 4.400 0 1 0 0 8.800 4.400 4.400 0 0 0 0-8.800z"/></svg></div></div>' +
    '<div id="phhome"></div></div>' +
    '</div></div></div>';
  while (wrap.firstChild) document.body.appendChild(wrap.firstChild);

  var $ = function (s) { return document.querySelector(s); };

  var ww = $("#phww"), wl = $("#phwl"), dtT = 0, wxT = 0;
  // weather for Bellerose, Queens NY (Open-Meteo, no key); refreshed at most every 10 minutes
  var WXI = {
    sun: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.3M12 19.2v2.3M2.5 12h2.3M19.2 12h2.3M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6"/></svg>',
    moon: '<svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/></svg>',
    cloud: '<svg viewBox="0 0 24 24"><path d="M7 18h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7 9.5 4.2 4.2 0 0 0 7 18z"/></svg>',
    part: '<svg viewBox="0 0 24 24"><path d="M9 4v1.6M3.6 6.2l1.2 1.2M2.5 11.5h1.6M14.4 6.2l-1.2 1.2"/><path d="M7 19h10a3.8 3.8 0 0 0 .5-7.55A5.2 5.2 0 0 0 7.6 11.2 3.9 3.9 0 0 0 7 19z"/></svg>',
    rain: '<svg viewBox="0 0 24 24"><path d="M7 15h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7 6.5 4.2 4.2 0 0 0 7 15z"/><path d="M8.5 18l-1 2.5M12.5 18l-1 2.5M16.5 18l-1 2.5"/></svg>',
    snow: '<svg viewBox="0 0 24 24"><path d="M7 15h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7 6.5 4.2 4.2 0 0 0 7 15z"/><path d="M8.5 18.2v.1M12 19.8v.1M15.5 18.2v.1"/></svg>',
    storm: '<svg viewBox="0 0 24 24"><path d="M7 15h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7 6.5 4.2 4.2 0 0 0 7 15z"/><path d="M12.5 15l-2 3.2h3l-2 3.3"/></svg>',
    fog: '<svg viewBox="0 0 24 24"><path d="M5 9h14M3 13h18M6 17h12"/></svg>'
  };
  function wxKind(c, day) {
    if (c === 0 || c === 1) return day ? ["Clear", "sun"] : ["Clear", "moon"];
    if (c === 2) return ["Partly cloudy", "part"];
    if (c === 3) return ["Cloudy", "cloud"];
    if (c === 45 || c === 48) return ["Fog", "fog"];
    if (c >= 51 && c <= 57) return ["Drizzle", "rain"];
    if ((c >= 61 && c <= 67) || (c >= 80 && c <= 82)) return ["Rain", "rain"];
    if ((c >= 71 && c <= 77) || c === 85 || c === 86) return ["Snow", "snow"];
    if (c >= 95) return ["Thunderstorm", "storm"];
    return ["Cloudy", "cloud"];
  }
  function wxLoad() {
    if (Date.now() - wxT < 600000) return;
    wxT = Date.now();
    try {
      fetch("https://api.open-meteo.com/v1/forecast?latitude=40.728&longitude=-73.716&current=temperature_2m,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min&temperature_unit=celsius&timezone=America%2FNew_York&forecast_days=1")
        .then(function (r) { return r.json(); })
        .then(function (j) {
          var c = j.current, d = j.daily, k = wxKind(c.weather_code, c.is_day);
          ww.querySelector(".wtp").textContent = Math.round(c.temperature_2m) + "°";
          ww.querySelector(".wx").innerHTML = WXI[k[1]];
          ww.querySelector(".wcn").textContent = k[0] + " · H:" + Math.round(d.temperature_2m_max[0]) + "° L:" + Math.round(d.temperature_2m_min[0]) + "°";
        })
        .catch(function () { wxT = Date.now() - 570000; });
    } catch (e) { wxT = Date.now() - 570000; }
  }
  function wg() {
    wxLoad();
    var on = false; try { on = !!roomControls().items[0]?.on(); } catch (e) {}
    if (wl.classList.contains("on") !== on) { wl.classList.toggle("on", on); wl.querySelector(".wl span").textContent = on ? "On" : "Off"; }
  }
  wl.addEventListener("click", function () { try { roomControls().items[0]?.change(); } catch (x) {} setTimeout(function () { wg(); lightChk(); }, 60); });
  [wl,$("#phx")].forEach(el=>el.addEventListener("keydown",e=>{
    if(e.key==="Enter"||e.key===" "){e.preventDefault();e.stopPropagation();el.click();}
  }));
  var ph = $("#ph"), pill = $("#phmsg"), dev = $("#phdev"), scr = $("#phscr");
  if(protectedPhone){ph.classList.add("safe-phone");pill.classList.add("safe-phone");}
  // An opt-in, noninteractive location label. No extra UI or timer for
  // players who prefer the original clean screen.
  const locationBadge=document.createElement("div"),arrival=createRoomArrival();
  let locationTimer=0,locationExpiry=0,locationMode="",entryReady=false,lastArrival=0;
  locationBadge.id="room-location-indicator";locationBadge.hidden=true;
  locationBadge.setAttribute("role","status");
  // The wake layer owns the canvas and is opaque above body-level HUD z24.
  (document.querySelector("#wake")||document.body).append(locationBadge);
  function blockedLocation(){
    return !entryReady||document.hidden||ph.classList.contains("on")||window.WINFULL||
      document.documentElement.classList.contains("mansion-photo-active")||
      !!document.querySelector("dialog[open],#echo.on,#winmsg.on");
  }
  function suppressLocationBadge(){
    if(!locationMode)return;
    arrival.reset();lastArrival=0;clearTimeout(locationExpiry);locationBadge.hidden=true;
  }
  function updateLocationBadge(){
    if(blockedLocation()){suppressLocationBadge();return;}
    const {zone,supply}=roomControls();
    if(zone==="Home"){suppressLocationBadge();return;}
    const label=roomLocationLabel(zone,supply);
    if(locationMode==="persistent"){
      if(locationBadge.textContent!==label)locationBadge.textContent=label;
      locationBadge.hidden=false;return;
    }
    const now=performance.now(),title=arrival.sample(label,now);
    if(!title){locationBadge.hidden=true;return;}
    if(lastArrival!==title.until){
      lastArrival=title.until;clearTimeout(locationExpiry);
      const chip=document.createElement("span");chip.textContent=title.label;locationBadge.replaceChildren(chip);
      locationBadge.hidden=false;
      locationExpiry=setTimeout(()=>{if(lastArrival===title.until)locationBadge.hidden=true;},Math.max(0,title.until-now));
    }
  }
  // Start observer only while this optional HUD is enabled. It suppresses
  // even short phone/photo/Hub sessions between the normal room samples.
  const locationObserver=new MutationObserver(()=>{if(blockedLocation())suppressLocationBadge();});
  function syncLocationBadge(){
    const pref=phoneInput(),next=pref.locationIndicator?(pref.locationArrivalOnly?"arrival":"persistent"):"";
    if(next===locationMode&&locationTimer&&!document.hidden)return;
    clearInterval(locationTimer);locationTimer=0;locationObserver.disconnect();suppressLocationBadge();
    locationMode=next;locationBadge.dataset.mode=next;
    if(!next||document.hidden){locationBadge.hidden=true;return;}
    for(const el of [ph,document.documentElement,document.querySelector("#echo")])if(el)locationObserver.observe(el,{attributes:true,attributeFilter:["class"]});
    updateLocationBadge();locationTimer=setInterval(updateLocationBadge,600);
  }
  addEventListener("phone:preferences",syncLocationBadge);
  for(const event of ["room:modal-open","room:computer","phone:lowering","mansion:entry-start"])addEventListener(event,suppressLocationBadge);
  addEventListener("mansion:entry-start",()=>{entryReady=false;});
  addEventListener("mansion:entry-complete",()=>{entryReady=true;suppressLocationBadge();if(locationMode&&!document.hidden)updateLocationBadge();});
  document.addEventListener("visibilitychange",syncLocationBadge);
  syncLocationBadge();

  var isl = $("#phisl"), npT = 0, lpT = 0, lpFired = false, npK = "";
  // island width that fits between the carrier / clock on the left and the signal icons on the right (design px of the 393 wide screen)
  var ISL_C = 89.675; // centre of the carrier text (centred in the 151.35 left area, shifted 14)
  function fitIsl() {
    var p = scr.clientWidth / 393; if (!p) return;
    var cx = fitIsl.x || (fitIsl.x = document.createElement("canvas").getContext("2d"));
    if (!cx) return;
    cx.font = '600 15.5px -apple-system,"SF Pro Text",Helvetica,Arial,sans-serif';
    var cr = ISL_C + cx.measureText("T-Mobile").width / 2, r = $("#phsb .r"), rw = r && r.offsetWidth ? r.offsetWidth / p : 90, il = 352.9 - rw;
    var half = Math.min(196.5 - (cr + 6), (il - 6) - 196.5), w = Math.max(90.3, Math.min(150, 2 * half));
    isl.style.setProperty("--iw", w.toFixed(1));
  }
  // light on / off shows in the island: it inhales, then springs open with the bulb
  isl.insertAdjacentHTML("beforeend", '<div class="ltc"><svg viewBox="0 0 24 24"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/></svg><span>Lights On</span></div>');
  var ltc = isl.querySelector(".ltc"), ltI = ltc.querySelector("svg"), ltS = ltc.querySelector("span"), ltT = 0, lgOn = null;
  function lightChk() {
    var on = false; try { on = !!roomControls().items[0]?.on(); } catch (e) {}
    if (lgOn === null) { lgOn = on; return; }
    if (on === lgOn) return; lgOn = on;
    if (isl.classList.contains("exp")) return;
    ltc.classList.toggle("on", on); ltS.textContent = on ? "Lights On" : "Lights Off";
    clearTimeout(ltT); isl.classList.add("prs");
    ltT = setTimeout(function () {
      isl.classList.remove("prs"); isl.classList.add("lt");
      ltI.classList.remove("pop"); void ltI.getBoundingClientRect(); ltI.classList.add("pop");
      ltT = setTimeout(function () { isl.classList.remove("lt"); }, 2300);
    }, 150);
  }
  isl.addEventListener("pointerdown", function () { if (isl.classList.contains("np") && !isl.classList.contains("exp")) isl.classList.add("prs"); });
  ["pointerup", "pointercancel", "pointerleave"].forEach(function (n) { isl.addEventListener(n, function () { isl.classList.remove("prs"); }); });
  var tmr = 0, onDown = null, mode = "off", timers = [], big = false;
  // mode: off | hold (DOM follows the 3D screen) | down. big = maximized: the 3D phone moves face-on and centred (PHN.mx) and the DOM keeps following its screen


  let guided=false, hintTimer=0;
  try { guided=localStorage.getItem("birthday-guide-v3")==="done"; } catch {}
  function hint(text) {
    clearTimeout(hintTimer);
    pill.classList.remove("on");
    if (!text || guided) return;
    hintTimer=setTimeout(()=>{
      pill.querySelector("span").textContent=text;
      pill.classList.add("on");
    },260);
  }
  function finishGuide(){
    guided=true;
    hint("");
    try {localStorage.setItem("birthday-guide-v3","done");} catch {}
  }
  $("#phmx").onclick=finishGuide;
  window.addEventListener("guide:ready",()=>{if(mode==="off")hint(phoneGestureLabel()+" or press "+phoneShortcutLabel()+" to pull out your phone.");});
  window.addEventListener("guide:unlocked",()=>hint("Open Instructions for a quick guide."));
  window.addEventListener("guide:done",finishGuide);

  // cellular bars (random 1-4), next to the Wi-Fi icon
  var n = 1 + Math.floor(Math.random() * 4), hs = [6.1, 8.6, 10.7, 13.3], sg = '<svg viewBox="0 0 20.1 13.3" style="width:calc(var(--p)*20.1);height:calc(var(--p)*13.3)" fill="#fff">';
  for (var i = 0; i < 4; i++) sg += '<rect x="' + (i * 5.4) + '" y="' + (13.3 - hs[i]) + '" width="3.9" height="' + hs[i] + '" rx="1.5" opacity="' + (i < n ? 1 : .35) + '"/>';
  $("#phsig").innerHTML = sg + "</svg>";

  var D = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var h12 = true;
  try { h12 = /h1[12]/.test(new Intl.DateTimeFormat([], { hour: "numeric" }).resolvedOptions().hourCycle || "h12"); } catch (e) {}
  function p2(x) { return x < 10 ? "0" + x : "" + x; }
  function clock() {
    var d = new Date(), h = d.getHours();
    var tm = (h12 ? "" + (h % 12 || 12) : p2(h)) + ":" + p2(d.getMinutes());
    $("#phtime").textContent = tm; $("#phsb .car").textContent = "T-Mobile";
    var ds = D[d.getDay()] + ", " + d.getDate() + " " + M[d.getMonth()];
    $("#phdate").textContent = ds;
  }
  function bat(l, chg) {
    var w = Math.max(1.5, 21.8 * l);
    $("#phbat").innerHTML = '<svg viewBox="0 0 27.9 13" style="width:calc(var(--p)*27.9);height:calc(var(--p)*13)"><rect x=".5" y=".5" width="24.2" height="12" rx="4.2" fill="none" stroke="#fff" stroke-opacity=".45"/>' +
      '<rect x="1.7" y="1.7" width="' + w + '" height="9.6" rx="2.9" fill="' + (chg ? "#34c759" : "#fff") + '"/>' +
      '<rect x="26.1" y="4.6" width="1.8" height="3.8" rx=".9" fill="#fff" fill-opacity=".45"/></svg>';

  }
  bat(.7, false);
  try { navigator.getBattery && navigator.getBattery().then(function (b) { var u = function () { bat(b.level, b.charging); }; u(); b.addEventListener("levelchange", u); b.addEventListener("chargingchange", u); }); } catch (e) {}

  function T(f, ms) { timers.push(setTimeout(f, ms)); }
  let lastHandsetMatrix="",landingFocus=false,previousFocus=null;
  addEventListener("keydown",e=>{if(mode==="hold"&&!document.querySelector("dialog[open]"))keepPhoneTab(e,dev);},true);
  function apply(q) {
    const m=phoneProjection(q,innerWidth,innerHeight,protectedPhone);
    if(m){
      if(lastHandsetMatrix!==m){dev.style.transform=m;lastHandsetMatrix=m;}
      if(dev.style.visibility!=="visible")dev.style.visibility="visible";
      dev.inert=mode!=="hold";
      if(mode==="hold"&&landingFocus){landingFocus=false;focusSafely($("#pho-hb"));}
    }else{dev.inert=true;if(dev.style.visibility!=="hidden")dev.style.visibility="hidden";}
  }

  // Now Playing in the Dynamic Island, fed by runtime.ts (window.TVC): compact while TV music plays,
  // long-press to expand into controls (expanded stays open while paused until collapsed).
  var PLAY = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg>', PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4.5" width="4" height="15" rx="1.2"/><rect x="14" y="4.5" width="4" height="15" rx="1.2"/></svg>';
  function np() {
    wg(); fitIsl(); lightChk();
    var t = null; try { t = window.TVC && TVC.info(); } catch (e) {}
    var ex = isl.classList.contains("exp"), on = !!t && (t.pl || ex);
    isl.classList.toggle("np", on); isl.classList.toggle("pl", !!(t && t.pl));
    if (!t) { isl.classList.remove("exp"); return; }
    var k = t.title + "|" + t.by + "|" + t.art + "|" + t.pl;
    if (k === npK) return; npK = k;
    isl.querySelectorAll(".art").forEach(function (im) { if (t.art) { if (im.getAttribute("src") !== t.art) im.src = t.art; } else im.removeAttribute("src"); });
    isl.querySelector(".ex b").textContent = t.title || "Not Playing"; isl.querySelector(".ex span").textContent = t.by || "TV";
    isl.querySelector("[data-c=pp]").innerHTML = t.pl ? PAUSE : PLAY;
  }
  function collapse() { isl.classList.remove("exp"); npK = ""; np(); }
  isl.addEventListener("pointerdown", function () {
    if (!isl.classList.contains("np") || isl.classList.contains("exp")) return;
    lpFired = false; clearTimeout(lpT);
    lpT = setTimeout(function () { lpFired = true; isl.classList.add("exp"); }, 450);
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach(function (n) { isl.addEventListener(n, function () { clearTimeout(lpT); }); });
  isl.addEventListener("contextmenu", function (e) { e.preventDefault(); });

  function show() {
    if (mode !== "off") return;
    timers.forEach(clearTimeout); timers = [];
    previousFocus=document.activeElement instanceof HTMLElement&&!dev.contains(document.activeElement)?document.activeElement:null;landingFocus=true;
    mode = "hold"; dev.inert=false; ph.classList.remove("max", "off"); big = false; dev.style.visibility = "hidden";
    clock(); clearInterval(tmr); tmr = setInterval(() => { if (!document.hidden) clock(); }, 1000);
    npK = ""; lgOn = null; np(); clearInterval(npT); npT = setInterval(() => { if (!document.hidden) np(); }, 400);
    ph.classList.add("on");
    // iPhone-style wake once the phone is up in front of the face
    T(function () { scr.classList.add("lit");if(mode==="hold"&&!dev.contains(document.activeElement)&&dev.style.visibility==="visible")focusSafely($("#pho-hb")); }, 680);
    if (!guided) hint("Swipe up to unlock");
  }
  // maximize / minimize: the same 3D phone glides face-on to the centre of the view and back; the screen DOM keeps following it
  function setBig(on) {
    if (mode !== "hold" || big === on) return;
    big = on; ph.classList.toggle("max", on);
    if (window.PHN) PHN.mx = on ? 1 : 0;

  }
  // Keep outside gestures local while holding the handset. Drags never count as taps.
  let outside = 0, ox = 0, oy = 0, downAt = 0, pointer = -1;
  ph.addEventListener("pointerdown", e => {
    if (e.target !== ph || !e.isPrimary || mode !== "hold") { outside = 0; pointer = -1; return; }
    if (Math.hypot(e.clientX-ox,e.clientY-oy)>48) outside = 0;
    ox = e.clientX; oy = e.clientY; downAt = performance.now(); pointer = e.pointerId;
  });
  ph.addEventListener("pointerup", e => {
    if (pointer !== e.pointerId) return;
    pointer = -1;
    if(e.target !== ph || Math.hypot(e.clientX-ox,e.clientY-oy)>14)return;
    const now = performance.now();
    if (now-downAt > 300) return;
    if (outside && now-outside < 360) putDown();
    else outside = now;
  });
  const cancelOutside=()=>{pointer=-1;outside=0;};
  ph.addEventListener("pointercancel",cancelOutside);
  addEventListener("blur",cancelOutside);
  addEventListener("resize",cancelOutside);
  function putDown() {
    outside = 0;
    if (mode !== "hold") return;
    clearTimeout(lpT);

    var d = big ? 260 : 0; setBig(false); mode = "down"; hint("");
    // The shell still animates into the pocket, but input, media and
    // pending PIN work must stop at the beginning of the lowering pose.
    dev.inert=true; clearInterval(tmr); clearInterval(npT);
    window.dispatchEvent(new Event("phone:lowering"));
    landingFocus=false;const restore=previousFocus;previousFocus=null;if(restore?.isConnected)focusSafely(restore);
    T(function () { ph.classList.add("off"); }, d); // screen goes dark while the phone is lowered
    T(function () { var f = onDown; onDown = null; try { f && f(); } catch (e) {} }, d + 120);
    T(function () { ph.classList.remove("on", "off", "max"); scr.classList.remove("lit", "app"); dev.style.visibility = "hidden"; clearInterval(tmr); clearInterval(npT); clearTimeout(ltT); isl.classList.remove("exp", "np", "pl", "lt", "prs"); mode = "off"; }, d + 820);
  }

  scr.addEventListener("click", function (e) {
    var c = e.target.closest ? e.target : e.target.parentElement;
    if (lpFired) { lpFired = false; e.stopPropagation(); e.preventDefault(); return; } // click ending the long press
    if (isl.classList.contains("exp")) {
      e.stopPropagation(); e.preventDefault();
      var b = c && c.closest("#phisl [data-c]");
      if (b) { try { TVC[b.getAttribute("data-c")](); } catch (x) {} npK = ""; setTimeout(np, 60); }
      else if (!(c && c.closest("#phisl"))) collapse();
      return;
    }
    if (c && c.closest("#phisl.np") && mode === "hold") { e.stopPropagation(); e.preventDefault(); isl.classList.remove("prs"); isl.classList.add("exp"); return; } // tap on the island springs it open
    if (e.target.closest && e.target.closest("#phx")) return;
    if (mode === "hold") {
      // double-tap a free spot on the screen to maximize it, and again to minimize it
      var free = c && !(c.closest && c.closest("button,a,input,textarea,select,[contenteditable],[role=button],#phwg,#phisl,#pho-hb,.hb,.nofit"));
      var nw = performance.now();
      if (free && nw - dtT < 380) { dtT = 0; e.stopPropagation(); e.preventDefault(); requestPhoneHaptic("gesture",e.isTrusted);setBig(!big); } else dtT = free ? nw : 0;
    } else { e.stopPropagation(); e.preventDefault(); }
  }, true);
  $("#phx").addEventListener("click", putDown);
  addEventListener("resize", fitIsl);

  window.PhoneIntro = {
    // in game: the 3D phone was just picked up; dn() is called when it should be put down
    open: function (dn) { if (mode === "off") { onDown = dn || null; show(); } },
    close: putDown,
    active: function () { return mode !== "off"; },
    // runtime.ts, every frame while active: projected screen corners [TL, TR, BR, BL] in CSS px, or null
    place: function (q) { if (mode === "hold" || mode === "down") apply(q); }
  };
})();
