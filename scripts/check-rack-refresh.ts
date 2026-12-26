import * as THREE from "three";
import { Engine } from "../src/rooms/auditorium/studio/engine";
import { buildScene } from "../src/rooms/auditorium/studio/scene";
import { createCinemaPlayer } from "../src/rooms/auditorium/movie";
import { createStemTransport } from "../src/rooms/auditorium/studio/stem-transport";
import { CONTROL_ROOMS } from "../src/rooms/auditorium/layout";
import { isMobileScreen } from "../src/video-render";

// Exercise actual canvas textures and rack geometry, not just the queue
// arithmetic. A silent, locally generated video source simulates playback.
export async function checkRackRefresh(){
  if(!isMobileScreen(navigator))throw Error("Rack upload check needs a mobile browser profile");
  const e=new Engine(),room=CONTROL_ROOMS[0],parent=new THREE.Group(),contents=new THREE.Group();
  const cx=(room.x1+room.x2)/2,cz=(room.z1+room.z2)/2;
  contents.position.set(cx,0,cz);parent.add(contents);
  const movie=createCinemaPlayer(new THREE.Mesh(new THREE.PlaneGeometry(),new THREE.MeshBasicMaterial()));
  const stems=createStemTransport(e);
  const feed=document.createElement("canvas");feed.width=480;feed.height=213;
  const frame=feed.getContext("2d")!;
  const stream=feed.captureStream(15);
  movie.video.srcObject=stream;movie.video.muted=true;movie.video.playsInline=true;movie.video.play().catch(()=>{});
  e.ensure();
  e.set(e.dev("pow"),"main",1);
  const rack=buildScene(contents,e,{feed,movie,stems,programmeFrame:()=>feed,interact(){},inRoom:()=>true});
  const camera=new THREE.PerspectiveCamera(74,1.45,.1,50);
  function aim(rear:boolean){
    camera.position.set(cx+.15,1.65,cz+(rear?-3.25:1.05));
    camera.lookAt(cx+.45,1.7,cz-2.2);
    camera.updateMatrixWorld(true);parent.updateMatrixWorld(true);
  }
  const maps=new Set<THREE.Texture>();
  contents.traverse(object=>{
    if(!(object as THREE.Mesh).isMesh)return;
    const m=(object as THREE.Mesh).material;
    for(const mat of Array.isArray(m)?m:[m]){
      const map=(mat as THREE.MeshBasicMaterial).map;
      if((map as THREE.CanvasTexture)?.isCanvasTexture)maps.add(map!);
    }
  });
  const versions=()=>[...maps].map(t=>t.version);
  const sleep=(ms:number)=>new Promise<void>(resolve=>setTimeout(resolve,ms));
  const front:number[]=[],rear:number[]=[],off:number[]=[];
  let tick=0;
  function step(changes:boolean,counts:number[]){
    const before=versions();
    frame.fillStyle=tick++%2?"#9c6a53":"#415f8b";frame.fillRect(0,0,feed.width,feed.height);
    if(changes)e.set(e.dev("hall-volume"),"master",tick%9-6);
    rack.step(camera,"auditorium");
    counts.push(versions().reduce((n,v,i)=>n+Math.max(0,v-before[i]),0));
  }
  try{
    // Wait for the media frame and initial power sequence; then repeatedly
    // invalidate the rack while it is in the camera frustum.
    aim(false);rack.step(camera,"auditorium");
    for(let i=0;i<42;i++){await sleep(55);step(true,front);}
    aim(true);
    for(let i=0;i<32;i++){await sleep(55);step(true,rear);}
    e.set(e.dev("pow"),"main",0);
    aim(false);
    for(let i=0;i<32;i++){await sleep(105);step(false,off);}
    const peak=Math.max(...front,...rear,...off);
    const sum=(v:number[])=>v.reduce((a,b)=>a+b,0);
    if(peak>3||sum(front)<12||sum(rear)<8||sum(off)<2)
      throw Error("Mobile rack upload budget or repaint progress failed: "+JSON.stringify({front,rear,off,peak}));
    return {textures:maps.size,peak,front:sum(front),rear:sum(rear),poweredOff:sum(off),videoReady:movie.video.readyState};
  }finally{
    movie.video.pause();stream.getTracks().forEach(t=>t.stop());movie.video.srcObject=null;
    await e.ctx?.close().catch(()=>{});
  }
}
