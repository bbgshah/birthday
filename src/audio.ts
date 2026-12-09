// @ts-nocheck
// Procedural Web Audio engine (ambience, spatial voices, 5.1/7.1 routing). Self-contained: no room state.
export const AU = function(){
var ac,master,dry,send,nb,cp,wet,kt0=0,surr=!1,fmtK="",lk="",mc=!1,NCH=2,mcIn=[],mcMerge=null,mcOut=null,lfeSum=null,voices=[],amb=null,envAcc=0,lastUpd=0,tmr=0,hidB=!1,
pose={x:0,y:0,z:0,yw:0},AZ6=[-30,30,0,null,-110,110],AZ8=[-30,30,0,null,-150,150,-90,90],D2R=Math.PI/180,bufW,bufP,bufB;
function P(p,v){if(p.positionX){p.positionX.value=v.x;p.positionY.value=v.y;p.positionZ.value=v.z}else p.setPosition(v.x,v.y,v.z)}
function azs(){return NCH>=8?AZ8:AZ6}
function mkBuf(t){var sr=ac.sampleRate,n=Math.floor(5*sr),b=ac.createBuffer(1,n,sr),d=b.getChannelData(0),i,w,b0=0,b1=0,b2=0,b3=0,b4=0,b5=0,b6=0,br=0,f=Math.floor(.05*sr),a;
for(i=0;i<n;i++){w=2*Math.random()-1;if(0===t)d[i]=w;else if(1===t){b0=.99886*b0+.0555179*w;b1=.99332*b1+.0750759*w;b2=.969*b2+.153852*w;b3=.8665*b3+.3104856*w;b4=.55*b4+.5329522*w;b5=-.7616*b5-.016898*w;d[i]=.11*(b0+b1+b2+b3+b4+b5+b6+.5362*w);b6=.115926*w}else{br=(br+.02*w)/1.02;d[i]=8*br}}
for(i=0;i<f;i++){a=i/f;d[n-f+i]=d[n-f+i]*(1-a)+d[i]*a}
return b}
/* Discrete multichannel speaker feed (5.1 / 7.1): azimuth-based panning law + inverse distance model matching PannerNode */
function calc(v,out){var az=azs(),dx=v.p.x-pose.x,dy=v.p.y-pose.y,dz=v.p.z-pose.z,d=Math.sqrt(dx*dx+dy*dy+dz*dz),yw=pose.yw,
th=Math.atan2(dx*Math.cos(yw)-dz*Math.sin(yw),-dx*Math.sin(yw)-dz*Math.cos(yw)),i,w,s=0,n=0;
for(i=0;i<NCH;i++){if(null==az[i]){out[i]=0;continue}w=Math.max(0,Math.cos(th-az[i]*D2R));w=w*w*w;out[i]=w;s+=w*w;n++}
var nr=s>1e-6?1/Math.sqrt(s):0,om=1/Math.sqrt(n),bl=Math.max(0,1-d/.7),dg=1.4/(1.4+v.roll*(Math.max(d,1.4)-1.4));
for(i=0;i<NCH;i++)null!=az[i]&&(out[i]=(out[i]*nr*(1-bl)+om*bl)*dg);
return dg}
function setV(v,init){var out=v.tmp||(v.tmp=[]),dg=calc(v,out),t=ac.currentTime,i,g;
for(i=0;i<NCH;i++){g=v.gs[i];if(g){if(init){g.gain.value=out[i];v.ls[i]=out[i]}else if(Math.abs(out[i]-v.ls[i])>.002){g.gain.setTargetAtTime(out[i],t,.035);v.ls[i]=out[i]}}}
if(init){v.sg.gain.value=dg;v.lf.gain.value=.5*dg;v.ld=dg}else if(Math.abs(dg-v.ld)>.002){v.sg.gain.setTargetAtTime(dg,t,.035);v.lf.gain.setTargetAtTime(.5*dg,t,.035);v.ld=dg}}
function vox(p,g,roll){var o=ac.createGain();o.gain.value=null==g?1:g;
if(p){var rf=null==roll?.9:roll;
if(mc){var v={o:o,p:{x:p.x,y:p.y,z:p.z},gs:[],ls:[],sg:ac.createGain(),lf:ac.createGain(),roll:rf,long:1,ld:0},az=azs(),i,gn;
o.connect(v.sg);v.sg.connect(send);o.connect(v.lf);v.lf.connect(lfeSum);
for(i=0;i<NCH;i++){if(null==az[i])continue;gn=ac.createGain();gn.gain.value=0;o.connect(gn);gn.connect(mcIn[i]);v.gs[i]=gn;v.ls[i]=0}
o._v=v;voices.push(v);setV(v,!0)}
else{var pn=ac.createPanner();pn.panningModel=(!window.AV||0!==AV.spatial)&&(surr||window.AV&&AV.hrtf&&"pc"===AV.plat)?"HRTF":"equalpower";pn.distanceModel="inverse";pn.refDistance=1.4;pn.rolloffFactor=rf;P(pn,p);o.connect(pn);pn.connect(dry);pn.connect(send);o._pn=pn}}
else if(mc){var SPR=[.5,.5,.7,0,.4,.4,.32,.32],k2,sg2;for(k2=0;k2<NCH;k2++){if(3===k2||!SPR[k2])continue;sg2=ac.createGain();sg2.gain.value=SPR[k2];o.connect(sg2);sg2.connect(mcIn[k2])}o.connect(send);var lg=ac.createGain();lg.gain.value=.5;o.connect(lg);lg.connect(lfeSum)}else{o.connect(dry);o.connect(send)} return o}
function mv(o,p){if(o._pn){var t=ac.currentTime,pn=o._pn;if(pn.positionX){pn.positionX.setTargetAtTime(p.x,t,.06);pn.positionY.setTargetAtTime(p.y,t,.06);pn.positionZ.setTargetAtTime(p.z,t,.06)}else pn.setPosition(p.x,p.y,p.z)}else if(o._v){o._v.p.x=p.x;o._v.p.y=p.y;o._v.p.z=p.z;setV(o._v)}}
function rel(o){try{var v=o._v;if(v){var i=voices.indexOf(v);i>=0&&voices.splice(i,1);v.gs.forEach(function(g){g&&g.disconnect()});v.sg.disconnect();v.lf.disconnect()}o._pn&&o._pn.disconnect();o.disconnect()}catch(e){}}
function nz(o){if(ac&&(!window.AV||0!==AV.sfx)){var T=ac.currentTime+(o.t||0),s=ac.createBufferSource(),f=ac.createBiquadFilter(),e=ac.createGain(),vv=vox(o.p);vv._v&&(vv._v.long=o.d>.8?1:0);s.buffer=nb;s.loop=!0;f.type=o.ty||"bandpass";f.frequency.setValueAtTime(o.f,T);o.f2&&f.frequency.exponentialRampToValueAtTime(o.f2,T+o.d);f.Q.value=o.q||1;e.gain.setValueAtTime(1e-4,T);e.gain.linearRampToValueAtTime(o.g,T+(o.a||.004));e.gain.exponentialRampToValueAtTime(1e-4,T+o.d);s.connect(f);f.connect(e);e.connect(vv);s.onended=function(){rel(vv)};s.start(T,1.5*Math.random());s.stop(T+o.d+.05)}}
function tn(o){if(ac&&(!window.AV||0!==AV.sfx)){var x,T=ac.currentTime+(o.t||0),s=ac.createOscillator(),e=ac.createGain(),vv=vox(o.p);vv._v&&(vv._v.long=o.d>.8?1:0);s.type=o.ty||"sine";s.frequency.setValueAtTime(o.f,T);o.f2&&s.frequency.exponentialRampToValueAtTime(o.f2,T+o.d);e.gain.setValueAtTime(1e-4,T);e.gain.linearRampToValueAtTime(o.g,T+(o.a||.004));e.gain.exponentialRampToValueAtTime(1e-4,T+o.d);s.connect(e);if(o.lp){x=ac.createBiquadFilter();x.type="lowpass";x.frequency.value=o.lp;e.connect(x);x.connect(vv)}else e.connect(vv);s.onended=function(){rel(vv)};s.start(T);s.stop(T+o.d+.05)}}
function buildMc(){var i,mk=function(){var g=ac.createGain();g.channelCount=1;g.channelCountMode="explicit";return g};
mcMerge=ac.createChannelMerger(NCH);mcOut=ac.createGain();mcOut.channelCount=NCH;mcOut.channelCountMode="explicit";mcOut.channelInterpretation="discrete";mcOut.gain.value=.95;mcMerge.connect(mcOut);mcOut.connect(ac.destination);
mcIn=[];for(i=0;i<NCH;i++){var g=mk(),c=ac.createDynamicsCompressor();g.connect(c);c.connect(mcMerge,0,i);mcIn[i]=g}
var sp=ac.createChannelSplitter(2);dry.connect(sp);sp.connect(mcIn[0],0);sp.connect(mcIn[1],1);
lfeSum=mk();var lp=ac.createBiquadFilter(),lg=ac.createGain();lp.type="lowpass";lp.frequency.value=110;lp.Q.value=.7;lg.gain.value=.9;lfeSum.connect(lp);lp.connect(lg);lg.connect(mcIn[3]);
var ws=ac.createChannelSplitter(2);wet.connect(ws);ws.connect(mcIn[0],0);ws.connect(mcIn[1],1);
var sr=NCH>=8?[[4,0,.017],[5,1,.023],[6,0,.031],[7,1,.037]]:[[4,0,.017],[5,1,.023]];
sr.forEach(function(r){var dl=ac.createDelay(.1),gg=ac.createGain();dl.delayTime.value=r[2];gg.gain.value=.7;ws.connect(dl,r[1]);dl.connect(gg);gg.connect(mcIn[r[0]])})}
function route(){if(ac){var mx=ac.destination.maxChannelCount||2,LY=window.AV&&"pc"===AV.plat?AV.surr:"auto",want="stereo"===LY?!1:"5.1"===LY||"7.1"===LY?mx>=6:surr&&mx>=6,n=want?"5.1"===LY?6:"7.1"===LY?(mx>=8?8:6):("dd"===fmtK||mx<8?6:8):2;if(want===mc&&n===(mc?NCH:2))return;
try{cp.disconnect()}catch(e){}try{dry.disconnect()}catch(e){}try{wet.disconnect()}catch(e){}if(mcOut){try{mcOut.disconnect()}catch(e){}}
voices.length=0;mc=!1;NCH=2;
if(want){try{ac.destination.channelCount=n;ac.destination.channelCountMode="explicit";ac.destination.channelInterpretation="discrete";mc=ac.destination.channelCount===n}catch(e){mc=!1}}
if(mc){NCH=n;buildMc()}else{try{ac.destination.channelCount=2;ac.destination.channelCountMode="explicit";ac.destination.channelInterpretation="speakers"}catch(e){}cp.connect(ac.destination);dry.connect(master);wet.connect(master)}
try{console.info("[audio] "+(mc?NCH+"-channel discrete output":surr?"Dolby selected: stereo device, HRTF binaural":"stereo"))}catch(e){}}}
/* Night ambience + traffic */
function layer(pos,roll){var inp=ac.createGain(),oc=ac.createBiquadFilter(),og=ac.createGain(),v=vox(pos,1,roll);oc.type="lowpass";oc.frequency.value=2e4;oc.Q.value=.5;og.gain.value=0;inp.connect(oc);oc.connect(og);og.connect(v);return{inp:inp,occ:oc,og:og,v:v}}
function setOcc(Ly,fc,g){var t=ac.currentTime;Ly.occ.frequency.setTargetAtTime(fc,t,.12);Ly.og.gain.setTargetAtTime(g,t,.12)}
function nsrc(buf,ty,f,q,g,dst){var s=ac.createBufferSource(),fl=ac.createBiquadFilter(),gn=ac.createGain();s.buffer=buf;s.loop=!0;s.loopStart=.05;s.loopEnd=buf.duration;fl.type=ty;fl.frequency.value=f;fl.Q.value=q;gn.gain.value=g;s.connect(fl);fl.connect(gn);gn.connect(dst);s.start(0,.05+Math.random()*(buf.duration-.2));return{gn:gn,fl:fl}}
function mkStreet(i){var Ly=layer(i?{x:15,y:1.2,z:0}:{x:0,y:1.2,z:-14},0),lo=nsrc(bufB,"lowpass",150,.7,0,Ly.inp),md=nsrc(bufP,"bandpass",650,.5,0,Ly.inp),hl=ac.createBiquadFilter(),hh=ac.createBiquadFilter(),hg=ac.createGain(),hs=ac.createBufferSource();
hl.type="lowpass";hl.frequency.value=6e3;hl.Q.value=.5;hh.type="highpass";hh.frequency.value=1800;hh.Q.value=.6;hg.gain.value=0;hs.buffer=bufW;hs.loop=!0;hs.loopStart=.05;hs.loopEnd=bufW.duration;hs.connect(hh);hh.connect(hl);hl.connect(hg);hg.connect(Ly.inp);hs.start(0,.05+Math.random()*4);
return{L:Ly,lo:lo.gn,md:md.gn,hi:hg,hl:hl}}
function mkSlot(){var Ly=layer({x:0,y:-1,z:-30},.9),fd=ac.createGain(),eo=ac.createOscillator(),lp=ac.createBiquadFilter(),ge=ac.createGain(),tb=ac.createBiquadFilter(),ts=ac.createBufferSource(),gt=ac.createGain();
fd.gain.value=0;fd.connect(Ly.inp);eo.type="sawtooth";eo.frequency.value=48;lp.type="lowpass";lp.frequency.value=380;lp.Q.value=.6;ge.gain.value=0;eo.connect(lp);lp.connect(ge);ge.connect(fd);eo.start();
tb.type="bandpass";tb.frequency.value=1700;tb.Q.value=.8;gt.gain.value=0;ts.buffer=bufP;ts.loop=!0;ts.loopStart=.05;ts.loopEnd=bufP.duration;ts.connect(tb);tb.connect(gt);gt.connect(fd);ts.start(0,.05+Math.random()*4);
return{L:Ly,fd:fd,eo:eo,ge:ge,tb:tb,gt:gt,car:null,pv:null,tg:0,rel:0}}
function horn(b){var T=ac.currentTime+.05,n=Math.random()<.4?2:1,k;for(k=0;k<n;k++){var t0=T+.4*k,f=[392,415,440,466][Math.floor(4*Math.random())],o1=ac.createOscillator(),o2=ac.createOscillator(),g=ac.createGain(),lp=ac.createBiquadFilter();o1.type="square";o2.type="square";o1.frequency.value=f;o2.frequency.value=1.26*f;lp.type="lowpass";lp.frequency.value=1400;g.gain.setValueAtTime(1e-4,t0);g.gain.linearRampToValueAtTime(.5,t0+.03);g.gain.setValueAtTime(.5,t0+.22);g.gain.exponentialRampToValueAtTime(1e-4,t0+.3);o1.connect(lp);o2.connect(lp);lp.connect(g);g.connect(b.inp);o1.start(t0);o2.start(t0);o1.stop(t0+.35);o2.stop(t0+.35)}}
function siren(b){var T=ac.currentTime+.05,o=ac.createOscillator(),g=ac.createGain(),lp=ac.createBiquadFilter(),k;o.type="sawtooth";lp.type="lowpass";lp.frequency.value=1500;o.frequency.setValueAtTime(700,T);for(k=0;k<3;k++){o.frequency.exponentialRampToValueAtTime(1150,T+1.6*k+.8);o.frequency.exponentialRampToValueAtTime(700,T+1.6*(k+1))}g.gain.setValueAtTime(1e-4,T);g.gain.linearRampToValueAtTime(.35,T+1);g.gain.setValueAtTime(.35,T+3.8);g.gain.linearRampToValueAtTime(1e-4,T+4.8);o.connect(lp);lp.connect(g);g.connect(b.inp);o.start(T);o.stop(T+4.9)}
function far(){if(ac&&amb){if(amb.on&&"running"===ac.state&&amb.lvl>.3){var b=amb.fb[Math.random()<.5?0:1];Math.random()<.9?horn(b):siren(b)}tmr=setTimeout(far,9e3+16e3*Math.random())}}
var A={ctx:function(){return ac},init:function(){if(ac){"suspended"===ac.state&&ac.resume();return ac}var AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;var AVc=window.AV||{},ao={};if("pc"===AVc.plat&&+AVc.sr)ao.sampleRate=44==+AVc.sr?44100:1e3*+AVc.sr;if(0===AVc.lowlat)ao.latencyHint="playback";try{ac=new AC(ao)}catch(e){try{ac=new AC}catch(e2){return null}}try{AVc.silent&&navigator.audioSession&&(navigator.audioSession.type="playback")}catch(e){}master=ac.createGain();master.gain.value=.95*(null==AVc.vol?1:+AVc.vol/100);cp=ac.createDynamicsCompressor();master.connect(cp);cp.connect(ac.destination);dry=ac.createGain();dry.connect(master);send=ac.createGain();send.gain.value=.5;var c,k,d,v,cv=ac.createConvolver(),n=Math.floor(2*ac.sampleRate),ir=ac.createBuffer(2,n,ac.sampleRate);for(c=0;c<2;c++){d=ir.getChannelData(c);v=0;for(k=0;k<n;k++){v=.6*v+.4*(2*Math.random()-1);d[k]=v*Math.pow(1-k/n,2.8)}}cv.buffer=ir;wet=ac.createGain();wet.gain.value=surr?.26:.18;send.connect(cv);cv.connect(wet);wet.connect(master);nb=ac.createBuffer(1,2*ac.sampleRate,ac.sampleRate);d=nb.getChannelData(0);for(k=0;k<d.length;k++)d[k]=2*Math.random()-1;bufW=mkBuf(0);bufP=mkBuf(1);bufB=mkBuf(2);route();if(!hidB){hidB=!0;document.addEventListener("visibilitychange",function(){if(ac){if(document.hidden)ac.suspend();else ac.resume().catch(function(){})}})}"suspended"===ac.state&&ac.resume();return ac},
vol:function(v){if(ac&&master)master.gain.setTargetAtTime(.95*v,ac.currentTime,.05)},
setFmt:function(k){surr="atmos"===k||"dd"===k;fmtK=k;if(ac){wet&&(wet.gain.value=surr?.26:.18);route()}},
out:function(p){return ac?vox(p,1):null},
keep:function(){if(ac&&!document.hidden&&("suspended"===ac.state||"interrupted"===ac.state)){var n=performance.now();if(n-kt0>1e3){kt0=n;ac.resume().catch(function(){})}}},
listen:function(x,y,z,yw,pt){if(ac){var k=x+","+y+","+z+","+yw+","+pt;if(k!==lk){lk=k;pose.x=x;pose.y=y;pose.z=z;pose.yw=yw;var l=ac.listener,fx=-Math.sin(yw)*Math.cos(pt),fy=Math.sin(pt),fz=-Math.cos(yw)*Math.cos(pt);if(l.positionX){l.positionX.value=x;l.positionY.value=y;l.positionZ.value=z;l.forwardX.value=fx;l.forwardY.value=fy;l.forwardZ.value=fz;l.upX.value=0;l.upY.value=1;l.upZ.value=0}else{l.setPosition(x,y,z);l.setOrientation(fx,fy,fz,0,1,0)}if(mc){var now=ac.currentTime;if(now-lastUpd>.03){lastUpd=now;for(var i=0;i<voices.length;i++)voices[i].long&&setV(voices[i])}}}}},
amb:function(on){on=on&&(!window.AV||0!==AV.amb);if(ac&&bufW){if(on&&!amb){amb={on:!0,t:0,lvl:0,ocS:.9,st:[mkStreet(0),mkStreet(1)],cr:[],wd:[],fb:[],sl:null,rg:null};
[[6.4,.5,-5.2,4650,30,1.9],[9.6,.5,2.8,4900,27,2.3],[-7,.5,-9,4400,33,1.6],[3,.5,-17,5100,29,2.1]].forEach(function(c){var Ly=layer({x:c[0],y:c[1],z:c[2]},.9);amb.cr.push(Ly)});
/* breeze/wind bed removed */
[{x:35,y:4,z:-32},{x:-38,y:4,z:-24}].forEach(function(p){amb.fb.push(layer(p,.9))});
var rg=ac.createGain(),ho=ac.createOscillator(),hg=ac.createGain();rg.gain.value=0;nsrc(bufB,"lowpass",180,.6,.1,rg);ho.type="sine";ho.frequency.value=60;hg.gain.value=.004;ho.connect(hg);hg.connect(rg);ho.start();rg.connect(vox(null,1));amb.rg=rg;tmr=setTimeout(far,6e3)}
if(amb){amb.on=!!on;if(!on){var all=[].concat(amb.cr,amb.wd,amb.fb,amb.st.map(function(S){return S.L}),amb.sl?amb.sl.map(function(S){return S.L}):[]);all.forEach(function(Ly){setOcc(Ly,200,0)});amb.rg.gain.setTargetAtTime(0,ac.currentTime,.1);amb.lvl=0}}}},
env:function(px,pz,outF,door,carsA,carsB,dt){if(!ac||!amb||!amb.on)return;envAcc+=dt;if(envAcc<.05)return;var dd=envAcc;envAcc=0;var t=ac.currentTime,i;amb.t+=dd;amb.lvl+=(1-amb.lvl)*Math.min(1,.5*dd);
var inside=1-outF,dop=door?1:0,dr=Math.hypot(px-4.1,pz+1.9),dp=dop*Math.max(0,1-dr/4.5),oc0=inside*(.9-.6*dp-.1*dop);amb.ocS+=(oc0-amb.ocS)*Math.min(1,4*dd);var oc=amb.ocS,lv=amb.lvl,wp=inside*Math.max(0,1-Math.abs(pz+3.85)/3.2)*(Math.abs(px)<2.8?1:.35);
function ocV(Ly,o,m){setOcc(Ly,150+19850*Math.pow(1-o,3),(1-.5*o)*m*lv)}
/* street beds: lows carry far, uppers (tyre hiss) only when close; walls/window/door filter them */
amb.st.forEach(function(S,k){var nx,nz,d;if(0===k){nx=Math.max(-52,Math.min(52,px));nz=-14}else{nx=15;nz=Math.max(-52,Math.min(52,pz))}d=Math.hypot(px-nx,pz-nz);mv(S.L.v,{x:nx,y:1.2,z:nz});
var q=1+d/5,fl=1+.22*Math.sin(.31*amb.t+2.1*k)+.12*Math.sin(.77*amb.t+k);
S.lo.gain.setTargetAtTime(0,t,.15);S.md.gain.setTargetAtTime(0,t,.15);S.hi.gain.setTargetAtTime(0,t,.15);S.hl.frequency.setTargetAtTime(12e3/q,t,.2);
ocV(S.L,0===k?oc*(1-.4*wp):oc,1)});
amb.cr.forEach(function(Ly){ocV(Ly,oc,1)});amb.wd.forEach(function(Ly){ocV(Ly,.85*oc,1)});amb.fb.forEach(function(Ly){ocV(Ly,.95*oc,.9)});
amb.rg.gain.setTargetAtTime(0,t,.3);
/* nearest traffic cars get their own moving, Doppler-shifted voices */
if(!amb.sl&&(carsA&&carsA.length||carsB&&carsB.length))amb.sl=[mkSlot(),mkSlot(),mkSlot()];
if(amb.sl){var arrs=[carsA,carsB],cand=[],ai,ci,c;for(ai=0;ai<2;ai++){var ar=arrs[ai];if(ar)for(ci=0;ci<ar.length;ci++){c=ar[ci];if(c.visible){var cx=c.position.x-px,cz=c.position.z-pz,d2=cx*cx+cz*cz;d2<2304&&cand.push([d2,c])}}}
cand.sort(function(a,b){return a[0]-b[0]});var top=cand.slice(0,4).map(function(e){return e[1]}),taken=[];
amb.sl.forEach(function(S){if(S.car){if(S.rel&&t>S.rel){S.car=null;S.rel=0}else if(!S.rel&&top.indexOf(S.car)<0){S.rel=t+.25;S.tg=0}else S.rel||taken.push(S.car)}});
amb.sl.forEach(function(S){if(!S.car){var c2=null,k;for(k=0;k<top.length;k++)if(taken.indexOf(top[k])<0){c2=top[k];break}if(c2){S.car=c2;S.pv=null;S.rel=0;S.tg=1;taken.push(c2)}}});
amb.sl.forEach(function(S){var c=S.car;if(!c){S.fd.gain.setTargetAtTime(0,t,.08);return}
var p=c.position,dx=px-p.x,dz=pz-p.z,dist=Math.hypot(dx,dz)||1,sp=0,vr=0;
if(S.pv){var vx=(p.x-S.pv.x)/dd,vz=(p.z-S.pv.z)/dd;if(Math.abs(vx)<14&&Math.abs(vz)<14){sp=Math.hypot(vx,vz);vr=(vx*dx+vz*dz)/dist}}else S.pv={x:0,z:0};S.pv.x=p.x;S.pv.z=p.z;
mv(S.L.v,{x:p.x,y:-1,z:p.z});var f=343/(343-Math.max(-25,Math.min(25,1.6*vr)));
S.eo.frequency.setTargetAtTime((40+7*sp)*f,t,.08);S.tb.frequency.setTargetAtTime((1300+90*sp)*f,t,.08);S.ge.gain.setTargetAtTime(.05+.016*sp,t,.1);S.gt.gain.setTargetAtTime(.16*Math.pow(Math.min(1,sp/8),1.4),t,.1);
S.fd.gain.setTargetAtTime(S.tg*Math.max(0,Math.min(1,(48-dist)/12)),t,.08);ocV(S.L,oc,1)})}
if(mc)for(i=0;i<voices.length;i++)voices[i].long&&setV(voices[i])},
step:function(k,p,v){v=v||1;if("rug"===k){nz({f:160,q:.9,g:.16*v,d:.1,p:p});tn({f:60,f2:40,g:.14*v,d:.09,p:p})}else if("tile"===k){nz({f:900,q:1.5,g:.22*v,d:.07,p:p});nz({f:3200,q:3,g:.05*v,d:.03,p:p})}else{nz({f:200+80*Math.random(),q:1.1,g:.3*v,d:.1,p:p});tn({f:75,f2:45,g:.26*v,d:.09,p:p});nz({f:2600,q:3,g:.05*v,d:.025,p:p});Math.random()<.16&&tn({ty:"sawtooth",f:130,f2:160,g:.02,d:.2,lp:500,p:p})}},rustle:function(p,n,v){for(var i=0;i<(n||5);i++)nz({ty:"highpass",f:1800+1200*Math.random(),q:.7,g:.07*(v||1),d:.09+.08*Math.random(),t:.1*i+.05*Math.random(),p:p})},creak:function(p){tn({ty:"sawtooth",f:95,f2:130,g:.05,d:.45,lp:420,p:p});tn({ty:"sawtooth",f:140,f2:105,g:.03,d:.35,t:.3,lp:380,p:p})},click:function(p){tn({ty:"square",f:2100,f2:1300,g:.06,d:.02,p:p});nz({f:3400,q:2,g:.08,d:.02,p:p})},thud:function(p,v){v=v||1;tn({f:110,f2:42,g:.4*v,d:.18,p:p});nz({f:300,q:1,g:.15*v,d:.07,p:p})},door:function(p,open){tn({ty:"sawtooth",f:open?150:210,f2:open?230:140,g:.045,
d:.9,lp:700,p:p});tn({ty:"sawtooth",f:open?190:260,f2:open?150:180,g:.025,d:.8,t:.12,lp:600,p:p});nz({f:500,q:.6,g:.05,d:.7,p:p});A.thud(p,.45)},chime:function(){tn({f:988,g:.09,d:.9,a:.01});tn({f:1480,g:.06,d:1.1,t:.12,a:.01});tn({f:1976,g:.04,d:1.2,t:.26,a:.01})},breath:function(){nz({ty:"lowpass",f:500,f2:900,q:.5,g:.07,d:1.4});nz({ty:"lowpass",f:800,f2:400,q:.5,g:.06,d:1.6,t:1.7})},lamp:function(p,on){tn({ty:"square",f:on?2600:1800,f2:on?1900:1200,g:.05,d:.025,p:p});nz({f:on?4200:3000,q:2,g:.07,d:.03,p:p});tn({f:on?140:110,f2:60,g:.08,d:.06,t:.01,p:p})},tv:function(p,on){if(on){tn({f:15600,g:.012,d:.5,a:.02,p:p});tn({ty:"triangle",f:220,f2:440,g:.05,d:.22,p:p});nz({ty:"highpass",f:5000,q:.7,g:.035,d:.25,p:p})}else{tn({ty:"triangle",f:440,f2:90,g:.05,d:.28,p:p});nz({ty:"lowpass",f:2500,f2:300,q:.7,g:.04,d:.2,p:p})}},boot:function(p){A.click(p);[523.25,659.25,783.99,1046.5].forEach(function(f,i){tn({f:f,g:.05,d:1.1,t:.5+.11*i,a:.02,p:p})})},shut:function(p){A.click(p);[880,659.25,523.25].forEach(function(f,i){tn({f:f,g:.045,d:.6,t:.05+.12*i,a:.02,p:p})})},notif:function(){tn({ty:"triangle",f:1318.5,g:.08,d:.35,a:.005});tn({ty:"triangle",f:1760,g:.07,d:.5,t:.13,a:.005})},drawer:function(p,open){nz({ty:"bandpass",f:open?380:650,f2:open?900:320,q:.9,g:.09,d:.38,p:p});tn({f:open?180:120,f2:60,g:.12,d:.08,t:.36,p:p})},sip:function(){nz({ty:"lowpass",f:900,f2:500,q:.6,g:.06,d:.35});nz({ty:"bandpass",f:600,f2:1100,q:3,g:.05,d:.25,t:.35});tn({f:190,f2:110,g:.07,d:.09,t:.8});tn({f:180,f2:100,g:.06,d:.09,t:1.25})},sit:function(p){A.thud(p,.3);nz({ty:"lowpass",f:700,f2:250,q:.5,g:.06,d:.45,p:p})}};return A}();
