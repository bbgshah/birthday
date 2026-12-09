// @ts-nocheck
import './tvos.css';

document.body.insertAdjacentHTML('afterbegin', `<canvas id="wp"></canvas><div id="shade"></div>
<div id="home">
 <div id="hint"><svg viewBox="0 0 34 14" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l14-8 14 8"/></svg>Swipe up for fullscreen</div>
 <div id="clk"></div>
 <div id="dock"><div id="pan"></div></div>
</div>
<div id="big"><div id="bt"></div><div id="bd"></div><div id="bnp"></div></div><div id="bh">Swipe down to go back</div>
<div id="app"></div>
<button id="x" aria-label="Close"><svg viewBox="0 0 20 20" fill="none"><path d="M3 3l14 14M17 3L3 17"/></svg></button>
<div style="position:fixed;left:-400px;top:0;width:200px;height:200px"><div id="ytp"></div></div>`);

const $=s=>document.querySelector(s),esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const on=(el,sel,fn)=>el.addEventListener('click',e=>{const t=e.target.closest(sel);t&&fn(t,e)});
/* ---------- wallpaper ---------- */
const PAL=[['Aurora','#05121f','#25f4a8','#7b5cff','#00b4ff'],['Dusk','#1a0b2e','#ff7a45','#ffcf6e','#6a3df0'],['Ocean','#021b2c','#0ab0cf','#3ee6b8','#2b4fd8'],['Ember','#14060a','#ff3d5a','#ff9a3d','#7a1fa2']];
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
let wpi=0;try{wpi=+localStorage.tvwp||0}catch(e){}
let tc=PAL[wpi].slice(1).map(rgb),cc=tc.map(c=>c.slice());
const setWp=n=>{wpi=n;try{localStorage.tvwp=n}catch(e){}tc=PAL[n].slice(1).map(rgb)};
const cv=$('#wp'),cx=cv.getContext('2d');let W,H;
const rs=()=>{W=cv.width=Math.ceil(innerWidth/5);H=cv.height=Math.ceil(innerHeight/5)};rs();addEventListener('resize',rs);
(function f(t){cc.forEach((c,i)=>c.forEach((v,j)=>c[j]+=(tc[i][j]-v)*.04));
 cx.globalCompositeOperation='source-over';cx.fillStyle=`rgb(${cc[0].map(Math.round)})`;cx.fillRect(0,0,W,H);cx.globalCompositeOperation='lighter';
 for(let k=0;k<5;k++){const c=cc[1+k%3].map(Math.round),x=W*(.5+.42*Math.sin(t*.00021*(k+1)+k*2)),y=H*(.5+.42*Math.cos(t*.00017*(k+2)+k)),r=Math.max(W,H)*(.42+.1*Math.sin(t*.0004+k)),g=cx.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,`rgba(${c},.55)`);g.addColorStop(1,`rgba(${c},0)`);cx.fillStyle=g;cx.fillRect(0,0,W,H)}
 requestAnimationFrame(f)})(0);
/* ---------- data helpers ---------- */
const tmo=(p,ms)=>new Promise((ok,no)=>{const t=setTimeout(()=>no(Error('timeout')),ms);p.then(v=>{clearTimeout(t);ok(v)},e=>{clearTimeout(t);no(e)})});
const anyOk=ps=>new Promise((ok,no)=>{let left=ps.length,fin=0;if(!left)return no();ps.forEach(p=>p.then(v=>{if(!fin)if(v&&v.length){fin=1;ok(v)}else--left||no()},()=>{fin||--left||no()}))});
const jget=u=>fetch(u).then(r=>{if(!r.ok)throw Error('http');return r.json()});
const P=["https://pipedapi.kavin.rocks","https://pipedapi.adminforge.de","https://api.piped.private.coffee"],I=["https://inv.nadeko.net","https://yewtu.be"];
const S=(q,m)=>anyOk([...P.map(b=>tmo(jget(b+"/search?filter="+(m=='m'?'music_songs':'videos')+"&q="+encodeURIComponent(q)),6500).then(j=>(j.items||[]).map(x=>{const v=/[?&]v=([\w-]{11})/.exec(x.url||'');return v&&{id:v[1],title:x.title,by:x.uploaderName,d:x.duration,s:x.isShort}}).filter(Boolean))),
 ...I.map(b=>tmo(jget(b+"/api/v1/search?type=video&q="+encodeURIComponent(q)),6500).then(a=>a.filter(x=>x.videoId).map(x=>({id:x.videoId,title:x.title,by:x.author,d:x.lengthSeconds}))))]).catch(()=>[]);
