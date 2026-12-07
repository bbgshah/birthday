(function(){var h=`
struct U{res:vec2f,peak:f32,tm:f32,knee:f32,pt:f32};
@group(0)@binding(0) var<uniform> u:U;
@group(0)@binding(1) var smp:sampler;
@group(0)@binding(2) var tex:texture_2d<f32>;
@vertex fn vs(@builtin(vertex_index) i:u32)->@builtin(position) vec4f{
 var p=array<vec2f,3>(vec2f(-1,-1),vec2f(3,-1),vec2f(-1,3));return vec4f(p[i],0,1);}
fn lin(c:vec3f)->vec3f{return select(pow((c+0.055)/1.055,vec3f(2.4)),c/12.92,c<=vec3f(0.04045));}
fn enc(c:vec3f)->vec3f{let a=abs(c);return sign(c)*select(1.055*pow(a,vec3f(1.0/2.4))-0.055,a*12.92,a<=vec3f(0.0031308));}
fn lm(c:vec3f)->f32{return dot(c,vec3f(0.2126,0.7152,0.0722));}
@fragment fn fs(@builtin(position) fp:vec4f)->@location(0) vec4f{
 let s=textureSampleLevel(tex,smp,fp.xy/u.res,0.0);
 var c=lin(s.rgb);
 let nz=(fract(sin(dot(fp.xy,vec2f(12.9898,78.233)))*43758.5453)-0.5)/255.0;
  let e=dot(s.rgb+vec3f(nz),vec3f(0.2126,0.7152,0.0722));
 let hl=smoothstep(u.knee,1.0,e);
 let red=clamp((s.r-max(s.g,s.b))*1.8,0.0,1.0);
 var boost=hl*hl+red*0.5;
 var pk=u.peak;
 var dim=1.0;
 if(u.pt>0.5){
 var m=0.0;
 for(var i=0;i<8;i=i+1){
 let a=f32(i)*0.785398;
 let o=vec2f(cos(a),sin(a))*vec2f(u.res.y/u.res.x,1.0);
 let q=fp.xy/u.res;
 m=m+lm(textureSampleLevel(tex,smp,q+o*0.05,0.0).rgb)+lm(textureSampleLevel(tex,smp,q+o*0.15,0.0).rgb);
 }
 m=m/16.0;
 let wide=smoothstep(0.4,0.8,m);
 boost=boost*(1.0-0.68*wide);
 pk=min(pk,2.8);
 dim=1.0-0.2*wide;
 }
 c=c*(1.0+(pk-1.0)*boost)*dim;
 let mx=max(c.r,max(c.g,c.b));
 if(u.tm>0.5){if(mx>0.8){let nm=0.8+0.2*(1.0-exp(-(mx-0.8)*4.0));c=c*(nm/mx);}}
 else if(u.peak<=1.0){if(mx>1.0){c=c/mx;}}
 return vec4f(enc(c),1.0);}`,c=window.KittyBridge={settings:{mode:0,audio:"stereo",display:"sdr",extOK:null},peak:function(e){return[1,2.4,3.4][e??c.settings.mode]||1},sync:function(e){e=e||{};var n=c.settings;typeof e.mode=="number"&&(n.mode=e.mode),e.st&&(n.audio=e.st.a&&e.st.a.k||"stereo",n.display=e.st.d&&e.st.d.k||"sdr"),e.extOK!==void 0&&(n.extOK=e.extOK);try{sessionStorage.setItem("kitty-bridge",JSON.stringify(n))}catch{}return n},restore:function(){try{Object.assign(c.settings,JSON.parse(sessionStorage.getItem("kitty-bridge")||"{}"))}catch{}},presenter:async function(e,n,m){try{let l=function(){var t=p>0?1:0;if(b!==t){var i={device:r,format:"rgba16float",alphaMode:"opaque"},f=!0;try{u.configure(Object.assign({},i,{colorSpace:"display-p3",toneMapping:{mode:t?"extended":"standard"}}))}catch{f=!1;try{u.configure(Object.assign({},i,{colorSpace:"display-p3"}))}catch{u.configure(i)}}if(b=t,t){var s=u.getConfiguration?u.getConfiguration():null;o.ext=s?!(!s.toneMapping||s.toneMapping.mode!=="extended")&&f:null}}};if(!navigator.gpu)throw 0;var v=await navigator.gpu.requestAdapter();if(!v)throw 0;var r=await v.requestDevice(),g=r.createShaderModule({code:h}),w=await g.getCompilationInfo();if(w.messages.some(function(t){return t.type==="error"}))throw 0;var u=n.getContext("webgpu");if(!u)throw 0;var d=r.createRenderPipeline({layout:"auto",vertex:{module:g,entryPoint:"vs"},fragment:{module:g,entryPoint:"fs",targets:[{format:"rgba16float"}]},primitive:{topology:"triangle-list"}}),k=r.createSampler({magFilter:"linear",minFilter:"linear"}),x=r.createBuffer({size:32,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),a=null,y=null,b=-1,p=0|m,o={ok:!0,ext:null,knee:.95};return r.lost.then(function(){o.ok=!1}),o.setMode=function(t){p=0|t,l()},o.draw=function(){var t=e.width,i=e.height;if(t&&i&&o.ok){l(),(!a||a.width!==t||a.height!==i)&&(a&&a.destroy(),n.width=t,n.height=i,a=r.createTexture({size:[t,i],format:"rgba8unorm",usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST|GPUTextureUsage.RENDER_ATTACHMENT}),y=r.createBindGroup({layout:d.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:x}},{binding:1,resource:k},{binding:2,resource:a.createView()}]})),r.queue.copyExternalImageToTexture({source:e},{texture:a},[t,i]),r.queue.writeBuffer(x,0,new Float32Array([t,i,c.peak(p),o.ext===!1?1:0,o.knee,c.settings.pt?1:0,0,0]));var f=r.createCommandEncoder(),s=f.beginRenderPass({colorAttachments:[{view:u.getCurrentTexture().createView(),clearValue:{r:0,g:0,b:0,a:1},loadOp:"clear",storeOp:"store"}]});s.setPipeline(d),s.setBindGroup(0,y),s.draw(3),s.end(),r.queue.submit([f.finish()])}},l(),o}catch{return null}}};c.restore()})();
