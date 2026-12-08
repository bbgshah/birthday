// @ts-nocheck
export {};
// Phone UI bridge for room.ts:
//  - PhoneIntro.prompt(cb): "Pick phone" popup (bedside intro)
//  - PhoneIntro.open(onClose): full-screen lock screen (shown when the held phone's screen is tapped); X closes it
//  - PhoneIntro.pill(show, cb): "Put down" pill while the phone is held
(function () {
  var U = function (n) { return "calc(var(--p)*" + n + ")"; };
  var GL = 'background:rgba(58,58,64,.6);-webkit-backdrop-filter:blur(24px) saturate(1.6);backdrop-filter:blur(24px) saturate(1.6);box-shadow:inset 0 0 0 1px rgba(255,255,255,.2),0 10px 30px rgba(0,0,0,.4);';
  var css = `
#phpick,#phdown{position:fixed;left:50%;bottom:calc(46px + env(safe-area-inset-bottom,0px));transform:translate(-50%,16px) scale(.85);z-index:110;opacity:0;pointer-events:none;border:0;padding:14px 26px 14px 20px;border-radius:999px;display:flex;align-items:center;gap:10px;color:#fff;font:600 17px -apple-system,BlinkMacSystemFont,"SF Pro Text","Helvetica Neue",sans-serif;${GL}transition:opacity .45s,transform .55s cubic-bezier(.2,1.3,.4,1);cursor:pointer;-webkit-tap-highlight-color:transparent}
#phdown{padding:12px 22px;font-size:15px;bottom:calc(26px + env(safe-area-inset-bottom,0px))}
#phpick.on,#phdown.on{opacity:1;transform:translate(-50%,0) scale(1);pointer-events:auto}
#ph{position:fixed;inset:0;z-index:120;display:none;background:rgba(0,0,0,.0);font-family:-apple-system,BlinkMacSystemFont,"SF Pro Display","Helvetica Neue",sans-serif;-webkit-user-select:none;user-select:none;touch-action:manipulation;-webkit-tap-highlight-color:transparent;transition:background .4s}
#ph.on{display:block}
#ph.up{background:#000}
#phdev{position:absolute;inset:0;overflow:hidden;background:#000;transform:scale(.5) translateY(18%);opacity:0;border-radius:46px;transition:transform .5s cubic-bezier(.2,.8,.2,1),opacity .35s,border-radius .5s}
#ph.up #phdev{transform:none;opacity:1;border-radius:0}
#phscr{--p:min(calc(100cqw/393),calc(100cqh/852));position:relative;width:100%;height:100%;overflow:hidden;background:#000;container-type:size}
#phwp{position:absolute;inset:0;background:radial-gradient(75% 38% at 88% 24%,rgba(214,140,156,.6),transparent 72%),radial-gradient(70% 30% at 6% 52%,rgba(150,58,86,.55),transparent 72%),radial-gradient(80% 32% at 92% 70%,rgba(226,160,176,.28),transparent 72%),radial-gradient(90% 40% at 30% 100%,rgba(30,6,16,.9),transparent 70%),linear-gradient(168deg,#7b3548 0%,#59213a 38%,#3a1424 72%,#240a16 100%)}
#phisl{position:absolute;z-index:6;top:${U(13.6)};left:50%;width:${U(90.3)};height:${U(35.1)};margin-left:${U(-45.15)};border-radius:${U(17.55)};background:#000}
#phlk{position:absolute;top:0;bottom:0;left:0;right:0;margin:auto;width:${U(393)};color:#fff;transition:transform .5s,filter .5s}
#phscr.app #phlk{transform:scale(.93);filter:blur(6px) brightness(.6)}
#phsb{position:absolute;top:${U(24.5)};left:0;right:0;height:${U(14)}}
#phclk{position:absolute;left:${U(62)};top:${U(-3)};height:${U(20)};line-height:${U(20)};font-size:${U(17.5)};font-weight:600;letter-spacing:-.01em;color:#fff}
#phsb .r{position:absolute;right:${U(40.1)};top:0;height:${U(14)};display:flex;align-items:center;gap:${U(8.6)}}
#phsb svg{display:block}
#phsig svg{width:${U(20.1)};height:${U(13.3)}}
#phwf{width:${U(18.3)};height:${U(13.6)}}
#phbat svg{width:${U(27.9)};height:${U(13)}}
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
    '<button id="phdown">Put down</button>' +
    '<div id="ph"><div id="phdev"><div id="phscr"><div id="phwp"></div><div id="phisl"></div><div id="phlk">' +
    '<div id="phsb"><span id="phclk"></span><div class="r"><span id="phsig"></span>' +
    '<svg id="phwf" viewBox="0 0 18.3 13.6" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"><path d="M1.09 4.94A11.4 11.4 0 0 1 17.21 4.94"/><path d="M4.06 7.91A7.2 7.2 0 0 1 14.24 7.91"/><path d="M9.15 13L6.46 10.31A3.8 3.8 0 0 1 11.84 10.31Z" fill="#fff" stroke-width="1.2" stroke-linejoin="round"/></svg>' +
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
  var pick = $("#phpick"), down = $("#phdown"), ph = $("#ph"), scr = $("#phscr"), app = $("#phapp"), ntf = $("#phntf"), tmr = 0, busy = false, onClose = null, onPick = null, onDown = null;

  var n = 1 + Math.floor(Math.random() * 4), hs = [6.1, 8.6, 10.7, 13.3], sg = '<svg viewBox="0 0 20.1 13.3" fill="#fff">';
  for (var i = 0; i < 4; i++) sg += '<rect x="' + (i * 5.4) + '" y="' + (13.3 - hs[i]) + '" width="3.9" height="' + hs[i] + '" rx="1.5" opacity="' + (i < n ? 1 : .35) + '"/>';
  $("#phsig").innerHTML = sg + "</svg>";

  var D = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var h12 = true;
  try { h12 = /h1[12]/.test(new Intl.DateTimeFormat([], { hour: "numeric" }).resolvedOptions().hourCycle || "h12"); } catch (e) {}
  function p2(x) { return x < 10 ? "0" + x : "" + x; }
  function clock() {
    var d = new Date(), h = d.getHours();
    var tt = (h12 ? "" + (h % 12 || 12) : p2(h)) + ":" + p2(d.getMinutes());
    $("#phtime").textContent = tt; $("#phclk").textContent = tt;
    var ds = D[d.getDay()] + ", " + d.getDate() + " " + M[d.getMonth()];
    $("#phdate").textContent = ds; $("#phwd").textContent = ds;
  }
  function bat(l, chg) {
    var w = Math.max(1.5, 21.8 * l);
    $("#phbat").innerHTML = '<svg viewBox="0 0 27.9 13"><rect x=".5" y=".5" width="24.2" height="12" rx="4.2" fill="none" stroke="#fff" stroke-opacity=".45"/>' +
      '<rect x="1.7" y="1.7" width="' + w + '" height="9.6" rx="2.9" fill="' + (chg ? "#34c759" : "#fff") + '"/>' +
      '<rect x="26.1" y="4.6" width="1.8" height="3.8" rx=".9" fill="#fff" fill-opacity=".45"/></svg>';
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
  function close() {
    if (busy || !ph.classList.contains("up")) return; busy = true;
    ph.classList.remove("up");
    setTimeout(function () {
      ph.classList.remove("on"); scr.classList.remove("app"); app.classList.remove("on");
      app.style.left = "0px"; app.style.top = "0px"; app.style.width = "100%"; app.style.height = "100%";
      clearInterval(tmr); busy = false;
      var f = onClose; onClose = null; f && f();
    }, 520);
  }

  ntf.addEventListener("click", openApp);
  $("#phback").addEventListener("click", closeApp);
  app.querySelector(".hb").addEventListener("click", closeApp);
  $("#phx").addEventListener("click", close);
  pick.addEventListener("click", function () { pick.classList.remove("on"); var f = onPick; onPick = null; f && f(); });
  down.addEventListener("click", function () { onDown && onDown(); });

  window.PhoneIntro = {
    prompt: function (cb) { onPick = cb; pick.classList.add("on"); },
    open: function (cb) {
      onClose = cb || null; clock(); clearInterval(tmr); tmr = setInterval(clock, 1000);
      ph.classList.add("on"); ph.offsetWidth; ph.classList.add("up");
    },
    pill: function (show, cb) { onDown = cb || null; down.classList.toggle("on", !!show); }
  };
})();
