// @ts-nocheck
import {houseMapApp} from "./house-map-app.ts";
import {syncHouseGuidance} from "./house-map-hud.ts";
/// <reference types="vite/client" />
// iOS layer for the pocket phone: passcode (0201), home screen, app windows, app switcher and apps.
// Lives inside #phscr (see phone.ts); the lock screen, status bar and Dynamic Island stay as they were.
import { EASE, EO, EC, SPV } from "./phone-springs";
import {phoneLocalPoint} from "./phone-projection.ts";
import {phoneControls} from "./comfort";
import {appearance} from "./appearance.ts";
import {PHONE_THEMES} from "./appearance-model.ts";
import {appearanceControls,applyHudAppearance} from "./appearance-controls.ts";
import {requestPhoneHaptic,cancelPhoneHaptic} from "./phone-haptics.ts";
import {phoneHapticControls} from "./phone-haptics-ui.ts";
import {phoneGestureLabel,phoneInput} from "./phone-input.ts";
import {focusSafely,visiblePhoneTargets} from "./phone-focus.ts";
import {createPhoneRequestEpoch} from "./phone-request-epoch.ts";
import {privatePhoneApp} from "./phone-privacy.ts";
import { instructions, homeApp } from "./phone-house";
import tvCss from "./tvos.css?inline";
import { setPhoneVideo } from "./video-render";
import phoneStyles from "./phoneos.css?inline";
import { sharedApps, sharedTVApp } from "./tvos/shared-apps";

const st = document.createElement("style");
st.textContent = phoneStyles;
document.head.appendChild(st);

