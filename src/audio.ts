// @ts-nocheck
// Procedural Web Audio engine (ambience, spatial voices, 5.1/7.1 routing). Self-contained: no room state.
export const AU = function() {
  var ac, master, dry, send, nb, cp, wet, kt0 = 0,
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

  function vox(p, g, roll) {
    var o = ac.createGain();
    o.gain.value = null == g ? 1 : g;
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
    if (ac && (!window.AV || 0 !== AV.sfx)) {
      var T = ac.currentTime + (o.t || 0),
        s = ac.createBufferSource(),
        f = ac.createBiquadFilter(),
        e = ac.createGain(),
        vv = vox(o.p);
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
        vv = vox(o.p);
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
    mcOut.gain.value = .95;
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

  function route() {
    if (ac) {
      var mx = ac.destination.maxChannelCount || 2,
        LY = window.AV && "pc" === AV.plat ? AV.surr : "auto",
        want = "stereo" === LY ? !1 : "5.1" === LY || "7.1" === LY ? mx >= 6 : surr && mx >= 6,
        n = want ? "5.1" === LY ? 6 : "7.1" === LY ? (mx >= 8 ? 8 : 6) : ("dd" === fmtK || mx < 8 ? 6 : 8) : 2;
      if (want === mc && n === (mc ? NCH : 2)) return;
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
  /* Garden and positional environment ambience */
  function layer(pos, roll) {
    var inp = ac.createGain(),
      oc = ac.createBiquadFilter(),
      og = ac.createGain(),
      v = vox(pos, 1, roll);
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
        "suspended" === ac.state && ac.resume();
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
      master = ac.createGain();
      master.gain.value = .95 * (null == AVc.vol ? 1 : +AVc.vol / 100);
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
      cv.connect(wet);
      wet.connect(master);
      nb = ac.createBuffer(1, 2 * ac.sampleRate, ac.sampleRate);
      d = nb.getChannelData(0);
      for (k = 0; k < d.length; k++) d[k] = 2 * Math.random() - 1;
      bufP = mkBuf(1);
      route();
      if (!hidB) {
        hidB = !0;
        document.addEventListener("visibilitychange", function() {
          if (ac) {
            if (document.hidden) ac.suspend();
            else ac.resume().catch(function() {})
          }
        })
      }
      "suspended" === ac.state && ac.resume();
      return ac
    },
    vol: function(v) {
      if (ac && master) master.gain.setTargetAtTime(.95 * v, ac.currentTime, .05)
    },
    setFmt: function(k) {
      surr = "atmos" === k || "dd" === k;
      fmtK = k;
      if (ac) {
        wet && (wet.gain.value = surr ? .26 : .18);
        route()
      }
    },
    out: function(p) {
      return ac ? vox(p, 1) : null
    },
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
      if (ac) {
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
          garden: garden,
          gardenSources:[nsrc(bufP,"bandpass",540,.65,.035,garden.inp)],
          environmental:new Map(),
          on: false
        };
      }
      if (amb) {
        amb.on = !!on;
        if (!on){setOcc(amb.garden,300,0);updateEnvironmentalSources([]);}
      }
    },
    env: function(outside,dt,underground=false,targets=[]){
      if(!ac||!amb)return;
      envAcc+=dt;
      if(envAcc<.1)return;
      envAcc=0;
      if(!amb.on){updateEnvironmentalSources([]);return;}
      var air=Math.max(0,Math.min(1,Number(outside)||0));
      setOcc(amb.garden,360+2440*air,underground?0:.045+.755*air);
      updateEnvironmentalSources(underground?[]:targets);
    },
    environmentState:function(){
      return amb?{on:amb.on,gardenGain:amb.garden.lastGain||0,sources:Array.from(amb.environmental,([id,entry])=>({
        id,position:entry.position,gain:entry.layer.lastGain||0,cutoff:entry.layer.lastCutoff
      }))}:null;
    },
    step: function(k, p, v) {
      v = v || 1;
      if ("rug" === k) {
        nz({
          f: 160,
          q: .9,
          g: .16 * v,
          d: .1,
          p: p
        });
        tn({
          f: 60,
          f2: 40,
          g: .14 * v,
          d: .09,
          p: p
        })
      } else if ("gravel" === k) {
        nz({
          f: 1000 + 600 * Math.random(),
          q: .7,
          g: .135 * v,
          d: .11,
          p: p
        });
        nz({
          f: 260,
          q: 1.3,
          g: .09 * v,
          d: .06,
          p: p
        })
      } else if ("tile" === k) {
        nz({
          f: 900,
          q: 1.5,
          g: .22 * v,
          d: .07,
          p: p
        });
        nz({
          f: 3200,
          q: 3,
          g: .05 * v,
          d: .03,
          p: p
        })
      } else {
        nz({
          f: 200 + 80 * Math.random(),
          q: 1.1,
          g: .3 * v,
          d: .1,
          p: p
        });
        tn({
          f: 75,
          f2: 45,
          g: .26 * v,
          d: .09,
          p: p
        });
        nz({
          f: 2600,
          q: 3,
          g: .05 * v,
          d: .025,
          p: p
        });
        Math.random() < .16 && tn({
          ty: "sawtooth",
          f: 130,
          f2: 160,
          g: .02,
          d: .2,
          lp: 500,
          p: p
        })
      }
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
    door: function(p, open) {
      tn({
        ty: "sawtooth",
        f: open ? 150 : 210,
        f2: open ? 230 : 140,
        g: .045,
        d: .9,
        lp: 700,
        p: p
      });
      tn({
        ty: "sawtooth",
        f: open ? 190 : 260,
        f2: open ? 150 : 180,
        g: .025,
        d: .8,
        t: .12,
        lp: 600,
        p: p
      });
      nz({
        f: 500,
        q: .6,
        g: .05,
        d: .7,
        p: p
      });
      A.thud(p, .45)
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