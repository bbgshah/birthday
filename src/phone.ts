// @ts-nocheck
export {};
// Bedside phone: "Pick phone" popup (intro) or tapping the 3D phone (in game) raises room.ts' PHN model into a
// holding pose. The iPhone lock-screen DOM is drawn ON that model's screen: room.ts projects the four screen
// corners every frame (PhoneIntro.place) and this file maps the DOM onto them with a matrix3d homography.
// The first tap on the screen zooms it from the hand to fill the browser; X zooms back and puts the phone down.
(function () {
  var EW = 393, EH = 846, ER = 50; // screen element in CSS px; matches the PHN screen (.0712 x .1532 m, r .0091)
  var U = function (n) { return "calc(var(--p)*" + n + ")"; };
  var css = `
#phpick{position:fixed;left:50%;bottom:calc(46px + env(safe-area-inset-bottom,0px));transform:translate(-50%,16px) scale(.85);z-index:110;opacity:0;pointer-events:none;border:0;padding:14px 26px 14px 20px;border-radius:999px;display:flex;align-items:center;gap:10px;color:#fff;font:600 17px -apple-system,BlinkMacSystemFont,"SF Pro Text","Helvetica Neue",sans-serif;background:rgba(58,58,64,.6);-webkit-backdrop-filter:blur(24px) saturate(1.6);backdrop-filter:blur(24px) saturate(1.6);box-shadow:inset 0 0 0 1px rgba(255,255,255,.2),0 10px 30px rgba(0,0,0,.4);transition:opacity .45s,transform .55s cubic-bezier(.2,1.3,.4,1);cursor:pointer}
#phpick.on{opacity:1;transform:translate(-50%,0) scale(1);pointer-events:auto}
#ph{position:fixed;inset:0;z-index:120;display:none;pointer-events:none;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Display","Helvetica Neue",sans-serif;-webkit-user-select:none;user-select:none;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
#ph.on{display:block}
#ph.fit{pointer-events:auto}
#phmsg{position:absolute;top:calc(12px + env(safe-area-inset-top,0px));left:12px;max-width:62vw;padding:10px 14px;border-radius:16px;color:#fff;font:500 14px/1.3 -apple-system,BlinkMacSystemFont,"SF Pro Text",sans-serif;background:rgba(60,60,67,.6);-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px);box-shadow:inset 0 0 0 1px rgba(255,255,255,.14);opacity:0;transform:translateY(-8px);transition:opacity .5s,transform .5s;pointer-events:none}
#phmsg.on{opacity:1;transform:none}
#phdev{position:absolute;left:0;top:0;width:${EW}px;height:${EH}px;transform-origin:0 0;pointer-events:auto;visibility:hidden;transition:opacity .3s}
#ph.off #phdev{opacity:0;pointer-events:none}
#ph.flat #phdev{transform:none!important}
#ph.anim #phdev{transition:left .45s cubic-bezier(.4,0,.2,1),top .45s cubic-bezier(.4,0,.2,1),width .45s cubic-bezier(.4,0,.2,1),height .45s cubic-bezier(.4,0,.2,1),opacity .3s}
#ph.fit #phdev{left:0!important;top:0!important;width:100vw!important;height:100dvh!important}
#phscr{--p:min(calc(100cqw/393),calc(100cqh/852));position:relative;width:100%;height:100%;overflow:hidden;border-radius:${ER}px;background:#000;container-type:size;transition:border-radius .45s}
#ph.fit #phscr{border-radius:0}
#phwp{position:absolute;inset:0;opacity:0;transition:opacity 1s ease;background:radial-gradient(75% 38% at 88% 24%,rgba(214,140,156,.6),transparent 72%),radial-gradient(70% 30% at 6% 52%,rgba(150,58,86,.55),transparent 72%),radial-gradient(80% 32% at 92% 70%,rgba(226,160,176,.28),transparent 72%),radial-gradient(90% 40% at 30% 100%,rgba(30,6,16,.9),transparent 70%),linear-gradient(168deg,#7b3548 0%,#59213a 38%,#3a1424 72%,#240a16 100%)}
#phisl{position:absolute;z-index:6;top:${U(11)};left:50%;width:${U(126)};height:${U(37)};margin-left:${U(-63)};border-radius:${U(20)};background:#000;overflow:hidden;color:#fff;-webkit-touch-callout:none;transition:width .5s cubic-bezier(.3,1.25,.5,1),height .5s cubic-bezier(.3,1.25,.5,1),margin-left .5s cubic-bezier(.3,1.25,.5,1),border-radius .5s}
#phisl.np{width:${U(184)};margin-left:${U(-92)};cursor:pointer}
#phisl.exp{width:${U(369)};margin-left:${U(-184.5)};height:${U(178)};border-radius:${U(46)}}
#phisl .art{display:block;object-fit:cover;background:linear-gradient(135deg,#ff7eb6,#7a3a50)}
#phisl .cmp{position:absolute;inset:0;display:flex;align-items:center;justify-content:space-between;padding:0 ${U(9)};opacity:0;transition:opacity .2s}
#phisl.np:not(.exp) .cmp{opacity:1;transition-delay:.15s}
#phisl .cmp .art{width:${U(24)};height:${U(24)};border-radius:${U(7)}}
#phisl .wv{display:flex;align-items:center;gap:${U(2.4)};height:${U(18)}}
#phisl .wv i{display:block;width:${U(3)};height:100%;border-radius:${U(2)};background:#ff8fc0;transform:scaleY(.3);transform-origin:50% 50%}
#phisl.pl .wv i{animation:phwv .8s ease-in-out infinite alternate}
#phisl.pl .wv i:nth-child(2){animation-delay:-.3s;animation-duration:.6s}#phisl.pl .wv i:nth-child(3){animation-delay:-.55s;animation-duration:.9s}#phisl.pl .wv i:nth-child(4){animation-delay:-.15s;animation-duration:.7s}
@keyframes phwv{0%{transform:scaleY(.25)}100%{transform:scaleY(1)}}
#phisl .ex{position:absolute;left:0;top:0;width:${U(369)};height:${U(178)};box-sizing:border-box;padding:${U(22)} ${U(24)};opacity:0;pointer-events:none;transition:opacity .15s}
#phisl.exp .ex{opacity:1;pointer-events:auto;transition:opacity .3s .18s}
#phisl .ex .top{display:flex;align-items:center;gap:${U(12)}}
#phisl .ex .art{flex:none;width:${U(58)};height:${U(58)};border-radius:${U(13)}}
#phisl .ex .mt{flex:1;min-width:0;line-height:1.25}
#phisl .ex b,#phisl .ex span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#phisl .ex b{font-size:${U(16)};font-weight:600}
#phisl .ex span{font-size:${U(14)};opacity:.6}
#phisl .ctl{display:flex;justify-content:center;align-items:center;gap:${U(46)};margin-top:${U(26)}}
#phisl .ctl button{border:0;background:none;color:#fff;padding:${U(4)};display:flex;cursor:pointer;transition:transform .15s,opacity .15s}
#phisl .ctl button:active{transform:scale(.86);opacity:.6}
#phisl .ctl svg{width:${U(30)};height:${U(30)}}
#phisl .ctl [data-c=pp] svg{width:${U(38)};height:${U(38)}}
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
    '<div id="ph"><div id="phmsg">Tap the phone screen to fit it to your screen</div>' +
    '<div id="phdev"><div id="phscr"><div id="phwp"></div><div id="phisl"><div class="cmp"><img class="art" alt=""><div class="wv"><i></i><i></i><i></i><i></i></div></div><div class="ex"><div class="top"><img class="art" alt=""><div class="mt"><b></b><span></span></div><div class="wv"><i></i><i></i><i></i><i></i></div></div><div class="ctl"><button data-c="prev" aria-label="Previous"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M11 6v12L2.5 12zM21 6v12l-8.5-6z"/></svg></button><button data-c="pp" aria-label="Play/Pause"></button><button data-c="next" aria-label="Next"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 6v12l8.5-6zM3 6v12l8.5-6z"/></svg></button></div></div></div><div id="phlk">' +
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
  var pick = $("#phpick"), ph = $("#ph"), msg = $("#phmsg"), dev = $("#phdev"), scr = $("#phscr"), app = $("#phapp"), ntf = $("#phntf");
  var isl = $("#phisl"), npT = 0, lpT = 0, lpFired = false, npK = "";
  var tmr = 0, busy = false, done = null, onPick = null, onDown = null, mode = "off", pts = null, timers = [];
  // mode: off | hold (DOM follows the 3D screen) | zoom | flat (fullscreen) | unzoom | down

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

  function T(f, ms) { timers.push(setTimeout(f, ms)); }
  function ez(k) { return k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; }
  // centred portrait rect that fills the viewport height (the zoom target / un-fitted fullscreen phone)
  function tgt() {
    var w = innerWidth, h = innerHeight, s = Math.min(w / EW, h / EH), rw = EW * s, rh = EH * s, x = (w - rw) / 2, y = (h - rh) / 2;
    return [[x, y], [x + rw, y], [x + rw, y + rh], [x, y + rh]];
  }
  function lerpQ(a, b, k) { var o = []; for (var i = 0; i < 4; i++) o.push([a[i][0] + (b[i][0] - a[i][0]) * k, a[i][1] + (b[i][1] - a[i][1]) * k]); return o; }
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

  function openApp() {
    if (busy || mode !== "flat") return; busy = true;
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
  // Now Playing in the Dynamic Island, fed by room.ts (window.TVC): compact while TV music plays,
  // long-press to expand into controls (expanded stays open while paused until collapsed).
  var PLAY = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg>', PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4.5" width="4" height="15" rx="1.2"/><rect x="14" y="4.5" width="4" height="15" rx="1.2"/></svg>';
  function np() {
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
    lpT = setTimeout(function () { lpFired = true; isl.classList.add("exp"); try { navigator.vibrate && navigator.vibrate(12); } catch (e) {} }, 450);
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach(function (n) { isl.addEventListener(n, function () { clearTimeout(lpT); }); });
  isl.addEventListener("contextmenu", function (e) { e.preventDefault(); });

  function show() {
    if (mode !== "off") return;
    timers.forEach(clearTimeout); timers = [];
    mode = "hold"; ph.classList.remove("fit", "flat", "anim", "off"); dev.style.visibility = "hidden";
    clock(); clearInterval(tmr); tmr = setInterval(clock, 1000);
    npK = ""; np(); clearInterval(npT); npT = setInterval(np, 400);
    ph.classList.add("on");
    // iPhone-style wake once the phone is up in front of the face
    T(function () { scr.classList.add("lit"); }, 550);
    T(function () { mode === "hold" && msg.classList.add("on"); }, 1400);
  }
  // hand -> fullscreen: interpolate the live projected corners to the centred rect, then hand over to CSS layout
  function zoomIn() {
    if (mode !== "hold" || !pts) return;
    mode = "zoom"; msg.classList.remove("on");
    var t0 = performance.now(), from = pts;
    (function f(n) {
      if (mode !== "zoom") return;
      var k = Math.min(1, (n - t0) / 480); apply(lerpQ(pts || from, tgt(), ez(k)));
      if (k < 1) requestAnimationFrame(f); else toFlat();
    })(t0);
  }
  function toFlat() {
    var r = tgt(); mode = "flat";
    dev.style.left = r[0][0] + "px"; dev.style.top = r[0][1] + "px";
    dev.style.width = (r[1][0] - r[0][0]) + "px"; dev.style.height = (r[3][1] - r[0][1]) + "px";
    dev.style.visibility = "visible";
    ph.classList.add("flat"); dev.offsetWidth; ph.classList.add("anim", "fit");
  }
  // fullscreen -> hand (reverse of zoomIn)
  function zoomOut(cb) {
    if (mode !== "flat") { cb(); return; }
    mode = "unzoom"; ph.classList.remove("fit");
    T(function () {
      ph.classList.remove("anim", "flat"); dev.style.left = dev.style.top = dev.style.width = dev.style.height = "";
      var t0 = performance.now(); apply(tgt());
      (function f(n) {
        if (mode !== "unzoom") return;
        var k = Math.min(1, (n - t0) / 420); apply(pts ? lerpQ(tgt(), pts, ez(k)) : tgt());
        if (k < 1) requestAnimationFrame(f); else { mode = "hold"; cb(); }
      })(t0);
    }, 460);
  }
  function putDown() {
    if (busy || (mode !== "hold" && mode !== "flat")) return;
    app.classList.remove("on"); scr.classList.remove("app");
    zoomOut(function () {
      mode = "down"; msg.classList.remove("on"); ph.classList.add("off"); // screen goes dark while the phone is lowered
      T(function () { var f = onDown; onDown = null; try { f && f(); } catch (e) {} }, 120);
      T(function () { ph.classList.remove("on", "off"); scr.classList.remove("lit", "app"); dev.style.visibility = "hidden"; clearInterval(tmr); clearInterval(npT); isl.classList.remove("exp", "np", "pl"); mode = "off"; }, 360);
      T(function () { var f = done; done = null; f && f(); }, 750);
    });
  }
  function raise() {
    pick.classList.remove("on");
    try { onPick && onPick(); } catch (e) {}
    show();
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
    if (c && c.closest("#phisl.np") && mode === "flat") { e.stopPropagation(); return; } // short tap on the island: nothing
    if (e.target.closest && e.target.closest("#phx")) return;
    if (mode !== "flat") { e.stopPropagation(); e.preventDefault(); zoomIn(); }
  }, true);
  ntf.addEventListener("click", openApp);
  $("#phback").addEventListener("click", closeApp);
  app.querySelector(".hb").addEventListener("click", closeApp);
  $("#phx").addEventListener("click", putDown);
  pick.addEventListener("click", raise);
  addEventListener("resize", function () {
    if (mode === "flat") { var r = tgt(); dev.style.left = r[0][0] + "px"; dev.style.top = r[0][1] + "px"; dev.style.width = (r[1][0] - r[0][0]) + "px"; dev.style.height = (r[3][1] - r[0][1]) + "px"; }
  });

  window.PhoneIntro = {
    // intro: show "Pick phone"; pk() raises the 3D phone, dn() lowers it, cb() continues the intro
    start: function (cb, pk, dn) { done = cb; onPick = pk || null; onDown = dn || null; pick.classList.add("on"); },
    // in game: the 3D phone was just picked up; dn() is called when it should be put down
    open: function (dn) { if (mode === "off") { onDown = dn || null; show(); } },
    close: putDown,
    active: function () { return mode !== "off"; },
    // room.ts, every frame while active: projected screen corners [TL, TR, BR, BL] in CSS px, or null
    place: function (q) { pts = q; if (mode === "hold" || mode === "down") apply(q); }
  };
})();