const ytId=v=>{v=(v||'').trim();if(/^[\w-]{11}$/.test(v))return v;const m=v.match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/|\/v\/)([\w-]{11})/);return m?m[1]:null};
const art=id=>`https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
const IC={prev:'<svg viewBox="0 0 24 24"><path d="M6 6h2v12H6zM20 6v12L9.5 12z"/></svg>',next:'<svg viewBox="0 0 24 24"><path d="M16 6h2v12h-2zM4 6v12l10.5-6z"/></svg>',play:'<svg viewBox="0 0 24 24"><path d="M7 5v14l12-7z"/></svg>',pause:'<svg viewBox="0 0 24 24"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>',up:'<svg viewBox="0 0 24 24" style="rotate:90deg"><path d="M7 5v14l12-7z"/></svg>',dn:'<svg viewBox="0 0 24 24" style="rotate:-90deg"><path d="M7 5v14l12-7z"/></svg>'};
const item=(x,i)=>`<div class="li" data-i="${i}"><img loading="lazy" src="${art(x.id)}"><div><div>${esc(x.title)}</div><small>${esc(x.by)}</small></div></div>`;
const card=(x,i)=>`<div class="card" data-i="${i}"><img loading="lazy" src="${art(x.id)}"><p>${esc(x.title)}<small>${esc(x.by)}</small></p></div>`;
/* ---------- music engine (YouTube IFrame, ported from room.ts) ---------- */
let yp,ypR,ypQ;
const ytAPI=()=>new Promise((ok,no)=>{if(window.YT&&YT.Player)return ok();window.onYouTubeIframeAPIReady=ok;const s=document.createElement('script');s.src='https://www.youtube.com/iframe_api';s.onerror=no;document.head.appendChild(s)});
async function load(id){ypQ=id;if(yp&&ypR)return yp.loadVideoById(id);if(yp)return;await ytAPI();yp=new YT.Player('ytp',{width:200,height:200,playerVars:{playsinline:1,controls:0},events:{onReady(){ypR=1;yp.loadVideoById(ypQ)},onStateChange(e){e.data===0&&mNext();setTimeout(mUI,60)}}})}
const M={q:[],i:-1,res:[]};
const playing=()=>yp&&ypR&&yp.getPlayerState&&yp.getPlayerState()==1;
function mPlay(i,l){if(l)M.q=l;M.i=i;load(M.q[i].id);mUI()}
function mNext(d=1){M.q.length&&mPlay((M.i+d+M.q.length)%M.q.length)}
function mUI(){const it=M.q[M.i],g=id=>document.getElementById(id),p=playing();
 if(g('mt')&&it){g('ma').src=art(it.id).replace('mq','hq');g('mt').textContent=it.title;g('mb').textContent=it.by;g('mpp').innerHTML=p?IC.pause:IC.play;g('mnp').classList.toggle('pl',p);document.querySelectorAll('.li').forEach(e=>e.classList.toggle('on',+e.dataset.i==M.i))}
 $('#bnp').textContent=it?'♪ '+it.title+' — '+it.by:''}
/* ---------- apps ---------- */
const rad=new Audio();let rcur='';
const WX={0:'☀️',1:'🌤️',2:'⛅',3:'☁️',45:'🌫️',48:'🌫️',51:'🌦️',53:'🌦️',55:'🌦️',61:'🌧️',63:'🌧️',65:'🌧️',71:'🌨️',73:'❄️',75:'❄️',80:'🌧️',81:'🌧️',82:'⛈️',95:'⛈️',96:'⛈️',99:'⛈️'};
const A=[
{n:'Music',bg:'linear-gradient(135deg,#ff6b81,#ff2d6f)',ic:'<svg viewBox="0 0 24 24"><path d="M19 3v12.5a3.5 3.5 0 1 1-2-3.16V6.3L10 7.7v10.8a3.5 3.5 0 1 1-2-3.16V5z"/></svg>',
 run(b){b.innerHTML=`<div class="bar"><input class="q" placeholder="Search songs, artists"><button class="bt">Search</button></div><div class="mus"><div class="np" id="mnp"><img id="ma" src="data:image/gif;base64,R0lGODlhAQABAAAAACw="><h2 id="mt">Search to start listening</h2><p id="mb"></p><div class="ctl"><button class="bt" data-c="prev">${IC.prev}</button><button class="bt" data-c="pp" id="mpp">${IC.play}</button><button class="bt" data-c="next">${IC.next}</button></div></div><div class="list"></div></div>`;
  const q=b.querySelector('input'),L=b.querySelector('.list');
  const go=async v=>{L.innerHTML='<p class="msg">Searching…</p>';const id=ytId(v);if(id){M.res=[{id,title:'Song',by:''}]}else M.res=await S(v,'m');L.innerHTML=M.res.length?M.res.map(item).join(''):'<p class="msg">No results. Try another title.</p>';mUI()};
  q.onkeydown=e=>e.key=='Enter'&&q.value.trim()&&go(q.value);b.querySelector('.bt').onclick=()=>q.value.trim()&&go(q.value);
  on(L,'.li',t=>mPlay(+t.dataset.i,M.res));
  on(b,'[data-c]',t=>{const c=t.dataset.c;c=='next'?mNext():c=='prev'?mNext(-1):yp&&ypR&&(playing()?yp.pauseVideo():yp.playVideo())});
  M.res.length?(L.innerHTML=M.res.map(item).join(''),mUI()):go('top hits')}},
{n:'YouTube',bg:'#fff',ic:'<svg viewBox="0 0 24 24" style="width:30%"><rect x="1" y="5" width="22" height="14" rx="4" fill="#f00"/><path d="M10 9v6l5-3z" fill="#fff"/></svg>',
 run(b){b.innerHTML=`<div class="bar"><input class="q" placeholder="Search YouTube or paste a link"><button class="bt">Search</button></div><div class="grid"></div>`;
  const q=b.querySelector('input'),G=b.querySelector('.grid');let R=[];
  const watch=id=>{const d=document.createElement('div');d.className='pl';d.innerHTML=`<button class="bt" data-back>‹ Back</button><iframe allowfullscreen allow="autoplay;encrypted-media;picture-in-picture;fullscreen" src="https://www.youtube.com/embed/${id}?autoplay=1&rel=0&playsinline=1"></iframe>`;d.onclick=e=>e.target.dataset.back!=null&&d.remove();b.appendChild(d)};
  const go=async v=>{const id=ytId(v);if(id)return watch(id);G.innerHTML='<p class="msg">Searching…</p>';R=await S(v);G.innerHTML=R.length?R.map(card).join(''):'<p class="msg">No results.</p>'};
  q.onkeydown=e=>e.key=='Enter'&&q.value.trim()&&go(q.value);b.querySelector('.bt').onclick=()=>q.value.trim()&&go(q.value);
  on(G,'.card',t=>watch(R[+t.dataset.i].id));go('trending today')}},
{n:'Shorts',bg:'linear-gradient(135deg,#ff4e50,#c4002b)',ic:'<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" style="fill:none"><rect x="6" y="2" width="12" height="20" rx="4"/><path d="M10.5 9v6l4.5-3z" fill="#fff"/></svg>',
 run(b){const T=['Trending','Funny','Music','Gaming','Cats','Science','Sports','Cooking'];
  b.innerHTML=`<div class="chips">${T.map((t,i)=>`<button class="bt${i?'':' on'}" data-t="${t}">${t}</button>`).join('')}</div><div class="feed" id="feed"></div><div class="nav"><button class="bt" data-s="-1">${IC.up}</button><button class="bt" data-s="1">${IC.dn}</button></div>`;
  const F=b.querySelector('#feed');let io,paused=0;
  const cmd=(fr,f)=>fr&&fr.contentWindow.postMessage(JSON.stringify({event:'command',func:f,args:[]}),'*');
  const act=s=>{F.querySelectorAll('iframe').forEach(i=>i.remove());paused=0;const f=s.querySelector('.fr'),id=s.dataset.id;f.insertAdjacentHTML('afterbegin',`<iframe allow="autoplay;encrypted-media" src="https://www.youtube.com/embed/${id}?autoplay=1&controls=0&loop=1&playlist=${id}&playsinline=1&rel=0&modestbranding=1&enablejsapi=1"></iframe>`)};
  const go=async t=>{F.innerHTML='<p class="msg">Loading shorts…</p>';let r=await S((t=='Trending'?'':t+' ')+'#shorts');const sh=r.filter(x=>x.s||(x.d>0&&x.d<=61));r=sh.length?sh:r;
   if(!r.length){F.innerHTML='<p class="msg">Couldn’t load shorts right now. Try another topic.</p>';return}
   F.innerHTML=r.map(x=>`<section class="sh" data-id="${x.id}"><div class="fr" style="background-image:url(${art(x.id)})"><div class="sw"></div><div class="cap">${esc(x.title)}<br><small style="opacity:.7">${esc(x.by)}</small></div></div></section>`).join('');
   io&&io.disconnect();io=new IntersectionObserver(es=>es.forEach(e=>e.isIntersecting&&act(e.target)),{root:F,threshold:.7});F.querySelectorAll('.sh').forEach(s=>io.observe(s))};
  on(b,'[data-t]',t=>{b.querySelectorAll('[data-t]').forEach(x=>x.classList.toggle('on',x==t));go(t.dataset.t)});
  on(b,'[data-s]',t=>F.scrollBy({top:+t.dataset.s*F.clientHeight,behavior:'smooth'}));
  on(F,'.sw',t=>{const fr=t.parentNode.querySelector('iframe');paused=!paused;cmd(fr,paused?'pauseVideo':'playVideo')});
  b.onkeydown=null;A[2].key=d=>F.scrollBy({top:d*F.clientHeight,behavior:'smooth'});go('Trending')}},
{n:'Radio',bg:'linear-gradient(135deg,#7f5af0,#3b2bb5)',ic:'<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" style="fill:none"><circle cx="12" cy="12" r="2.2" fill="#fff"/><path d="M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4M4.9 4.9a10 10 0 0 0 0 14.2M19.1 4.9a10 10 0 0 1 0 14.2"/></svg>',
 run(b){b.innerHTML=`<div class="bar"><input class="q" placeholder="Search stations (jazz, lofi, news…)"><button class="bt">Search</button><button class="bt" data-stop>Stop</button></div><div class="grid"></div>`;
  const q=b.querySelector('input'),G=b.querySelector('.grid');let R=[];
  const go=async v=>{G.innerHTML='<p class="msg">Tuning…</p>';try{R=(await jget('https://de1.api.radio-browser.info/json/stations/search?limit=36&hidebroken=true&order=clickcount&reverse=true&name='+encodeURIComponent(v))).filter(s=>s.url_resolved)}catch(e){R=[]}
   G.innerHTML=R.length?R.map((s,i)=>`<div class="card" data-i="${i}" style="padding:16px"><p style="padding:0">${esc(s.name)}<small>${esc(s.country||'')} ${esc((s.tags||'').split(',').slice(0,2).join(' · '))}</small></p></div>`).join(''):'<p class="msg">No stations found.</p>'};
  q.onkeydown=e=>e.key=='Enter'&&go(q.value);b.querySelector('.bt').onclick=()=>go(q.value);
  on(b,'[data-stop]',()=>{rad.pause();$('#bnp').textContent=''});
  on(G,'.card',t=>{const s=R[+t.dataset.i];yp&&ypR&&yp.pauseVideo();rad.src=s.url_resolved;rad.play().catch(()=>{});$('#bnp').textContent='📻 '+s.name});go('lofi')}},
{n:'Netflix',bg:'#fff',ic:'<b style="color:#e50914;letter-spacing:.02em">NETFLIX</b>',
 run(b){b.innerHTML=`<div class="big"><b style="color:#e50914;font-size:clamp(40px,8vw,100px)">NETFLIX</b><p style="opacity:.7;max-width:420px">Netflix can’t be embedded inside another page, so it opens in its own tab.</p><button class="bt" style="background:#e50914;font-size:18px;padding:14px 30px" onclick="open('https://www.netflix.com','_blank')">Open Netflix</button></div>`}},
{n:'Weather',bg:'linear-gradient(135deg,#4facfe,#2a62d6)',ic:'<svg viewBox="0 0 24 24"><circle cx="9" cy="9" r="4.5" fill="#ffd54a"/><path d="M7 19h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 12a3.5 3.5 0 0 0 1 7z"/></svg>',
 run(b){b.innerHTML=`<div class="bar"><input class="q" placeholder="Search a city"><button class="bt">Go</button></div><div id="wx"></div>`;
  const q=b.querySelector('input'),o=b.querySelector('#wx');
  const show=async(la,lo,name)=>{o.innerHTML='<p class="msg">Loading…</p>';try{const j=await jget(`https://api.open-meteo.com/v1/forecast?latitude=${la}&longitude=${lo}&current=temperature_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto`),c=j.current,d=j.daily;
   o.innerHTML=`<div class="big" style="margin-top:2vh"><div class="e">${WX[c.weather_code]||'🌡️'}</div><h1 style="font-size:clamp(50px,9vw,120px);font-weight:600">${Math.round(c.temperature_2m)}°</h1><div style="opacity:.75;font-size:22px">${esc(name)} · wind ${Math.round(c.wind_speed_10m)} km/h</div></div><div class="dl">${d.time.map((t,i)=>`<div>${new Date(t+'T12:00').toLocaleDateString([],{weekday:'short'})}<span>${WX[d.weather_code[i]]||'🌡️'}</span>${Math.round(d.temperature_2m_max[i])}° <small style="opacity:.55">${Math.round(d.temperature_2m_min[i])}°</small></div>`).join('')}</div>`}catch(e){o.innerHTML='<p class="msg">Weather unavailable.</p>'}};
  const find=async()=>{try{const r=(await jget('https://geocoding-api.open-meteo.com/v1/search?count=1&name='+encodeURIComponent(q.value))).results[0];show(r.latitude,r.longitude,r.name+', '+(r.country||''))}catch(e){o.innerHTML='<p class="msg">City not found.</p>'}};
  q.onkeydown=e=>e.key=='Enter'&&find();b.querySelector('.bt').onclick=find;show(40.728,-73.716,'Bellerose, NY')}},
{n:'Wikipedia',bg:'linear-gradient(135deg,#f5f5f5,#cfd3da)',ic:'<b style="color:#111;font-family:Georgia,serif;font-size:calc(var(--w)*.28)">W</b>',
 run(b){b.innerHTML=`<div class="bar"><button class="bt">Another article →</button></div><div class="art" id="wk"></div>`;const o=b.querySelector('#wk');
  const go=async()=>{o.innerHTML='<p class="msg">Fetching…</p>';try{const j=await jget('https://en.wikipedia.org/api/rest_v1/page/random/summary');
   o.innerHTML=`${j.originalimage?`<img src="${esc(j.originalimage.source)}">`:''}<h2>${esc(j.title)}</h2><p>${esc(j.extract)}</p><p><a style="color:#9cf" target="_blank" href="${esc(j.content_urls.desktop.page)}">Read on Wikipedia</a></p>`}catch(e){o.innerHTML='<p class="msg">Unavailable.</p>'}};
  b.querySelector('.bt').onclick=go;go()}},
{n:'Space',bg:'linear-gradient(135deg,#1b1f4b,#0b0b1e)',ic:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5.5" fill="#8fa8ff"/><ellipse cx="12" cy="12" rx="10.5" ry="3.2" fill="none" stroke="#fff" stroke-width="1.5" transform="rotate(-20 12 12)"/></svg>',
 run(b){b.innerHTML='<div class="art" id="sp"><p class="msg">Loading NASA picture of the day…</p></div>';
  jget('https://api.nasa.gov/planetary/apod?api_key=DEMO_KEY').then(j=>{b.querySelector('#sp').innerHTML=`${j.media_type=='video'?`<iframe allowfullscreen src="${esc(j.url)}"></iframe>`:`<img src="${esc(j.url)}">`}<h2>${esc(j.title)}</h2><p>${esc(j.explanation)}</p>`}).catch(()=>b.querySelector('#sp').innerHTML='<p class="msg">NASA is busy (demo key rate limit). Try again later.</p>')}},
{n:'News',bg:'linear-gradient(135deg,#ff8a3d,#e8570f)',ic:'<b style="font-size:calc(var(--w)*.3)">Y</b>',
 run(b){b.innerHTML='<div id="nw"><p class="msg">Loading…</p></div>';const o=b.querySelector('#nw');
  jget('https://hacker-news.firebaseio.com/v0/topstories.json').then(ids=>Promise.all(ids.slice(0,24).map(i=>jget(`https://hacker-news.firebaseio.com/v0/item/${i}.json`)))).then(a=>{o.innerHTML=a.filter(x=>x&&x.title).map(x=>`<a class="li" style="color:#fff;text-decoration:none" target="_blank" href="${esc(x.url||'https://news.ycombinator.com/item?id='+x.id)}"><div style="font-size:26px;width:50px;text-align:center;opacity:.7">${x.score}</div><div>${esc(x.title)}<small>${esc(x.by)} · ${x.descendants||0} comments</small></div></a>`).join('')}).catch(()=>o.innerHTML='<p class="msg">Unavailable.</p>')}},
{n:'Settings',bg:'linear-gradient(135deg,#8e9aaf,#4a5568)',ic:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.2"/><circle cx="12" cy="12" r="7.5" fill="none" stroke="#fff" stroke-width="3.2" stroke-dasharray="3.2 2.6"/></svg>',
 run(b){b.innerHTML=`<h2 style="margin-bottom:20px">Wallpaper</h2><div class="sw2">${PAL.map((p,i)=>`<div data-w="${i}" class="${i==wpi?'on':''}" style="background:linear-gradient(135deg,${p[1]},${p[2]},${p[3]},${p[4]})">${p[0]}</div>`).join('')}</div>`;
  on(b,'[data-w]',t=>{setWp(+t.dataset.w);b.querySelectorAll('[data-w]').forEach(x=>x.classList.toggle('on',x==t))})}}
];
/* ---------- home ---------- */
const pan=$('#pan'),app=$('#app'),COLS=5;let fr=0,fc=0,cur=null,full=0,swiped=0;
const rows=[0,1].map(r=>{const d=document.createElement('div');d.className='row';pan.appendChild(d);return d});
const tiles=A.map((a,i)=>{const t=document.createElement('div');t.className='t';t.style.cssText=`background:${a.bg};--i:${i}`;t.innerHTML=a.ic+`<span class="n">${a.n}</span>`;rows[i/COLS|0].appendChild(t);
 t.onpointerenter=e=>e.pointerType=='mouse'&&cur==null&&foc(i/COLS|0,i%COLS);
 t.onpointermove=e=>{if(e.pointerType!='mouse'||cur!=null)return;const r=t.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;t.style.setProperty('--ry',(x-.5)*14+'deg');t.style.setProperty('--rx',(.5-y)*14+'deg');t.style.setProperty('--mx',x*100+'%');t.style.setProperty('--my',y*100+'%')};
 t.onpointerleave=()=>{t.style.setProperty('--rx','0deg');t.style.setProperty('--ry','0deg')};
 t.onclick=()=>!swiped&&open(i);return t});
