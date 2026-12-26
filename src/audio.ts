// @ts-nocheck
import {nearbySoundCaption} from "./game-feedback.ts";
import {weatherAudio,thunderDue} from "./weather-audio.ts";
import {gardenWeather} from "./rooms/mansion/outdoor-model.ts";
import {audioVolume,speakerOutputChannels,roomAcousticProfile,footstepProfile} from "./audio-model.ts";
// Procedural Web Audio engine (ambience, spatial voices, 5.1/7.1 routing). Self-contained: no room state.
export const AU = function() {
  var ac, master, dry, send, nb, cp, wet, wetFilter, kt0 = 0,
    masterLevel=1, pageHidden=false, sleepTimer=0, routeSignature="", lastRouteCheck=-Infinity,
    roomWetTarget=-1,roomCutoffTarget=-1, categories=new Map(),
    categoryLevels={ambience:1,ui:1,effects:1,media:1},
    surr = !1,
    fmtK = "",
    lk = "",
    mc = !1,
    NCH = 2,
    mcIn = [],
    mcMerge = null,
    mcOut = null,
    lfeSum = null,
    voices = [],
    amb = null,
    envAcc = 0,
    lastUpd = 0,
    hidB = !1,
    captionPose={x:0,y:0,z:0},captionPoseValid=false,
    pose = {
      x: 0,
      y: 0,
      z: 0,
      yw: 0
    },
    AZ6 = [-30, 30, 0, null, -110, 110],
    AZ8 = [-30, 30, 0, null, -150, 150, -90, 90],
    D2R = Math.PI / 180,
    bufP;

  function P(p, v) {
    if (p.positionX) {
      p.positionX.value = v.x;
      p.positionY.value = v.y;
      p.positionZ.value = v.z
    } else p.setPosition(v.x, v.y, v.z)
  }

  function azs() {
    return NCH >= 8 ? AZ8 : AZ6
  }

  function mkBuf(t) {
    var sr = ac.sampleRate,
      n = Math.floor(5 * sr),
      b = ac.createBuffer(1, n, sr),
      d = b.getChannelData(0),
      i, w, b0 = 0,
      b1 = 0,
      b2 = 0,
      b3 = 0,
      b4 = 0,
      b5 = 0,
      b6 = 0,
      br = 0,
      f = Math.floor(.05 * sr),
      a;
    for (i = 0; i < n; i++) {
      w = 2 * Math.random() - 1;
      if (0 === t) d[i] = w;
      else if (1 === t) {
        b0 = .99886 * b0 + .0555179 * w;
        b1 = .99332 * b1 + .0750759 * w;
        b2 = .969 * b2 + .153852 * w;
        b3 = .8665 * b3 + .3104856 * w;
        b4 = .55 * b4 + .5329522 * w;
        b5 = -.7616 * b5 - .016898 * w;
        d[i] = .11 * (b0 + b1 + b2 + b3 + b4 + b5 + b6 + .5362 * w);
        b6 = .115926 * w
      } else {
        br = (br + .02 * w) / 1.02;
        d[i] = 8 * br
      }
    }
    for (i = 0; i < f; i++) {
      a = i / f;
      d[n - f + i] = d[n - f + i] * (1 - a) + d[i] * a
    }
    return b
  }
  /* Discrete multichannel speaker feed (5.1 / 7.1): azimuth-based panning law + inverse distance model matching PannerNode */
  function calc(v, out) {
    var az = azs(),
      dx = v.p.x - pose.x,
      dy = v.p.y - pose.y,
      dz = v.p.z - pose.z,
      d = Math.sqrt(dx * dx + dy * dy + dz * dz),
      yw = pose.yw,
      th = Math.atan2(dx * Math.cos(yw) - dz * Math.sin(yw), -dx * Math.sin(yw) - dz * Math.cos(yw)),
      i, w, s = 0,
      n = 0;
    for (i = 0; i < NCH; i++) {
      if (null == az[i]) {
        out[i] = 0;
        continue
      }
      w = Math.max(0, Math.cos(th - az[i] * D2R));
      w = w * w * w;
      out[i] = w;
      s += w * w;
      n++
    }
    var nr = s > 1e-6 ? 1 / Math.sqrt(s) : 0,
      om = 1 / Math.sqrt(n),
      bl = Math.max(0, 1 - d / .7),
      dg = 1.4 / (1.4 + v.roll * (Math.max(d, 1.4) - 1.4));
    for (i = 0; i < NCH; i++) null != az[i] && (out[i] = (out[i] * nr * (1 - bl) + om * bl) * dg);
    return dg
  }

  function setV(v, init) {
    var out = v.tmp || (v.tmp = []),
      dg = calc(v, out),
      t = ac.currentTime,
      i, g;
    for (i = 0; i < NCH; i++) {
      g = v.gs[i];
      if (g) {
        if (init) {
          g.gain.value = out[i];
          v.ls[i] = out[i]
        } else if (Math.abs(out[i] - v.ls[i]) > .002) {
          g.gain.setTargetAtTime(out[i], t, .035);
          v.ls[i] = out[i]
        }
      }
    }
    if (init) {
      v.sg.gain.value = dg;
      v.lf.gain.value = .5 * dg;
      v.ld = dg
    } else if (Math.abs(dg - v.ld) > .002) {
      v.sg.gain.setTargetAtTime(dg, t, .035);
      v.lf.gain.setTargetAtTime(.5 * dg, t, .035);
      v.ld = dg
    }
  }

  function vox(p, g, roll,category="effects") {
    var o = ac.createGain(),base=null==g?1:g;
    o.gain.value=base*categoryLevels[category];
    categories.set(o,{base,category});
    if (p) {
      var rf = null == roll ? .9 : roll;
      if (mc) {
        var v = {
            o: o,
            p: {
              x: p.x,
              y: p.y,
              z: p.z
            },
            gs: [],
            ls: [],
            sg: ac.createGain(),
            lf: ac.createGain(),
            roll: rf,
            long: 1,
            ld: 0
          },
          az = azs(),
          i, gn;
        o.connect(v.sg);
        v.sg.connect(send);
        o.connect(v.lf);
        v.lf.connect(lfeSum);
        for (i = 0; i < NCH; i++) {
          if (null == az[i]) continue;
          gn = ac.createGain();
          gn.gain.value = 0;
          o.connect(gn);
          gn.connect(mcIn[i]);
          v.gs[i] = gn;
          v.ls[i] = 0
        }
        o._v = v;
        voices.push(v);
        setV(v, !0)
      } else {
        var pn = ac.createPanner();
        pn.panningModel = (!window.AV || 0 !== AV.spatial) && (surr || window.AV && AV.hrtf && "pc" === AV.plat) ? "HRTF" : "equalpower";
        pn.distanceModel = "inverse";
        pn.refDistance = 1.4;
        pn.rolloffFactor = rf;
        P(pn, p);
        o.connect(pn);
        pn.connect(dry);
        pn.connect(send);
        o._pn = pn
      }
    } else if (mc) {
      var SPR = [.5, .5, .7, 0, .4, .4, .32, .32],
        k2, sg2;
      for (k2 = 0; k2 < NCH; k2++) {
        if (3 === k2 || !SPR[k2]) continue;
        sg2 = ac.createGain();
        sg2.gain.value = SPR[k2];
        o.connect(sg2);
        sg2.connect(mcIn[k2])
      }
      o.connect(send);
      var lg = ac.createGain();
      lg.gain.value = .5;
      o.connect(lg);
      lg.connect(lfeSum)
    } else {
      o.connect(dry);
      o.connect(send)
    }
    return o
  }

  function rel(o) {
    categories.delete(o);
    try {
      var v = o._v;
      if (v) {
        var i = voices.indexOf(v);
        i >= 0 && voices.splice(i, 1);
        v.gs.forEach(function(g) {
          g && g.disconnect()
        });
        v.sg.disconnect();
        v.lf.disconnect()
      }
      o._pn && o._pn.disconnect();
      o.disconnect()
    } catch (e) {}
  }

  function nz(o) {
    if (ac && (!window.AV || (o.category==="ambience" ? 0 !== AV.amb : 0 !== AV.sfx))) {
      var T = ac.currentTime + (o.t || 0),
        s = ac.createBufferSource(),
        f = ac.createBiquadFilter(),
        e = ac.createGain(),
        vv = vox(o.p,1,undefined,o.category||(o.p?"effects":"ui"));
      vv._v && (vv._v.long = o.d > .8 ? 1 : 0);
      s.buffer = nb;
      s.loop = !0;
      f.type = o.ty || "bandpass";
      f.frequency.setValueAtTime(o.f, T);
      o.f2 && f.frequency.exponentialRampToValueAtTime(o.f2, T + o.d);
      f.Q.value = o.q || 1;
      e.gain.setValueAtTime(1e-4, T);
      e.gain.linearRampToValueAtTime(o.g, T + (o.a || .004));
      e.gain.exponentialRampToValueAtTime(1e-4, T + o.d);
      s.connect(f);
      f.connect(e);
      e.connect(vv);
      s.onended = function() {
        rel(vv)
      };
      s.start(T, 1.5 * Math.random());
      s.stop(T + o.d + .05)
    }
  }

  function tn(o) {
    if (ac && (!window.AV || 0 !== AV.sfx)) {
      var x, T = ac.currentTime + (o.t || 0),
        s = ac.createOscillator(),
        e = ac.createGain(),
        vv = vox(o.p,1,undefined,o.category||(o.p?"effects":"ui"));
      vv._v && (vv._v.long = o.d > .8 ? 1 : 0);
      s.type = o.ty || "sine";
      s.frequency.setValueAtTime(o.f, T);
      o.f2 && s.frequency.exponentialRampToValueAtTime(o.f2, T + o.d);
      e.gain.setValueAtTime(1e-4, T);
      e.gain.linearRampToValueAtTime(o.g, T + (o.a || .004));
      e.gain.exponentialRampToValueAtTime(1e-4, T + o.d);
      s.connect(e);
      if (o.lp) {
        x = ac.createBiquadFilter();
        x.type = "lowpass";
        x.frequency.value = o.lp;
        e.connect(x);
        x.connect(vv)
      } else e.connect(vv);
      s.onended = function() {
        rel(vv)
      };
      s.start(T);
      s.stop(T + o.d + .05)
    }
  }

  function buildMc() {
    var i, mk = function() {
      var g = ac.createGain();
      g.channelCount = 1;
      g.channelCountMode = "explicit";
      return g
    };
    mcMerge = ac.createChannelMerger(NCH);
    mcOut = ac.createGain();
    mcOut.channelCount = NCH;
    mcOut.channelCountMode = "explicit";
    mcOut.channelInterpretation = "discrete";
    mcOut.gain.value=pageHidden?0:.95*masterLevel;
    mcMerge.connect(mcOut);
    mcOut.connect(ac.destination);
    mcIn = [];
    for (i = 0; i < NCH; i++) {
      var g = mk(),
        c = ac.createDynamicsCompressor();
      g.connect(c);
      c.connect(mcMerge, 0, i);
      mcIn[i] = g
    }
    var sp = ac.createChannelSplitter(2);
    dry.connect(sp);
    sp.connect(mcIn[0], 0);
    sp.connect(mcIn[1], 1);
    lfeSum = mk();
    var lp = ac.createBiquadFilter(),
      lg = ac.createGain();
    lp.type = "lowpass";
    lp.frequency.value = 110;
    lp.Q.value = .7;
    lg.gain.value = .9;
    lfeSum.connect(lp);
    lp.connect(lg);
    lg.connect(mcIn[3]);
    var ws = ac.createChannelSplitter(2);
    wet.connect(ws);
    ws.connect(mcIn[0], 0);
    ws.connect(mcIn[1], 1);
    var sr = NCH >= 8 ? [
      [4, 0, .017],
      [5, 1, .023],
      [6, 0, .031],
      [7, 1, .037]
    ] : [
      [4, 0, .017],
      [5, 1, .023]
    ];
    sr.forEach(function(r) {
      var dl = ac.createDelay(.1),
        gg = ac.createGain();
      dl.delayTime.value = r[2];
      gg.gain.value = .7;
      ws.connect(dl, r[1]);
      dl.connect(gg);
      gg.connect(mcIn[r[0]])
    })
  }

  function route(force=false) {
    if (ac) {
      var mx = ac.destination.maxChannelCount || 2,
        prefs=window.AV||{}, LY=prefs.plat==="pc"?prefs.surr:"auto",
        headphones=Boolean(prefs.hrtf&&prefs.plat==="pc"),n=speakerOutputChannels(mx,LY,fmtK,headphones),
        want=n>2,signature=[mx,LY,fmtK,headphones].join(":");
      if(!force&&signature===routeSignature)return;
      routeSignature=signature;
      if(want===mc&&n===(mc?NCH:2)){
        const spatial=(prefs.spatial!==0)&&(surr||headphones);
        for(const node of categories.keys())if(node._pn)node._pn.panningModel=spatial?"HRTF":"equalpower";
        return;
      }
      // Long-lived ambience must not retain panners connected to the old
      // discrete-channel bus after switching output formats.
      var resumeAmbience=amb&&amb.on;
      if(amb)disposeAmbience();
      try {
        cp.disconnect()
      } catch (e) {}
      try {
        dry.disconnect()
      } catch (e) {}
      try {
        wet.disconnect()
      } catch (e) {}
      if (mcOut) {
        try {
          mcOut.disconnect()
        } catch (e) {}
        mcOut=null;
      }
      voices.length = 0;
      mc = !1;
      NCH = 2;
      if (want) {
        try {
          ac.destination.channelCount = n;
          ac.destination.channelCountMode = "explicit";
          ac.destination.channelInterpretation = "discrete";
          mc = ac.destination.channelCount === n
        } catch (e) {
          mc = !1
        }
      }
      if (mc) {
        NCH = n;
        buildMc()
      } else {
        try {
          ac.destination.channelCount = 2;
          ac.destination.channelCountMode = "explicit";
          ac.destination.channelInterpretation = "speakers"
        } catch (e) {}
        cp.connect(ac.destination);
        dry.connect(master);
        wet.connect(master)
      }
      if(resumeAmbience)A.amb(true);
    }
  }
  function applyMaster(){
    if(!ac)return;
    var target=pageHidden?0:.95*masterLevel,t=ac.currentTime;
    master.gain.setTargetAtTime(target,t,.055);
    if(mcOut)mcOut.gain.setTargetAtTime(target,t,.055);
  }
  function applyReverb(zone,outside,underground){
    if(!wet||!wetFilter)return;
    const preset=roomAcousticProfile(zone,outside,underground),level=(surr?.26:.18)*preset.wet;
    if(Math.abs(roomWetTarget-level)>.002||roomWetTarget<0){
      wet.gain.setTargetAtTime(level,ac.currentTime,.16);roomWetTarget=level;
    }
    if(Math.abs(roomCutoffTarget-preset.cutoff)>25||roomCutoffTarget<0){
      wetFilter.frequency.setTargetAtTime(preset.cutoff,ac.currentTime,.18);roomCutoffTarget=preset.cutoff;
    }
  }
  /* Garden and positional environment ambience */
  function layer(pos, roll) {
    var inp = ac.createGain(),
      oc = ac.createBiquadFilter(),
      og = ac.createGain(),
      v = vox(pos, 1, roll,"ambience");
    oc.type = "lowpass";
    oc.frequency.value = 2e4;
    oc.Q.value = .5;
    og.gain.value = 0;
    inp.connect(oc);
    oc.connect(og);
    og.connect(v);
    return {
      inp: inp,
      occ: oc,
      og: og,
      v: v
    }
  }

  function setOcc(Ly, fc, g) {
    var t = ac.currentTime;
    if(Ly.lastCutoff===undefined||Math.abs(Ly.lastCutoff-fc)>1){
      Ly.occ.frequency.setTargetAtTime(fc,t,.12);Ly.lastCutoff=fc;
    }
    if(Ly.lastGain===undefined||Math.abs(Ly.lastGain-g)>.001||g===0&&Ly.lastGain!==0){
      Ly.og.gain.setTargetAtTime(g,t,.12);Ly.lastGain=g;
    }
  }

  function nsrc(buf, ty, f, q, g, dst) {
    var s = ac.createBufferSource(),
      fl = ac.createBiquadFilter(),
      gn = ac.createGain();
    s.buffer = buf;
    s.loop = !0;
    s.loopStart = .05;
    s.loopEnd = buf.duration;
    // Independent narrow playback rates and offsets decorrelate the layers;
    // their respective repeat intervals no longer line up every few seconds.
    s.playbackRate.value=.955+.09*Math.random();
    fl.type = ty;
    fl.frequency.value = f;
    fl.Q.value = q;
    gn.gain.value = g;
    s.connect(fl);
    fl.connect(gn);
    gn.connect(dst);
    s.start(0, .05 + Math.random() * (buf.duration - .2));
    return {source:s,gn:gn,fl:fl}
  }
  function disposeEnvironment(entry){
    for(var n of entry.sources){
      try{n.source.stop();}catch(e){}
      try{n.source.disconnect();n.fl.disconnect();n.gn.disconnect();}catch(e){}
    }
    try{entry.layer.inp.disconnect();entry.layer.occ.disconnect();entry.layer.og.disconnect();}catch(e){}
    rel(entry.layer.v);
  }
  function disposeAmbience(){
    if(!amb)return;
    disposeEnvironment({layer:amb.garden,sources:amb.gardenSources});
    for(var entry of amb.environmental.values())disposeEnvironment(entry);
    amb=null;
  }
  function updateEnvironmentalSources(targets){
    var active=new Set(),now=ac.currentTime;
    for(var target of targets){
      if(!(target.gain>.001))continue;
      active.add(target.id);
      var entry=amb.environmental.get(target.id);
      if(!entry){
        var wetLayer=layer(target.position,target.roll);
        entry={layer:wetLayer,position:target.position,lastAudible:now,sources:[
          nsrc(bufP,"bandpass",target.lowHz,.75,target.lowGain,wetLayer.inp),
          nsrc(nb,"bandpass",target.highHz,.72,target.highGain,wetLayer.inp)
        ]};
        amb.environmental.set(target.id,entry);
      }
      entry.lastAudible=now;
      setOcc(entry.layer,target.cutoff,target.gain);
    }
    for(var [id,entry] of amb.environmental){
      if(active.has(id))continue;
      setOcc(entry.layer,500,0);
      // Release inaudible loops after the short fade instead of leaving
      // permanent hidden panners and buffer sources running on mobile.
      if(now-entry.lastAudible>1.5){
        disposeEnvironment(entry);amb.environmental.delete(id);
      }
    }
  }
  var A = {
    ctx: function() {
      return ac
    },
    init: function() {
      if (ac) {
        "suspended" === ac.state && ac.resume().catch(()=>{});
        return ac
      }
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      var AVc = window.AV || {},
        ao = {};
      if ("pc" === AVc.plat && +AVc.sr) ao.sampleRate = 44 == +AVc.sr ? 44100 : 1e3 * +AVc.sr;
      if (0 === AVc.lowlat) ao.latencyHint = "playback";
      try {
        ac = new AC(ao)
      } catch (e) {
        try {
          ac = new AC
        } catch (e2) {
          return null
        }
      }
      try {
        AVc.silent && navigator.audioSession && (navigator.audioSession.type = "playback")
      } catch (e) {}
      masterLevel=audioVolume(AVc.vol);
      for(const category of Object.keys(categoryLevels))categoryLevels[category]=audioVolume(AVc[category+"Vol"]);
      pageHidden=document.hidden;
      master = ac.createGain();
      master.gain.value = pageHidden?0:.95*masterLevel;
      cp = ac.createDynamicsCompressor();
      master.connect(cp);
      cp.connect(ac.destination);
      dry = ac.createGain();
      dry.connect(master);
      send = ac.createGain();
      send.gain.value = .5;
      var c, k, d, v, cv = ac.createConvolver(),
        n = Math.floor(2 * ac.sampleRate),
        ir = ac.createBuffer(2, n, ac.sampleRate);
      for (c = 0; c < 2; c++) {
        d = ir.getChannelData(c);
        v = 0;
        for (k = 0; k < n; k++) {
          v = .6 * v + .4 * (2 * Math.random() - 1);
          d[k] = v * Math.pow(1 - k / n, 2.8)
        }
      }
      cv.buffer = ir;
      wet = ac.createGain();
      wet.gain.value = surr ? .26 : .18;
      send.connect(cv);
      wetFilter=ac.createBiquadFilter();wetFilter.type="lowpass";wetFilter.frequency.value=5600;wetFilter.Q.value=.707;
      cv.connect(wetFilter);wetFilter.connect(wet);
      wet.connect(master);
      nb = ac.createBuffer(1, 2 * ac.sampleRate, ac.sampleRate);
      d = nb.getChannelData(0);
      for (k = 0; k < d.length; k++) d[k] = 2 * Math.random() - 1;
      bufP = mkBuf(1);
      route();
      if (!hidB) {
        // Route changes are handled on the existing context, not by
        // recreating it or losing media/ambience state.
        navigator.mediaDevices?.addEventListener?.("devicechange",()=>route(true));
        ac.addEventListener?.("statechange",()=>{if(ac.state==="running"&&!document.hidden){route();applyMaster();}});
        hidB = !0;
        document.addEventListener("visibilitychange", function() {
          if (ac) {
            clearTimeout(sleepTimer);
            pageHidden=document.hidden;
            applyMaster();
            if(pageHidden){
              sleepTimer=setTimeout(()=>{if(ac&&document.hidden)void ac.suspend().catch(()=>{});},220);
            }else{
              route(true);
              void ac.resume().then(()=>{if(!document.hidden)applyMaster();}).catch(()=>{});
            }
          }
        })
      }
      "suspended" === ac.state && ac.resume().catch(()=>{});
      return ac
    },
    vol: function(v) {
      if(Number.isFinite(v)){masterLevel=Math.max(0,Math.min(1,v));applyMaster();}
    },
    category: function(category,v){
      if(!(category in categoryLevels)||!Number.isFinite(v))return;
      categoryLevels[category]=Math.max(0,Math.min(1,v));
      if(ac)for(const [node,entry] of categories)if(entry.category===category)node.gain.setTargetAtTime(entry.base*categoryLevels[category],ac.currentTime,.05);
    },
    audioRoute:function(){route(true);},
    setFmt: function(k) {
      surr = "atmos" === k || "dd" === k;
      fmtK = k;
      if (ac) {
        roomWetTarget=-1;
        route()
      }
    },
    out: function(p,category="effects") {
      return ac ? vox(p,1,undefined,category) : null
    },
    release:function(o){if(o)rel(o);},
    keep: function() {
      if (ac && !document.hidden && ("suspended" === ac.state || "interrupted" === ac.state)) {
        var n = performance.now();
        if (n - kt0 > 1e3) {
          kt0 = n;
          ac.resume().catch(function() {})
        }
      }
    },
    listen: function(x, y, z, yw, pt) {
      // Captions are independent of AudioContext availability or mute.
      captionPose.x=x;captionPose.y=y;captionPose.z=z;captionPoseValid=true;
      if (ac) {
        if(performance.now()-lastRouteCheck>1000){lastRouteCheck=performance.now();route();}
        var k = x + "," + y + "," + z + "," + yw + "," + pt;
        if (k !== lk) {
          lk = k;
          pose.x = x;
          pose.y = y;
          pose.z = z;
          pose.yw = yw;
          var l = ac.listener,
            fx = -Math.sin(yw) * Math.cos(pt),
            fy = Math.sin(pt),
            fz = -Math.cos(yw) * Math.cos(pt);
          if (l.positionX) {
            l.positionX.value = x;
            l.positionY.value = y;
            l.positionZ.value = z;
            l.forwardX.value = fx;
            l.forwardY.value = fy;
            l.forwardZ.value = fz;
            l.upX.value = 0;
            l.upY.value = 1;
            l.upZ.value = 0
          } else {
            l.setPosition(x, y, z);
            l.setOrientation(fx, fy, fz, 0, 1, 0)
          }
          if (mc) {
            var now = ac.currentTime;
            if (now - lastUpd > .03) {
              lastUpd = now;
              for (var i = 0; i < voices.length; i++) voices[i].long && setV(voices[i])
            }
          }
        }
      }
    },
    amb: function(on) {
      on = on && (!window.AV || 0 !== AV.amb);
      if (!ac) return;
      if (on && !amb) {
        var garden = layer(null, 0);
        amb = {
          garden: garden,lastThunderCycle:-1,
          gardenSources:[nsrc(bufP,"bandpass",540,.65,.035,garden.inp),nsrc(nb,"bandpass",1550,.60,.008,garden.inp)],
          environmental:new Map(),
          on: false
        };
      }
      if (amb) {
        amb.on = !!on;
        if (!on){setOcc(amb.garden,300,0);updateEnvironmentalSources([]);}
      }
    },
    env: function(outside,dt,underground=false,targets=[],zone=null,roomTone=[]){
      if(!ac)return;
      applyReverb(zone,outside,underground);
      if(!amb)return;
      envAcc+=dt;
      if(envAcc<.1)return;
      envAcc=0;
      if(!amb.on){updateEnvironmentalSources([]);return;}
      var air=Math.max(0,Math.min(1,Number(outside)||0));
      const epoch=Date.now()/1000,rain=gardenWeather().rain,w=weatherAudio(epoch,rain,air,underground);
      setOcc(amb.garden,360+2440*air,w.wind);
      const cycle=thunderDue(epoch,amb.lastThunderCycle,rain,!!window.AV?.thunder&&!document.hidden&&!underground);
      if(cycle!==null&&w.thunderGain>0){amb.lastThunderCycle=cycle;nz({category:"ambience",ty:"lowpass",f:150,f2:58,q:.70,g:w.thunderGain,a:.42,d:3.2});}
      // Integrate the existing estate-rain source, not a second noise loop.
      // Retain the source during the visual fade after the switch turns off.
      const weatherTargets=underground?[]:targets.filter(target=>target.id!=="estate-rain");
      if(w.rain>.001)weatherTargets.push({id:"estate-rain",position:null,range:Infinity,roll:0,
        lowHz:610,highHz:2700,lowGain:.026,highGain:.027,gain:w.rain,cutoff:w.rainCutoff});
      updateEnvironmentalSources([...weatherTargets,...roomTone]);
    },
    environmentState:function(){
      return amb?{on:amb.on,gardenGain:amb.garden.lastGain||0,sources:Array.from(amb.environmental,([id,entry])=>({
        id,position:entry.position,gain:entry.layer.lastGain||0,cutoff:entry.layer.lastCutoff
      }))}:null;
    },
    step: function(k,p,v){
      const f=footstepProfile(k,Math.random()),level=(v||1)*f.gain;
      nz({f:f.body,q:k==="rug"?.9:1.15,g:.23*level,d:f.duration,p});
      nz({f:f.detail,q:k==="steel"?3:1.3,g:(k==="grass"?.085:.05)*level,d:f.duration*.60,p});
      if(f.ring>0)tn({f:f.ring,f2:k==="steel"?f.ring*.91:f.ring*.65,g:(k==="steel"?.085:.20)*level,d:f.duration*.90,p});
      if(k==="gravel"||k==="grass")nz({f:f.detail*1.35,q:.7,g:.06*level,d:f.duration*.72,t:.033,p});
    },
    rustle: function(p, n, v) {
      for (var i = 0; i < (n || 5); i++) nz({
        ty: "highpass",
        f: 1800 + 1200 * Math.random(),
        q: .7,
        g: .07 * (v || 1),
        d: .09 + .08 * Math.random(),
        t: .1 * i + .05 * Math.random(),
        p: p
      })
    },
    creak: function(p) {
      tn({
        ty: "sawtooth",
        f: 95,
        f2: 130,
        g: .05,
        d: .45,
        lp: 420,
        p: p
      });
      tn({
        ty: "sawtooth",
        f: 140,
        f2: 105,
        g: .03,
        d: .35,
        t: .3,
        lp: 380,
        p: p
      })
    },
    click: function(p) {
      tn({
        ty: "square",
        f: 2100,
        f2: 1300,
        g: .06,
        d: .02,
        p: p
      });
      nz({
        f: 3400,
        q: 2,
        g: .08,
        d: .02,
        p: p
      })
    },
    thud: function(p, v) {
      v = v || 1;
      tn({
        f: 110,
        f2: 42,
        g: .4 * v,
        d: .18,
        p: p
      });
      nz({
        f: 300,
        q: 1,
        g: .15 * v,
        d: .07,
        p: p
      })
    },
    door: function(p,open,kind="sliding"){
      nearbySoundCaption((kind==="hinge"?"Hinged door":"Sliding door")+(open?" opening":" closing"),p,captionPoseValid?captionPose:null);
      // Original procedural mechanics: small latch, roller/hinge texture
      // and a damped stop. Position these at the moving doorway.
      tn({ty:"triangle",f:open?145:110,f2:open?180:75,g:.045,d:.46,lp:620,p});
      nz({f:kind==="sliding"?550:390,q:.75,g:.052,d:.52,p});
      nz({f:kind==="sliding"?1850:1100,q:1.7,g:.024,d:.22,t:.12,p});
      tn({f:90,f2:45,g:open?.045:.08,d:.095,t:.58,p});
      nz({f:520,q:1.2,g:.055,d:.075,t:.58,p});
    },
    lift: function(p,arrived){
      nearbySoundCaption(arrived?"Lift arrived":"Lift departing",p,captionPoseValid?captionPose:null);
      if(arrived){
        tn({ty:"triangle",f:740,g:.05,d:.46,a:.008,p});
        tn({ty:"triangle",f:990,g:.038,d:.52,t:.12,a:.008,p});
        nz({f:280,q:.8,g:.035,d:.17,p});
      }else{
        tn({ty:"triangle",f:52,f2:94,g:.045,d:.72,a:.06,lp:310,p});
        nz({f:320,q:.75,g:.04,d:.54,a:.025,p});
      }
    },
    chime: function() {
      tn({
        f: 988,
        g: .09,
        d: .9,
        a: .01
      });
      tn({
        f: 1480,
        g: .06,
        d: 1.1,
        t: .12,
        a: .01
      });
      tn({
        f: 1976,
        g: .04,
        d: 1.2,
        t: .26,
        a: .01
      })
    },
    breath: function() {
      nz({
        ty: "lowpass",
        f: 500,
        f2: 900,
        q: .5,
        g: .07,
        d: 1.4
      });
      nz({
        ty: "lowpass",
        f: 800,
        f2: 400,
        q: .5,
        g: .06,
        d: 1.6,
        t: 1.7
      })
    },
    lamp: function(p, on) {
      tn({
        ty: "square",
        f: on ? 2600 : 1800,
        f2: on ? 1900 : 1200,
        g: .05,
        d: .025,
        p: p
      });
      nz({
        f: on ? 4200 : 3000,
        q: 2,
        g: .07,
        d: .03,
        p: p
      });
      tn({
        f: on ? 140 : 110,
        f2: 60,
        g: .08,
        d: .06,
        t: .01,
        p: p
      })
    },
    tv: function(p, on) {
      if (on) {
        tn({
          f: 15600,
          g: .012,
          d: .5,
          a: .02,
          p: p
        });
        tn({
          ty: "triangle",
          f: 220,
          f2: 440,
          g: .05,
          d: .22,
          p: p
        });
        nz({
          ty: "highpass",
          f: 5000,
          q: .7,
          g: .035,
          d: .25,
          p: p
        })
      } else {
        tn({
          ty: "triangle",
          f: 440,
          f2: 90,
          g: .05,
          d: .28,
          p: p
        });
        nz({
          ty: "lowpass",
          f: 2500,
          f2: 300,
          q: .7,
          g: .04,
          d: .2,
          p: p
        })
      }
    },
    boot: function(p) {
      A.click(p);
      [523.25, 659.25, 783.99, 1046.5].forEach(function(f, i) {
        tn({
          f: f,
          g: .05,
          d: 1.1,
          t: .5 + .11 * i,
          a: .02,
          p: p
        })
      })
    },
    shut: function(p) {
      A.click(p);
      [880, 659.25, 523.25].forEach(function(f, i) {
        tn({
          f: f,
          g: .045,
          d: .6,
          t: .05 + .12 * i,
          a: .02,
          p: p
        })
      })
    },
    notif: function() {
      tn({
        ty: "triangle",
        f: 1318.5,
        g: .08,
        d: .35,
        a: .005
      });
      tn({
        ty: "triangle",
        f: 1760,
        g: .07,
        d: .5,
        t: .13,
        a: .005
      })
    },
    drawer: function(p, open) {
      nz({
        ty: "bandpass",
        f: open ? 380 : 650,
        f2: open ? 900 : 320,
        q: .9,
        g: .09,
        d: .38,
        p: p
      });
      tn({
        f: open ? 180 : 120,
        f2: 60,
        g: .12,
        d: .08,
        t: .36,
        p: p
      })
    },
    sip: function() {
      nz({
        ty: "lowpass",
        f: 900,
        f2: 500,
        q: .6,
        g: .06,
        d: .35
      });
      nz({
        ty: "bandpass",
        f: 600,
        f2: 1100,
        q: 3,
        g: .05,
        d: .25,
        t: .35
      });
      tn({
        f: 190,
        f2: 110,
        g: .07,
        d: .09,
        t: .8
      });
      tn({
        f: 180,
        f2: 100,
        g: .06,
        d: .09,
        t: 1.25
      })
    },
    sit: function(p) {
      A.thud(p, .3);
      nz({
        ty: "lowpass",
        f: 700,
        f2: 250,
        q: .5,
        g: .06,
        d: .45,
        p: p
      })
    }
  };
  return A
}();