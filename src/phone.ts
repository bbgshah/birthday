// @ts-nocheck
export {};
// Bedside phone intro: pick up phone -> iOS-style lock screen -> blank app.
(function () {
  var css = `
#phpick{position:fixed;left:50%;bottom:calc(34px + env(safe-area-inset-bottom,0px));transform:translate(-50%,20px);z-index:110;opacity:0;pointer-events:none;border:0;padding:15px 26px;border-radius:999px;color:#fff;font:600 17px -apple-system,BlinkMacSystemFont,"SF Pro Text","Helvetica Neue",sans-serif;background:rgba(60,60,67,.55);-webkit-backdrop-filter:blur(22px);backdrop-filter:blur(22px);box-shadow:inset 0 0 0 1px rgba(255,255,255,.18);transition:opacity .8s,transform .8s;cursor:pointer}
#phpick.on{opacity:1;transform:translate(-50%,0);pointer-events:auto}
#ph{position:fixed;inset:0;z-index:120;display:none;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Display","Helvetica Neue",sans-serif;-webkit-user-select:none;user-select:none;touch-action:manipulation}
#ph.on{display:block}
#phbg{position:absolute;inset:0;background:rgba(0,0,0,.5);opacity:0;transition:opacity .8s}
#ph.up #phbg{opacity:1}
#ph.fit #phbg{opacity:0}
#phmsg{position:absolute;top:calc(12px + env(safe-area-inset-top,0px));left:12px;max-width:62vw;padding:10px 14px;border-radius:16px;color:#fff;font:500 14px/1.3 -apple-system,BlinkMacSystemFont,"SF Pro Text",sans-serif;background:rgba(60,60,67,.6);-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px);box-shadow:inset 0 0 0 1px rgba(255,255,255,.14);opacity:0;transform:translateY(-8px);transition:opacity .5s,transform .5s;pointer-events:none}
#phmsg.on{opacity:1;transform:none}
#phdev{--h:min(76dvh,calc(90vw*19.5/9));position:absolute;left:50%;top:50%;width:calc(var(--h)*9/19.5);height:var(--h);box-sizing:border-box;padding:7px;background:#060606;border-radius:44px;box-shadow:0 0 0 2px #2a2a2e,0 30px 80px rgba(0,0,0,.7);transform:translate(-50%,-22%) scale(.9) rotate(3deg);opacity:0;transition:transform .8s cubic-bezier(.2,.8,.2,1),opacity .5s,width .75s cubic-bezier(.4,0,.2,1),height .75s cubic-bezier(.4,0,.2,1),padding .75s,border-radius .75s,box-shadow .75s}
#ph.up #phdev{transform:translate(-50%,-50%);opacity:1}
#ph.down #phdev{transform:translate(-50%,-10%) scale(.9) rotate(3deg);opacity:0;transition:transform .7s ease-in,opacity .6s}
#ph.fit #phdev{width:100vw;height:100dvh;padding:0;border-radius:0;box-shadow:none}
#phscr{position:relative;width:100%;height:100%;overflow:hidden;border-radius:38px;background:#000;container-type:size;transition:border-radius .75s}
#ph.fit #phscr{border-radius:0}
#phwp{position:absolute;inset:0;opacity:0;transition:opacity 1s ease;background:radial-gradient(90% 40% at 85% 28%,rgba(222,150,160,.55),transparent 70%),radial-gradient(70% 35% at 10% 62%,rgba(170,70,95,.55),transparent 70%),radial-gradient(60% 30% at 95% 75%,rgba(255,190,200,.25),transparent 70%),linear-gradient(165deg,#7a3446 0%,#5a2233 40%,#3a1220 75%,#240913 100%)}
#phlk{position:absolute;inset:0;opacity:0;filter:blur(10px) brightness(.4);transform:scale(1.07);transition:opacity .9s cubic-bezier(.2,.8,.2,1),filter 1s cubic-bezier(.2,.8,.2,1),transform 1s cubic-bezier(.2,.8,.2,1);color:#fff}
#phscr.lit #phwp{opacity:1}
#phscr.lit #phlk{opacity:1;filter:none;transform:none}
#phscr.app #phlk{transform:scale(.93);filter:blur(6px) brightness(.6);transition:transform .5s,filter .5s}
#phsb{position:absolute;top:2cqh;left:6cqw;right:6cqw;height:3.2cqh;display:flex;align-items:center;justify-content:space-between;font-size:3.3cqw;font-weight:600}
#phsb .l,#phsb .r{display:flex;align-items:center;gap:1.4cqw}
#phsig{display:flex;align-items:flex-end;gap:.5cqw;height:2.6cqw}
#phsig i{display:block;width:.9cqw;background:#fff;border-radius:.3cqw}
#phsig i.o{opacity:.35}
#phbat{position:relative;width:6.4cqw;height:3cqw;border-radius:1cqw;background:#34c759;color:#000;font-size:2.2cqw;font-weight:700;display:flex;align-items:center;justify-content:center}
#phbat:after{content:"";position:absolute;right:-.9cqw;top:1cqw;width:.5cqw;height:1cqw;border-radius:0 .4cqw .4cqw 0;background:rgba(255,255,255,.5)}
#phdate{position:absolute;top:8.6cqh;left:0;right:0;text-align:center;font-size:4.6cqw;font-weight:500;color:rgba(255,225,230,.85)}
#phtime{position:absolute;top:11cqh;left:0;right:0;text-align:center;font-size:44cqw;line-height:1;font-weight:200;letter-spacing:-1cqw;color:rgba(255,214,222,.5);transform:scale(.74,1.45);transform-origin:50% 0;font-variant-numeric:tabular-nums;white-space:nowrap}
#phntf{position:absolute;left:4cqw;right:4cqw;bottom:29cqh;display:flex;gap:3cqw;align-items:center;padding:3cqw;border-radius:6cqw;background:rgba(255,255,255,.2);-webkit-backdrop-filter:blur(24px);backdrop-filter:blur(24px);cursor:pointer;transition:transform .15s}
#phntf:active{transform:scale(.97)}
#phntf .ic{flex:none;width:10cqw;height:10cqw;border-radius:2.6cqw;background:linear-gradient(180deg,#8e8e93,#636366);display:flex;align-items:center;justify-content:center}
#phntf .tx{flex:1;min-width:0}
#phntf b{display:block;font-size:4.1cqw;font-weight:600}
#phntf span{display:block;font-size:3.9cqw;opacity:.85;margin-top:.3cqw}
#phntf em{align-self:flex-start;font-style:normal;font-size:3.2cqw;opacity:.6}
#phwg{position:absolute;left:7cqw;right:7cqw;bottom:16cqh;display:flex;align-items:center;gap:3cqw}
#phwg .t{flex:1;font-size:3.5cqw;line-height:1.35;font-weight:500}
#phwg .t div:nth-child(2){opacity:.95}
#phwg .t div:nth-child(3){opacity:.55}
#phwg .c{flex:none;width:13cqw;height:13cqw;border-radius:50%;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,.1);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}
#phbtn{position:absolute;left:7cqw;right:7cqw;bottom:6.5cqh;display:flex;justify-content:space-between}
#phbtn .c{width:13cqw;height:13cqw;border-radius:50%;display:flex;align-items:center;justify-content:center;background:rgba(40,16,24,.55);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}
#phhome{position:absolute;left:0;right:0;bottom:0;height:4.5cqh;display:flex;align-items:flex-end;justify-content:center;padding-bottom:1.2cqh;cursor:pointer}
#phhome i{display:block;width:34cqw;height:max(4px,.55cqh);border-radius:9px;background:rgba(255,255,255,.85)}
#phapp{position:absolute;left:0;top:0;width:100%;height:100%;background:#f2f2f7;border-radius:0;opacity:0;pointer-events:none;overflow:hidden;color:#007aff;transition:left .48s cubic-bezier(.2,.9,.25,1),top .48s cubic-bezier(.2,.9,.25,1),width .48s cubic-bezier(.2,.9,.25,1),height .48s cubic-bezier(.2,.9,.25,1),border-radius .48s,opacity .2s}
#phapp.on{opacity:1;pointer-events:auto}
#phback{position:absolute;top:6.5cqh;left:3.5cqw;border:0;background:none;color:#007aff;font:400 5cqw -apple-system,BlinkMacSystemFont,"SF Pro Text",sans-serif;padding:1cqw 2cqw;cursor:pointer;display:flex;align-items:center;gap:.5cqw}
#phapp .hb{position:absolute;left:0;right:0;bottom:0;height:4.5cqh;display:flex;align-items:flex-end;justify-content:center;padding-bottom:1.2cqh;cursor:pointer}
#phapp .hb i{display:block;width:34cqw;height:max(4px,.55cqh);border-radius:9px;background:#000;opacity:.85}
`;
  var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  var wrap = document.createElement("div");
  wrap.innerHTML =
    '<button id="phpick">Pick up phone</button>' +
    '<div id="ph"><div id="phbg"></div><div id="phmsg">Tap the phone screen to fit it to your screen</div>' +
    '<div id="phdev"><div id="phscr"><div id="phwp"></div><div id="phlk">' +
    '<div id="phsb"><div class="l"><div id="phsig"></div><span>T-Mobile</span></div><div class="r">' +
    '<svg width="17" height="12" viewBox="0 0 17 12" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"><path d="M1.5 4.2a10 10 0 0 1 14 0"/><path d="M4 6.8a6.500 6.500 0 0 1 9 0"/><circle cx="8.500" cy="9.800" r="1" fill="#fff" stroke="none"/></svg>' +
    '<div id="phbat"></div></div></div>' +
    '<div id="phdate"></div><div id="phtime"></div>' +
    '<div id="phntf"><div class="ic"><svg width="60%" height="60%" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/></svg></div>' +
    '<div class="tx"><b>instructions</b><span>tap to view.</span></div><em>now</em></div>' +
    '<div id="phwg"><div class="t"><div id="phwd"></div><div>No Events Today</div><div>Your day is clear</div></div>' +
    '<div class="c"><svg width="62%" height="62%" viewBox="0 0 40 40" fill="none" stroke-linecap="round"><circle cx="20" cy="20" r="16" stroke="rgba(255,255,255,.25)" stroke-width="3"/><path d="M8.7 31.3A16 16 0 0 1 4 20" stroke="#fff" stroke-width="3"/><text x="20" y="25" text-anchor="middle" fill="#fff" font-size="13" font-weight="600" stroke="none">--</text></svg></div>' +
    '<div class="c"><svg width="46%" height="46%" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h15M13 6l6 6-6 6"/></svg></div></div>' +
    '<div id="phbtn"><div class="c"><svg width="42%" height="42%" viewBox="0 0 24 24" fill="#fff"><path d="M8 2h8v3l-1.5 2v2.500L16 11v11a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V11l1.500-1.500V7L8 5V2zm4 9a1.300 1.300 0 1 0 0 2.600A1.300 1.300 0 0 0 12 11z" fill-rule="evenodd"/></svg></div>' +
    '<div class="c"><svg width="46%" height="46%" viewBox="0 0 24 24" fill="#fff"><path d="M9 4l-1.500 2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-2.500L15 4H9zm3 4.500a4.500 4.500 0 1 1 0 9 4.500 4.500 0 0 1 0-9z" fill-rule="evenodd"/></svg></div></div>' +
    '<div id="phhome"><i></i></div></div>' +
    '<div id="phapp"><button id="phback"><svg width="1.1em" height="1.1em" viewBox="0 0 24 24" fill="none" stroke="#007aff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>Back</button><div class="hb"><i></i></div></div>' +
    '</div></div></div>';
  while (wrap.firstChild) document.body.appendChild(wrap.firstChild);

  var $ = function (s) { return document.querySelector(s); };
  var pick = $("#phpick"), ph = $("#ph"), msg = $("#phmsg"), scr = $("#phscr"), app = $("#phapp"), ntf = $("#phntf"), tmr = 0, fit = false, busy = false, done = null;

  // randomized network bars (1-4)
  var n = 1 + Math.floor(Math.random() * 4), sg = "";
  for (var i = 0; i < 4; i++) sg += '<i class="' + (i < n ? "" : "o") + '" style="height:' + (35 + i * 21) + '%"></i>';
  $("#phsig").innerHTML = sg;

  var D = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function p2(x) { return x < 10 ? "0" + x : "" + x; }
  function clock() {
    var d = new Date();
    $("#phtime").textContent = p2(d.getHours()) + ":" + p2(d.getMinutes());
    var ds = D[d.getDay()] + ", " + d.getDate() + " " + M[d.getMonth()];
    $("#phdate").textContent = ds; $("#phwd").textContent = ds;
  }
  function bat(l) { $("#phbat").textContent = Math.round(l * 100); }
  bat(.7);
  try { navigator.getBattery && navigator.getBattery().then(function (b) { bat(b.level); b.addEventListener("levelchange", function () { bat(b.level); }); }); } catch (e) {}

  function openApp() {
    if (busy) return; busy = true;
    var s = scr.getBoundingClientRect(), r = ntf.getBoundingClientRect(), k = s.width / 100;
    app.style.transition = "none";
    app.style.left = (r.left - s.left) + "px"; app.style.top = (r.top - s.top) + "px";
    app.style.width = r.width + "px"; app.style.height = r.height + "px"; app.style.borderRadius = (6 * s.width / 100) + "px";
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
    app.style.width = r.width + "px"; app.style.height = r.height + "px"; app.style.borderRadius = (6 * s.width / 100) + "px";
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
    clock(); tmr = setInterval(clock, 1000);
    ph.classList.add("on"); ph.offsetWidth; ph.classList.add("up");
    // iOS-style wake: screen lights up once the phone is in front of the face
    setTimeout(function () { scr.classList.add("lit"); }, 650);
    setTimeout(function () { msg.classList.add("on"); }, 1500);
  }

  scr.addEventListener("click", function (e) {
    if (!fit) { fit = true; e.stopPropagation(); e.preventDefault(); ph.classList.add("fit"); msg.classList.remove("on"); }
  }, true);
  ntf.addEventListener("click", openApp);
  $("#phback").addEventListener("click", closeApp);
  app.querySelector(".hb").addEventListener("click", closeApp);
  $("#phhome").addEventListener("click", putDown);
  pick.addEventListener("click", raise);

  window.PhoneIntro = {
    start: function (cb) { done = cb; pick.classList.add("on"); }
  };
})();