function foc(r,c){fr=r;fc=c;tiles.forEach((t,i)=>t.classList.toggle('f',i==r*COLS+c));rows.forEach((x,i)=>x.classList.toggle('d',i!=r));
 const step=rows[1].offsetTop-rows[0].offsetTop,t=tiles[r*COLS+c],tx=rows[0].scrollWidth>innerWidth?innerWidth/2-(t.offsetLeft+t.offsetWidth/2)-0:0;
 pan.style.transform=`translate(${tx}px,${-r*step}px)`}
function setFull(v){if(cur!=null)return;full=v;document.body.classList.toggle('full',!!v)}
function open(i){if(cur!=null)return;foc(i/COLS|0,i%COLS);cur=i;const t=tiles[i],r=t.getBoundingClientRect(),a=A[i];
 app.style.cssText=`display:block;background:${a.bg};left:0;top:0;width:100vw;height:100vh`;app.className='';app.innerHTML=`<div class="ic">${a.ic}</div><div class="body"></div>`;
 document.body.classList.add('app');a.run(app.querySelector('.body'));
 app.animate([{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px',borderRadius:getComputedStyle(t).borderRadius},{left:0,top:0,width:'100vw',height:'100vh',borderRadius:'0px'}],{duration:640,easing:'cubic-bezier(.2,.85,.2,1)'});
 requestAnimationFrame(()=>app.classList.add('on'))}
function close(){if(cur==null)return;const i=cur,t=tiles[i];app.classList.remove('on');document.body.classList.remove('app');
 const go=()=>{const r=t.getBoundingClientRect(),an=app.animate([{left:0,top:0,width:'100vw',height:'100vh',borderRadius:'0px'},{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px',borderRadius:getComputedStyle(t).borderRadius}],{duration:520,easing:'cubic-bezier(.5,0,.2,1)',fill:'forwards'});
  an.onfinish=()=>{app.style.display='none';app.innerHTML='';an.cancel();cur=null}};setTimeout(go,230)}
$('#x').onclick=close;
const vert=d=>{if(cur!=null)return;if(d<0){full?0:fr>0?foc(fr-1,fc):setFull(1)}else{full?setFull(0):fr<1&&foc(fr+1,fc)}};
const horiz=d=>{if(cur!=null||full)return;foc(fr,Math.max(0,Math.min(COLS-1,fc+d)))};
addEventListener('keydown',e=>{const k=e.key,ae=document.activeElement;
 if(k=='Escape'||(k=='Backspace'&&ae.tagName!='INPUT')){cur!=null?close():full&&setFull(0);return}
 if(cur!=null){if(ae.tagName!='INPUT'&&(k=='ArrowUp'||k=='ArrowDown')&&A[cur].key){e.preventDefault();A[cur].key(k=='ArrowUp'?-1:1)}return}
 if(k=='ArrowUp'){e.preventDefault();vert(-1)}else if(k=='ArrowDown'){e.preventDefault();vert(1)}else if(k=='ArrowLeft')horiz(-1);else if(k=='ArrowRight')horiz(1);else if(k=='Enter'&&!full)open(fr*COLS+fc)});
let px,py,wl=0;
addEventListener('pointerdown',e=>{px=e.clientX;py=e.clientY;swiped=0});
addEventListener('pointerup',e=>{if(cur!=null||px==null)return;const dx=e.clientX-px,dy=e.clientY-py;px=null;
 if(Math.abs(dy)>60&&Math.abs(dy)>Math.abs(dx)){swiped=1;vert(dy<0?-1:1)}else if(Math.abs(dx)>60&&e.pointerType!='mouse'){swiped=1;horiz(dx<0?1:-1)}
 setTimeout(()=>swiped=0,250)});
addEventListener('wheel',e=>{if(cur!=null||Date.now()-wl<700||Math.abs(e.deltaY)<20)return;wl=Date.now();vert(e.deltaY)},{passive:true});
$('#hint').onclick=()=>setFull(1);$('#bh').onclick=()=>setFull(0);$('#big').style.pointerEvents='none';
addEventListener('resize',()=>foc(fr,fc));
function tick(){const d=new Date();$('#clk').textContent=$('#bt').textContent=d.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});$('#bd').textContent=d.toLocaleDateString([],{weekday:'long',month:'long',day:'numeric'})}
tick();setInterval(tick,1000);foc(0,0);