const $ = (s, r = document) => r.querySelector(s);
const E = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const sc = $("#phscr");
{
  // inline style="...Nu" values (passcode keys, etc.) still use the phone layout unit
  const T = /(-?\d*\.?\d+)u\b/, G = new RegExp(T.source, "g");
  const fixU = (n) => {
    if (n.nodeType !== 1) return;
    const els = n.hasAttribute("style") ? [n] : [];
    n.querySelectorAll("[style]").forEach((e) => els.push(e));
    els.forEach((e) => { const s = e.getAttribute("style"); if (s && T.test(s)) e.setAttribute("style", s.replace(G, (_, v) => `calc(var(--p)*${v})`)); });
  };
  fixU(sc);
  new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach(fixU))).observe(sc, { childList: true, subtree: true });
}
if (sc) (function () {
  const PIN = "0201", ph = $("#ph"), lk = $("#phlk");
  const CH = '<svg class="ch" viewBox="0 0 8 14"><path d="M1.5 1.5L7 7l-5.5 5.5"/></svg>';
  const CHL = '<svg viewBox="0 0 12 20"><path d="M10 2L2.5 10 10 18"/></svg>';

  // ---------- DOM ----------
  const os = E("div"); os.id = "phos";
  os.innerHTML = '<div class="hg" id="pho-hg"><div class="pgs"></div><div class="gd"><div class="dots"></div><div class="dock"></div></div></div>' +
    '<div id="pho-wins"></div><div id="pho-sw"><div class="swr"></div></div>' +
    '<div id="pho-sb"><span class="tm"></span><div class="r"></div></div><div id="pho-hb" role="button" tabindex="0" aria-label="Unlock, return Home or open app switcher with Shift Enter" aria-keyshortcuts="Shift+Enter"><i></i></div>';
  sc.append(os);
  const pc = E("div"); pc.id = "phpc";
  sc.insertBefore(pc, os);
  const dim = E("div"); dim.id = "pho-dim"; sc.appendChild(dim);
  const toast = E("div"); toast.id="pho-toast";toast.setAttribute("role","status");sc.appendChild(toast);
  const hg = $("#pho-hg"), pgs = $(".pgs", os), dock = $(".dock", os), dots = $(".dots", os), wins$ = $("#pho-wins"), sw = $("#pho-sw"), swr = $(".swr", os), hb = $("#pho-hb");
  { const dv = $("#phdev"), pe = $("#ph"); if (dv && pe) { const sb = E("i", "pho-side"); sb.title = "Side button"; sb.setAttribute("role","button");sb.tabIndex=0;sb.setAttribute("aria-label","Lock or close phone");sb.addEventListener("keydown",e=>{if(e.key===" "||e.key==="Enter"){e.preventDefault();sb.click();}}); dv.appendChild(sb); sb.addEventListener("click", () => { if (!pe.classList.contains("max")) return; if (sc.classList.contains("os") || sc.classList.contains("pc")) lockPhone(); else { const x = $("#phx"); x && x.click(); } }); } }

  const device=$("#phdev");
  const localPoint=(matrix,e)=>phoneLocalPoint(matrix,e.clientX,e.clientY);
  const reducedMotion=()=>document.documentElement.classList.contains("gentle-motion")||matchMedia("(prefers-reduced-motion: reduce)").matches;
  function animateUI(el,frames,options){
    const timing=reducedMotion()?{...options,duration:1,delay:0}:options;
    try{return el.animate(frames,timing);}
    catch{return el.animate(frames,{...timing,easing:"ease-out"});}
  }
  function focusTarget(el){try{el?.focus({preventScroll:true});}catch{}}
  function updatePreferences(){
    const p=phoneInput();
    sc.style.setProperty("--phone-font-scale",String(p.fontScale));
    sc.classList.toggle("large-targets",p.largeTargets);
    sc.classList.toggle("tap-feedback",p.tapFeedback);
    sc.querySelectorAll("[data-phone-shortcut]").forEach(el=>el.textContent=p.shortcut.slice(3));
    sc.querySelectorAll("[data-phone-gesture]").forEach(el=>el.textContent=phoneGestureLabel());
  }
  updatePreferences();
  addEventListener("phone:preferences",updatePreferences);
  function fit() {
    const W = os.offsetWidth, H = os.offsetHeight; if (!W) return;
    const k = W / 393; os.style.setProperty("--k", k);
    os.querySelectorAll(".pwc>iframe").forEach((f) => (f.style.height = H / k + "px"));
  }
  new ResizeObserver(fit).observe(os);

  // ---------- passcode ----------
  const LET = ["", "ABC", "DEF", "GHI", "JKL", "MNO", "PQRS", "TUV", "WXYZ"];
  let keys = "";
  [1, 2, 3, 4, 5, 6, 7, 8, 9, 0].forEach((d) => {
    const col = d === 0 ? 1 : (d - 1) % 3, row = d === 0 ? 3 : Math.floor((d - 1) / 3);
    keys += `<button class="pk nofit" data-d="${d}" style="left:${63.5 + col * 95}u;top:${250 + row * 92}u"><b>${d}</b><small>${d === 0 ? "+" : LET[d - 1] || "&nbsp;"}</small></button>`;
  });
  pc.innerHTML = `<div class="col"><div class="pct">Enter Passcode</div><div class="pcd"><i></i><i></i><i></i><i></i></div>${keys}<button class="pcb nofit pce" style="left:101.5u">Emergency</button><button class="pcb nofit pcc" style="left:291.5u">Cancel</button></div>`;
  let digits = "", locked = true, pinTimer=0, pinGeneration=0;
  pc.inert=true; hg.inert=true; sw.inert=true;
  const pcd = $(".pcd", pc), pcc = $(".pcc", pc);
  function pcDots() { pcd.querySelectorAll("i").forEach((d, i) => d.classList.toggle("on", i < digits.length)); pcc.textContent = digits ? "Delete" : "Cancel"; }
  function pcKey(d,trusted=false) {
    if (!sc.classList.contains("pc")||digits.length >= 4||pinTimer) return; digits += d; pcDots();
    if(digits.length<4)requestPhoneHaptic("tap",trusted);
    if (digits.length === 4){
      const generation=pinGeneration, attempt=digits;
      pinTimer=setTimeout(() => {
        if(generation!==pinGeneration||!sc.classList.contains("pc"))return;
        pinTimer=0;
        if (attempt === PIN) {unlock();requestPhoneHaptic("unlock",trusted);}
        else { requestPhoneHaptic("denied",trusted);pcd.classList.remove("sh"); void pcd.offsetWidth; pcd.classList.add("sh"); pinTimer=setTimeout(() => { if(generation!==pinGeneration)return;pinTimer=0;digits = "";pcDots(); }, reducedMotion()?1:380); }
      },130);
    }
  }
  pc.addEventListener("click", (e) => {
    const k = e.target.closest(".pk"); if (k) return pcKey(k.dataset.d,e.isTrusted);
    if (e.target.closest(".pcc")) { if (digits) { cancelPin();digits = digits.slice(0, -1); pcDots(); } else closePc(); }
  });
  addEventListener("keydown", (e) => {
    if(!ph.classList.contains("on")||ph.classList.contains("off"))return;
    if (!sc.classList.contains("pc")) {
      if(e.key==="Escape"){
        // A dialog/editing field receives Escape first; otherwise dismiss
        // the topmost phone layer exactly as a desktop window would.
        if((e.target as Element)?.closest?.("input,textarea,select,[contenteditable]:not([contenteditable=false])"))return;
        e.preventDefault();e.stopImmediatePropagation();
        if(sw.classList.contains("on")){closeSw();homeFx(false,240);}
        else if(cur)closeToHome();
        else if(busy)return;
        else if(sc.classList.contains("os"))lockPhone();
        else window.PhoneIntro?.close();
      }
      return;
    }
    if (/^\d$/.test(e.key)) { e.stopImmediatePropagation(); e.preventDefault(); pcKey(e.key,e.isTrusted); }
    else if (e.key === "Backspace") { e.preventDefault();e.stopImmediatePropagation(); if (digits) { cancelPin();digits = digits.slice(0, -1); pcDots(); } }
    else if (e.key === "Escape") { e.preventDefault();e.stopImmediatePropagation(); closePc(); }
  }, true);
  function cancelPin(){clearTimeout(pinTimer);pinTimer=0;pinGeneration++;}
  function openPc() { if (!locked||sc.classList.contains("pc")) return; cancelPin();digits = ""; pcDots(); sc.classList.add("pc");pc.inert=false;lk.inert=true;focusTarget(pc.querySelector(".pk")); }
  function closePc() { cancelPin();sc.classList.remove("pc");digits="";pcDots();pc.inert=true;lk.inert=false;focusTarget(hb); }
  let resumeApp: Animation | undefined;
  function unlock() {
    cancelPin();locked = false; sc.classList.remove("pc"); sc.classList.add("os"); digits = ""; pcDots();pc.inert=true;lk.inert=true;hg.inert=!!cur;
    hg.classList.add("on", "in"); setTimeout(() => hg.classList.remove("in"), 650); tick();
    if (cur) {
      cur.el.classList.remove("hid");cur.el.inert=false;
      fit();
      showApp(cur);
      if (!sc.closest(".gentle-motion") && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        resumeApp = animateUI(cur.el,[
          { opacity: 0, transform: "translateY(5%) scale(.91)" },
          { opacity: 1, transform: "none" }
        ], { duration: 440, easing: EO });
      }
      homeFx(true, 200);
    }
    focusTarget(hb);
    window.dispatchEvent(new Event("guide:unlocked"));
  }
  const leaveRoom = () => { try { window.PhoneIntro.close(); } catch (e) {} };
  let noticeTimer=0;
  function clearNotice(){clearTimeout(noticeTimer);noticeTimer=0;toast.classList.remove("on");toast.textContent="";}
  function say(t) {
    if(locked||document.hidden||!ph.classList.contains("on")||ph.classList.contains("off")||sw.classList.contains("on"))return;
    clearNotice();toast.textContent=t;toast.classList.add("on");noticeTimer=setTimeout(clearNotice,3800);
  }
  function lockPhone(event) {
    clearNotice();cancelPhoneHaptic();cancelPin();cancelGestures();resumeApp?.cancel();transitionEpoch++;
    for(const w of wins.values()){
      hideApp(w);w.el.getAnimations().forEach(a=>a.cancel());w.c.getAnimations().forEach(a=>a.cancel());
      w.el.classList.add("hid");w.el.inert=true;
    }
    hg.getAnimations().forEach(a=>a.cancel());hg.inert=true;pc.inert=true;lk.inert=false;
    busy = false;
    sc.classList.remove("os", "pc"); hg.classList.remove("on", "in"); closeSw(true); locked = true; digits = ""; pcDots(); setPage(page, true); hg.style.transform = ""; hg.style.opacity = "";
    if(event?.type!=="phone:lowering"&&ph.classList.contains("on"))focusTarget(hb);
  }
  new MutationObserver(() => { if (!ph.classList.contains("on") && (!locked || sc.classList.contains("pc"))) lockPhone(); }).observe(ph, { attributes: true, attributeFilter: ["class"] });
  addEventListener("phone:lowering",lockPhone);
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden){clearNotice();cancelPhoneHaptic();}cancelGestures();
    if(cur&&!locked){if(document.hidden)hideApp(cur);else if(ph.classList.contains("on")&&!ph.classList.contains("off"))showApp(cur);}
  });

  // ---------- status bar ----------
  const sbT = $("#pho-sb .tm"), sbR = $("#pho-sb .r");
  function tick() {
    const d = new Date(); let h = d.getHours(); sbT.textContent = (h % 12 || 12) + ":" + String(d.getMinutes()).padStart(2, "0");
    const src = $("#phsb .r"); if (src) { const h2 = src.innerHTML.replace(/(bcf|bce)(?=["\)])/g, "$1c"); if (sbR.innerHTML !== h2) sbR.innerHTML = h2; }
    calTick();
  }
  let statusTimer = 0;
  const syncStatusClock = () => {
    const shown = sc.classList.contains("os") && ph.classList.contains("on") && !document.hidden;
    if (shown && !statusTimer) { tick(); statusTimer = setInterval(tick, 1000); }
    else if (!shown && statusTimer) { clearInterval(statusTimer); statusTimer = 0; }
  };
  new MutationObserver(syncStatusClock).observe(sc, { attributes: true, attributeFilter: ["class"] });
  document.addEventListener("visibilitychange", syncStatusClock);

  // ---------- app helpers ----------
  const jget = async (u) => { const r = await fetch(u, { signal: AbortSignal.timeout(6500) }); if (!r.ok) throw new Error("http"); return r.json(); };
  const ytId = (v) => { v = (v || "").trim(); if (/^[\w-]{11}$/.test(v)) return v; const m = v.match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/|\/v\/)([\w-]{11})/); return m ? m[1] : null; };
  const thumb = (id) => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
  const PIPED = ["https://pipedapi.kavin.rocks", "https://pipedapi.adminforge.de", "https://api.piped.private.coffee"];
  async function ytSearch(q) {
    const e = encodeURIComponent(q);
    const jobs = [
      ...PIPED.map(async (b) => { const j = await jget(`${b}/search?filter=videos&q=${e}`); return (j.items || []).flatMap((i) => { const id = ytId(i.url || ""); return id ? [{ id, title: i.title, by: i.uploaderName, av: i.uploaderAvatar, d: i.duration, s: i.isShort, v: i.views, t: i.uploaded }] : []; }); }),
      ...["https://inv.nadeko.net", "https://yewtu.be"].map(async (b) => { const j = await jget(`${b}/api/v1/search?type=video&q=${e}`); return j.flatMap((i) => { const id = ytId(i.videoId || ""); return id ? [{ id, title: i.title, by: i.author, d: i.lengthSeconds, v: i.viewCount, t: (i.published || 0) * 1000 }] : []; }); }),
    ];
    return Promise.any(jobs.map(async (p) => { const r = await p; if (!r.length) throw 0; return r; })).catch(() => []);
  }
  const SVG = (p, x) => `<svg viewBox="0 0 24 24" ${x || ""}>${p}</svg>`;
  const ICO = {
    air: '<path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z" fill="#fff" stroke="none"/>',
    wifi: '<path d="M2 9a14 14 0 0 1 20 0M5 12.5a9.5 9.5 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1" fill="#fff"/>',
    bt: '<path d="M7 7l10 10-5 5V2l5 5L7 17"/>',
    cell: '<path d="M4 20v-3M9 20v-7M14 20V9M19 20V4"/>',
    bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/>',
    snd: '<path d="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.3M12 19.2v2.3M2.5 12h2.3M19.2 12h2.3M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6"/>',
    img: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.7"/><path d="M4 17l5-4.5 4 3 3-2.5 4 3.5"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
    bat: '<rect x="3" y="7.5" width="16" height="9" rx="2.5"/><path d="M21 10.5v3"/>',
    hand: '<path d="M7 11V6.5a1.5 1.5 0 0 1 3 0V11M10 10V4.5a1.5 1.5 0 0 1 3 0V10M13 10V5.5a1.5 1.5 0 0 1 3 0V12l1.5-1.5a1.5 1.5 0 0 1 2.2 2L16 17a5 5 0 0 1-4 2.5H11A5 5 0 0 1 7 17.5L4.5 13a1.5 1.5 0 0 1 2.5-1.6z"/>',
    gen: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v5l3 2"/>',
    cc: '<path d="M4 8h10M18 8h2M4 16h2M10 16h10"/><circle cx="16" cy="8" r="2"/><circle cx="8" cy="16" r="2"/>',
    home: '<rect x="4" y="4" width="6" height="6" rx="1.5"/><rect x="14" y="4" width="6" height="6" rx="1.5"/><rect x="4" y="14" width="6" height="6" rx="1.5"/><rect x="14" y="14" width="6" height="6" rx="1.5"/>',
    acc: '<circle cx="12" cy="5" r="1.8"/><path d="M5 8.5h14M12 8.5V14M9 21l3-7 3 7"/>',
    st: '<path d="M7 3h10v4l-4 5 4 5v4H7v-4l4-5-4-5z"/>',
  };
  const sico = (k) => `<svg viewBox="0 0 24 24">${ICO[k]}</svg>`;

  // ---------- native apps ----------
  function Nav(c, title, build) {
    const box = E("div", "ns"); c.appendChild(box); const stack = [];
    function mk(t, b, back) {
      const pg = E("div", "np"); pg.innerHTML = (back ? `<div class="nb"><button class="bk">${CHL}${esc(back)}</button><b>${esc(t)}</b></div>` : `<div class="lt">${esc(t)}</div>`) + '<div class="nsc"></div>';
      pg.t = t; b($(".nsc", pg), push); return pg;
    }
    function push(t, b) {
      const prev=stack[stack.length-1],pg=mk(t,b,prev.t);prev.savedFocus=document.activeElement;prev.inert=true;box.appendChild(pg);stack.push(pg);
      animateUI(pg,[{ transform: "translateX(100%)" }, { transform: "none" }], { duration: 440, easing: EASE });
      animateUI(prev,[{ transform: "none", filter: "none" }, { transform: "translateX(-30%)", filter: "brightness(.45)" }], { duration: 440, easing: EASE, fill: "forwards" });
      $(".bk",pg).onclick=pop;focusTarget($(".bk",pg));
    }
    function pop() {
      if(stack.length<2)return;const pg=stack.pop(),prev=stack[stack.length-1];pg.inert=true;prev.inert=false;focusTarget(prev.savedFocus);
      animateUI(pg,[{ transform: "none" }, { transform: "translateX(100%)" }], { duration: 380, easing: EASE, fill: "forwards" }).onfinish = () => pg.remove();
      prev.getAnimations().forEach((a) => a.cancel());
      animateUI(prev,[{ transform: "translateX(-30%)", filter: "brightness(.45)" }, { transform: "none", filter: "none" }], { duration: 380, easing: EASE });
    }
    const first = mk(title, build); box.appendChild(first); stack.push(first);
    return { push, pop };
  }
  const row = (col, ic, lbl, val, go, extra) => `<div class="sr ${ic ? "ic1" : ""}" ${go ? `data-go="${go}" role="button" tabindex="0"` : ""}>${ic ? `<i class="si" style="background:${col}">${sico(ic)}</i>` : ""}<span>${lbl}</span>${extra || `<em>${val || ""}</em>`}${go ? CH : ""}</div>`;
  const grp = (rows) => `<div class="sg">${rows.join("")}</div>`;
  const swt = (on) => `<div class="sw ${on ? "on" : ""}" role="switch" tabindex="0" aria-checked="${!!on}"></div>`;
  const wpEl = $("#phwp");
  function applyAppearance(){const a=appearance();wpEl.style.background=a.phone===0?"":PHONE_THEMES[a.phone].background;applyHudAppearance();}
  applyAppearance();addEventListener("appearance:changed",applyAppearance);
  let bright = 1; try { bright = Number(localStorage.getItem("phos-br")) || 1; } catch (e) {}
  const setBr = (v) => { bright = v; dim.style.opacity = (1 - v) * 0.7; try { localStorage.setItem("phos-br", v); } catch (e) {} };
  setBr(bright);

  function settingsApp(c) {
    // Menu rows and visual switches are keyboard-operable, while hidden
    // nested pages are inert so tab order follows the visible page.
    c.addEventListener("keydown",e=>{
      const el=e.target.closest("[data-go],.sw");
      if(el&&(e.key==="Enter"||e.key===" ")){e.preventDefault();el.click();}
    });
    function labelSwitches(root){root.querySelectorAll(".sw").forEach(el=>el.setAttribute("aria-label",el.closest(".sr").querySelector("span").textContent));}
    const pages = {
      wifi: (b) => { b.innerHTML = grp([row("", 0, "Wi-Fi", "", 0, swt(1))]) + '<div class="sh">Networks</div>' + grp([row("", 0, "Home", "", 0, "<em>✓</em>"), row("", 0, "Birthday Wi-Fi", "", 0, CH)]); },
      bt: (b) => { b.innerHTML = grp([row("", 0, "Bluetooth", "", 0, swt(1))]) + '<div class="sh">My Devices</div>' + grp([row("", 0, "Living Room TV", "Connected"), row("", 0, "Room Speaker", "Not Connected")]); },
      battery: (b) => { b.innerHTML = '<div class="big" id="bp">70%</div>' + grp([row("", 0, "Low Power Mode", "", 0, swt(0)), row("", 0, "Battery Health", "100%")]); try { navigator.getBattery && navigator.getBattery().then((x) => { $("#bp", b).textContent = Math.round(x.level * 100) + "%"; }); } catch (e) {} },
      display: (b) => { b.innerHTML = '<div class="sh">Brightness</div><div class="sg" style="padding:6u 16u"><input class="rg" type="range" min="0.2" max="1" step="0.01"></div>' + grp([row("", 0, "True Tone", "", 0, swt(1)), row("", 0, "Night Shift", "Off", 0), row("", 0, "Auto-Lock", "30 Seconds")]); const r = $(".rg", b); r.value = bright; const up = () => r.style.setProperty("--v", ((r.value - 0.2) / 0.8) * 100 + "%"); up(); r.oninput = () => { up(); setBr(Number(r.value)); }; },
      wall: (b) => { appearanceControls(b); },
      snd: (b) => { b.innerHTML = '<div class="sh">Ringtone and Alert Volume</div><div class="sg" style="padding:6u 16u"><input class="rg" type="range" min="0" max="1" step="0.01" value="0.7" style="--v:70%"></div>' + grp([row("", 0, "Ringtone", "Reflection"), row("", 0, "Text Tone", "Note"), row("", 0, "Keyboard Clicks", "", 0, swt(1))]); const r = $(".rg", b); r.oninput = () => r.style.setProperty("--v", r.value * 100 + "%"); phoneHapticControls(b); },
      about: (b) => { b.innerHTML = grp([row("", 0, "Name", "Zaina’s iPhone"), row("", 0, "iOS Version", "18.2"), row("", 0, "Model Name", "iPhone 15 Pro"), row("", 0, "Model Number", "MTQA3LL/A"), row("", 0, "Serial Number", "BDAY0201ZNA")]) + grp([row("", 0, "Songs", "2,007"), row("", 0, "Photos", "1,402"), row("", 0, "Capacity", "256 GB"), row("", 0, "Available", "182 GB")]); },
      general: (b) => { b.innerHTML = grp([row("", 0, "About", "", "about"), row("", 0, "Software Update", "", 0), row("", 0, "AirDrop", "Contacts Only"), row("", 0, "Date & Time", "")]); },
      pass: (b) => { b.innerHTML = grp([row("", 0, "Turn Passcode Off", ""), row("", 0, "Change Passcode", "")]) + grp([row("", 0, "Require Passcode", "Immediately")]) + '<div class="msg" style="padding:6u 16u;text-align:left">The passcode for this phone is the day it all began.</div>'; },
      accessibility: (b) => { phoneControls(b); },
      gen: (b) => { b.innerHTML = '<div class="msg">Nothing to configure here.</div>'; },
    };
    const T = { wifi: "Wi-Fi", bt: "Bluetooth", battery: "Battery", display: "Display & Brightness", wall: "Appearance & HUD", snd: "Sounds & Haptics", about: "About", general: "General", pass: "Face ID & Passcode", gen: "Settings", air: "Airplane Mode", accessibility:"Accessibility" };
    const nav = Nav(c, "Settings", (b) => {
      b.innerHTML = '<div class="sq"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#8e8e93" stroke-width="2.4" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></svg>Search</div>' +
        '<div class="pf"><div class="av">Z</div><div><b>Zaina</b><small>Apple ID, iCloud+, Media & Purchases</small></div></div>' +
        grp([row("#ff9f0a", "air", "Airplane Mode", "", 0, swt(0)), row("#0a84ff", "wifi", "Wi-Fi", "Home", "wifi"), row("#0a84ff", "bt", "Bluetooth", "On", "bt"), row("#30d158", "cell", "Cellular", "", "gen")]) +
        grp([row("#ff3b30", "bell", "Notifications", "", "gen"), row("#ff2d55", "snd", "Sounds & Haptics", "", "snd"), row("#5e5ce6", "moon", "Focus", "", "gen"), row("#5e5ce6", "st", "Screen Time", "", "gen")]) +
        grp([row("#8e8e93", "gear", "General", "", "general"), row("#636366", "cc", "Control Center", "", "gen"), row("#0a84ff", "sun", "Display & Brightness", "", "display"), row("#5e5ce6", "home", "Home Screen", "", "gen"), row("#0a84ff", "acc", "Accessibility", "", "accessibility"), row("#32ade6", "img", "Appearance & HUD", "", "wall")]) +
        grp([row("#ff3b30", "lock", "Face ID & Passcode", "", "pass"), row("#30d158", "bat", "Battery", "", "battery"), row("#0a84ff", "hand", "Privacy & Security", "", "gen")]);
      labelSwitches(b);b.onclick = (e) => { const t=e.target.closest(".sw");if(t){t.setAttribute("aria-checked",String(t.classList.toggle("on")));return;}const r=e.target.closest("[data-go]");if(r)go(r.dataset.go); };
    });
    function go(k) { nav.push(T[k] || "Settings", (b, p) => { pages[k] ? pages[k](b,p) : pages.gen(b);labelSwitches(b);b.addEventListener("click",(e)=>{const t=e.target.closest(".sw");if(t){t.setAttribute("aria-checked",String(t.classList.toggle("on")));return;} const r = e.target.closest("[data-go]"); if (r) go(r.dataset.go); }); }); }
  }

  function phoneApp(c) {
    const kb = [1, 2, 3, 4, 5, 6, 7, 8, 9, "*", 0, "#"]; let num = "";
    c.innerHTML = '<div class="nv"><div class="ph-d"></div><div class="ph-g"></div><div class="tab"></div><div class="callv"><div class="n"></div><small>calling…</small><button class="end nofit" aria-label="End"><svg viewBox="0 0 24 24"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/></svg></button></div></div>';
    const g = $(".ph-g", c), d = $(".ph-d", c), cv = $(".callv", c);
    kb.forEach((k, i) => { const b = E("button", "pk nofit", `<b>${k}</b><small>${typeof k === "number" && k > 1 ? LET[k - 1] : k === 0 ? "+" : "&nbsp;"}</small>`); b.style.cssText = `left:${63.5 + (i % 3) * 95}u;top:${Math.floor(i / 3) * 86}u;width:72u;height:72u;position:absolute`; b.onclick = () => { if (num.length < 15) num += k; d.textContent = num; }; g.appendChild(b); });
    const call = E("button", "pk nofit ph-call", '<svg viewBox="0 0 24 24" style="width:34u;fill:#fff"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/></svg>');
    call.style.cssText = "left:158.5u;top:344u;width:72u;height:72u;position:absolute"; g.appendChild(call);
    const del = E("button", "pcb nofit", "⌫"); del.style.cssText = "left:291.5u;top:362u;bottom:auto;font-size:26u"; del.onclick = () => { num = num.slice(0, -1); d.textContent = num; }; g.appendChild(del);
    call.onclick = () => { if (!num) return; $(".n", cv).textContent = num; cv.classList.add("on"); };
    $(".end", cv).onclick = () => cv.classList.remove("on");
    $(".tab", c).innerHTML = ["Favorites", "Recents", "Contacts", "Keypad", "Voicemail"].map((t, i) => `<button class="${i === 3 ? "on" : ""}">${SVG('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>')}${t}</button>`).join("");
  }

  function messagesApp(c) {
    c.innerHTML = '<div class="nv ms"><div class="mh"><i>BW</i><b>Birthday Wisher ›</b></div><div class="mb"></div><form class="mi"><input placeholder="iMessage" autocomplete="off"><button aria-label="Send">↑</button></form></div>';
    const mb = $(".mb", c), f = $(".mi", c), inp = $("input", c);
    const add = (t, me) => { const b = E("div", "bub " + (me ? "me" : "th")); b.textContent = t; mb.appendChild(b); mb.scrollTop = mb.scrollHeight; return b; };
    ["happy birthday zaina 🎂", "i made you a little room, hope you like it", "make a wish 🕯️"].forEach((t, i) => setTimeout(() => add(t, 0), i * 120));
    f.onsubmit = (e) => { e.preventDefault(); const v = inp.value.trim(); if (!v) return; inp.value = ""; mb.querySelectorAll(".dl").forEach((x) => x.remove()); add(v, 1); const dl = E("div", "dl", "Delivered"); mb.appendChild(dl); mb.scrollTop = mb.scrollHeight; };
  }

  function cameraApp(c) {
    c.innerHTML = '<div class="nv cam"><div class="tp">●&nbsp;PHOTO</div><video autoplay muted playsinline></video><div class="cm-ms">Camera unavailable</div><div class="md"><div class="ml"><span>SLO-MO</span><span>VIDEO</span></div><b>PHOTO</b><div class="mr"><span>PORTRAIT</span><span>PANO</span></div></div><div class="th2"></div><button class="sht nofit" aria-label="Shutter"></button><div class="fl"><svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4"/></svg></div><div class="flash"></div></div>';
    const v = $("video", c), msg = $(".cm-ms", c), fl = $(".flash", c), th = $(".th2", c);
    let stream = null, request = 0;
    function stop() {
      request++;
      if (stream) stream.getTracks().forEach((track) => track.stop());
      stream = null;
      v.srcObject = null;
      v.classList.remove("on");
    }
    async function start() {
      stop();
      const current = request;
      try {
        const next = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
        if (current !== request) {
          next.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = next;
        v.srcObject = next;
        v.classList.add("on");
        msg.style.display = "none";
      } catch {
        if (current === request) msg.style.display = "block";
      }
    }
    $(".sht", c).onclick = () => { fl.animate([{ opacity: 0.9 }, { opacity: 0 }], { duration: 300 }); try { if (stream && v.videoWidth) { const cv = document.createElement("canvas"); cv.width = 120; cv.height = 120; cv.getContext("2d").drawImage(v, 0, 0, 120, 120); th.style.backgroundImage = `url(${cv.toDataURL()})`; } } catch (e) {} };
    start(); return { show: start, hide: stop, destroy: stop };
  }

  function clockApp(c) {
    c.innerHTML = '<div class="nv"><div class="lt">World Clock</div><div class="wcl" style="overflow:auto;position:absolute;top:116u;bottom:83u;left:0;right:0"></div><div class="swp" style="display:none;position:absolute;top:100u;bottom:83u;left:0;right:0"><div class="sws">00:00.00</div><div class="swb"><button class="l" style="background:#333336">Lap</button><button class="s" style="background:#30d158">Start</button></div><div class="swl"></div></div><div class="tab"><button class="on">' + SVG('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>') + 'World Clock</button><button>' + SVG('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 3h6"/>') + 'Stopwatch</button></div></div>';
    const list = $(".wcl", c), swp = $(".swp", c), lt = $(".lt", c), tb = c.querySelectorAll(".tab button");
    const Z = [["Local", Intl.DateTimeFormat().resolvedOptions().timeZone], ["London", "Europe/London"], ["Dubai", "Asia/Dubai"], ["Karachi", "Asia/Karachi"], ["Tokyo", "Asia/Tokyo"], ["Sydney", "Australia/Sydney"], ["New York", "America/New_York"]];
    const paint = () => { list.innerHTML = Z.map(([n, z]) => { const d = new Date(), t = d.toLocaleTimeString("en-US", { timeZone: z, hour: "numeric", minute: "2-digit" }), day = d.toLocaleDateString("en-US", { timeZone: z, weekday: "short" }); const [tm, ap] = t.split(" "); return `<div class="wc"><div><small>${day}</small><span>${n === "Local" ? "Here" : n}</span></div><div><b>${tm}</b> <span>${ap || ""}</span></div></div>`; }).join(""); };
    let iv = 0;
    let t0 = 0, acc = 0, run = false, raf = 0, laps = [], stopwatchVisible = false;
    tb[0].onclick = () => { stopwatchVisible = false; cancelAnimationFrame(raf); tb[0].classList.add("on"); tb[1].classList.remove("on"); list.style.display = ""; swp.style.display = "none"; lt.textContent = "World Clock"; };
    tb[1].onclick = () => { cancelAnimationFrame(raf); stopwatchVisible = true; tb[1].classList.add("on"); tb[0].classList.remove("on"); list.style.display = "none"; swp.style.display = ""; lt.textContent = "Stopwatch"; if (run) loop(); };
    const fmt = (ms) => { const m = Math.floor(ms / 60000), s = Math.floor(ms / 1000) % 60, cs = Math.floor(ms / 10) % 100; return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0") + "." + String(cs).padStart(2, "0"); };
    const disp = $(".sws", c), bs = $(".s", c), bl = $(".l", c), ll = $(".swl", c);
    const loop = () => { disp.textContent = fmt(acc + performance.now() - t0); raf = requestAnimationFrame(loop); };
    bs.onclick = () => { if (!run) { run = true; t0 = performance.now(); loop(); bs.textContent = "Stop"; bs.style.background = "#ff453a"; bl.textContent = "Lap"; } else { run = false; cancelAnimationFrame(raf); acc += performance.now() - t0; bs.textContent = "Start"; bs.style.background = "#30d158"; bl.textContent = "Reset"; } };
    bl.onclick = () => { if (run) { laps.unshift(acc + performance.now() - t0); } else { acc = 0; laps = []; disp.textContent = "00:00.00"; } ll.innerHTML = laps.map((l, i) => `<div><span>Lap ${laps.length - i}</span><span>${fmt(l)}</span></div>`).join(""); };
    const hide = () => { clearInterval(iv); iv = 0; cancelAnimationFrame(raf); };
    const show = () => { hide(); paint(); iv = setInterval(() => { if (!document.hidden) paint(); }, 5000); if (run && stopwatchVisible) loop(); };
    show();
    return { show, hide, destroy: hide };
  }

  function calendarApp(c) {
    const now = new Date(); let y = now.getFullYear(), m = now.getMonth();
    c.innerHTML = '<div class="nv"><div class="cal-h"><button class="pv">‹</button><span class="mt"></span><button class="nx">›</button></div><div class="cal-w">' + "SMTWTFS".split("").map((d) => `<span>${d}</span>`).join("") + '</div><div class="cal-g"></div><div class="msg" style="margin-top:20u">No events</div></div>';
    const g = $(".cal-g", c), mt = $(".mt", c);
    function paint() {
      mt.textContent = new Date(y, m, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" });
      const f = new Date(y, m, 1).getDay(), n = new Date(y, m + 1, 0).getDate(), pn = new Date(y, m, 0).getDate(); let h = "";
      for (let i = 0; i < 42; i++) { const d = i - f + 1; const o = d < 1 || d > n; const dd = d < 1 ? pn + d : d > n ? d - n : d; const td = !o && d === now.getDate() && m === now.getMonth() && y === now.getFullYear(); h += `<span class="${td ? "td" : ""}${o ? " of" : ""}"><i>${dd}</i></span>`; }
      g.innerHTML = h;
    }
    $(".pv", c).onclick = () => { m--; if (m < 0) { m = 11; y--; } paint(); }; $(".nx", c).onclick = () => { m++; if (m > 11) { m = 0; y++; } paint(); }; paint();
  }

  function safariApp(c) {
    const F = [["Google", "https://www.google.com", "#4285f4", "G"], ["YouTube", "https://www.youtube.com", "#ff0000", "▶"], ["Wikipedia", "https://www.wikipedia.org", "#636366", "W"], ["Reddit", "https://www.reddit.com", "#ff4500", "R"], ["GitHub", "https://github.com", "#24292f", "⌥"], ["Spotify", "https://open.spotify.com", "#1db954", "♫"], ["Maps", "https://maps.google.com", "#34a853", "⌖"], ["News", "https://news.ycombinator.com", "#ff6600", "Y"]];
    c.innerHTML = `<div class="nv"><div class="saf"><h3>Favorites</h3><div class="fav">${F.map((f) => `<a href="${f[1]}" target="_blank" rel="noopener noreferrer"><i style="background:${f[2]}">${f[3]}</i>${f[0]}</a>`).join("")}</div><h3>Privacy Report</h3><div class="msg" style="text-align:left;padding:0 4u">Pages open in a new browser tab.</div></div><form class="sab"><input placeholder="Search or enter website name" autocapitalize="off" autocomplete="off"></form></div>`;
    $("form", c).onsubmit = (e) => { e.preventDefault(); const v = $("input", c).value.trim(); if (!v) return; const u = /^[\w-]+(\.[\w-]+)+(\/.*)?$/.test(v) ? "https://" + v : /^https?:\/\//.test(v) ? v : "https://duckduckgo.com/?q=" + encodeURIComponent(v); window.open(u, "_blank", "noopener"); $("input", c).value = ""; };
  }

  function musicApp(c) {
    c.innerHTML = '<div class="nv"><div class="mus"><h1>Music</h1><form class="sbar"><input placeholder="Artists, Songs, Lyrics, and More" autocomplete="off"><button>Search</button></form><div class="rs"><div class="msg">Songs play through the TV.</div></div></div><div class="npb"><img alt=""><div><b></b><small></small></div><button data-c="prev">' + SVG('<path d="M6 6h2v12H6zM20 6v12L9.5 12z"/>') + '</button><button data-c="pp"></button><button data-c="next">' + SVG('<path d="M16 6h2v12h-2zM4 6v12l10.5-6z"/>') + "</button></div></div>";
    const rs = $(".rs", c), npb = $(".npb", c); let R = [], q = 0;
    $("form", c).onsubmit = async (e) => {
      e.preventDefault(); const v = $("input", c).value.trim(); if (!v) return; const id = ++q; rs.innerHTML = '<div class="msg">Searching…</div>';
      let r = []; try { r = await window.TVC.search(v); } catch (x) {} if (id !== q) return; R = r || [];
      rs.innerHTML = R.length ? R.map((x, i) => `<div class="li nofit" data-i="${i}"><img alt="" src="${thumb(x.id)}"><div><div>${esc(x.title)}</div><small>${esc(x.by)}</small></div></div>`).join("") : '<div class="msg">No results.</div>';
    };
    rs.onclick = (e) => { const t = e.target.closest("[data-i]"); if (t && R[t.dataset.i]) { try { window.TVC.play(R[t.dataset.i]); } catch (x) {} setTimeout(np, 300); } };
    npb.onclick = (e) => { const b = e.target.closest("[data-c]"); if (b) { try { window.TVC[b.dataset.c](); } catch (x) {} setTimeout(np, 120); } };
    const PL = SVG('<path d="M7 4.5v15l13-7.5z"/>'), PA = SVG('<rect x="6" y="4.5" width="4" height="15" rx="1.2"/><rect x="14" y="4.5" width="4" height="15" rx="1.2"/>');
    function np() { let t = null; try { t = window.TVC.info(); } catch (e) {} npb.classList.toggle("on", !!t); if (!t) return; $("img", npb).src = t.art || ""; $("b", npb).textContent = t.title; $("small", npb).textContent = t.by || "TV"; $('[data-c="pp"]', npb).innerHTML = t.pl ? PA : PL; }
    let iv = 0;
    const hide = () => { clearInterval(iv); iv = 0; };
    const show = () => { hide(); np(); iv = setInterval(() => { if (!document.hidden) np(); }, 700); };
    show();
    return { show, hide, destroy: hide };
  }

  function youtubeApp(c) {
    const TABS = [["Home", "trending today"], ["Subs", "new videos today"], ["Music", "music trending"], ["Live", "live now"], ["Podcasts", "podcast episodes"], ["More", ""]];
    const I = (d, x = "") => `<svg class="i ${x}" viewBox="0 0 24 24">${d}</svg>`;
    const SEARCH = I('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'), BACK = I('<path d="M15 5l-7 7 7 7"/>'), DOWN = I('<path d="M5 9l7 7 7-7"/>'), CHEV = I('<path d="M7 10l5 5 5-5"/>');
    const BELL = I('<path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21h4"/>');
    const LIKE_D = '<path d="M7 11v9H4v-9zM7 11l4-8a2 2 0 0 1 2 2v4h6a2 2 0 0 1 2 2.300l-1.200 6A2 2 0 0 1 17.800 20H7"/>';
    const LIKE = I(LIKE_D), DISL = I(`<g transform="rotate(180 12 12)">${LIKE_D}</g>`), CMT = I('<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>'), SAVE = I('<path d="M6 3h12v18l-6-4.500L6 21z"/>'), SHARE = I('<path d="M14 4l7 6-7 6v-4c-6 0-9 2-11 6 1-6 4-10 11-10z"/>');
    const SPARK = I('<path d="M12 2c.8 5.200 4.800 9.200 10 10-5.200.8-9.200 4.800-10 10-.8-5.200-4.800-9.200-10-10 5.200-.8 9.200-4.800 10-10z"/>', "k"), KEB = I('<circle cx="12" cy="5" r="1.800"/><circle cx="12" cy="12" r="1.800"/><circle cx="12" cy="19" r="1.800"/>', "k");
    const PLAY = '<svg viewBox="0 0 24 24"><path d="M7 5v14l12-7z"/></svg>';
    const GEAR = I('<path d="M12.220 2h-.440a2 2 0 0 0-2 2v.180a2 2 0 0 1-1 1.730l-.430.250a2 2 0 0 1-2 0l-.150-.080a2 2 0 0 0-2.730.730l-.220.380a2 2 0 0 0 .730 2.730l.150.100a2 2 0 0 1 1 1.720v.510a2 2 0 0 1-1 1.740l-.150.090a2 2 0 0 0-.730 2.730l.220.380a2 2 0 0 0 2.730.730l.150-.080a2 2 0 0 1 2 0l.430.250a2 2 0 0 1 1 1.730V20a2 2 0 0 0 2 2h.440a2 2 0 0 0 2-2v-.180a2 2 0 0 1 1-1.730l.430-.250a2 2 0 0 1 2 0l.150.080a2 2 0 0 0 2.730-.730l.220-.390a2 2 0 0 0-.730-2.730l-.150-.080a2 2 0 0 1-1-1.740v-.500a2 2 0 0 1 1-1.740l.150-.090a2 2 0 0 0 .730-2.730l-.220-.380a2 2 0 0 0-2.730-.730l-.150.080a2 2 0 0 1-2 0l-.430-.250a2 2 0 0 1-1-1.730V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>');
    const QUAL = [["Auto", "default"], ["1080p", "hd1080"], ["720p", "hd720"], ["480p", "large"], ["360p", "medium"]], RATES = [["0.5×", 0.5], ["1×", 1], ["1.25×", 1.25], ["1.5×", 1.5], ["2×", 2]];
    const chips = (k, list, cur) => list.map(([l, v]) => `<button type="button" data-k="${k}" data-v="${v}"${String(v) === String(cur) ? ' class="on"' : ""}>${l}</button>`).join("");
    const SETTINGS = `<div><small>Quality</small><p>${chips("q", QUAL, "hd720")}</p></div><div><small>Speed</small><p>${chips("r", RATES, 1)}</p></div><div><small>Playback</small><p><button type="button" data-k="loop">Loop</button><button type="button" data-k="ao">Audio only</button></p></div>`;
    c.innerHTML = `<div class="nv yx"><div class="yx-f"><div class="yx-h"><div class="yx-r1"><div class="yx-lg"><svg viewBox="0 0 28 20"><rect width="28" height="20" rx="5.500" fill="#f00"/><path d="M11 5.500v9l8-4.500z" fill="#fff"/></svg><b>YouTube</b></div><div class="yx-ra"><button aria-label="Notifications">${BELL}<span class="yx-bd">9+</span></button><button class="yx-s" aria-label="Search">${SEARCH}</button></div><form class="yx-sf" role="search" inert><button type="button" class="yx-sb" aria-label="Back to YouTube home">${BACK}</button><input type="search" aria-label="Search YouTube" placeholder="Search YouTube" autocomplete="off"><button aria-label="Search">${SEARCH}</button></form></div><div class="yx-topics"><div class="yx-ch">${TABS.map((x, i) => `<span class="${i ? "" : "on"}" data-q="${x[1]}">${x[0]}</span>`).join("")}</div></div></div><div class="rs yx-home-results"></div><div class="rs yx-search-results" hidden></div></div><div class="yx-p"><div class="yx-pv"><button class="yx-mn" aria-label="Minimise" inert>${DOWN}</button><div class="fr"></div><div class="yx-tp nofit"><i class="yx-z l" data-s="-10"></i><i class="yx-z r" data-s="10"></i><b class="yx-sk" hidden></b><button type="button" class="yx-ic" aria-label="Play" inert></button><button type="button" class="yx-gr" aria-label="Settings" inert>${GEAR}</button><div class="yx-set" inert>${SETTINGS}</div><span class="yx-ad" role="status" hidden>Ad</span><div class="yx-bar"><i></i></div></div></div><div class="yx-pi"></div><div class="yx-pcm"></div><div class="yx-pu"></div></div></div>`;
    const root = $(".yx", c), f = $(".yx-f", c), pl = $(".yx-p", c), fr = $(".fr", c), pi = $(".yx-pi", c), cm = $(".yx-pcm", c), pu = $(".yx-pu", c);
    const form = $(".yx-sf", c), input = $("input", form), searchButton = $(".yx-s", c), homeActions = $(".yx-ra", c), topics = $(".yx-topics", c);
    const homeFeed = { node: $(".yx-home-results", c), items: [], request: 0 };
    const searchFeed = { node: $(".yx-search-results", c), items: [], request: 0 };
    let homeScrollTop = 0;
    let related = [];
    let w = 0, tm = 0, ps = -1, mu = true, adPlaying = false;
    const mn = $(".yx-mn", c), tp = $(".yx-tp", c), control = $(".yx-ic", c), gear = $(".yx-gr", c), panel = $(".yx-set", c), skip = $(".yx-sk", c), bar = $(".yx-bar i", c), badge = $(".yx-ad", c);
    let duration = 0, position = 0, controlsVisible = false, hideControls = 0;
    let playerRetries = [];
    let playerFrame = null, overlayState = -1;
    let loop = false, audioOnly = false, quality = "hd720", rate = 1, setOpen = false, qApplied = false, tapAt = 0, tapTimer = 0, skTimer = 0, chain = 0, dimTimer = 0;
    [c, root].forEach((n) => n.addEventListener("scroll", () => { n.scrollTop = 0; n.scrollLeft = 0; }));
    // clean playback: no embed chrome (cropped, non-interactive iframe), muted autoplay that unmutes once playing, our own tap to play / pause
    const playerOrigin = "https://www.youtube.com";
    const post = (func, args = []) => {
      playerFrame?.contentWindow?.postMessage(
        JSON.stringify({ event: "command", func, args }), playerOrigin,
      );
    };
    const updateOverlay = () => {
      const playing = ps === 1;
      const showControl = controlsVisible && !adPlaying;
      const open = setOpen && showControl;
      const showMn = showControl || adPlaying || ps === -1;
      const state = (adPlaying ? 4 : 0) | (showControl ? 2 : 0) | (playing ? 1 : 0) | (open ? 8 : 0) | (showMn ? 16 : 0);
      if (state === overlayState) return;
      overlayState = state;
      badge.hidden = !adPlaying;
      control.classList.toggle("shown", showControl);
      control.inert = gear.inert = !showControl;
      gear.classList.toggle("shown", showControl);
      mn.classList.toggle("shown", showMn);
      mn.inert = !showMn;
      panel.classList.toggle("open", open);
      panel.inert = !open;
      control.classList.toggle("is-playing", playing);
      control.setAttribute("aria-label", playing ? "Pause" : "Play");
    };
    const refreshHideTimer = () => {
      clearTimeout(hideControls);
      if (controlsVisible && !setOpen && (ps === 1 || ps === 3)) {
        hideControls = setTimeout(() => {
          controlsVisible = setOpen = false;
          updateOverlay();
        }, 3000);
      }
    };
    const updateProgress = () => {
      bar.style.transform = `scaleX(${duration > 0 ? Math.min(1, position / duration) : 0})`;
    };
    const resetPlayback = () => {
      clearTimeout(hideControls);
      ps = -1;
      mu = true;
      adPlaying = controlsVisible = setOpen = qApplied = false;
      duration = position = 0;
      updateProgress();
      updateOverlay();
    };
    const onMsg = (e) => {
      const player = playerFrame?.contentWindow;
      if (!player || e.source !== player || e.origin !== playerOrigin) return;
      let message;
      try { message = typeof e.data === "string" ? JSON.parse(e.data) : e.data; } catch { return; }
      if (message?.event === "onAdStart") {
        adPlaying = true;
        controlsVisible = false;
        refreshHideTimer();
      }
      if (message?.event === "onAdEnd") adPlaying = false;
      if (message?.event === "onAutoplayBlocked" && !adPlaying) controlsVisible = true;
      const info = message?.info;
      const state = message?.event === "onStateChange" ? message.data ?? info : info?.playerState;
      if (typeof state === "number" && state !== ps && (!adPlaying || state === 1)) {
        if (!adPlaying) {
          ps = state;
          if (ps === 0 || ps === 2) controlsVisible = true;
          if (ps === 0 && loop) { post("seekTo", [0, true]); post("playVideo"); }
          refreshHideTimer();
        }
        if (state === 1 && mu) { mu = false; post("unMute"); post("setVolume", [100]); }
        if (state === 1 && !qApplied) { qApplied = true; applyQuality(); if (rate !== 1) post("setPlaybackRate", [rate]); }
      }
      if (!adPlaying) {
        // YouTube can send duration only once, followed by time-only updates.
        const previousDuration = duration, previousPosition = position;
        if (Number.isFinite(info?.duration) && info.duration > 0) duration = info.duration;
        if (Number.isFinite(info?.currentTime) && info.currentTime >= 0) position = info.currentTime;
        if (duration !== previousDuration || position !== previousPosition) updateProgress();
      }
      updateOverlay();
    };
    window.addEventListener("message", onMsg);
    // 720p default: the phone screen is 393 pt wide, so HDR 4K decoding only heats the device.
    const applyQuality = () => {
      const q = audioOnly ? "tiny" : quality;
      post("setPlaybackQuality", [q]);
      post("setPlaybackQualityRange", q === "default" ? ["tiny", "highres"] : [q, q]);
    };
    const syncSettings = () => panel.querySelectorAll("button[data-k]").forEach((b) => {
      const k = b.dataset.k, v = b.dataset.v;
      b.classList.toggle("on", k === "q" ? v === quality : k === "r" ? +v === rate : k === "loop" ? loop : audioOnly);
    });
    const togglePlay = () => {
      if (ps === 1) return post("pauseVideo");
      if (ps === 0) post("seekTo", [0, true]);
      if (mu) { mu = false; post("unMute"); }
      post("playVideo");
    };
    const flashSkip = (s) => {
      skip.hidden = false;
      skip.className = "yx-sk " + (s < 0 ? "l" : "r");
      skip.textContent = (s < 0 ? "« " : "» ") + Math.abs(chain) + " s";
      void skip.offsetWidth;
      skip.classList.add("go");
      clearTimeout(skTimer);
      skTimer = setTimeout(() => { skip.hidden = true; chain = 0; }, 700);
    };
    panel.onclick = (e) => {
      const b = e.target.closest("button[data-k]");
      if (!b) return;
      e.stopPropagation();
      const k = b.dataset.k, v = b.dataset.v;
      if (k === "q") { quality = v; applyQuality(); }
      else if (k === "r") { rate = +v; post("setPlaybackRate", [rate]); }
      else if (k === "loop") loop = !loop;
      else { audioOnly = !audioOnly; fr.classList.toggle("ao", audioOnly); applyQuality(); }
      syncSettings();
      refreshHideTimer();
    };
    tp.onclick = (e) => {
      if (adPlaying || !playerFrame || e.target.closest(".yx-set")) return;
      if (e.target.closest(".yx-ic")) { togglePlay(); refreshHideTimer(); return; }
      if (e.target.closest(".yx-gr")) { setOpen = !setOpen; controlsVisible = true; updateOverlay(); refreshHideTimer(); return; }
      const z = e.target.closest(".yx-z"), now = performance.now();
      if (z && (now - tapAt < 300 || !skip.hidden)) {
        clearTimeout(tapTimer);
        tapAt = now;
        const s = +z.dataset.s;
        if (chain && Math.sign(chain) !== Math.sign(s)) chain = 0;
        chain += s;
        position = Math.max(0, Math.min(duration || Infinity, position + s));
        post("seekTo", [position, true]);
        updateProgress();
        flashSkip(s);
        return;
      }
      tapAt = now;
      clearTimeout(tapTimer);
      tapTimer = setTimeout(() => {
        if (setOpen) setOpen = false;
        else controlsVisible = !controlsVisible;
        updateOverlay();
        refreshHideTimer();
      }, 300);
    };
    const dur = (s) => { s = +s | 0; if (!s) return ""; const h = (s / 3600) | 0, m = ((s % 3600) / 60) | 0, x = s % 60, p2 = (n) => String(n).padStart(2, "0"); return h ? `${h}:${p2(m)}:${p2(x)}` : `${m}:${p2(x)}`; };
    const num = (n) => { n = +n; if (!(n >= 0)) return ""; const t = (v, u) => (v < 10 ? v.toFixed(1).replace(".0", "") : Math.round(v)) + u; return n >= 1e9 ? t(n / 1e9, "B") : n >= 1e6 ? t(n / 1e6, "M") : n >= 1e3 ? t(n / 1e3, "K") : String(n); };
    const ago = (t) => { const s = (Date.now() - t) / 1000; if (!(t > 0) || !(s >= 0)) return ""; const U = [[31536000, "y"], [2592000, "mo"], [604800, "w"], [86400, "d"], [3600, "h"], [60, "m"]]; for (const [k, u] of U) if (s >= k) return `${Math.floor(s / k)}${u} ago`; return "now"; };
    const hue = (s) => { let h = 0; for (const ch of s || "") h = (h * 31 + ch.charCodeAt(0)) % 360; return h; };
    const av = (by, src) => `<i class="yx-a" style="background:hsl(${hue(by)},45%,38%)">${esc((by || "?").trim().charAt(0).toUpperCase() || "?")}${src ? `<img alt="" referrerpolicy="no-referrer" src="${esc(src)}" onerror="this.remove()">` : ""}</i>`;
    const handle = (by) => (by ? "@" + by.replace(/\s+/g, "") : "");
    const card = (x, i) => `<div class="yx-v nofit" data-i="${i}" style="--d:${Math.min(i, 7)}"><div class="yx-t"><img alt="" loading="lazy" src="https://i.ytimg.com/vi/${x.id}/maxresdefault.jpg" onerror="this.onerror=null;this.src='${thumb(x.id)}'">${x.d > 0 ? `<span>${dur(x.d)}</span>` : ""}</div><div class="yx-c"><p>${esc(x.title)}</p><div class="yx-cr">${av(x.by, x.av)}<div class="yx-cn"><small>${esc(handle(x.by))}</small><small>${PLAY}${[num(x.v), ago(x.t)].filter(Boolean).join("&nbsp;&nbsp;")}</small></div><div class="yx-ca">${LIKE}${CMT}${SAVE}${KEB}</div></div></div></div>`;
    const paint = (x, first) => { pi.classList.toggle("ani", !!first); const m = [x.l >= 0 ? num(x.l) + " likes" : "", x.v >= 0 ? num(x.v) + " views" : "", ago(x.t)].filter(Boolean).join("&nbsp;&nbsp;"); pi.innerHTML = `${x.title ? `<h2>${esc(x.title)}</h2>` : ""}<div class="yx-pm"><span class="e"><b>${esc(handle(x.by))}</b>&nbsp;&nbsp;${m}</span><b>more</b></div><div class="yx-pa">${av(x.by, x.av)}<div class="yx-bl">${BELL}${CHEV}</div><div class="yx-pk">${LIKE}${DISL}${SHARE}${SPARK}${KEB}</div></div>`; };
    const stripHtml = (h) => new DOMParser().parseFromString(h || "", "text/html").body.textContent.trim();
    async function info(id) {
      const get = (p) => Promise.any(PIPED.map((b) => jget(`${b}/${p}/${id}`))).catch(() => null);
      const [d, k] = await Promise.all([get("streams"), get("comments")]); return { d, k };
    }
    const stopPlayback = () => {
      playerRetries.forEach(clearTimeout);
      playerRetries = [];
      playerFrame = null;
      setPhoneVideo(null);
      fr.replaceChildren();
      resetPlayback();
    };
    const attachVideo = (id) => {
      stopPlayback();
      fr.innerHTML = `<iframe onload="this.style.opacity=1" allowfullscreen allow="autoplay;encrypted-media;picture-in-picture;fullscreen" src="https://www.youtube.com/embed/${id}?autoplay=1&mute=1&controls=0&rel=0&playsinline=1&modestbranding=1&iv_load_policy=3&disablekb=1&fs=0&cc_load_policy=0&enablejsapi=1${/^https?:/.test(location.origin) ? "&origin=" + encodeURIComponent(location.origin) : ""}"></iframe>`;
      fr.classList.toggle("ao", audioOnly);
      const ifr = playerFrame = fr.querySelector("iframe");
      setPhoneVideo(ifr);
      const hello = () => {
        if (!ifr.isConnected) return;
        ifr.contentWindow.postMessage(JSON.stringify({ event: "listening", id: 1, channel: "widget" }), playerOrigin);
        // The embed may omit these ad events. Unconfirmed states stay unlabeled.
        for (const event of ["onStateChange", "onAdStart", "onAdEnd", "onAutoplayBlocked"]) post("addEventListener", [event]);
      };
      ifr.addEventListener("load", () => {
        if (!ifr.isConnected) return;
        hello();
        playerRetries = [setTimeout(hello, 500), setTimeout(hello, 1500)];
      }, { once: true });
    };
    const closeWatch = () => {
      if (!pl.classList.contains("on")) return;
      w++;
      stopPlayback();
      pl.classList.remove("on");
      root.classList.remove("pl", "pls");
      document.documentElement.classList.remove("phvid");
      clearTimeout(dimTimer);
      clearTimeout(tm);
      tm = setTimeout(() => { fr.style.backgroundImage = ""; }, 560);
    };
    const watch = (x) => {
      try { window.TVC.pp && window.TVC.info() && window.TVC.info().pl && window.TVC.pp(); } catch (e) {}
      clearTimeout(tm);
      const n = ++w;
      fr.style.backgroundImage = `url(https://i.ytimg.com/vi/${x.id}/maxresdefault.jpg),url(${thumb(x.id)})`;
      attachVideo(x.id);
      paint(x, 1); cm.style.display = "none"; pu.innerHTML = related.map((y, i) => (y.id === x.id ? "" : card(y, i))).join(""); root.classList.add("pl"); pl.classList.add("on"); pl.scrollTop = 0;
      document.documentElement.classList.add("phvid");
      clearTimeout(dimTimer); dimTimer = setTimeout(() => root.classList.add("pls"), 560);
      info(x.id).then(({ d, k }) => {
        if (n !== w) return;
        if (d) { x = { ...x, title: x.title || d.title, by: x.by || d.uploader, av: x.av || d.uploaderAvatar, v: d.views >= 0 ? d.views : x.v, l: d.likes, t: x.t > 0 ? x.t : Date.parse(d.uploadDate) || 0 }; paint(x); }
        const t = k && k.comments && k.comments[0]; if (!t) return;
        cm.innerHTML = `<h3>Comments${k.commentCount > 0 ? `<small>${num(k.commentCount)}</small>` : ""}<s><i></i><i></i><i></i></s></h3><div>${av(t.author, t.thumbnail)}<p>${esc(stripHtml(t.commentText))}</p></div>`; cm.style.display = "block";
      });
    };
    $(".yx-mn", c).onclick = closeWatch;
    function setSearchOpen(open) {
      root.classList.toggle("searching", open);
      form.inert = !open;
      homeActions.inert = topics.inert = open;
      homeFeed.node.hidden = open;
      searchFeed.node.hidden = !open;
    }
    function renderFeed(feed, items) {
      feed.items = items;
      feed.node.removeAttribute("aria-busy");
      feed.node.innerHTML = items.length ? items.map(card).join("") : '<div class="msg" role="status">No results.</div>';
    }
    async function loadFeed(feed, query) {
      const request = ++feed.request;
      feed.items = [];
      feed.node.setAttribute("aria-busy", "true");
      feed.node.innerHTML = '<div class="yx-v yx-sk" aria-hidden="true"><div class="yx-t"></div><div class="yx-c"><p></p><p></p></div></div>'.repeat(3);
      f.scrollTop = 0;
      const items = await ytSearch(query);
      if (request === feed.request) renderFeed(feed, items);
    }
    searchButton.onclick = () => {
      homeScrollTop = f.scrollTop;
      setSearchOpen(true);
      f.scrollTop = 0;
      input.focus({ preventScroll: true });
    };
    $(".yx-sb", form).onclick = () => {
      input.blur();
      input.value = "";
      searchFeed.request++;
      searchFeed.items = [];
      searchFeed.node.removeAttribute("aria-busy");
      searchFeed.node.replaceChildren();
      setSearchOpen(false);
      f.scrollTop = homeScrollTop;
      searchButton.focus({ preventScroll: true });
    };
    form.onsubmit = (event) => {
      event.preventDefault();
      const query = input.value.trim();
      if (!query) return;
      input.value = query;
      input.blur();
      const id = ytId(query);
      if (id) {
        searchFeed.request++;
        const video = { id, title: "YouTube video" };
        renderFeed(searchFeed, [video]);
        f.scrollTop = 0;
        related = searchFeed.items;
        watch({ id });
      } else {
        loadFeed(searchFeed, query);
      }
    };
    topics.onclick = (event) => {
      const topic = event.target.closest("[data-q]");
      if (!topic?.dataset.q) return;
      topics.querySelectorAll("[data-q]").forEach((item) => item.classList.toggle("on", item === topic));
      const row = topic.parentNode, tileBox = topic.getBoundingClientRect(), rowBox = row.getBoundingClientRect();
      row.scrollBy({ left: (tileBox.left + tileBox.width / 2 - rowBox.left - rowBox.width / 2) * (row.offsetWidth / rowBox.width), behavior: "smooth" });
      loadFeed(homeFeed, topic.dataset.q);
    };
    const pick = (event) => {
      const icon = event.target.closest(".yx-ca svg.i:nth-child(1),.yx-ca svg.i:nth-child(3),.yx-pk svg.i:nth-child(-n+2)");
      if (icon) { icon.classList.toggle("lk"); return; }
      if (event.target.closest(".yx-ca")) return;
      const tile = event.target.closest("[data-i]");
      if (!tile) return;
      const items = tile.closest(".yx-home-results") ? homeFeed.items : tile.closest(".yx-search-results") ? searchFeed.items : related;
      const video = items[tile.dataset.i];
      if (!video) return;
      related = items;
      watch(video);
    };
    homeFeed.node.onclick = searchFeed.node.onclick = pu.onclick = pi.onclick = pick;
    loadFeed(homeFeed, TABS[0][1]);
    return { hide: closeWatch, destroy() {
      homeFeed.request++;
      searchFeed.request++;
      w++;
      document.documentElement.classList.remove("phvid");
      clearTimeout(tm);
      clearTimeout(dimTimer);
      clearTimeout(tapTimer);
      clearTimeout(skTimer);
      stopPlayback();
      window.removeEventListener("message", onMsg);
    } };
  }

  function shortsApp(c) {
    const T = ["Trending", "Funny", "Music", "Gaming", "Cats", "Science", "Sports", "Cooking"];
    c.innerHTML = `<div class="nv"><div class="shc">${T.map((t, i) => `<button class="nofit${i ? "" : " on"}" data-t="${t}">${t}</button>`).join("")}</div><div class="shf"></div></div>`;
    const F = $(".shf", c); let io, n = 0, visible = true;
    const act = (s) => { F.querySelectorAll("iframe").forEach((i) => i.remove()); s.insertAdjacentHTML("afterbegin", `<iframe allow="autoplay;encrypted-media" src="https://www.youtube.com/embed/${s.dataset.id}?autoplay=1&controls=0&loop=1&playlist=${s.dataset.id}&playsinline=1&rel=0&modestbranding=1"></iframe>`); };
    async function go(t) {
      const id = ++n; io && io.disconnect(); F.innerHTML = '<div class="msg" style="padding-top:300u">Loading shorts…</div>';
      const r = (await ytSearch((t === "Trending" ? "" : t + " ") + "#shorts")).filter((x) => x.s || (x.d > 0 && x.d <= 61)); if (id !== n) return;
      if (!r.length) { F.innerHTML = '<div class="msg" style="padding-top:300u">Couldn’t load shorts. Try another topic.</div>'; return; }
      F.innerHTML = r.map((x) => `<section class="shs" data-id="${x.id}" style="background-image:url(${thumb(x.id)})"><div class="cp">${esc(x.title)}<br><small style="opacity:.7">${esc(x.by)}</small></div></section>`).join("");
      io = new IntersectionObserver((es) => { if (visible) es.forEach((e) => e.isIntersecting && act(e.target)); }, { root: F, threshold: 0.7 });
      if (visible) F.querySelectorAll(".shs").forEach((s) => io.observe(s));
    }
    $(".shc", c).onclick = (e) => { const b = e.target.closest("[data-t]"); if (!b) return; c.querySelectorAll("[data-t]").forEach((x) => x.classList.toggle("on", x === b)); go(b.dataset.t); };
    const hide = () => {
      visible = false;
      io?.disconnect();
      F.querySelectorAll("iframe").forEach((i) => i.remove());
    };
    go("Trending");
    return { hide, show() {
      visible = true;
      if (io) F.querySelectorAll(".shs").forEach((s) => io.observe(s));
    }, destroy() { n++; hide(); } };
  }

  function radioApp(c) {
    c.innerHTML = '<div class="nv"><div class="mus"><h1>Radio</h1><form class="sbar"><input placeholder="Search stations (jazz, lofi, news…)" autocomplete="off"><button style="background:#7f5af0">Tune</button></form><div class="rs"></div></div><div class="npb"><div><b></b><small>Live</small></div><button class="st">' + SVG('<rect x="6" y="6" width="12" height="12" rx="2"/>') + "</button></div></div>";
    const rs = $(".rs", c), npb = $(".npb", c), au = new Audio();
    const playRequests=createPhoneRequestEpoch(),searchRequests=createPhoneRequestEpoch();
    let R=[],active=true,destroyed=false;
    const currentPlay=ticket=>active&&!destroyed&&playRequests.current(ticket)&&!document.hidden&&!locked&&cur?.c===c;
    async function go(v) {
      const ticket=searchRequests.next();rs.innerHTML='<div class="msg">Tuning…</div>';
      let results=[];try { results=(await jget("https://de1.api.radio-browser.info/json/stations/search?limit=36&hidebroken=true&order=clickcount&reverse=true&name="+encodeURIComponent(v))).filter(s=>s.url_resolved); }catch{}
      if(destroyed||!searchRequests.current(ticket))return;R=results;
      rs.innerHTML=R.length?R.map((s,i)=>`<div class="li nofit" data-i="${i}"><div><div>${esc(s.name)}</div><small>${esc(s.country||"")} ${esc((s.tags||"").split(",").slice(0,2).join(" · "))}</small></div></div>`).join(""):'<div class="msg">No stations found.</div>';
    }
    $("form", c).onsubmit = e => { e.preventDefault();go($("input",c).value.trim()); };
    rs.onclick = e => {
      const t=e.target.closest("[data-i]"),station=t&&R[t.dataset.i];
      if(!station||!active||destroyed||!/^https?:/.test(station.url_resolved))return;
      const ticket=playRequests.next();clearNotice();npb.classList.remove("on");
      const failed=()=>{if(currentPlay(ticket))say("This station could not be played");};
      try{
        au.src=station.url_resolved;
        Promise.resolve(au.play()).then(()=>{if(currentPlay(ticket)){$("b",npb).textContent=station.name;npb.classList.add("on");}},failed);
      }catch{failed();}
    };
    const stop=()=>{
      playRequests.invalidate();au.pause();
      if(au.hasAttribute("src")){au.removeAttribute("src");au.load();}
      npb.classList.remove("on");$("b",npb).textContent="";
    };
    $(".st", c).onclick=()=>{clearNotice();stop();};
    go("lofi");
    return {hide(){active=false;stop();},show(){active=true;},destroy(){destroyed=true;active=false;searchRequests.invalidate();stop();}};
  }

  function netflixApp(c) { c.innerHTML = '<div class="nv"><div class="nfx"><b>NETFLIX</b><p>Netflix can’t be embedded inside another page, so it opens in its own tab.</p><a href="https://www.netflix.com" target="_blank" rel="noopener noreferrer">Open Netflix</a></div></div>'; }

  // ---------- app registry ----------
  const defs = Object.fromEntries(Object.entries(sharedApps).map(([id, entry]) =>
    [id, { id, n: entry.n, bg: entry.bg, ic: entry.ic, entry }]));
  const N = (id, n, bg, ic, run, cls) => { defs[id] = { id, n, bg, ic, run, cls }; };
  N("phone", "Phone", "linear-gradient(#5bf675,#0ab53a)", SVG('<path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/>'), phoneApp);
  N("messages", "Messages", "linear-gradient(#5bf675,#0ab53a)", SVG('<path d="M12 3C6.5 3 2 6.6 2 11c0 2.4 1.3 4.5 3.4 6-.2 1.2-.8 2.4-1.6 3.3 1.8-.1 3.4-.8 4.6-1.7.8.2 1.7.4 2.6.4 5.5 0 10-3.6 10-8s-4.5-8-10-8z"/>'), messagesApp);
  N("safari", "Safari", "linear-gradient(#fff,#dfe6f2)", SVG('<circle cx="12" cy="12" r="10" fill="#1d8bff"/><path d="M16.2 7.8l-2.6 5.8-5.8 2.6 2.6-5.8z" fill="#fff"/><path d="M16.2 7.8l-2.6 5.8-3-3z" fill="#ff3b30"/>'), safariApp);
  N("music", "Music", "linear-gradient(#ff6b81,#fa2d48)", SVG('<path d="M19 3v12.5a3.5 3.5 0 1 1-2-3.16V6.3L10 7.7v10.8a3.5 3.5 0 1 1-2-3.16V5z"/>'), musicApp);
  N("camera", "Camera", "linear-gradient(#dcdce0,#8d8d94)", SVG('<path fill="#1c1c1e" fill-rule="evenodd" d="M9 4L7.4 6H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-3.4L15 4zm3 4a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"/>'), cameraApp);
  N("settings", "Settings", "linear-gradient(#c3c5cc,#8a8d94)", SVG('<path fill="#2c2c2e" fill-rule="evenodd" d="M19.4 13a7.5 7.5 0 0 0 0-2l2.1-1.6-2-3.4-2.5 1a7.4 7.4 0 0 0-1.7-1L14.9 3h-4l-.4 3a7.4 7.4 0 0 0-1.7 1l-2.5-1-2 3.4L6.6 11a7.5 7.5 0 0 0 0 2l-2.1 1.6 2 3.4 2.5-1c.5.4 1.1.7 1.7 1l.4 3h4l.4-3c.6-.3 1.2-.6 1.7-1l2.5 1 2-3.4zM12.9 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z"/>'), settingsApp);
  N("clock", "Clock", "#000", "", clockApp, "clk");
  N("calendar", "Calendar", "#fff", "", calendarApp, "cal");
  N("instructions","Instructions","linear-gradient(150deg,#58caff,#1857de)",SVG('<path fill="white" d="M3 4h8v16H3zm10 0h8v16h-8z"/>'),c=>{ window.dispatchEvent(new Event("guide:done")); instructions(c); });
  N("house-map","House Map","linear-gradient(145deg,#1b5268,#172c48)",SVG('<path d="M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2z" fill="none" stroke="white" stroke-width="1.6"/><path d="M9 3v16m6-14v16" stroke="white" stroke-width="1.2"/>'),houseMapApp);
  N("home","Home","#161616",SVG('<path fill="white" d="M2 11 12 2l10 9v10h-7v-7H9v7H2z"/>'),homeApp);
  N("youtube", "YouTube", "#fff", '<svg viewBox="0 0 24 24" style="width:66%;height:66%"><rect x="1" y="5" width="22" height="14" rx="4" fill="#f00"/><path d="M10 9v6l5-3z" fill="#fff"/></svg>', youtubeApp);
  N("shorts", "Shorts", "linear-gradient(#ff4e50,#c4002b)", '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2"><rect x="6" y="2" width="12" height="20" rx="4"/><path d="M10.5 9v6l4.5-3z" fill="#fff"/></svg>', shortsApp);
  N("radio", "Radio", "linear-gradient(#7f5af0,#3b2bb5)", '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="2.2" fill="#fff"/><path d="M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4M4.9 4.9a10 10 0 0 0 0 14.2M19.1 4.9a10 10 0 0 1 0 14.2"/></svg>', radioApp);
  N("netflix", "Netflix", "#000", '<b style="color:#e50914;font-size:30u;font-weight:900">N</b>', netflixApp);
  N("room", "Room", "linear-gradient(#ff8fb4,#e2487f)", '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" style="width:62%;height:62%"><path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/><path d="M10 20v-5h4v5"/></svg>', null);
  const PAGES = [["instructions", "home", "house-map", "calendar", "photos", "camera", "maps", "weather", "clock", "settings", "youtube", "netflix", "shorts", "radio", "calculator", "news", "wikipedia", "markets", "room"], ["space", "timer", "tictactoe", "memory", "twitch", "pets", "jokes"]], DOCK = ["phone", "safari", "messages", "music"];
  const iconEls = {}; let page = 0, pageN = PAGES.length;
  function mkIcon(d) {
    const b = E("button", "ic nofit"); b.dataset.id = d.id;b.setAttribute("aria-label",d.n); b.innerHTML = `<div class="ib ${d.cls || ""}" style="background:${d.bg}">${iconInner(d)}</div><span>${d.n}</span>`;
    iconEls[d.id] = b; return b;
  }
  function iconInner(d) {
    if (d.id === "calendar") return calHtml();
    if (d.id === "clock") return clkHtml();
    return d.ic;
  }
  const DAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
  const calHtml = () => { const n = new Date(); return `<i>${DAYS[n.getDay()]}</i><b>${n.getDate()}</b>`; };
  const clkHtml = () => { const n = new Date(), s = n.getSeconds(), m = n.getMinutes() + s / 60, h = (n.getHours() % 12) + m / 60; let t = ""; for (let i = 0; i < 12; i++) t += `<line x1="30" y1="${i % 3 ? 7 : 6}" x2="30" y2="${i % 3 ? 9 : 10}" stroke="#222" stroke-width="${i % 3 ? 1 : 1.8}" transform="rotate(${i * 30} 30 30)"/>`; return `<svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="29" fill="#fff"/>${t}<line x1="30" y1="30" x2="30" y2="17" stroke="#111" stroke-width="2.6" stroke-linecap="round" transform="rotate(${h * 30} 30 30)"/><line x1="30" y1="30" x2="30" y2="9" stroke="#111" stroke-width="2" stroke-linecap="round" transform="rotate(${m * 6} 30 30)"/><line x1="30" y1="34" x2="30" y2="8" stroke="#ff9500" stroke-width="1" transform="rotate(${s * 6} 30 30)"/><circle cx="30" cy="30" r="1.8" fill="#ff9500"/></svg>`; };
  let lastCal = "";
  function calTick() { const c = iconEls.calendar, k = calHtml(); if (c && k !== lastCal) { lastCal = k; $(".ib", c).innerHTML = k; } const l = iconEls.clock; if (l && sc.classList.contains("os")) $(".ib", l).innerHTML = clkHtml(); }
  // layout: iOS metrics on a 393u screen (60u icons, 27u side margins, 93u column pitch, 97u row pitch)
  const GX = 19, GP = 93, GY = 99, GR = 97, at = (v) => `calc(var(--p)*${v})`;
  PAGES.forEach((ids) => {
    const pg = E("div", "pg"), gr = E("div", "gr"); pg.appendChild(gr);
    ids.forEach((id, i) => { const b = mkIcon(defs[id]); b.style.left = at(GX + (i % 4) * GP); b.style.top = at(GY + Math.floor(i / 4) * GR); gr.appendChild(b); });
    pgs.appendChild(pg); dots.appendChild(E("i"));
  });
  DOCK.forEach((id, i) => { const b = mkIcon(defs[id]); b.style.left = at(GX + i * GP - 11); b.style.top = at(14); $("span", b).style.display = "none"; dock.appendChild(b); });
  lastCal = ""; calTick();
  function setPage(i, now) { page = i;[...pgs.children].forEach((p,k)=>p.inert=k!==i); pgs.style.transition = now ? "none" : "transform .45s " + EASE; pgs.style.transform = `translate3d(${-i * os.offsetWidth}px,0,0)`; dots.querySelectorAll("i").forEach((d, k) => d.classList.toggle("on", k === i)); }
  setPage(0, true);
  new ResizeObserver(() => setPage(page, true)).observe(os);

  // ---------- home paging ----------
  let swiped = false,pageDrag=null;
  hg.addEventListener("pointerdown", (e) => {
    if(!e.isPrimary||e.button!==0||pageDrag||hg.inert)return;
    const matrix=device.style.transform,p=localPoint(matrix,e);if(!p)return;
    pageDrag={id:e.pointerId,matrix,x0:p[0],y0:p[1],dx:0,t0:performance.now()};swiped=false;
  });
  addEventListener("pointermove",e=>{
    const d=pageDrag;if(!d||e.pointerId!==d.id)return;
    const p=localPoint(d.matrix,e);if(!p)return;d.dx=p[0]-d.x0;
    if(!swiped){if(Math.abs(d.dx)<12||Math.abs(d.dx)<Math.abs(p[1]-d.y0)*1.3)return;swiped=true;}
    const W=os.offsetWidth;let off=d.dx*W/393;
    if((page===0&&off>0)||(page===pageN-1&&off<0))off*=.35;
    pgs.style.transition="none";pgs.style.transform=`translate3d(${-page*W+off}px,0,0)`;
  });
  const endPage=(e,canceled=false)=>{
    if(!pageDrag||(e&&e.pointerId!==pageDrag.id))return;
    const d=pageDrag;pageDrag=null;
    const v=Math.abs(d.dx)/Math.max(1,performance.now()-d.t0);
    let n=page;
    if(!canceled&&swiped&&(Math.abs(d.dx)>393*.2||v>.4))n=Math.max(0,Math.min(pageN-1,page+(d.dx<0?1:-1)));
    setPage(n,canceled);setTimeout(()=>swiped=false,30);
  };
  addEventListener("pointerup",e=>endPage(e));
  addEventListener("pointercancel",e=>endPage(e,true));
  hg.addEventListener("keydown",e=>{
    if(e.key==="ArrowLeft"||e.key==="ArrowRight"){
      e.preventDefault();setPage(Math.max(0,Math.min(pageN-1,page+(e.key==="ArrowRight"?1:-1))));
      focusTarget(pgs.children[page]?.querySelector(".ic"));
    }
  });
  hg.addEventListener("click", (e) => { if (swiped) { e.stopPropagation(); return; } const b = e.target.closest(".ic"); if (b) b.dataset.id === "room" ? leaveRoom() : launch(b.dataset.id,undefined,e.isTrusted); }, true);

  // ---------- windows ----------
  const wins = new Map(); let cur = null, order = [], busy = false,transitionEpoch=0;
  Object.defineProperty(sc,"visibleApp",{get:()=>locked ? undefined : cur?.d.n});
  Object.defineProperty(sc,"visiblePrivateApp",{get:()=>!locked&&!!cur&&privatePhoneApp(cur.id)});
  function rel(el) { let x = 0, y = 0; for (let n = el; n && n !== os; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; } if (el.closest(".pg")) x -= page * os.offsetWidth; return { x, y, w: el.offsetWidth, h: el.offsetHeight }; }
  const TINT = (bg) => { const m = (bg.match(/#[0-9a-f]{6}/i) || [])[0]; return m || "#444444"; };
  const OVR = "html,body{height:100%;background:#000!important}#app{display:block!important;position:absolute!important;inset:0;background:radial-gradient(120% 55% at 50% -8%,TINT77,#000 72%)!important}#app::before,#app .ic,#x{display:none!important}.body{opacity:1!important;translate:none!important;transition:none!important;padding:62px 14px 40px!important;position:absolute!important;inset:0;overflow:auto;scrollbar-width:none}.body::-webkit-scrollbar{display:none}";
  function mkWin(d) {
    const el = E("div", "pw nofit"); if(privatePhoneApp(d.id))el.dataset.noShare="";el.style.background = d.bg; const c = E("div", "pwc"); el.appendChild(c); wins$.appendChild(el);
    const w = { id: d.id, d, el, c, cl: null, active:true };
    try{if (d.entry) {
      const f = document.createElement("iframe"); f.title = d.n; f.setAttribute("allow", "autoplay; encrypted-media; fullscreen; picture-in-picture");
      f.srcdoc = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${tvCss}</style><style>${OVR.replace(/TINT/g, TINT(d.bg))}</style></head><body class="app"><div id="app" class="on"><div class="body"></div></div></body></html>`;
      f.onload = () => {
        if (wins.get(d.id) !== w) return;
        const doc = f.contentDocument, win = f.contentWindow, g = (s) => doc.querySelector(s), gf = (r, s) => r.querySelector(s);
        const body = g(".body");
        if (!body || w.cl) return;
        const ctx = { doc, win, $: g, get: g, getFrom: gf, esc, jget, on: (r, s, a) => r.addEventListener("click", (e) => { const t = e.target.closest(s); if (t) a(t); }), bindSearch: (r, fn) => { const form = gf(r, "form.bar"), inp = gf(form, "input"); form.onsubmit = (e) => { e.preventDefault(); fn(inp.value.trim()); }; } };
        try{w.cl = sharedTVApp(d.entry, ctx).run(body);}catch(error){body.textContent="This app could not open. Return Home and try again.";console.warn("Phone iframe app initialization failed",error);return;}
        doc.addEventListener("keydown",e=>{
          if(e.key==="Escape"&&!e.defaultPrevented&&!e.target?.closest?.("input,textarea,select,[contenteditable=true]")){e.preventDefault();closeToHome();return;}
          if(e.key!=="Tab"||e.defaultPrevented||cur!==w)return;const items=visiblePhoneTargets(doc.body),active=doc.activeElement;
          if(!items.length||(!e.shiftKey&&active===items.at(-1))||(e.shiftKey&&active===items[0])){e.preventDefault();focusSafely(hb);}
        });
        if(!w.active||document.hidden)hook(w,"hide");
      };
      c.appendChild(f); fit();
    } else { w.cl = d.run(c, w); }}catch(error){el.remove();throw error;}
    wins.set(d.id, w); return w;
  }
  const hook = (w, k) => { const c = w.cl; if (c && typeof c === "object" && c[k]) try { c[k](); } catch (e) {} };
  function hideApp(w){if(!w.active)return;w.active=false;hook(w,"hide");}
  function showApp(w){if(w.active||document.hidden)return;w.active=true;hook(w,"show");}
  // An app transition is stateful work, not an animation promise:
  // some browsers suspend compositor animations while a tab is occluded,
  // rotated or restoring. Finish/cancel and a bounded wall-clock fallback
  // all settle the state exactly once; lock invalidates older callbacks.
  function finished(a,callback){
    const epoch=transitionEpoch;let done=false,timer;
    const settle=()=>{if(done)return;done=true;clearTimeout(timer);if(epoch===transitionEpoch)callback();};
    let duration=760;
    try{const end=a?.effect?.getComputedTiming().endTime;if(Number.isFinite(end))duration=Math.max(1,end);}catch{}
    timer=setTimeout(settle,duration+100);
    if(a){a.addEventListener("finish",settle,{once:true});a.addEventListener("cancel",settle,{once:true});}
    else settle();
  }

  function destroy(w) { hideApp(w);const c = w.cl; try { typeof c === "function" ? c() : c && c.destroy && c.destroy(); } catch (e) {} w.el.remove(); wins.delete(w.id); order = order.filter((x) => x !== w.id); }
  function zoomKf(r) {
    const W = os.offsetWidth, H = os.offsetHeight, p = W / 393, s = r.w / W, ins = (H - W) / 2;
    return { from: { transform: `translate(${r.x}px,${r.y - s * ins}px) scale(${s})`, clipPath: `inset(${ins}px 0px ${ins}px 0px round ${(r.rad || 13.6) * p / s}px)` }, to: { transform: "translate(0px,0px) scale(1)", clipPath: `inset(0px 0px 0px 0px round ${55 * p}px)` } };
  }
  function homeFx(away, dur) { hg.getAnimations().forEach((a) => a.cancel()); const k = [{ transform: "scale(1)", opacity: 1 }, { transform: "scale(1.14)", opacity: 0 }]; hg.inert=away;return animateUI(hg,away ? k : k.slice().reverse(), { duration: dur || 520, easing: away ? EO : EC, fill: "both" }); }
  function launch(id, fromRect, trusted=false) {
    if (busy || cur) return; const d = defs[id]; if (!d) return;clearNotice();

    busy = true; let w = wins.get(id); const fresh = !w;
    try{if (!w) w = mkWin(d);}catch(error){busy=false;hg.inert=false;focusTarget(iconEls[id]);say("Couldn’t open this app. Try again.");console.warn("Phone app initialization failed",error);return;}
    requestPhoneHaptic("switch",trusted);order = [id, ...order.filter((x) => x !== id)]; cur = w; w.el.classList.remove("hid");w.el.inert=false; fit();
    const r = fromRect || rel($(".ib", iconEls[id])); const kf = zoomKf(r);
    let a;try{a=animateUI(w.el,[kf.from, kf.to], { duration: 620, easing: EO }); animateUI(w.c,[{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 40, easing: "ease-out", fill: "backwards" });homeFx(true,620);}catch{hg.inert=true;}
    if(!fresh)showApp(w);finished(a,()=>{busy=false;if(!w.el.contains(document.activeElement))focusTarget(hb);});
  }
  function closeToHome(from, fast, v, hf) {
    if (!cur) return;clearNotice();transitionEpoch++;const w = cur; cur = null; busy = true;hideApp(w);w.el.inert=true;
    const iconEl = iconEls[w.id] || iconEls.phone; const r = rel($(".ib", iconEl)), kf = zoomKf(r), D = fast ? 480 : 560, ez = SPV(14, D, Math.min(10, v || 0));
    w.el.getAnimations().forEach((a) => a.cancel()); hg.getAnimations().forEach((a) => a.cancel());
    let a;
    const settle=()=>{
      w.el.classList.add("hid");w.el.getAnimations().forEach(x=>x.cancel());w.c.getAnimations().forEach(x=>x.cancel());
      hg.getAnimations().forEach(x=>x.cancel());hg.style.transform="";hg.style.opacity="";
      busy=false;hg.inert=false;const pageIndex=[...pgs.children].findIndex(pg=>pg.contains(iconEl));if(pageIndex>=0&&pageIndex!==page)setPage(pageIndex,true);focusTarget(iconEl);
    };
    try{
      a=animateUI(w.el,[from || kf.to,kf.from],{duration:D,easing:ez,fill:"forwards"});
      animateUI(w.c,[{opacity:1},{opacity:0}],{duration:D*.38,delay:D*.42,easing:"ease-in-out",fill:"forwards"});
      animateUI(hg,[hf||{transform:"scale(1.14)",opacity:0},{transform:"scale(1.07)",opacity:1,offset:.45},{transform:"scale(1)",opacity:1}],{duration:D,easing:ez,fill:"both"});
    }catch{}finally{finished(a,settle);}

  }
  // ---------- app switcher ----------
  function openSw() {
    clearNotice();swr.innerHTML = ""; const ids = order.filter((x) => wins.has(x));
    ids.forEach((id) => { const d = defs[id], cd = E("div", "swc"); cd.dataset.id = id;if(privatePhoneApp(id))cd.dataset.noShare="";cd.tabIndex=0;cd.setAttribute("role","button");cd.setAttribute("aria-label","Open "+d.n); cd.innerHTML = `<div class="t"><div class="ib ${d.cls || ""}" style="background:${d.bg}">${iconInner(d)}</div>${d.n}</div><div class="swcd" style="background:radial-gradient(120% 60% at 50% 0,${TINT(d.bg)}88,#0a0a0c 75%)"><div class="ib ${d.cls || ""}" style="background:${d.bg}">${iconInner(d)}</div>${d.n}</div>`; swr.appendChild(cd); });
    sw.classList.add("on");sw.inert=false; const first = swr.firstElementChild; if (first) swr.scrollLeft = first.offsetLeft - swr.offsetWidth / 2 + first.offsetWidth / 2;
    [...swr.children].forEach((cd, i) => { if (!i) animateUI(cd,[{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: 90, easing: "ease-out", fill: "backwards" }); else animateUI(cd,[{ transform: `translateX(${(i * 0.35 + 0.3) * 100}%) scale(.86)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 760, delay: 40 + i * 30, easing: EO, fill: "backwards" }); });
    hg.style.opacity = ""; homeFx(true, 1);focusTarget(first);
  }
  function closeSw(now) { sw.classList.remove("on");sw.inert=true;if (now) swr.innerHTML = "";else focusTarget(hb); }
  let swDrag = null;
  swr.addEventListener("pointerdown", (e) => { const cd = e.target.closest(".swc .swcd"); if (!cd||!e.isPrimary||e.button!==0||swDrag)return;const matrix=device.style.transform,p=localPoint(matrix,e);if(!p)return;swDrag={id:e.pointerId,matrix,el:cd.parentElement,y0:p[1],x0:p[0],dy:0,t0:performance.now()}; });
  addEventListener("pointermove", (e) => {
    if (!swDrag||e.pointerId!==swDrag.id)return;const p=localPoint(swDrag.matrix,e);if(!p)return;const dy=p[1]-swDrag.y0,now=performance.now();
    if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(p[0]-swDrag.x0)) { swDrag.v = (p[1]-(swDrag.ly??p[1])) / Math.max(1, now - (swDrag.lt || now)); swDrag.dy = dy; swDrag.el.getAnimations().forEach((a) => a.cancel()); swDrag.el.style.transition = "none"; { const pr = Math.min(1, Math.max(0, -dy / 420)); swDrag.el.style.transform = dy < 0 ? `translateY(${dy}px) scale(${1 - 0.07 * pr})` : `translateY(${dy * 0.18}px)`; swDrag.el.style.opacity = String(1 - 0.4 * pr); } }
    swDrag.ly=p[1]; swDrag.lt = now;
  });
  addEventListener("pointerup", (e) => {
    if (!swDrag||e.pointerId!==swDrag.id)return;const d=swDrag,p=localPoint(d.matrix,e);swDrag=null;const id=d.el.dataset.id,tap=p&&Math.abs(p[1]-d.y0)<8&&Math.abs(p[0]-d.x0)<8;
    if (tap) { if(busy)return; closeSw(); const p = os.offsetWidth / 393, W = os.offsetWidth; launchFromCard(id, { x: W * (1 - 245 / 393) / 2, y: 128 * p, w: 245 * p, h: 530 * p, rad: 30 },e.isTrusted); return; }
    if (d.dy < -90 || (d.v < -0.5 && d.dy < -20)) dismissCard(d.el, d.v);
    else { const cur = d.el.style.transform || "none", co = d.el.style.opacity || "1"; d.el.style.transform = ""; d.el.style.opacity = ""; animateUI(d.el,[{ transform: cur, opacity: co }, { transform: "none", opacity: 1 }], { duration: 560, easing: EO }); }
  });
  function dismissCard(el, v) {
    const w = wins.get(el.dataset.id), H = swr.offsetHeight, from = el.style.transform || "none", fo = el.style.opacity || "1", speed = Math.min(3, Math.max(0.8, Math.abs(v || 0)));
    el.style.pointerEvents = "none";el.inert=true;el.tabIndex=-1; el.style.opacity = "";
    const sibs = [...swr.children].filter((x) => x !== el&&!x.inert), pre = sibs.map((x) => x.getBoundingClientRect().left);
    el.style.position = "absolute"; el.style.left = el.offsetLeft + "px"; el.style.top = el.offsetTop + "px"; el.style.transform = "";
    animateUI(el,[{ transform: from, opacity: fo }, { transform: `translateY(${-(H + 160)}px) scale(.88)`, opacity: 0 }], { duration: Math.round(Math.min(520, Math.max(300, 460 / speed))), easing: "cubic-bezier(.25,.6,.3,1)", fill: "forwards" });
    sibs.forEach((x, i) => { const dx = pre[i] - x.getBoundingClientRect().left; if (dx) animateUI(x,[{ transform: `translateX(${dx}px)` }, { transform: "none" }], { duration: 620, delay: 30, easing: EO }); });
    if (w) destroy(w);if(sibs.length){focusTarget(sibs[0]);sibs[0].scrollIntoView({block:"nearest",inline:"center"});}
    if (!sibs.length) { closeSw(); homeFx(false, 520); setTimeout(()=>{if(!sw.classList.contains("on"))swr.replaceChildren();},reducedMotion()?10:620); }
    setTimeout(() => el.remove(),reducedMotion()?10:560);
  }
  swr.addEventListener("keydown",e=>{
    const card=e.target.closest(".swc");if(!card||busy||locked)return;
    if(e.key==="Enter"||e.key===" "){e.preventDefault();closeSw();const p=os.offsetWidth/393,W=os.offsetWidth;launchFromCard(card.dataset.id,{x:W*(1-245/393)/2,y:128*p,w:245*p,h:530*p,rad:30},e.isTrusted);}
    else if(e.key==="Delete"){e.preventDefault();dismissCard(card,0);}
    else if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();const cards=[...swr.children].filter(el=>!el.inert),i=cards.indexOf(card),next=cards[Math.max(0,Math.min(cards.length-1,i+(e.key==="ArrowRight"?1:-1)))];focusTarget(next);next?.scrollIntoView({block:"nearest",inline:"center"});}
  });
  function launchFromCard(id, r, trusted=false) {
    if(busy||locked)return;const w = wins.get(id); if (!w) return closeSw();clearNotice();requestPhoneHaptic("switch",trusted);busy = true; cur = w; order = [id, ...order.filter((x) => x !== id)]; w.el.classList.remove("hid");w.el.inert=false;fit();showApp(w);
    const W = os.offsetWidth, s = r.w / W, p = W / 393;
    const from = { transform: `translate(${r.x}px,${r.y}px) scale(${s})`, clipPath: `inset(0px 0px 0px 0px round ${30 * p / s}px)` }, to = { transform: "translate(0px,0px) scale(1)", clipPath: `inset(0px 0px 0px 0px round ${55 * p}px)` };
    homeFx(true, 1); const a=animateUI(w.el,[from,to],{duration:620,easing:EO});finished(a,()=>{busy=false;if(!w.el.contains(document.activeElement))focusTarget(hb);});
  }

  // ---------- bottom gesture bar: unlock / go home / switcher ----------
  let g = null;
  hb.addEventListener("pointerdown", (e) => { if(!e.isPrimary||e.button!==0||g)return;const matrix=device.style.transform,p=localPoint(matrix,e);if(!p)return;g={matrix,y0:p[1],x0:p[0],t0:performance.now(),dy:0,id:e.pointerId,lastT:performance.now(),lastY:p[1],v:0}; try { hb.setPointerCapture(e.pointerId); } catch (x) {} if (locked) lk.classList.add("drag"); });
  hb.addEventListener("pointermove", (e) => {
    if (!g || e.pointerId !== g.id) return; const p=localPoint(g.matrix,e);if(!p)return;const k=sc.clientWidth/393||1,dy=g.y0-p[1];g.dy=dy;g.dx=p[0]-g.x0;const now=performance.now();g.v=(g.lastY-p[1])/Math.max(1,now-g.lastT);g.lastT=now;g.lastY=p[1];
    if (locked) { const t = Math.max(0, dy); lk.style.transform = `translateY(${-t * 0.5 * k}px) scale(${1 - Math.min(0.06, t / 2000)})`; lk.style.opacity = Math.max(0.2, 1 - t / 260); }
    else if (cur && !busy) {
      const W = os.offsetWidth, H = os.offsetHeight, p = W / 393, d = Math.max(0, dy) * p, s = Math.max(0.3, 1 - d / (H * 0.9)); cur.el.getAnimations().forEach((a) => a.cancel());
      cur.el.style.transform = `translate(${(W / 2) * (1 - s)}px,${H * (1 - s) - d * 0.35}px) scale(${s})`; cur.el.style.clipPath = `inset(0px round ${Math.min(120, 55 + (1 - s) * 90) * p}px)`; hg.style.transform = `scale(${1.14 - 0.14 * Math.min(1, (1 - s) * 3)})`; hg.style.opacity = Math.min(1, (1 - s) * 3);
    }
  });
  function endG(e) {
    if (!g || (e && e.pointerId !== g.id)) return; const d = g; g = null; const tap=Math.abs(d.dy)<5&&Math.abs(d.dx||0)<8&&performance.now()-d.t0<400;
    if (locked) {
      lk.classList.remove("drag"); lk.classList.add("snap");
      if ((d.dy>70||d.v>.5)&&d.dy>Math.abs(d.dx||0)*1.2||tap) { lk.style.transform = ""; lk.style.opacity = ""; requestPhoneHaptic("gesture",e?.isTrusted===true);openPc(); } else { lk.style.transform = ""; lk.style.opacity = ""; }
      setTimeout(() => lk.classList.remove("snap"), 450); return;
    }
    if (sw.classList.contains("on")) { if (tap || d.dy > 40) { requestPhoneHaptic("gesture",e?.isTrusted===true);closeSw(); homeFx(false, 420); } return; }
    if (!cur) return;
    if (busy) return;
    const w = cur, W = os.offsetWidth, H = os.offsetHeight, p = W / 393;
    if (tap) { requestPhoneHaptic("gesture",e?.isTrusted===true);closeToHome(); return; }
    if (d.dy < 10) { w.el.style.transform = ""; w.el.style.clipPath = ""; hg.style.transform = ""; hg.style.opacity = ""; homeFx(true, 1); return; }
    const from = { transform: w.el.style.transform, clipPath: w.el.style.clipPath };
    if (d.v > 0.45 || d.dy > 260) { requestPhoneHaptic("gesture",e?.isTrusted===true);w.el.style.transform = ""; w.el.style.clipPath = ""; const hf = { transform: hg.style.transform || "scale(1.14)", opacity: hg.style.opacity || "0" }; hg.style.transform = ""; hg.style.opacity = ""; cur = w; closeToHome(from, true, Math.max(0, d.v) * 1000 / (H / p) * 1.4, hf); }
    else if (d.dy > 90) {
      requestPhoneHaptic("switch",e?.isTrusted===true);
      // hold -> app switcher: shrink the app into the centre card position
      w.el.style.transform = ""; w.el.style.clipPath = ""; hg.style.transform = ""; hg.style.opacity = ""; busy = true; cur = null;hideApp(w);w.el.inert=true;
      const sc2 = 245 / 393, to = { transform: `translate(${W * (1 - sc2) / 2}px,${128 * p}px) scale(${sc2})`, clipPath: `inset(0px round ${30 * p / sc2}px)` };
      const a=animateUI(w.el,[from,to],{duration:460,easing:EC,fill:"forwards"}); order = [w.id, ...order.filter((x) => x !== w.id)]; openSw();
      finished(a,()=>{w.el.classList.add("hid");w.el.getAnimations().forEach(x=>x.cancel());busy=false;});
    } else { w.el.style.transform = ""; w.el.style.clipPath = ""; hg.style.transform = ""; hg.style.opacity = ""; homeFx(true, 1); }
  }
  function cancelGestures(){
    endPage(undefined,true);
    if(swDrag){swDrag.el.style.transform="";swDrag.el.style.opacity="";swDrag.el.style.transition="";swDrag=null;}
    if(g){g=null;lk.classList.remove("drag","snap");lk.style.transform="";lk.style.opacity="";
      if(cur){cur.el.style.transform="";cur.el.style.clipPath="";hg.style.transform="";hg.style.opacity="";}}
  }
  hb.addEventListener("pointerup",endG);
  hb.addEventListener("pointercancel",cancelGestures);
  hb.addEventListener("lostpointercapture",cancelGestures);
  swr.addEventListener("pointercancel",cancelGestures);
  addEventListener("resize",cancelGestures);
  window.visualViewport?.addEventListener("resize",cancelGestures);
  addEventListener("blur",cancelGestures);
  function keyboardSwitcher(trusted=false){
    if(locked||!order.some(id=>wins.has(id)))return;
    if(sw.classList.contains("on")){requestPhoneHaptic("gesture",trusted);closeSw();homeFx(false,240);return;}
    requestPhoneHaptic("switch",trusted);transitionEpoch++;busy=false;
    if(cur){const w=cur;cur=null;hideApp(w);w.el.getAnimations().forEach(a=>a.cancel());w.c.getAnimations().forEach(a=>a.cancel());w.el.classList.add("hid");w.el.inert=true;w.el.style.transform="";w.el.style.clipPath="";}
    openSw();
  }
  hb.addEventListener("keydown",e=>{
    if(e.key!=="Enter"&&e.key!==" ")return;e.preventDefault();e.stopPropagation();
    if(e.shiftKey&&!locked){keyboardSwitcher(e.isTrusted);return;}if(locked){requestPhoneHaptic("gesture",e.isTrusted);openPc();}else if(sw.classList.contains("on")){requestPhoneHaptic("gesture",e.isTrusted);closeSw();homeFx(false,240);}else if(cur){requestPhoneHaptic("gesture",e.isTrusted);closeToHome();}
  });
  sc.addEventListener("click",e=>{
    if(!e.isTrusted||e.defaultPrevented||!cur||busy||locked)return;
    const b=e.target?.closest?.("button,[role=button],[role=switch],select");if(!b||b.closest("[inert],[hidden],#phpc,#pho-hb,.phone-haptics-options,.ic")||b.disabled||b.getAttribute("aria-disabled")==="true")return;requestPhoneHaptic("tap",true);
  });
  // swiping up on the home screen (no app open) does nothing, like iOS; tapping the indicator in the switcher goes home
  fit();tick();syncHouseGuidance();
})();
