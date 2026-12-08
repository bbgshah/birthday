// @ts-nocheck
export {};
// Bedside phone intro: "Pick phone" popup -> iPhone-style lock screen (Dynamic Island) -> blank app. X returns to the game.
(function () {
  var U = function (n) { return "calc(var(--p)*" + n + ")"; };
  var css = `
#phpick{position:fixed;left:50%;bottom:calc(46px + env(safe-area-inset-bottom,0px));transform:translate(-50%,16px) scale(.85);z-index:110;opacity:0;pointer-events:none;border:0;padding:14px 26px 14px 20px;border-radius:999px;display:flex;align-items:center;gap:10px;color:#fff;font:600 17px -apple-system,BlinkMacSystemFont,"SF Pro Text","Helvetica Neue",sans-serif;background:rgba(58,58,64,.6);-webkit-backdrop-filter:blur(24px) saturate(1.6);backdrop-filter:blur(24px) saturate(1.6);box-shadow:inset 0 0 0 1px rgba(255,255,255,.2),0 10px 30px rgba(0,0,0,.4);transition:opacity .45s,transform .55s cubic-bezier(.2,1.3,.4,1);cursor:pointer}
#phpick.on{opacity:1;transform:translate(-50%,0) scale(1);pointer-events:auto}
#ph{position:fixed;inset:0;z-index:120;display:none;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Display","Helvetica Neue",sans-serif;-webkit-user-select:none;user-select:none;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
#ph.on{display:block}
#phbg{position:absolute;inset:0;background:rgba(0,0,0,.55);opacity:0;transition:opacity .8s}
#ph.up #phbg{opacity:1}
#ph.fit #phbg{opacity:0}
#phmsg{position:absolute;top:calc(12px + env(safe-area-inset-top,0px));left:12px;max-width:62vw;padding:10px 14px;border-radius:16px;color:#fff;font:500 14px/1.3 -apple-system,BlinkMacSystemFont,"SF Pro Text",sans-serif;background:rgba(60,60,67,.6);-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px);box-shadow:inset 0 0 0 1px rgba(255,255,255,.14);opacity:0;transform:translateY(-8px);transition:opacity .5s,transform .5s;pointer-events:none}
#phmsg.on{opacity:1;transform:none}
#phdev{--h:min(78dvh,calc(92vw*19.5/9));position:absolute;left:50%;top:50%;width:calc(var(--h)*393/852);height:var(--h);box-sizing:border-box;padding:6px;background:linear-gradient(145deg,#3a3a3f,#1b1b1e 40%,#2c2c30);border-radius:calc(var(--h)*.075);box-shadow:0 0 0 1.5px #0b0b0c,0 30px 80px rgba(0,0,0,.7);transform:translate(-50%,-22%) scale(.9) rotate(3deg);opacity:0;transition:transform .8s cubic-bezier(.2,.8,.2,1),opacity .5s,width .75s cubic-bezier(.4,0,.2,1),height .75s cubic-bezier(.4,0,.2,1),padding .75s,border-radius .75s,box-shadow .75s}
#ph.up #phdev{transform:translate(-50%,-50%);opacity:1}
#ph.down #phdev{transform:translate(-50%,-10%) scale(.9) rotate(3deg);opacity:0;transition:transform .7s ease-in,opacity .6s}
#ph.fit #phdev{width:100vw;height:100dvh;padding:0;border-radius:0;box-shadow:none;background:#000}
#phscr{--p:min(calc(100cqw/393),calc(100cqh/852));position:relative;width:100%;height:100%;overflow:hidden;border-radius:calc(var(--h)*.062);background:#000;container-type:size;transition:border-radius .75s}
#ph.fit #phscr{border-radius:0}
#phwp{position:absolute;inset:0;opacity:0;transition:opacity 1s ease;background:radial-gradient(75% 38% at 88% 24%,rgba(214,140,156,.6),transparent 72%),radial-gradient(70% 30% at 6% 52%,rgba(150,58,86,.55),transparent 72%),radial-gradient(80% 32% at 92% 70%,rgba(226,160,176,.28),transparent 72%),radial-gradient(90% 40% at 30% 100%,rgba(30,6,16,.9),transparent 70%),linear-gradient(168deg,#7b3548 0%,#59213a 38%,#3a1424 72%,#240a16 100%)}
#phisl{position:absolute;z-index:6;top:${U(11)};left:50%;width:${U(126)};height:${U(37)};margin-left:${U(-63)};border-radius:${U(20)};background:#000}
#phlk{position:absolute;top:0;bottom:0;left:0;right:0;margin:auto;width:${U(393)};opacity:0;filter:blur(10px) brightness(.4);transform:scale(1.07);transition:opacity .9s cubic-bezier(.2,.8,.2,1),filter 1s cubic-bezier(.2,.8,.2,1),transform 1s cubic-bezier(.2,.8,.2,1);color:#fff}
#phscr.lit #phwp{opacity:1}
#phscr.lit #phlk{opacity:1;filter:none;transform:none}
#phscr.app #phlk{transform:scale(.93);filter:blur(6px) brightness(.6);transition:transform .5s,filter .5s}
#phsb{position:absolute;top:${U(11)};height:${U(37)};left:${U(32)};right:${U(30)};display:flex;align-items:center;justify-content:space-between}
#phsb .car{font-size:${U(15)};font-weight:600;letter-spacing:-.01em;color:#fff}
#phsb .r{display:flex;align-items:center;gap:${U(6)}}
#phsb svg{display:block;height:${U(12.5)};width:auto}
#phdate{position:absolute;top:${U(76)};left:0;right:0;text-align:center;font-size:${U(20)};line-height:${U(24)};font-weight:500;letter-spacing:.005em;color:rgba(255,232,238,.84)}
#phtime{position:absolute;top:${U(102)};left:0;right:0;text-align:center;font-size:${U(132)};line-height:1;font-weight:200;letter-spacing:${U(-2)};white-space:nowrap;transform:scaleY(1.2);transform-origin:50% 0;background:linear-gradient(180deg,rgba(255,238,242,.8) 0%,rgba(246,200,212,.5) 55%,rgba(232,170,188,.4) 100%);-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;filter:drop-shadow(0 ${U(2)} ${U(10)} rgba(60,10,30,.25))}
#phntf{position:absolute;left:${U(16)};right:${U(16)};bottom:${U(247)};height:${U(64)};display:flex;gap:${U(12)};align-items:center;padding:0 ${U(18)} 0 ${U(12)};border-radius:${U(32)};background:rgba(150,110,122,.34);-webkit-backdrop-filter:blur(30px) saturate(1.4);backdrop-filter:blur(30px) saturate(1.4);box-shadow:inset 0 0 0 .5px rgba(255,255,255,.14);cursor:pointer;transition:transform .18s}
#phntf:active{transform:scale(.97)}
#phntf .ic{flex:none;width:${U(40)};height:${U(40)};border-radius:${U(10)};background:linear-gradient(180deg,#9a9aa0,#5e5e64);display:flex;align-items:center;justify-content:center}
#phntf .tx{flex:1;min-width:0;line-height:1.2}
#phntf b{display:block;font-size:${U(17)};font-weight:600;letter-spacing:-.01em}
#phntf span{display:block;font-size:${U(16)};opacity:.82}
#phntf em{align-self:flex-start;margin-top:${U(11)};font-style:normal;font-size:${U(13)};opacity:.6}
#phwg{position:absolute;left:${U(26)};right:${U(26)};bottom:${U(145)};display:flex;align-items:center;gap:${U(12)}}
#phwg .t{flex:1;font-size:${U(16)};line-height:${U(19)};font-weight:500;letter-spacing:-.005em}
#phwg .t div:nth-child(3){opacity:.55}
#phwg .c{flex:none;width:${U(50)};height:${U(50)};border-radius:50%;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,.12);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}
#phbtn{position:absolute;left:${U(46)};right:${U(46)};bottom:${U(56)};display:flex;justify-content:space-between;align-items:center}
#phbtn .c{width:${U(50)};height:${U(50)};border-radius:50%;display:flex;align-items:center;justify-content:center;background:rgba(32,10,20,.55);-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px)}
#phbtn #phx{background:rgba(255,255,255,.16);cursor:pointer;transition:transform .15s,background .15s}
#phbtn #phx:active{transform:scale(.92);background:rgba(255,255,255,.28)}
#phbtn svg{display:block}
#phhome{position:absolute;left:50%;bottom:${U(9)};width:${U(139)};height:${U(5)};margin-left:${U(-69.5)};border-radius:9px;background:rgba(255,255,255,.88)}
#phapp{position:absolute;left:0;top:0;width:100%;height:100%;background:#f2f2f7;border-radius:0;opacity:0;pointer-events:none;overflow:hidden;color:#007aff;transition:left .48s cubic-bezier(.2,.9,.25,1),top .48s cubic-bezier(.2,.9,.25,1),width .48s cubic-bezier(.2,.9,.25,1),height .48s cubic-bezier(.2,.9,.25,1),border-radius .48s,opacity .2s}
#phapp.on{opacity:1;pointer-events:auto}
#phapp .in{position:absolute;top:0;bottom:0;left:0;right:0;margin:auto;width:${U(393)}}
#phback{position:absolute;top:${U(62)};left:${U(8)};border:0;background:none;color:#007aff;font:400 ${U(17)} -apple-system,BlinkMacSystemFont,"SF Pro Text",sans-serif;padding:${U(6)} ${U(8)};cursor:pointer;display:flex;align-items:center;gap:${U(2)}}
#phapp .hb{position:absolute;left:50%;bottom:${U(9)};width:${U(139)};height:${U(5)};margin-left:${U(-69.5)};border-radius:9px;background:#000;opacity:.85;cursor:pointer}
`;
  var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  var wrap = document.createElement("div");
  wrap.innerHTML =
    '<button id="phpick"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="2.5" width="10" height="19" rx="2.6"/><path d="M10.5 18.5h3"/></svg>Pick phone</button>' +
    '<div id="ph"><div id="phbg"></div><div id="phmsg">Tap the phone screen to fit it to your screen</div>' +
    '<div id="phdev"><div id="phscr"><div id="phwp"></div><div id="phisl"></div><div id="phlk">' +
    '<div id="phsb"><span class="car">T-Mobile</span><div class="r"><span id="phsig"></span>' +
    '<svg viewBox="0 0 17 12" fill="none" stroke="#fff" stroke-width="2.1" stroke-linecap="round"><path d="M1.3 4.3a10.200 10.200 0 0 1 14.400 0"/><path d="M3.900 7a6.500 6.500 0 0 1 9.200 0"/><circle cx="8.500" cy="10.100" r="1.300" fill="#fff" stroke="none"/></svg>' +
    '<span id="phbat"></span></div></div>' +
    '<div id="phdate"></div><div id="phtime"></div>' +
    '<div id="phntf"><div class="ic"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.500v.01"/></svg></div>' +
    '<div class="tx"><b>instructions</b><span>tap to view.</span></div><em>now</em></div>' +
    '<div id="phwg"><div class="t"><div id="phwd"></div><div>No Events Today</div><div>Your day is clear</div></div>' +
    '<div class="c"><svg width="32" height="32" viewBox="0 0 40 40" fill="none" stroke-linecap="round"><circle cx="20" cy="20" r="15" stroke="rgba(255,255,255,.28)" stroke-width="2.600"/><path d="M9.400 30.600A15 15 0 0 1 5 20" stroke="#fff" stroke-width="2.600"/><text x="20" y="24.500" text-anchor="middle" fill="#fff" font-size="12" font-weight="600" stroke="none">--</text></svg></div>' +
    '<div class="c"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h15M13 6l6 6-6 6"/></svg></div></div>' +
    '<div id="phbtn"><div class="c"><svg width="22" height="22" viewBox="0 0 24 24" fill="#fff"><path fill-rule="evenodd" d="M8.500 1.500h7a.8.8 0 0 1 .8.8v3.400c0 .6-.3 1.100-.8 1.500l-.4.300V21a1.700 1.700 0 0 1-1.700 1.700H9.600A1.700 1.700 0 0 1 7.900 21V7.500l-.4-.3a1.900 1.900 0 0 1-.8-1.500V2.300a.8.8 0 0 1 .8-.8zM12 10.200a1.300 1.300 0 0 0-1.300 1.300v1.800a1.300 1.300 0 0 0 2.600 0v-1.800A1.300 1.300 0 0 0 12 10.200z"/></svg></div>' +
    '<div class="c" id="phx" role="button" aria-label="Close"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.600" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></div>' +
    '<div class="c"><svg width="24" height="24" viewBox="0 0 24 24" fill="#fff"><path fill-rule="evenodd" d="M9.200 3.500h5.600l1.300 2H19a2.500 2.500 0 0 1 2.500 2.500v9.500A2.500 2.500 0 0 1 19 20H5a2.500 2.500 0 0 1-2.500-2.500V8A2.500 2.500 0 0 1 5 5.500h3.900zM12 8.300a4.400 4.400 0 1 0 0 8.800 4.400 4.400 0 0 0 0-8.800z"/></svg></div></div>' +
    '<div id="phhome"></div></div>' +
    '<div id="phapp"><div class="in"><button id="phback"><svg width="12" height="20" viewBox="0 0 12 20" fill="none" stroke="#007aff" stroke-width="2.700" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2L2.500 10 10 18"/></svg>Back</button><div class="hb"></div></div></div>' +
    '</div></div></div>';
  while (wrap.firstChild) document.body.appendChild(wrap.firstChild);

  var $ = function (s) { return document.querySelector(s); };
  var pick = $("#phpick"), ph = $("#ph"), msg = $("#phmsg"), scr = $("#phscr"), app = $("#phapp"), ntf = $("#phntf"), tmr = 0, fit = false, busy = false, done = null, onPick = null;

  // cellular bars (random 1-4), next to the Wi-Fi icon
  var n = 1 + Math.floor(Math.random() * 4), hs = [4.200, 6.800, 9.400, 12], sg = '<svg viewBox="0 0 18 12" fill="#fff">';
  for (var i = 0; i < 4; i++) sg += '<rect x="' + (i * 4.800) + '" y="' + (12 - hs[i]) + '" width="3.200" height="' + hs[i] + '" rx="1" opacity="' + (i < n ? 1 : .35) + '"/>';
  $("#phsig").innerHTML = sg + "</svg>";

  var D = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var h12 = true;
  try { h12 = /h1[12]/.test(new Intl.DateTimeFormat([], { hour: "numeric" }).resolvedOptions().hourCycle || "h12"); } catch (e) {}
  function p2(x) { return x < 10 ? "0" + x : "" + x; }
  function clock() {
    var d = new Date(), h = d.getHours();
    $("#phtime").textContent = (h12 ? "" + (h % 12 || 12) : p2(h)) + ":" + p2(d.getMinutes());
    var ds = D[d.getDay()] + ", " + d.getDate() + " " + M[d.getMonth()];
    $("#phdate").textContent = ds; $("#phwd").textContent = ds;
  }
  function bat(l, chg) {
    var w = Math.max(1.500, 20 * l), pc = Math.round(l * 100);
    $("#phbat").innerHTML = '<svg viewBox="0 0 28 13"><defs><clipPath id="bcf"><rect x="2" y="2" width="' + w + '" height="9" rx="2.300"/></clipPath><clipPath id="bce"><rect x="' + (2 + w) + '" y="0" width="30" height="13"/></clipPath></defs>' +
      '<rect x=".5" y=".5" width="23.500" height="12" rx="3.700" fill="none" stroke="#fff" stroke-opacity=".4"/>' +
      '<rect x="2" y="2" width="' + w + '" height="9" rx="2.300" fill="' + (chg ? "#34c759" : "#fff") + '"/>' +
      '<rect x="25.200" y="4.300" width="1.800" height="4.400" rx=".9" fill="#fff" fill-opacity=".45"/>' +
      '<text x="12.200" y="9.700" text-anchor="middle" font-size="8.500" font-weight="700" font-family="-apple-system,Helvetica,sans-serif" fill="#000" clip-path="url(#bcf)">' + pc + '</text>' +
      '<text x="12.200" y="9.700" text-anchor="middle" font-size="8.500" font-weight="700" font-family="-apple-system,Helvetica,sans-serif" fill="#fff" clip-path="url(#bce)">' + pc + '</text></svg>';
  }
  bat(.7, false);
  try { navigator.getBattery && navigator.getBattery().then(function (b) { var u = function () { bat(b.level, b.charging); }; u(); b.addEventListener("levelchange", u); b.addEventListener("chargingchange", u); }); } catch (e) {}

  function openApp() {
    if (busy) return; busy = true;
    var s = scr.getBoundingClientRect(), r = ntf.getBoundingClientRect();
    app.style.transition = "none";
    app.style.left = (r.left - s.left) + "px"; app.style.top = (r.top - s.top) + "px";
    app.style.width = r.width + "px"; app.style.height = r.height + "px"; app.style.borderRadius = (r.height / 2) + "px";
    app.classList.add("on"); app.offsetWidth; app.style.transition = "";
    scr.classList.add("app");
    requestAnimationFrame(function () {
      app.style.left = "0px"; app.style.top = "0px"; app.style.width = "100%"; app.style.height = "100%"; app.style.borderRadius = "0px";
    });
    setTimeout(function () { busy = false; }, 520);
  }
  function closeApp() {
    if (busy || !app.classList.contains("on")) return; busy = true;
    var s = scr.getBoundingClientRect(), r = ntf.getBoundingClientRect();
    scr.classList.remove("app");
    app.style.left = (r.left - s.left) + "px"; app.style.top = (r.top - s.top) + "px";
    app.style.width = r.width + "px"; app.style.height = r.height + "px"; app.style.borderRadius = (r.height / 2) + "px";
    setTimeout(function () { app.classList.remove("on"); busy = false; }, 480);
  }
  function putDown() {
    if (busy) return; busy = true;
    msg.classList.remove("on");
    ph.classList.remove("fit"); ph.classList.add("down");
    setTimeout(function () {
      ph.classList.remove("on", "up", "down"); scr.classList.remove("lit", "app");
      clearInterval(tmr); fit = false; busy = false;
      var f = done; done = null; f && f();
    }, 750);
  }
  function raise() {
    pick.classList.remove("on");
    try { onPick && onPick(); } catch (e) {}
    clock(); tmr = setInterval(clock, 1000);
    ph.classList.add("on"); ph.offsetWidth; ph.classList.add("up");
    // iPhone-style wake once the phone is in front of the face
    setTimeout(function () { scr.classList.add("lit"); }, 650);
    setTimeout(function () { msg.classList.add("on"); }, 1500);
  }

  scr.addEventListener("click", function (e) {
    if (e.target.closest && e.target.closest("#phx")) return;
    if (!fit) { fit = true; e.stopPropagation(); e.preventDefault(); ph.classList.add("fit"); msg.classList.remove("on"); }
  }, true);
  ntf.addEventListener("click", openApp);
  $("#phback").addEventListener("click", closeApp);
  app.querySelector(".hb").addEventListener("click", closeApp);
  $("#phx").addEventListener("click", putDown);
  pick.addEventListener("click", raise);

  window.PhoneIntro = {
    start: function (cb, pk) { done = cb; onPick = pk || null; pick.classList.add("on"); }
  };
})();
