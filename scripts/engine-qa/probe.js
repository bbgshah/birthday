// Test realm only. Never imported by a game entry.
(() => {
  if (location.hostname !== '127.0.0.1') return;
  let seed = 0x6ba7f201;
  Math.random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const timeouts=new Set(), repeats=new Set();
  for(const [name,pool] of [['Timeout',timeouts],['Interval',repeats]]){
    const schedule=window['set'+name], cancel=window['clear'+name];
    window['set'+name]=(fn,...args)=>{
      if(typeof fn!=='function')return schedule(fn,...args);
      const id=schedule(function(...rest){timeouts.delete(id);return fn.apply(this,rest)},...args);
      pool.add(id);
      return id;
    };
    window['clear'+name]=id=>{timeouts.delete(id);repeats.delete(id);cancel(id)};
  }
  const gl = WebGL2RenderingContext.prototype;
  const live = {buffers:0, textures:0, programs:0, bufferBytes:0, uploadedBytes:0, compiles:0};
  let firstDraw = null, last = 0, lastSerial = 0, renderer = '';
  const intervals = [], draws = [], tasks = [], heap = [], drawFns = [];
  const sizes = new WeakMap(), bindings = new WeakMap();
  const push = (array, value) => { if (array.length < 8192) array.push(value); };
  function wrap(name, callback) {
    const fn = gl[name];
    gl[name] = function(...args) {
      const result = fn.apply(this,args);
      callback(this,result,...args);
      return result;
    };
  }
  for(const key of ['Buffer','Texture','Program']){
    const seen = new WeakSet();
    const label = key.toLowerCase()+'s';
    wrap('create'+key, (_, object) => {
      if (object) { seen.add(object); live[label]++; }
    });
    wrap('delete'+key, (_,__,object) => {
      if (seen.delete(object)) {
        live[label]--;
        if(key==='Buffer') live.bufferBytes -= sizes.get(object) || 0;
      }
    });
  }
  wrap('bindBuffer',(ctx,_,target,b) => {
    if (!bindings.has(ctx)) bindings.set(ctx,new Map());
    bindings.get(ctx).set(target,b);
  });
  wrap('bufferData',(ctx,_,target,data) => {
    const b = bindings.get(ctx)?.get(target);
    if (!b) return;
    const n = typeof data==='number' ? data : data?.byteLength||0;
    live.bufferBytes += n-(sizes.get(b)||0);
    live.uploadedBytes += n;
    sizes.set(b,n);
  });
  wrap('compileShader',()=>live.compiles++);
  for(const name of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
    const original=gl[name];
    gl[name]=function(...args){
      const result=original.apply(this,args);
      if(this.canvas?.id==='city-canvas'||this.canvas?.id==='gl'){
        firstDraw=performance.now();
        const ext=this.getExtension('WEBGL_debug_renderer_info');
        renderer=ext ? this.getParameter(ext.UNMASKED_RENDERER_WEBGL) : this.getParameter(this.RENDERER);
        for(const [key,fn] of drawFns) gl[key]=fn;
      }
      return result;
    };
    drawFns.push([name,original]);
  }
  new PerformanceObserver(list=>{
    for(const e of list.getEntries())push(tasks,Math.round(e.duration));
  }).observe({type:'longtask'});
  performance.setResourceTimingBufferSize(3000);
  function frame(t){
    if(last)push(intervals,Math.round(t-last));
    last=t;
    const serial=window.NYC?.stats().drawSerial;
    if(serial && serial!==lastSerial){push(draws,Math.round(t));lastSerial=serial}
    if(performance.memory && intervals.length%10===0)push(heap,performance.memory.usedJSHeapSize);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  const distribution=a=>{
    const v=[...a].sort((x,y)=>x-y);
    return {n:v.length,p50:v[Math.floor(v.length*.5)]??null,p95:v[Math.floor(v.length*.95)]??null,max:v.at(-1)??null};
  };
  window.measureGame = () => {
    const all=performance.getEntriesByType('resource');
    const map=all.filter(e=>e.name.includes('/nyc-data/row-'));
    return {now:Math.round(performance.now()),firstDraw,renderer,timers:timeouts.size,intervals:repeats.size,live:{...live},frames:distribution(intervals),
      submissionIntervals:distribution(draws.slice(1).map((v,i)=>v-draws[i])),longTasks:distribution(tasks),
      heap:distribution(heap),heapNow:performance.memory?.usedJSHeapSize,
      resourceBytes:all.reduce((a,b)=>a+b.encodedBodySize,0),requests:all.length,
      rowBytes:map.reduce((a,b)=>a+b.encodedBodySize,0),rows:map.length,uniquePacks:new Set(map.map(e=>e.name)).size,
      city:window.NYC?.stats(),room:window.Room?.camera?.position?.toArray()};
  };
})();
