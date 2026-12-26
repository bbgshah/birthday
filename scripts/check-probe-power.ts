import * as THREE from "three";
import { openRoomRenderer } from "../src/rooms/renderer";
import { installFixtureLighting,setLeafDaylight } from "../src/rooms/mansion/lighting";
import { installLightProbes } from "../src/rooms/mansion/light-probes";
import { housePower } from "../src/rooms/mansion/power";
import { screenTint,screenBands,watchScreen } from "../src/rooms/mansion/screen-light";
import { cinemaWorld } from "../src/rooms/mansion/basement";
import {KOI_LIGHTS,KOI_PONDS} from "../src/rooms/mansion/koi-layout.ts";
import { SCREEN } from "../src/rooms/auditorium/layout";

// Test the actual ProbeLightNode and its real baked texture, not just a
// standalone shader expression. The first square is beneath the terrace
// pendants; the remaining squares follow the separate grounds fixtures.
export async function checkProbePower() {
  const canvas=document.createElement("canvas");
  document.body.append(canvas);
  const {output}=await openRoomRenderer(canvas,{forceWebGL:true});
  const renderer=output.renderer,scene=new THREE.Scene(),root=new THREE.Group();
  const positions=[-6.9,5.1,8.5,10.5];
  const width=720,height=180,center=1.8,span=20;
  renderer.setSize(width,height,false);
  scene.background=new THREE.Color(0);
  scene.add(root);
  for(const x of positions){
    const square=new THREE.Mesh(new THREE.PlaneGeometry(1.1,1.1),
      new THREE.MeshStandardMaterial({color:0xe9e9e9,roughness:1}));
    square.position.set(x,.025,-20.55);
    square.rotation.x=-Math.PI/2;root.add(square);
  }
  installFixtureLighting(root);
  await installLightProbes(scene,[root]);
  const camera=new THREE.OrthographicCamera(-span/2,span/2,2.5,-2.5,.01,20);
  camera.position.set(center,8,-20.55);camera.up.set(0,0,-1);camera.lookAt(center,0,-20.55);
  const gl=renderer.getContext() as WebGL2RenderingContext;
  const results:number[][]=[];
  for(const [grounds,observatory,master] of [[true,true,true],[false,true,true],[true,false,true],[true,true,false]]){
    housePower.set("master",master);housePower.set("grounds",grounds);housePower.set("observatory",observatory);
    renderer.render(scene,camera);
    const pixel=new Uint8Array(4);
    results.push(positions.map(x=>{
      gl.readPixels(Math.floor((x-center+span/2)/span*width),height/2,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
      return pixel[1];
    }));
  }
  const lit=(row:number[],start:number)=>row.slice(start).every(x=>x>8);
  const dark=(row:number[],start=0)=>row.slice(start).every(x=>x<5);
  if(!lit(results[0],0)||results[1][0]<=8||!dark(results[1],1)||results[2][0]>=5||!lit(results[2],1)||!dark(results[3])){
    throw new Error("Baked probe circuit isolation failed: "+JSON.stringify(results));
  }
  // The new south gallery owns its fixed-light energy independently of
  // the grounds circuit on the approach to its door.
  const atelierPoints=[[39.35,25.1],[32.2,26.855]],atelierRoot=new THREE.Group();
  scene.add(atelierRoot);
  for(const [x,z] of atelierPoints){
    const tile=new THREE.Mesh(new THREE.PlaneGeometry(1.1,1.1),new THREE.MeshStandardMaterial({color:0xe9e9e9,roughness:1}));
    tile.position.set(x,.025,z);tile.rotation.x=-Math.PI/2;atelierRoot.add(tile);
  }
  installFixtureLighting(atelierRoot);
  const atelierCenter=35.8,atelierZ=26,atelierCamera=new THREE.OrthographicCamera(-5,5,2.5,-2.5,.01,20);
  atelierCamera.position.set(atelierCenter,8,atelierZ);atelierCamera.up.set(0,0,-1);atelierCamera.lookAt(atelierCenter,0,atelierZ);
  const atelierResults:number[][]=[];
  for(const [grounds,atelier,master] of [[true,true,true],[false,true,true],[true,false,true],[true,true,false]]){
    housePower.set("master",master);housePower.set("grounds",grounds);housePower.set("atelier",atelier);
    renderer.render(scene,atelierCamera);
    atelierResults.push(atelierPoints.map(([x,z])=>{
      const pixel=new Uint8Array(4);
      gl.readPixels(Math.floor((x-atelierCenter+5)/10*width),Math.floor((atelierZ-z+2.5)/5*height),1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
      return pixel[1];
    }));
  }
  if(!lit(atelierResults[0],0)||atelierResults[1][0]<=8||atelierResults[1][1]>=5||atelierResults[2][0]>=5||atelierResults[2][1]<=8||!dark(atelierResults[3]))
    throw Error("Atelier probe circuit isolation failed: "+JSON.stringify(atelierResults));
  housePower.set("atelier",true);
  scene.remove(atelierRoot);
  // The western-most court lamp lies outside the old probe volume.
  const courtRoot=new THREE.Group(),courtTile=new THREE.Mesh(new THREE.PlaneGeometry(1.1,1.1),
    new THREE.MeshStandardMaterial({color:0xe9e9e9,roughness:1}));
  courtTile.position.set(-16.2,.025,16.35);courtTile.rotation.x=-Math.PI/2;courtRoot.add(courtTile);scene.add(courtRoot);
  installFixtureLighting(courtRoot);
  renderer.setSize(240,240,false);
  const courtCamera=new THREE.OrthographicCamera(-1.5,1.5,1.5,-1.5,.01,20);
  courtCamera.position.set(-16.2,7,16.35);courtCamera.up.set(0,0,-1);courtCamera.lookAt(-16.2,0,16.35);
  const courtResults:number[]=[];
  for(const [grounds,court,master] of [[true,true,true],[false,true,true],[true,false,true],[true,true,false]]){
    housePower.set("master",master);housePower.set("grounds",grounds);housePower.set("court",court);
    renderer.render(scene,courtCamera);
    const pixel=new Uint8Array(4);gl.readPixels(120,120,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
    courtResults.push(pixel[1]);
  }
  if(courtResults[0]<8||courtResults[1]<8||courtResults[2]>=5||courtResults[3]>=5)
    throw Error("Court probe circuit isolation failed: "+JSON.stringify(courtResults));
  housePower.set("court",true);scene.remove(courtRoot);
  // Library and rear-walk fixture fields meet at the path but must
  // remain electrically independent, including the old grounds bollards.
  const libraryPoints=[[26,-29],[19.57,-26]],libraryRoot=new THREE.Group();scene.add(libraryRoot);
  for(const [x,z] of libraryPoints){
    const tile=new THREE.Mesh(new THREE.PlaneGeometry(1.0,1.0),new THREE.MeshStandardMaterial({color:0xe9e9e9,roughness:1}));
    tile.position.set(x,.025,z);tile.rotation.x=-Math.PI/2;libraryRoot.add(tile);
  }
  installFixtureLighting(libraryRoot);
  renderer.setSize(400,220,false);
  const libCenter=22.785,libZ=-27.5,libraryCamera=new THREE.OrthographicCamera(-5,5,2.75,-2.75,.01,20);
  libraryCamera.position.set(libCenter,8,libZ);libraryCamera.up.set(0,0,-1);libraryCamera.lookAt(libCenter,0,libZ);
  const libraryResults:number[][]=[];
  for(const [grounds,library,master] of [[true,true,true],[false,true,true],[true,false,true],[true,true,false]]){
    housePower.set("master",master);housePower.set("grounds",grounds);housePower.set("library",library);
    renderer.render(scene,libraryCamera);
    libraryResults.push(libraryPoints.map(([x,z])=>{
      const pixel=new Uint8Array(4);
      gl.readPixels(Math.floor((x-libCenter+5)/10*400),Math.floor((libZ-z+2.75)/5.5*220),1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
      return pixel[1];
    }));
  }
  if(!lit(libraryResults[0],0)||libraryResults[1][0]<=8||libraryResults[1][1]>=5||libraryResults[2][0]>=5||libraryResults[2][1]<=8||!dark(libraryResults[3]))
    throw Error("Library probe circuit isolation failed: "+JSON.stringify(libraryResults));
  housePower.set("library",true);scene.remove(libraryRoot);
  // The new western garden lights include recessed underwater fixtures.
  // Both samples must use the koi breaker even with the grounds bus off.
  const koiPoints=[
    [KOI_LIGHTS[0].x+.55,.04,KOI_LIGHTS[0].z+.35],
    [KOI_PONDS[0].x-1.6,.22,KOI_PONDS[0].z+KOI_PONDS[0].feedDirection*.85]
  ],koiRoot=new THREE.Group();scene.add(koiRoot);
  for(const [x,y,z] of koiPoints){
    const tile=new THREE.Mesh(new THREE.PlaneGeometry(.5,.5),new THREE.MeshStandardMaterial({color:0xe9e9e9,roughness:1}));
    tile.position.set(x,y,z);tile.rotation.x=-Math.PI/2;koiRoot.add(tile);
  }
  installFixtureLighting(koiRoot);renderer.setSize(320,240,false);
  const koiX=(koiPoints[0][0]+koiPoints[1][0])/2,koiZ=(koiPoints[0][2]+koiPoints[1][2])/2;
  const koiCamera=new THREE.OrthographicCamera(-3,3,2.25,-2.25,.01,20);
  koiCamera.position.set(koiX,8,koiZ);koiCamera.up.set(0,0,-1);koiCamera.lookAt(koiX,0,koiZ);
  const koiResults:number[][]=[];
  for(const [grounds,koi,master] of [[true,true,true],[false,true,true],[true,false,true],[true,true,false]]){
    housePower.set("master",master);housePower.set("grounds",grounds);housePower.set("koi",koi);
    renderer.render(scene,koiCamera);
    koiResults.push(koiPoints.map(([x,_y,z])=>{
      const pixel=new Uint8Array(4);gl.readPixels(Math.floor((x-koiX+3)/6*320),Math.floor((koiZ-z+2.25)/4.5*240),1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
      return pixel[1];
    }));
  }
  if(!lit(koiResults[0],0)||!lit(koiResults[1],0)||!dark(koiResults[2])||!dark(koiResults[3]))
    throw Error("Koi garden probe circuit isolation failed: "+JSON.stringify(koiResults));
  housePower.set("koi",true);scene.remove(koiRoot);
  // Exercise the real cinema screen probe, changing the sample after the
  // renderer is already compiled. A standalone shader can pass while the
  // ambient-light pipeline incorrectly retains its initial uniform value.
  housePower.set("master",true);housePower.set("grounds",true);housePower.set("observatory",true);
  housePower.set("auditorium",false);housePower.set("cinemaAV",true);
  const screenRoot=new THREE.Group(),point=cinemaWorld({x:SCREEN.apex+3,y:SCREEN.bottom+SCREEN.panelHeight/2,z:SCREEN.z});
  const screenPlane=new THREE.Mesh(new THREE.PlaneGeometry(1.4,1.4),
    new THREE.MeshStandardMaterial({color:0xe9e9e9,roughness:.75}));
  screenPlane.position.set(point.x,point.y,point.z);screenRoot.add(screenPlane);scene.add(screenRoot);
  installFixtureLighting(screenRoot);
  renderer.setSize(240,240,false);
  const view=new THREE.PerspectiveCamera(32,1,.01,100);
  view.position.set(point.x,point.y,point.z+4);view.lookAt(point.x,point.y,point.z);
  const screenPixels:number[][]=[];
  for(const [r,g,b] of [[1,0,0],[0,1,0],[0,0,1],[0,0,0]]){
    screenTint.value.setRGB(r,g,b);renderer.render(scene,view);
    const pixel=new Uint8Array(4);gl.readPixels(120,120,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
    screenPixels.push([...pixel.slice(0,3)]);
  }
  for(let c=0;c<3;c++)if(screenPixels[c][c]<Math.max(...screenPixels[c].filter((_,i)=>i!==c))+20)
    throw new Error("Live screen color failed to update: "+JSON.stringify(screenPixels));
  if(Math.max(...screenPixels[3])>45)throw new Error("Dark screen retained stale color: "+JSON.stringify(screenPixels));
  // Actual sampled canvases: source-left is world-X positive because the
  // auditorium feed is horizontally flipped inside the cylinder. Confirm
  // the three zones visibly tint different hall surfaces.
  screenRoot.remove(screenPlane);
  const samples=[point.x+6,point.x,point.x-6];
  for(const x of samples){
    const tile=new THREE.Mesh(new THREE.PlaneGeometry(1.4,1.4),
      new THREE.MeshStandardMaterial({color:0xe9e9e9,roughness:.75}));
    tile.position.set(x,point.y,point.z);screenRoot.add(tile);
  }
  installFixtureLighting(screenRoot);
  renderer.setSize(720,240,false);
  const wide=new THREE.OrthographicCamera(-8,8,8/3,-8/3,.01,100);
  wide.position.set(point.x,point.y,point.z+5);wide.lookAt(point.x,point.y,point.z);
  function frame(colors:string[]){
    const image=document.createElement("canvas");image.width=120;image.height=40;
    const ctx=image.getContext("2d")!;
    colors.forEach((color,i)=>{ctx.fillStyle=color;ctx.fillRect(i*40,0,40,40);});
    return image;
  }
  async function waitFor(predicate:()=>boolean){
    // Software WebGL may still be retiring the additional multi-circuit renders.
    const deadline=performance.now()+15000;
    while(!predicate()&&performance.now()<deadline)await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
    if(!predicate())throw Error("Screen sample did not settle: "+JSON.stringify(screenBands.map(b=>b.value.toArray())));
  }
  function spatialPixels(){
    renderer.render(scene,wide);
    return samples.map(x=>{
      const pixel=new Uint8Array(4),px=Math.floor((x-point.x+8)/16*720);
      gl.readPixels(px,120,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
      return [...pixel.slice(0,3)];
    });
  }
  const dominates=(rgb:number[],index:number)=>rgb[index]>Math.max(...rgb.filter((_,i)=>i!==index))+16;
  watchScreen(frame(["#ff0000","#00ff00","#0000ff"]));
  await waitFor(()=>screenBands[0].value.r>.95&&screenBands[1].value.g>.95&&screenBands[2].value.b>.95);
  const spatial=spatialPixels();
  if(!spatial.every((rgb,i)=>dominates(rgb,i)))throw Error("Screen zones are not spatially aligned: "+JSON.stringify(spatial));
  const originalBitmap=globalThis.createImageBitmap;
  let fallbackPixels:number[][]=[];
  try{
    globalThis.createImageBitmap=async()=>{throw new DOMException("Simulated bitmap export restriction","SecurityError");};
    watchScreen(frame(["#0000ff","#00ff00","#ff0000"]));
    await waitFor(()=>screenBands[0].value.b>.95&&screenBands[1].value.g>.95&&screenBands[2].value.r>.95);
    fallbackPixels=spatialPixels();
    if(!fallbackPixels.every((rgb,i)=>dominates(rgb,2-i)))throw Error("Direct-canvas screen sample did not reverse colors: "+JSON.stringify(fallbackPixels));
  }finally{globalThis.createImageBitmap=originalBitmap;}
  // A bitmap export that neither resolves nor rejects must also release
  // the sampler to its tiny-canvas fallback without freezing the color.
  let hungPixels:number[][]=[];
  try{
    globalThis.createImageBitmap=()=>new Promise<ImageBitmap>(()=>{});
    watchScreen(frame(["#ff0000","#0000ff","#00ff00"]));
    await waitFor(()=>screenBands[0].value.r>.95&&screenBands[1].value.b>.95&&screenBands[2].value.g>.95);
    hungPixels=spatialPixels();
    if(!hungPixels.every((rgb,i)=>dominates(rgb,[0,2,1][i])))throw Error("Hung bitmap did not resume spatial screen colors: "+JSON.stringify(hungPixels));
  }finally{globalThis.createImageBitmap=originalBitmap;}
  // Once a still image has settled, clearing it must still start a fade.
  await waitFor(()=>screenBands[0].value.r>.999&&screenBands[2].value.g>.999);
  watchScreen(null);
  await waitFor(()=>screenTint.value.r<.001&&screenTint.value.g<.001&&screenTint.value.b<.001);
  const cleared=spatialPixels();
  if(cleared.some(rgb=>Math.max(...rgb)>45))throw Error("Cleared screen retained stale lighting: "+JSON.stringify(cleared));
  const foliageRoot=new THREE.Group();
  scene.add(foliageRoot,new THREE.AmbientLight(0xffffff,.45));
  for(const [i,foliage] of [true,false].entries()){
    const material=new THREE.MeshStandardMaterial({color:0x597f46,roughness:.74,emissive:0x13210b,emissiveIntensity:.2,userData:foliage?{weatherSurface:"foliage"}:{}});
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1.65,1.65),material);
    mesh.position.set((i*2-1)*.96,15,0);foliageRoot.add(mesh);
  }
  installFixtureLighting(foliageRoot);
  renderer.setSize(440,220,false);
  const leafCamera=new THREE.OrthographicCamera(-2,2,1,-1,.1,10);
  leafCamera.position.set(0,15,4);leafCamera.lookAt(0,15,0);
  const foliagePixels:number[][][]=[];
  for(const [z,strength] of [[1,1.12],[-1,1.12],[-1,.035]]){
    setLeafDaylight(new THREE.Vector3(0,0,z),new THREE.Vector3(),strength);
    renderer.render(scene,leafCamera);
    foliagePixels.push([114,326].map(x=>{
      const pixel=new Uint8Array(4);gl.readPixels(x,110,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
      return [...pixel.slice(0,3)];
    }));
  }
  const [front,back,night]=foliagePixels;
  if(back[0][1]<front[0][1]+12||JSON.stringify(back[1])!==JSON.stringify(front[1])||JSON.stringify(night)!==JSON.stringify(front))
    throw Error("Leaf backscatter failed to update or contaminated other materials: "+JSON.stringify(foliagePixels));
  return {results,atelierResults,courtResults,libraryResults,koiResults,screenPixels,spatial,fallbackPixels,hungPixels,cleared,foliagePixels,backend:canvas.dataset.renderer};
}
