import {paving,glazing,buildingSkin} from "./pavement.ts";
import * as THREE from "three";
import {createTreeDetailMaterials} from "./tree-detail.ts";
type Painter=(ctx:CanvasRenderingContext2D,w:number,h:number)=>void;
function texture(w:number,h:number,paint:Painter,repeat=true){
  const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext("2d");if(!ctx)throw Error("Canvas texture unavailable.");
  paint(ctx,w,h);
  const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;
  if(repeat){t.wrapS=THREE.RepeatWrapping;t.wrapT=THREE.RepeatWrapping}
  t.anisotropy=4;return t;
}
function random(seed:number){let t=seed>>>0;return()=>{t=(Math.imul(t,1664525)+1013904223)>>>0;return t/4294967296};}
function grain(ctx:CanvasRenderingContext2D,w:number,h:number,seed:number,density:number,alpha:number){
  const rng=random(seed);
  for(let i=0;i<density;i++){
    ctx.fillStyle=rng()>.5?"rgba(255,255,255,"+alpha+")":"rgba(0,0,0,"+alpha+")";
    ctx.fillRect(Math.floor(rng()*w),Math.floor(rng()*h),1+rng()*2,1+rng()*3);
  }
}
function facade(kind:"brick"|"stone"|"glass",variant=0,baseImage?:HTMLImageElement){
  return texture(768,768,(ctx,w,h)=>{
    ctx.scale(3,3);w/=3;h/=3;
    const isGlass=kind==="glass",isBrick=kind==="brick";
    const rng=random((isGlass?88:isBrick?172:109)+variant*39);
    ctx.fillStyle=isGlass?(variant?"#869699":"#467083"):isBrick?(variant?"#aa795e":"#915c46"):(variant?"#aaa69a":"#b5ab91");ctx.fillRect(0,0,w,h);
    if(isBrick&&baseImage){
      for(let y=0;y<h;y+=h/3)for(let x=0;x<w;x+=w/2)ctx.drawImage(baseImage,x,y,w/2,h/3);
    }else if(isBrick){
      for(let y=0;y<h;y+=8){
        for(let x=-16;x<w;x+=32){
          const v=.8+rng()*.25;ctx.fillStyle="rgb("+Math.floor((variant?168:153)*v)+","+Math.floor((variant?115:94)*v)+","+Math.floor((variant?92:71)*v)+")";
          ctx.fillRect(x+(y%16?16:0)+.5,y+.5,31,7);
        }
      }
    }else if(!isGlass){
      for(let y=0;y<h;y+=32){ctx.strokeStyle="#716b6144";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke()}
      for(let x=0;x<w;x+=64){ctx.strokeStyle="#8a857755";ctx.strokeRect(x,0,64,h)}
    }
    grain(ctx,w,h,75+variant*11,10000,.06);
    for(let y=8;y<256;y+=128)for(let x=12;x<256;x+=128){
      const ww=isGlass?(variant?88:103):(variant?63:80),hh=isGlass?(variant?104:110):(variant?99:87),xx=x+(isGlass?0:10),yy=y+(isGlass?0:13);
      ctx.fillStyle=isGlass?"#203745":"#302b2a";ctx.fillRect(xx-3,yy-3,ww+6,hh+6);
      const grad=ctx.createLinearGradient(xx,yy,xx+ww,yy+hh);
      grad.addColorStop(0,isGlass?"#7099ab":"#44606a");grad.addColorStop(.36,isGlass?"#476f84":"#31464c");grad.addColorStop(.64,isGlass?"#86a6b6":"#5d7780");grad.addColorStop(1,"#243b48");
      ctx.fillStyle=grad;ctx.fillRect(xx,yy,ww,hh);
      // Window recess ambient shading and soft weathered sill.
      const reveal=ctx.createLinearGradient(xx,yy,xx+7,yy);reveal.addColorStop(0,"#060a0dcc");reveal.addColorStop(1,"#060a0d00");ctx.fillStyle=reveal;ctx.fillRect(xx,yy,8,hh);
      const top=ctx.createLinearGradient(xx,yy,xx,yy+10);top.addColorStop(0,"#07101699");top.addColorStop(1,"#07101600");ctx.fillStyle=top;ctx.fillRect(xx,yy,ww,10);
      if(!isGlass&&rng()>.35){ctx.fillStyle="#ddd2bd3b";ctx.fillRect(xx+5,yy+4,ww*.20,hh*.58);ctx.fillStyle="#1a242d44";ctx.fillRect(xx+ww*.72,yy+5,ww*.19,hh*.62)}
      // Slight correlated pane reflections, no large repeated diagonal cross.
      ctx.strokeStyle="#d3e5e933";ctx.lineWidth=.6;ctx.strokeRect(xx+.8,yy+.8,ww-1.6,hh-1.6);
      // Original stylized reflections and window divisions, not real photos.
      ctx.fillStyle=variant?"#c6e5ef0c":"#d5e3e50a";ctx.fillRect(xx+2,yy+2,ww-4,hh*.23);
      ctx.fillStyle=isGlass?"#253f47":"#4c4238";if(!variant||isGlass)ctx.fillRect(xx+ww/2-1.5,yy,3,hh);if(!isGlass&&variant)ctx.fillRect(xx,yy+hh*.64,ww,2);
      if(!isGlass){ctx.fillStyle="#d1bb9b";ctx.fillRect(xx-6,yy+hh+1,ww+12,5)}
    }
    ctx.fillStyle=isGlass?"#233e48":"#635346";ctx.fillRect(0,124,256,isGlass?6:3);ctx.fillRect(0,251,256,5);
  });
}
function dataTexture(w:number,h:number,paint:Painter){
  const t=texture(w,h,paint);t.colorSpace=THREE.NoColorSpace;return t;
}
function facadeLights(kind:"brick"|"stone"|"glass",variant:number){
  return texture(512,512,(ctx,w,h)=>{
    ctx.scale(2,2);w/=2;h/=2;ctx.fillStyle="#000000";ctx.fillRect(0,0,w,h);
    const r=random(1302+variant*17+(kind==="glass"?41:kind==="stone"?25:0));const glass=kind==="glass";
    for(let y=8;y<256;y+=128)for(let x=12;x<256;x+=128){
      const ww=glass?(variant?88:103):(variant?63:80),hh=glass?(variant?104:110):(variant?99:87),xx=x+(glass?0:10),yy=y+(glass?0:13);
      // Only ambiguous original window occupancy silhouettes, not actual
      // photographed apartments, businesses or claimed night observations.
      if(r()<.23)continue;
      const warm=r()>.24;
      const g=ctx.createLinearGradient(xx,yy,xx,yy+hh);
      g.addColorStop(0,warm?"#ffd19a":"#c4d9ed");g.addColorStop(.6,warm?"#8c673a":"#6e899e");g.addColorStop(1,"#27251f");
      ctx.fillStyle=g;ctx.fillRect(xx+2,yy+2,ww-4,hh-4);
      ctx.fillStyle="#171614";if(glass||!variant)ctx.fillRect(xx+ww*.5-1.5,yy,3,hh);
      if(r()>.55){ctx.fillStyle="#1a1715";ctx.fillRect(xx+ww*.65,yy+hh*.43,ww*.23,hh*.56)}
    }
  });
}
function poolTexture(){
  return texture(128,128,(ctx,w,h)=>{
    const gr=ctx.createRadialGradient(w/2,h/2,0,w/2,h/2,w*.5);
    gr.addColorStop(0,"rgba(255,210,147,.55)");gr.addColorStop(.36,"rgba(255,193,120,.22)");gr.addColorStop(1,"rgba(255,190,100,0)");
    ctx.fillStyle=gr;ctx.fillRect(0,0,w,h);
  },false);
}
function facadeRelief(kind:"brick"|"stone"|"glass",variant:number){
  return dataTexture(512,512,(ctx,w,h)=>{
    ctx.scale(2,2);w/=2;h/=2;ctx.fillStyle="#8a8a8a";ctx.fillRect(0,0,w,h);
    if(kind==="brick"){ctx.fillStyle="#575757";for(let y=0;y<h;y+=8){ctx.fillRect(0,y,w,.9);for(let x=-16;x<w;x+=32)ctx.fillRect(x+(y%16?16:0),y,.8,8)}}
    else if(kind==="stone"){ctx.fillStyle="#737373";for(let y=0;y<h;y+=32)ctx.fillRect(0,y,w,.8);for(let x=0;x<w;x+=64)ctx.fillRect(x,0,.8,h)}
    grain(ctx,w,h,392+variant,6500,.09);
    for(let y=8;y<256;y+=128)for(let x=12;x<256;x+=128){
      const glass=kind==="glass",ww=glass?(variant?88:103):(variant?63:80),hh=glass?(variant?104:110):(variant?99:87),xx=x+(glass?0:10),yy=y+(glass?0:13);
      ctx.fillStyle="#bdbdbd";ctx.fillRect(xx-4,yy-4,ww+8,hh+8);
      ctx.fillStyle="#383838";ctx.fillRect(xx,yy,ww,hh);
      ctx.fillStyle="#a5a5a5";if(!variant||glass)ctx.fillRect(xx+ww/2-1.5,yy,3,hh);
      if(!glass&&variant)ctx.fillRect(xx,yy+hh*.64,ww,2);
      if(!glass)ctx.fillRect(xx-6,yy+hh+1,ww+12,5);
    }
  });
}
function brickDataMap(image:HTMLImageElement,variant:number,mode:"normal"|"roughness"){
  return dataTexture(512,512,(ctx,w,h)=>{
    ctx.scale(2,2);w/=2;h/=2;
    for(let y=0;y<h;y+=h/3)for(let x=0;x<w;x+=w/2)ctx.drawImage(image,x,y,w/2,h/3);
    for(let y=8;y<256;y+=128)for(let x=12;x<256;x+=128){
      const ww=variant?63:80,hh=variant?99:87,xx=x+10,yy=y+13;
      ctx.fillStyle=mode==="normal"?"rgb(128,128,255)":"#848484";ctx.fillRect(xx-4,yy-4,ww+8,hh+8);
      ctx.fillStyle=mode==="normal"?"rgb(128,128,255)":"#444444";ctx.fillRect(xx,yy,ww,hh);
    }
  });
}
const cc0Base=()=>import.meta.env.BASE_URL+"nyc-data/textures/";
function imageAsset(path:string):Promise<HTMLImageElement>{
  return new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(Error("CC0 texture unavailable"));i.src=cc0Base()+path+".jpg";});
}
function cc0Texture(i:HTMLImageElement,color:boolean){
  const t=new THREE.Texture(i);t.colorSpace=color?THREE.SRGBColorSpace:THREE.NoColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;t.needsUpdate=true;return t;
}
async function applySurfaceMaterial(mat:THREE.MeshStandardMaterial|ReturnType<ReturnType<typeof paving>>,asset:string){
  try{const [diff,nor,rough]=await Promise.all([imageAsset(asset+"_diff"),imageAsset(asset+"_nor_gl"),imageAsset(asset+"_rough")]);
    if(mat.userData.cityDisposed)return;mat.map?.dispose();mat.map=cc0Texture(diff,true);mat.normalMap=cc0Texture(nor,false);mat.roughnessMap=cc0Texture(rough,false);mat.normalScale.set(.75,.75);mat.userData.cc0Source=asset;mat.needsUpdate=true;
  }catch{/* Authored local procedural fallback remains. */}
}
async function applyBrickMaterial(mat:ReturnType<typeof buildingSkin>,asset:string,variant:number){
  try{const [diff,nor,rough]=await Promise.all([imageAsset(asset+"_diff"),imageAsset(asset+"_nor_gl"),imageAsset(asset+"_rough")]);
    if(mat.userData.cityDisposed)return;mat.map?.dispose();mat.map=facade("brick",variant,diff);mat.normalMap=brickDataMap(nor,variant,"normal");mat.roughnessMap=brickDataMap(rough,variant,"roughness");mat.normalScale.set(.65,.65);mat.userData.cc0Source=asset;mat.needsUpdate=true;
  }catch{/* Authored local procedural fallback remains. */}
}
function surfaceRelief(seed:number,lines=false){
  return dataTexture(256,256,(ctx,w,h)=>{
    ctx.fillStyle="#888888";ctx.fillRect(0,0,w,h);grain(ctx,w,h,seed,18000,.14);
    if(lines){ctx.strokeStyle="#363636";ctx.lineWidth=1.2;ctx.strokeRect(0,0,w,h);ctx.strokeRect(w/2,0,w/2,h)}
  });
}
function surface(color:string,seed:number,lines=false){
  return texture(256,256,(ctx,w,h)=>{
    ctx.fillStyle=color;ctx.fillRect(0,0,w,h);grain(ctx,w,h,seed,22000,.065);
    if(lines){ctx.strokeStyle="#333c4150";ctx.lineWidth=2;ctx.strokeRect(0,0,w,h);ctx.strokeRect(w/2,0,w/2,h)}
  });
}
function masonry(color:string,seed:number){
  return texture(256,256,(ctx,w,h)=>{
    const rng=random(seed);
    ctx.fillStyle=color;ctx.fillRect(0,0,w,h);
    grain(ctx,w,h,seed,17000,.08);
    if(seed===429){
      for(let i=0;i<190;i++){
        ctx.fillStyle=i%3?"#27160f2a":"#cc9a692b";
        ctx.fillRect(w*rng(),h*rng(),.25+rng(),15+112*rng());
      }
      return;
    }
    if(seed!==424)return;
    // Staggered cut-stone joints and faint runoff below each bed.
    for(let row=0;row<4;row++){
      const y=row*64;
      for(let x=(row%2)*64-128;x<w;x+=128){
        ctx.fillStyle="rgba(45,37,29,"+rng()*.11+")";ctx.fillRect(x,y,128,64);
        ctx.fillStyle="#413a3255";ctx.fillRect(x,y,128,1.4);ctx.fillRect(x,y,1.5,64);
        ctx.fillStyle="#fffae147";ctx.fillRect(x+1.5,y+1.5,126,1);
        for(let j=0;j<12;j++){ctx.fillStyle="#352c2112";ctx.fillRect(x+rng()*10,y,1+rng()*3,rng()*32)}
      }
    }
  });
}
function waterTexture(){
  return texture(256,256,(ctx,w,h)=>{
    ctx.fillStyle="#468694";ctx.fillRect(0,0,w,h);const rng=random(219);
    for(let i=0;i<1400;i++){ctx.strokeStyle=i%3===0?"#a2c3cc25":"#244a5b35";ctx.lineWidth=.7+rng();const x=rng()*w,y=rng()*h;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+4+rng()*22,y+(rng()-.5)*1.8);ctx.stroke()}
  });
}
export function createCityMaterials(){
  const pavement=paving();
  const standard=(map:THREE.Texture,color=0xffffff,roughness=.83,metalness=0,vertexColors=false)=>new THREE.MeshStandardMaterial({map,color,roughness,metalness,vertexColors,side:THREE.DoubleSide});
  const facadeMaterial=(kind:"brick"|"stone"|"glass",variant:number)=>{
    const map=facade(kind,variant),relief=facadeRelief(kind,variant);
    const mat=buildingSkin(map,kind==="glass");
    mat.bumpMap=relief;mat.bumpScale=kind==="glass"?.035:.075;mat.emissiveMap=facadeLights(kind,variant);mat.emissive.setHex(0xffffff);mat.emissiveIntensity=0;return mat;
  };
  const closeStandard=(color:number,roughness=.8,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness,vertexColors:true,side:THREE.DoubleSide});
  const solid=(color:string,seed:number)=>standard(masonry(color,seed),0xffffff,.86,0,true);
  const m={
    ...createTreeDetailMaterials(),
    closeBrick:solid("#9a6652",422),closeBrick2:solid("#9b7661",423),closeStone:solid("#b6aea0",424),
    closeTrim:solid("#c7bfb0",425),closeMetal:closeStandard(0x514e47,.31,.68),
    closeGlass:glazing(false),closeLit:glazing(true),
    closeRecess:closeStandard(0x383532,.95),closeWood:solid("#70513d",429),
    brick:facadeMaterial("brick",0),brick2:facadeMaterial("brick",1),
    stone:facadeMaterial("stone",0),stone2:facadeMaterial("stone",1),
    glass:facadeMaterial("glass",0),glass2:facadeMaterial("glass",1),
    roof:standard(surface("#73746e",42),0xffffff,.88,0,true),
    ground:standard(surface("#a5a39b",135),0xffffff,.95),
    park:standard(surface("#527c42",29),0xffffff,.95),
    road:pavement(surface("#3b4146",83),true),
    walkway:pavement(surface("#b5b3a7",239,true)),
    driveway:pavement(surface("#a4a69b",245,true)),
    contact:new THREE.MeshBasicMaterial({color:0x41382e,transparent:true,opacity:.72,vertexColors:true,depthWrite:false,side:THREE.DoubleSide}),
    stripe:new THREE.MeshStandardMaterial({color:0xece6ce,roughness:.9,side:THREE.DoubleSide}),
    streetLampGlow:new THREE.MeshBasicMaterial({color:0xffd8a2,visible:false}),
    streetLightPool:new THREE.MeshBasicMaterial({map:poolTexture(),transparent:true,opacity:.55,depthWrite:false,side:THREE.DoubleSide,visible:false}),
    streetDetail:new THREE.MeshStandardMaterial({color:0xffffff,roughness:.88,metalness:0,vertexColors:true,side:THREE.DoubleSide}),
    rockTrim:new THREE.MeshStandardMaterial({color:0xa9a397,roughness:.88}),
    darkTrim:new THREE.MeshStandardMaterial({color:0x414a4f,roughness:.57,metalness:.12}),
    curb:new THREE.MeshStandardMaterial({color:0xb9b7a9,roughness:.9,side:THREE.DoubleSide}),
    bridge:new THREE.MeshStandardMaterial({color:0x66717a,roughness:.64,side:THREE.DoubleSide}),
    railing:new THREE.MeshStandardMaterial({color:0x505558,roughness:.36,metalness:.69,side:THREE.DoubleSide}),
    trunk:new THREE.MeshStandardMaterial({color:0x665645,roughness:1}),
    foliage:new THREE.MeshStandardMaterial({color:0xffffff,roughness:.95,vertexColors:false}),
    far:new THREE.MeshStandardMaterial({color:0xffffff,roughness:.94,vertexColors:false}),
    water:standard(waterTexture(),0x9cc1cb,.67,.08),
  };
  m.closeBrick.bumpMap=surfaceRelief(422);m.closeBrick.bumpScale=.04;
  m.closeBrick2.bumpMap=surfaceRelief(423);m.closeBrick2.bumpScale=.04;
  m.closeStone.bumpMap=surfaceRelief(424);m.closeStone.bumpScale=.028;
  m.closeTrim.bumpMap=surfaceRelief(425);m.closeTrim.bumpScale=.014;
  m.closeLit.emissive.setHex(0xffd3a0);m.closeLit.emissiveIntensity=0;
  m.water.map!.repeat.set(120,120);
  m.road.bumpMap=surfaceRelief(83);m.road.bumpScale=.032;
  m.walkway.bumpMap=surfaceRelief(239,true);m.walkway.bumpScale=.018;
  m.driveway.bumpMap=m.walkway.bumpMap;m.driveway.bumpScale=.018;
  m.rockTrim.bumpMap=surfaceRelief(42);m.rockTrim.bumpScale=.028;
  // Genuine CC0 physical maps enhance the authored facades and street
  // surfaces without any remote runtime requests. The window layouts remain
  // original procedural designs, not real photographed NYC elevations.
  void applySurfaceMaterial(m.road,"asphalt_floor");
  void applySurfaceMaterial(m.walkway,"concrete_pavement_02");
  void applyBrickMaterial(m.brick,"red_brick",0);
  void applyBrickMaterial(m.brick2,"brown_brick_02",1);
  return m;
}
export type CityMaterials=ReturnType<typeof createCityMaterials>;
const realisticPrepared=new WeakSet<CityMaterials>();
export function prepareRealismMaterials(m:CityMaterials){
  if(realisticPrepared.has(m))return;realisticPrepared.add(m);
  // Reuse the same verified local CC0 brick sources. Their original maps
  // are loaded only on explicit high detail, with a procedural fallback.
  void applySurfaceMaterial(m.closeBrick,"red_brick");
  void applySurfaceMaterial(m.closeBrick2,"brown_brick_02");
}
export function disposeMaterials(materials:CityMaterials){
  const textures=new Set<THREE.Texture>();
  for(const m of Object.values(materials)){m.userData.cityDisposed=true;if("map" in m&&m.map)textures.add(m.map);if("bumpMap" in m&&m.bumpMap)textures.add(m.bumpMap);if("emissiveMap" in m&&m.emissiveMap)textures.add(m.emissiveMap);if("alphaMap" in m&&m.alphaMap)textures.add(m.alphaMap);if("normalMap" in m&&m.normalMap)textures.add(m.normalMap);if("roughnessMap" in m&&m.roughnessMap)textures.add(m.roughnessMap);m.dispose()}
  for(const t of textures)t.dispose();
}
