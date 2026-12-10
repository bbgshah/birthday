// @ts-nocheck
import "./phone.css";
export {};
// Bedside phone: tapping the 3D phone on the bed raises room.ts' PHN model into a
// holding pose. The iPhone lock-screen DOM is drawn ON that model's screen: room.ts projects the four screen
// corners every frame (PhoneIntro.place) and this file maps the DOM onto them with a matrix3d homography.
// Double-tapping maximizes the held phone. The side control locks it or returns it to the room.
(function () {
  var EW = 393, EH = 846; // screen element in CSS px; matches the PHN screen (.0712 x .1532 m, r .0091)

  var wrap = document.createElement("div");
  wrap.innerHTML =
    '<div id="ph"><div id="phmsg"><span>Double-tap the phone screen to maximize / minimize it</span><button id="phmx" type="button" aria-label="Dismiss hint">×</button></div>' +
    '<div id="phdev"><div id="phscr"><div id="phwp"></div><div id="phisl"><div class="cmp"><img class="art" alt=""><div class="wv"><i></i><i></i><i></i><i></i></div></div><div class="ex"><div class="top"><img class="art" alt=""><div class="mt"><b></b><span></span></div><div class="wv"><i></i><i></i><i></i><i></i></div></div><div class="ctl"><button data-c="prev" aria-label="Previous"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M11 6v12L2.5 12zM21 6v12l-8.5-6z"/></svg></button><button data-c="pp" aria-label="Play/Pause"></button><button data-c="next" aria-label="Next"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 6v12l8.5-6zM3 6v12l8.5-6z"/></svg></button></div></div></div><div id="phlk">' +
    '<div id="phsb"><span class="car"></span><div class="r"><span id="phsig"></span>' +
    '<svg viewBox="0 0 18.3 13.6" style="width:calc(var(--p)*18.3);height:calc(var(--p)*13.6)" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"><path d="M1.09 4.94A11.4 11.4 0 0 1 17.21 4.94"/><path d="M4.06 7.91A7.2 7.2 0 0 1 14.24 7.91"/><path d="M9.15 13L6.46 10.31A3.8 3.8 0 0 1 11.84 10.31Z" fill="#fff" stroke-width="1.2" stroke-linejoin="round"/></svg>' +
    '<span id="phbat"></span></div></div>' +
    '<div id="phdate"></div><div id="phtime"></div>' +
    '<div id="phntf"><div class="ic"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.500v.01"/></svg></div>' +
    '<div class="tx"><b>instructions</b><span>tap to view.</span></div><em>now</em></div>' +
    '<div id="phntf2"><div class="ic"><img alt="" src="img/spotify.png"></div><div class="tx"><b>Spotify</b><span>dainas birthday wisher has followed you</span></div><em>now</em></div>' +
    '<div id="phwg">' +
    '<div class="wd" id="phww"><div class="wh"><span>Bellerose</span><i class="wx"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.3M12 19.2v2.3M2.5 12h2.3M19.2 12h2.3M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6"/></svg></i></div><div class="wtp">--°</div><div class="wcn">Loading…</div></div>' +
    '<div class="wd" id="phwl" role="button" aria-label="Lights"><div class="wi"><svg viewBox="0 0 24 24"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/></svg></div><div class="wl"><b>Lights</b><span>Off</span></div></div>' +
    '</div>' +
    '<div id="phbtn"><div class="c"><svg width="22" height="22" viewBox="0 0 24 24" fill="#fff"><path fill-rule="evenodd" d="M8.500 1.500h7a.8.8 0 0 1 .8.8v3.400c0 .6-.3 1.100-.8 1.500l-.4.300V21a1.700 1.700 0 0 1-1.700 1.700H9.600A1.700 1.700 0 0 1 7.900 21V7.500l-.4-.3a1.900 1.900 0 0 1-.8-1.500V2.300a.8.8 0 0 1 .8-.8zM12 10.200a1.300 1.300 0 0 0-1.300 1.300v1.800a1.300 1.300 0 0 0 2.600 0v-1.800A1.300 1.300 0 0 0 12 10.200z"/></svg></div>' +
    '<div class="c" id="phx" role="button" aria-label="Close"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.600" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></div>' +
    '<div class="c"><svg width="24" height="24" viewBox="0 0 24 24" fill="#fff"><path fill-rule="evenodd" d="M9.200 3.500h5.600l1.300 2H19a2.500 2.500 0 0 1 2.500 2.500v9.500A2.500 2.500 0 0 1 19 20H5a2.500 2.500 0 0 1-2.500-2.500V8A2.500 2.500 0 0 1 5 5.500h3.900zM12 8.300a4.400 4.400 0 1 0 0 8.800 4.400 4.400 0 0 0 0-8.800z"/></svg></div></div>' +
    '<div id="phhome"></div></div>' +
    '<div id="phapp"><div class="in" id="phin"></div></div>' +
    '</div></div></div>';
  while (wrap.firstChild) document.body.appendChild(wrap.firstChild);

  var $ = function (s) { return document.querySelector(s); };

  // ---- Notes-style app + Instructions page ----
  var NOTE_H = "hi, this is that something i was working on from almost a month ago (if u ever read the emails ;E";
  var NOTE_P1 = "so, starting off with the whole point of this. i wish you a happy Happy HAPPY birthday, this day of the year in 2007, the prettiest bilal rani was born which should be celebrated as a world wide festival, but I definitely do and I hope you don’t hate what I made, and if you don’t like it bhashiye diyo mere";
  var CHEV = '<svg viewBox="0 0 12 20" fill="none" stroke="#fff" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2L2.5 10 10 18"/></svg>';
  var IC = {
    door: '<path d="M6 21V4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21"/><path d="M4 21h16"/><path d="M14.4 12.4v.2"/>',
    ceil: '<path d="M12 3v5"/><path d="M5 17a7 7 0 0 1 14 0z"/><path d="M10 20.5h4"/>',
    lamp: '<path d="M9 3h6l3 9H6z"/><path d="M12 12v8M8 21h8"/>',
    cake: '<path d="M4 20h16v-5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2z"/><path d="M4 16.5c2 1.5 4 1.5 6 0s4-1.5 6 0c1.2 1 2.6 1 4 0"/><path d="M12 13V9.5"/><path d="M12 3c1.1 1.2 1.1 2.4 0 3.3-1.1-.9-1.1-2.1 0-3.3z"/>',
    chair: '<path d="M6.5 11V7a3 3 0 0 1 3-3h5a3 3 0 0 1 3 3v4"/><path d="M3.5 11.5a2 2 0 0 1 2 2V16h11v-2.5a2 2 0 0 1 4 0V19h-17z"/><path d="M7 19v2M17 19v2"/>',
    dchair: '<path d="M8 3h8v8H8z"/><path d="M6.5 14h11"/><path d="M12 14v4"/><path d="M7 21l5-3 5 3"/>',
    laptop: '<rect x="5" y="5" width="14" height="10" rx="1.5"/><path d="M3 19h18"/>',
    spk: '<rect x="6" y="2.5" width="12" height="19" rx="3.2"/><circle cx="12" cy="15" r="3"/><circle cx="12" cy="7.2" r="1.1"/>',
    tv: '<rect x="2" y="5" width="20" height="13" rx="2"/><path d="M8 21h8M12 18v3"/>',
    bean: '<path d="M5 20c-1.6-6 1-12 7-12s8.6 6 7 12c-4 1.2-10 1.2-14 0z"/><path d="M9 8.3c.6-2.2 5.4-2.2 6 0"/>',
    cur: '<path d="M3 4h18"/><path d="M5 4c0 6 .3 10-2 16h5.5C7.4 14 7.6 10 8.4 4zM19 4c0 6-.3 10 2 16h-5.5c1.1-6 .9-10.1.1-16z"/>',
    drawer: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 12h16"/><path d="M9.5 8.5h5M9.5 15.5h5"/>',
    bench: '<path d="M4 11V9a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2"/><path d="M3 14a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3H3z"/><path d="M5 17v3M19 17v3"/>',
    bed: '<path d="M3 19V6M3 15h18v4M21 15v-3a3 3 0 0 0-3-3h-7v6"/><circle cx="7" cy="11.4" r="1.8"/>',
    hub: '<path d="M5 15a7 7 0 0 1 14 0v3a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z"/><path d="M9 14.5c1.5 1 4.5 1 6 0"/>',
    bal: '<path d="M3 6c4 4 14 4 18 0"/><path d="M7 9.4V11M12 11v1.6M17 9.4V11"/><circle cx="7" cy="13.4" r="1.6"/><circle cx="12" cy="15" r="1.6"/><circle cx="17" cy="13.4" r="1.6"/>',
    phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.6"/><path d="M10.5 18.5h3"/>',
    cup: '<path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 11h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M9 4v2M12 4v2"/>',
    stand: '<circle cx="12" cy="4.5" r="2"/><path d="M12 8v6M9 21l3-7 3 7M8 11l4-3 4 3"/>',
    walk: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10M7 12h10"/>',
    tap: '<path d="M9 11V5.5a1.6 1.6 0 0 1 3.2 0V10l4 .8A2.5 2.5 0 0 1 18 13.3V16a5 5 0 0 1-5 5h-1.6a4 4 0 0 1-3.2-1.6L5.5 15a1.5 1.5 0 0 1 2.3-1.9L9 14.3"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/>',
    save: '<path d="M5 3h11l3 3v15H5z"/><path d="M8 3v5h7V3M8 21v-7h8v7"/>',
    note: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 12h7M9 16h5"/>'
  };
  function row(k, t, d) { return '<div class="pi-row"><div class="pi-ico"><svg viewBox="0 0 24 24">' + IC[k] + '</svg></div><div class="pi-tx"><b>' + t + '</b><span>' + d + '</span></div></div>'; }
  function sec(h, rows) { return '<div class="pi-sec"><h3>' + h + '</h3><div class="pi-card">' + rows.join("") + '</div></div>'; }
  var INS =
    '<h2>Instructions</h2><div class="pi-sub">Everything in this room is interactive. Here’s what does what.</div>' +
    sec("Getting around", [
      row("walk", "Walk", "Drag to move and turn, or use W A S D / arrow keys."),
      row("tap", "Interact", "Objects with a dot can be used. Get close, then tap the object."),
      row("stand", "Stand up", "Tap the stand-up button after sitting.")
    ]) +
    sec("Lights & ambience", [
      row("ceil", "Ceiling light", "Turns the room light on or off."),
      row("lamp", "Desk lamp & bedside lamp", "Switch each lamp on or off."),
      row("bal", "Balcony lights", "Switches the balcony lights on or off."),
      row("cur", "Curtains", "Open or close the curtains."),
      row("door", "Door", "Open or close the balcony door.")
    ]) +
    sec("Devices", [
      row("tv", "TV", "Search songs, play, pause, skip and set the volume."),
      row("spk", "Speaker", "Switches the speaker’s glow on or off."),
      row("laptop", "Laptop", "Sit at the desk, tap to power on (PIN 0201). Double-tap the screen to maximize or minimize."),
      row("cup", "Tea cup", "Tap to take a sip. Tap Keep to put it back; it refills when empty."),
      row("hub", "Home Hub", "Bedside panel: Home, Lights, Devices, Scenes and Graphics."),
      row("phone", "Phone", "Pick it up from the bed. Double-tap to maximize or minimize; tap X to put it down."),
      row("note", "Notifications", "An unread dot floats over the phone, and a popout reminds you to check it.")
    ]) +
    sec("Furniture", [
      row("drawer", "Drawers", "Tap a drawer or cabinet door to slide it open or closed.")
    ]) +
    sec("Seats", [
      row("bed", "Bed", "Tap, then choose Sit or Lay."),
      row("bean", "Bean bags", "Two bean bags by the TV."),
      row("bench", "Window bench", "A seat under the window."),
      row("dchair", "Desk chair", "Sit here to use the laptop."),
      row("chair", "Balcony chairs", "Sit on the balcony by the table.")
    ]) +
    sec("Outside", [
      row("cake", "Birthday cake", "Tap the cake on the balcony table to blow out the candles."),
      row("note", "Notes", "Tap the birthday card or the wish note on the chair to read it up close. Tap Keep to put it back.")
    ]) +
    sec("Graphics settings", [
      row("hub", "Open Home Hub", "Walk up to the bedside Home Hub and tap it."),
      row("gear", "Graphics tab", "Set quality, render scale, FPS limit, Ray Tracing and Path Tracing."),
      row("save", "Autosave", "Progress saves by itself. Choose Continue to resume.")
    ]);
  $("#phin").innerHTML =
    '<div id="phsb2"><span id="phtm"></span><div class="r"></div></div>' +
    '<div id="phnh"><button id="phback" aria-label="Back">' + CHEV + '</button>' +
    '<div class="pl"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3M8 7l4-4 4 4"/><path d="M7 10H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2h-1"/></svg>' +
    '<svg viewBox="0 0 24 24" fill="#fff"><circle cx="5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="19" cy="12" r="1.9"/></svg></div></div>' +
    '<div id="phnote"><h1></h1><p></p><p>you can <a id="phclick" role="button" tabindex="0">click here</a> for instructions about how to use this if it’s ever confusing enough</p></div>' +
    '<div id="phins"><button id="phib" aria-label="Back">' + CHEV + '</button><div class="is">' + INS + '</div></div>' +
    '<div class="hb"></div>';
  $("#phnote h1").textContent = NOTE_H; $("#phnote p").textContent = NOTE_P1;
  var ins = $("#phins");
  // status bar of the app: iPhone-font time on the left, same icons as the lock screen on the right
  function syncSb() {
    var r = $("#phsb2 .r"), src = $("#phsb .r"); if (!r || !src) return;
    r.innerHTML = src.innerHTML.replace(/(bcf|bce)(?=["\)])/g, "$1b");
  }
  function openIns() { ins.classList.add("on"); }
  function closeIns() { ins.classList.remove("on"); }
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
    var on = false; try { on = !!(window.LGT && LGT.on()); } catch (e) {}
    if (wl.classList.contains("on") !== on) { wl.classList.toggle("on", on); wl.querySelector(".wl span").textContent = on ? "On" : "Off"; }
  }
  wl.addEventListener("click", function () { try { LGT.set(!LGT.on()); } catch (x) {} setTimeout(function () { wg(); lightChk(); }, 60); });
  var ph = $("#ph"), msg = $("#phmsg"), dev = $("#phdev"), scr = $("#phscr"), app = $("#phapp"), ntf = $("#phntf");
  var isl = $("#phisl"), npT = 0, lpT = 0, lpFired = false, npK = "";
  // island width that fits between the carrier / clock on the left and the signal icons on the right (design px of the 393 wide screen)
  var ISL_C = 89.675; // centre of the carrier text (centred in the 151.35 left area, shifted 14)
  function fitIsl() {
    var p = scr.clientWidth / 393; if (!p) return;
    var cx = fitIsl.x || (fitIsl.x = document.createElement("canvas").getContext("2d"));
    cx.font = '600 15.5px -apple-system,"SF Pro Text",Helvetica,Arial,sans-serif';
    var cr = ISL_C + cx.measureText("T-Mobile").width / 2, r = $("#phsb .r"), rw = r && r.offsetWidth ? r.offsetWidth / p : 90, il = 352.9 - rw;
    var half = Math.min(196.5 - (cr + 6), (il - 6) - 196.5), w = Math.max(90.3, Math.min(150, 2 * half));
    isl.style.setProperty("--iw", w.toFixed(1));
  }
  // light on / off shows in the island: it inhales, then springs open with the bulb
  isl.insertAdjacentHTML("beforeend", '<div class="ltc"><svg viewBox="0 0 24 24"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/></svg><span>Lights On</span></div>');
  var ltc = isl.querySelector(".ltc"), ltI = ltc.querySelector("svg"), ltS = ltc.querySelector("span"), ltT = 0, lgOn = null;
  function lightChk() {
    var on = false; try { on = !!(window.LGT && LGT.on()); } catch (e) {}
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
  var tmr = 0, busy = false, onDown = null, mode = "off", timers = [], big = false;
  // mode: off | hold (DOM follows the 3D screen) | down. big = maximized: the 3D phone moves face-on and centred (PHN.mx) and the DOM keeps following its screen

  function tipEl(id,txt){var e=document.getElementById(id);if(!e){e=document.createElement("div");e.id=id;e.style.cssText="position:fixed;z-index:2147483000;left:calc(env(safe-area-inset-left,0px) + 12px);top:calc(env(safe-area-inset-top,0px) + 64px);max-width:min(72vw,320px);padding:10px 14px;border-radius:14px;background:rgba(20,20,24,.78);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);color:#fff;font:600 14px/1.3 -apple-system,system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.35);pointer-events:none;opacity:0;transform:translateY(-6px);transition:opacity .25s,transform .25s";document.body.appendChild(e)}e.textContent=txt;return e}function tipOn(e,on){void e.offsetWidth;e.style.opacity=on?"1":"0";e.style.transform=on?"none":"translateY(-6px)"}
  var NTFK="birthday-ntf-opened2",ntfTip=null;function ntfSeen(){try{return!!localStorage.getItem(NTFK)}catch(e){return false}}
  function ntfShow(on){if(on&&ntfSeen())on=false;if(!ntfTip&&!on)return;ntfTip=ntfTip||tipEl("tipntf","Click on the instructions notification.");tipOn(ntfTip,on)}
  // hint pill: closes after 5s without touching the phone, or with its X (then stays closed for the session)
  var msgOff = false, msgT = 0;
  function msgHide() { clearTimeout(msgT); msg.classList.remove("on"); }
  function msgShow() { if (msgOff || mode !== "hold") return; msg.classList.add("on"); clearTimeout(msgT); msgT = setTimeout(msgHide, 6000); }
  function msgKeep() { if (msg.classList.contains("on")) { clearTimeout(msgT); msgT = setTimeout(msgHide, 6000); } }
  $("#phmx").addEventListener("click", function () { msgOff = true; msgHide(); });
  ["pointerdown", "pointerup", "touchstart", "touchend", "mousedown", "mouseup"].forEach(function (t) { $("#phmx").addEventListener(t, function (e) { e.stopPropagation(); }); });
  dev.addEventListener("pointerdown", msgKeep, true);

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
    $("#phtime").textContent = tm; $("#phtm").textContent = tm; $("#phsb .car").textContent = "T-Mobile";
    var ds = D[d.getDay()] + ", " + d.getDate() + " " + M[d.getMonth()];
    $("#phdate").textContent = ds;
  }
  function bat(l, chg) {
    var w = Math.max(1.5, 21.8 * l);
    $("#phbat").innerHTML = '<svg viewBox="0 0 27.9 13" style="width:calc(var(--p)*27.9);height:calc(var(--p)*13)"><rect x=".5" y=".5" width="24.2" height="12" rx="4.2" fill="none" stroke="#fff" stroke-opacity=".45"/>' +
      '<rect x="1.7" y="1.7" width="' + w + '" height="9.6" rx="2.9" fill="' + (chg ? "#34c759" : "#fff") + '"/>' +
      '<rect x="26.1" y="4.6" width="1.8" height="3.8" rx=".9" fill="#fff" fill-opacity=".45"/></svg>';
    syncSb();
  }
  bat(.7, false);
  try { navigator.getBattery && navigator.getBattery().then(function (b) { var u = function () { bat(b.level, b.charging); }; u(); b.addEventListener("levelchange", u); b.addEventListener("chargingchange", u); }); } catch (e) {}

  function T(f, ms) { timers.push(setTimeout(f, ms)); }
  // Homography (Heckbert square->quad) for the EW x EH element onto corners TL, TR, BR, BL (CSS px).
  function hom(q) {
    var x0 = q[0][0], y0 = q[0][1], x1 = q[1][0], y1 = q[1][1], x2 = q[2][0], y2 = q[2][1], x3 = q[3][0], y3 = q[3][1];
    if ((x1 - x0) * (y3 - y0) - (y1 - y0) * (x3 - x0) <= 1) return null; // back-facing or degenerate
    var dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3, g = 0, h = 0;
    if (Math.abs(dx3) > 1e-9 || Math.abs(dy3) > 1e-9) {
      var den = dx1 * dy2 - dx2 * dy1; if (Math.abs(den) < 1e-12) return null;
      g = (dx3 * dy2 - dx2 * dy3) / den; h = (dx1 * dy3 - dx3 * dy1) / den;
    }
    var a = (x1 - x0 + g * x1) / EW, b = (x3 - x0 + h * x3) / EH, d = (y1 - y0 + g * y1) / EW, e = (y3 - y0 + h * y3) / EH;
    g /= EW; h /= EH;
    return "matrix3d(" + [a, d, 0, g, b, e, 0, h, 0, 0, 1, 0, x0, y0, 0, 1].join(",") + ")";
  }
  function apply(q) {
    var m = q && hom(q);
    if (m) { dev.style.transform = m; dev.style.visibility = "visible"; } else dev.style.visibility = "hidden";
  }

  var OR = null;
  function nrect() { var lk = $("#phlk"); return { left: lk.offsetLeft + ntf.offsetLeft, top: lk.offsetTop + ntf.offsetTop, width: ntf.offsetWidth, height: ntf.offsetHeight }; }
  function ncp() {
    var r = OR || nrect(), W = app.offsetWidth, H = app.offsetHeight;
    return "inset(" + r.top + "px " + (W - r.left - r.width) + "px " + (H - r.top - r.height) + "px " + r.left + "px round " + (r.rad != null ? r.rad : r.height / 2) + "px)";
  }
  function openApp() {
    if (busy || (mode !== "hold")) return; busy = true; syncSb(); clock(); closeIns(); try { localStorage.setItem(NTFK, "1"); } catch (e) {} ntfShow(false); window.dispatchEvent(new Event("ntf:read")); setTimeout(msgShow, 1000);
    app.style.transition = "none"; app.style.clipPath = ncp();
    app.classList.add("on"); app.offsetWidth; app.style.transition = "";
    scr.classList.add("app");
    requestAnimationFrame(function () { app.style.clipPath = "inset(0px 0px 0px 0px round 0px)"; });
    setTimeout(function () { busy = false; }, 520);
  }
  function closeApp() {
    if (busy || !app.classList.contains("on")) return; busy = true; closeIns();
    scr.classList.remove("app");
    app.style.clipPath = ncp();
    setTimeout(function () { app.classList.remove("on"); busy = false; }, 480);
  }
  // Now Playing in the Dynamic Island, fed by room.ts (window.TVC): compact while TV music plays,
  // long-press to expand into controls (expanded stays open while paused until collapsed).
  var PLAY = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg>', PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4.5" width="4" height="15" rx="1.2"/><rect x="14" y="4.5" width="4" height="15" rx="1.2"/></svg>';
  var islandVideo = null, islandFrame = null, islandMount = 0, islandAd = false;
  var islandCard = document.createElement("div");
  islandCard.className = "ph-video-card nofit";
  islandCard.innerHTML = '<div class="ph-video-heading"><b></b><button type="button" aria-label="Close video">×</button></div><div class="ph-video-player"></div>';
  var islandPlayer = islandCard.querySelector(".ph-video-player");
  var islandPill = document.createElement("span");
  islandPill.className = "ph-video-pill";
  islandPill.textContent = "▶  YouTube";
  isl.append(islandPill, islandCard);
  function closeIslandVideo() {
    clearTimeout(islandMount);
    islandMount = 0;
    islandFrame?.remove();
    islandFrame = null;
    islandAd = false;
    isl.classList.remove("video-open");
  }
  function queueIslandVideo(video) {
    closeIslandVideo();
    isl.classList.remove("exp", "pl");
    islandVideo = video;
    isl.classList.toggle("video-ready", !!video);
  }
  function openIslandVideo() {
    if (!islandVideo || mode !== "hold" || isl.classList.contains("video-open")) return;
    isl.classList.add("video-open");
    islandCard.querySelector("b").textContent = islandVideo.title || "YouTube";
    islandPlayer.style.backgroundImage = `url(https://i.ytimg.com/vi/${islandVideo.id}/hqdefault.jpg)`;
    islandMount = setTimeout(function () {
      islandMount = 0;
      if (!islandVideo || mode !== "hold" || !isl.classList.contains("video-open")) return;
      var frame = document.createElement("iframe");
      frame.title = islandVideo.title || "YouTube video";
      frame.allow = "autoplay; encrypted-media; picture-in-picture";
      var query = new URLSearchParams({ playsinline: "1", autoplay: "1", enablejsapi: "1", origin: location.origin, start: String(Math.floor(islandVideo.position)) });
      frame.addEventListener("load", function () {
        if (islandFrame !== frame) return;
        var receiver = frame.contentWindow;
        receiver.postMessage(JSON.stringify({ event: "listening", id: 1, channel: "widget" }), "https://www.youtube.com");
        ["onAdStart", "onAdEnd"].forEach(function (event) {
          receiver.postMessage(JSON.stringify({ event: "command", func: "addEventListener", args: [event] }), "https://www.youtube.com");
        });
      });
      frame.src = "https://www.youtube.com/embed/" + islandVideo.id + "?" + query;
      islandFrame = frame;
      islandPlayer.appendChild(frame);
    }, 180);
  }
  islandCard.querySelector("button").onclick = closeIslandVideo;
  document.addEventListener("visibilitychange", function () { if (document.hidden) closeIslandVideo(); });
  window.addEventListener("message", function (e) {
    if (!islandFrame || e.source !== islandFrame.contentWindow || e.origin !== "https://www.youtube.com") return;
    let data;
    try { data = typeof e.data === "string" ? JSON.parse(e.data) : e.data; } catch { return; }
    if (data?.event === "onAdStart") islandAd = true;
    if (data?.event === "onAdEnd") islandAd = false;
    var position = data?.info?.currentTime;
    if (!islandAd && Number.isFinite(position) && position >= 0) islandVideo.position = position;
  });
  function np() {
    wg(); fitIsl(); lightChk();
    if (islandVideo) return;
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
    if (islandVideo ? isl.classList.contains("video-open") : !isl.classList.contains("np") || isl.classList.contains("exp")) return;
    lpFired = false; clearTimeout(lpT);
    lpT = setTimeout(function () { lpFired = true; if (islandVideo) openIslandVideo(); else isl.classList.add("exp"); }, 450);
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach(function (n) { isl.addEventListener(n, function () { clearTimeout(lpT); }); });
  isl.addEventListener("contextmenu", function (e) { e.preventDefault(); });

  function show() {
    if (mode !== "off") return;
    timers.forEach(clearTimeout); timers = [];
    mode = "hold"; ph.classList.remove("fit", "max", "off"); big = false; dev.style.visibility = "hidden"; if (!ntfSeen()) { try { window.AU && AU.notif(); } catch (e) {} }
    clock(); clearInterval(tmr); tmr = setInterval(clock, 1000);
    npK = ""; lgOn = null; np(); clearInterval(npT); npT = setInterval(np, 400);
    ph.classList.add("on");
    // iPhone-style wake once the phone is up in front of the face
    T(function () { scr.classList.add("lit"); }, 680);
    T(function () { if (ntfSeen()) msgShow(); else ntfShow(true); }, 1650);
  }
  // maximize / minimize: the same 3D phone glides face-on to the centre of the view and back; the screen DOM keeps following it
  function setBig(on) {
    if (mode !== "hold" || big === on) return;
    big = on; ph.classList.toggle("max", on); ph.classList.toggle("fit", on);
    if (window.PHN) PHN.mx = on ? 1 : 0;
    if (on) msgHide();
  }
  function putDown() {
    if (busy || mode !== "hold") return;
    closeIslandVideo(); clearTimeout(lpT);
    app.classList.remove("on"); scr.classList.remove("app"); closeIns(); ntfShow(false);
    var d = big ? 260 : 0; setBig(false); mode = "down"; msg.classList.remove("on");
    T(function () { ph.classList.add("off"); }, d); // screen goes dark while the phone is lowered
    T(function () { var f = onDown; onDown = null; try { f && f(); } catch (e) {} }, d + 120);
    T(function () { ph.classList.remove("on", "off", "fit", "max"); scr.classList.remove("lit", "app"); dev.style.visibility = "hidden"; clearInterval(tmr); clearInterval(npT); clearTimeout(ltT); isl.classList.remove("exp", "np", "pl", "lt", "prs"); mode = "off"; }, d + 360);
  }

  scr.addEventListener("click", function (e) {
    var c = e.target.closest ? e.target : e.target.parentElement;
    if (lpFired) { lpFired = false; e.stopPropagation(); e.preventDefault(); return; } // click ending the long press
    if (islandVideo && c?.closest("#phisl")) return;
    if (isl.classList.contains("video-open")) { closeIslandVideo(); return; }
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
      var free = c && !(c.closest && c.closest(big ? "input,textarea,.nofit" : "button,a,[role=button],#phntf,#phntf2,#phwg,#phisl,.hb,.nofit"));
      var nw = performance.now();
      if (free && !(big && busy) && nw - dtT < 380) { dtT = 0; e.stopPropagation(); e.preventDefault(); setBig(!big); } else dtT = free ? nw : 0;
    } else { e.stopPropagation(); e.preventDefault(); }
  }, true);
  ntf.addEventListener("click", function () { OR = null; openApp(); });
  $("#phback").addEventListener("click", closeApp);
  $("#phib").addEventListener("click", closeIns);
  $("#phclick").addEventListener("click", openIns);
  $("#phclick").addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") openIns(); });
  app.querySelector(".hb").addEventListener("click", closeApp);
  $("#phx").addEventListener("click", putDown);
  addEventListener("resize", fitIsl);

  window.PhoneIntro = {
    noteOpen: function (r) { closeIslandVideo(); OR = r; openApp(); },
    closeVideoPreview: closeIslandVideo,
    queueVideo: queueIslandVideo,
    takeVideo: function (id) {
      if (islandVideo?.id !== id) return null;
      var saved = islandVideo;
      queueIslandVideo(null);
      return saved;
    },
    // in game: the 3D phone was just picked up; dn() is called when it should be put down
    open: function (dn) { if (mode === "off") { onDown = dn || null; show(); } },
    close: putDown,
    active: function () { return mode !== "off"; },
    // room.ts, every frame while active: projected screen corners [TL, TR, BR, BL] in CSS px, or null
    place: function (q) { if (mode === "hold" || mode === "down") apply(q); }
  };
})();
