// @ts-nocheck
// Migrated from the original standalone experience; type coverage can be added incrementally.
!function(){var WGSL=`
@group(0) @binding(0) var smp: sampler;
@group(0) @binding(1) var tex: texture_2d<f32>;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  let points = array<vec2f, 3>(vec2f(-1., -1.), vec2f(3., -1.), vec2f(-1., 3.));
  return vec4f(points[i], 0., 1.);
}
@fragment fn fs(@builtin(position) fp: vec4f) -> @location(0) vec4f {
  let uv = fp.xy / vec2f(textureDimensions(tex, 0));
  return vec4f(textureSampleLevel(tex, smp, uv, 0.).rgb, 1.);
}`;var B=window.KittyBridge={settings:{mode:0,audio:"stereo",display:"sdr",extOK:null},peak:function(m){return[1,2.4,3.4][null==m?B.settings.mode:m]||1},sync:function(o){o=o||{};var S=B.settings;"number"==typeof o.mode&&(S.mode=o.mode);if(o.st){S.audio=o.st.a&&o.st.a.k||"stereo";S.display=o.st.d&&o.st.d.k||"sdr"}void 0!==o.extOK&&(S.extOK=o.extOK);try{sessionStorage.setItem("kitty-bridge",JSON.stringify(S))}catch(e){}return S},restore:function(){try{Object.assign(B.settings,JSON.parse(sessionStorage.getItem("kitty-bridge")||"{}"))}catch(e){}},presenter:async function(src,out,mode){var dev;try{if(!navigator.gpu)throw 0;var ad=await navigator.gpu.requestAdapter();if(!ad)throw 0;dev=await ad.requestDevice();var mod=dev.createShaderModule({code:WGSL});var info=await mod.getCompilationInfo();if(info.messages.some(function(m){return"error"===m.type}))throw 0;var ctx=out.getContext("webgpu");if(!ctx)throw 0;var pipe=dev.createRenderPipeline({layout:"auto",vertex:{module:mod,entryPoint:"vs"},fragment:{module:mod,entryPoint:"fs",targets:[{format:"rgba16float"}]},primitive:{topology:"triangle-list"}});var smp=dev.createSampler({magFilter:"linear",minFilter:"linear"});var tex=null,bg=null,cfg=-1,m=0|mode;var P={ok:!0,ext:null,dispose:function(){
  P.ok=false;if(tex){tex.destroy();tex=null}ctx.unconfigure();dev.destroy();
}};
dev.lost.then(function(){P.ok=false});
dev.addEventListener("uncapturederror",function(){P.ok=false});function conf(){var x=m>0?1:0;if(cfg!==x){var base={device:dev,format:"rgba16float",alphaMode:"opaque"},hdrOK=!0;try{ctx.configure(Object.assign({},base,{colorSpace:"display-p3",toneMapping:{mode:x?"extended":"standard"}}))}catch(e1){hdrOK=!1;try{ctx.configure(Object.assign({},base,{colorSpace:"display-p3"}))}catch(e2){ctx.configure(base)}}cfg=x;if(x){var g=ctx.getConfiguration?ctx.getConfiguration():null;P.ext=g?!(!g.toneMapping||"extended"!==g.toneMapping.mode)&&hdrOK:null}}}P.setMode=function(v){m=0|v;conf()};P.draw=function(){var w=src.width,h=src.height;if(w&&h&&P.ok){conf();if(!tex||tex.width!==w||tex.height!==h){tex&&tex.destroy();out.width=w;out.height=h;tex=dev.createTexture({size:[w,h],format:"rgba8unorm",usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST|GPUTextureUsage.RENDER_ATTACHMENT});bg=dev.createBindGroup({layout:pipe.getBindGroupLayout(0),entries:[{binding:0,resource:smp},{binding:1,resource:tex.createView()}]})}dev.queue.copyExternalImageToTexture({source:src},{texture:tex},[w,h]);var enc=dev.createCommandEncoder();var pass=enc.beginRenderPass({colorAttachments:[{view:ctx.getCurrentTexture().createView(),clearValue:{r:0,g:0,b:0,a:1},loadOp:"clear",storeOp:"store"}]});pass.setPipeline(pipe);pass.setBindGroup(0,bg);pass.draw(3);pass.end();dev.queue.submit([enc.finish()])}};conf();return P
}catch(e){dev?.destroy();return null}}};B.restore()}();

export {};
