import * as THREE from "three";
import {openRoomRenderer} from "../src/rooms/renderer";
import {installFixtureLighting} from "../src/rooms/mansion/lighting";
import {installLightProbes} from "../src/rooms/mansion/light-probes";
import {housePower,shareHousePower} from "../src/rooms/mansion/power";
import {LightingSceneModel,LIGHTING_SCENES} from "../src/rooms/mansion/lighting-scene-model.ts";
import {cinemaWorld} from "../src/rooms/mansion/basement";
import {AUDITORIUM as A,CONTROL_ROOMS,DECK_Y,LISTENER,TIER_Y} from "../src/rooms/auditorium/layout.ts";
import {lightingScenesPanel} from "../src/rooms/auditorium/studio/console/lighting-scenes-ui.ts";
import {buildStudioLighting} from "../src/rooms/auditorium/studio/lighting.ts";

/** Real baked-light shader swatches (no substitute live lighting), phase
 * protocol using the actual housePower channel and the native studio app. */
export async function checkLightingScenes(){
 const canvas=document.createElement("canvas");document.body.append(canvas);
 const {output}=await openRoomRenderer(canvas,{forceWebGL:true}),renderer=output.renderer,scene=new THREE.Scene(),root=new THREE.Group();
 renderer.setSize(128,128,false);scene.add(root);scene.background=new THREE.Color(0);
 const studio=CONTROL_ROOMS[0];
 const points=[cinemaWorld({x:LISTENER.x+1.1,y:DECK_Y+.065,z:A.z}),cinemaWorld({x:(studio.x1+studio.x2)/2,y:TIER_Y+.065,z:(studio.z1+studio.z2)/2}),{x:18,y:.055,z:5}];
 for(const p of points){const tile=new THREE.Mesh(new THREE.PlaneGeometry(.8,.8),new THREE.MeshStandardMaterial({color:0xe9e9e9,roughness:1}));tile.rotation.x=-Math.PI/2;tile.position.set(p.x,p.y,p.z);root.add(tile);}
 installFixtureLighting(root);await installLightProbes(scene,[root]);
 const camera=new THREE.OrthographicCamera(-1,1,1,-1,.01,20);camera.up.set(0,0,-1);
 const gl=renderer.getContext() as WebGL2RenderingContext;
 const measure=()=>points.map(p=>{camera.position.set(p.x,p.y+3,p.z);camera.lookAt(p.x,p.y,p.z);renderer.render(scene,camera);const rgba=new Uint8Array(4);gl.readPixels(64,64,1,1,gl.RGBA,gl.UNSIGNED_BYTE,rgba);return .2126*rgba[0]+.7152*rgba[1]+.0722*rgba[2];});
 const near=(a:number,b:number,e=1e-6)=>{if(Math.abs(a-b)>e)throw Error(`Value ${a} != ${b}`);};
 housePower.set("master",true);housePower.set("auditorium",true);housePower.set("studio",true);housePower.set("studioCeiling",true);housePower.set("studioStrip",true);
 const baseline={...housePower.state};
 // The native AV panel selects the same shared scene as Home.
 const app=lightingScenesPanel();app.panel.hidden=false;document.body.append(app.panel);
 const select=(name:string)=>{const button=[...app.panel.querySelectorAll("button")].find(b=>b.textContent===name);if(!button)throw Error("Missing scene button "+name);button.click();};
 select("Exit");housePower.updateLighting(performance.now()+LIGHTING_SCENES.exit.duration+100);const entry=measure();
 let controlNotifications=0,lightNotifications=0,sceneNotifications=0;
 const stopControls=housePower.listen(()=>controlNotifications++),stopLights=housePower.listenLighting(()=>lightNotifications++),stopScene=housePower.listenLightingStatus(()=>sceneNotifications++);
 select("Film");const at=performance.now(),initial=housePower.brightness("auditorium");
 housePower.updateLighting(at+LIGHTING_SCENES.film.duration*.5);const mid=measure(),midLevel=housePower.brightness("auditorium");
 housePower.updateLighting(at+LIGHTING_SCENES.film.duration+100);const film=measure();
 near(housePower.brightness("auditorium"),.07);near(housePower.pendantBrightness(),0);near(housePower.brightness("studioCeiling"),.12);near(housePower.brightness("studioStrip"),.52);
 if(!Object.entries(baseline).every(([key,v])=>housePower.state[key as keyof typeof housePower.state]===v))throw Error("Preset changed a physical breaker");
 if(!(entry[0]>mid[0]&&mid[0]>film[0]&&entry[1]>film[1]&&Math.abs(entry[2]-film[2])<1.5))throw Error("Baked light fade/isolation failed: "+JSON.stringify({entry,mid,film}));
 if(!(initial>midLevel&&midLevel>.07&&controlNotifications===0&&sceneNotifications===2&&lightNotifications>=3))throw Error("Unexpected preset phase/control notification behavior");
 stopControls();stopLights();stopScene();
 // Native diffuser materials use linear brightness rather than merely a
 // binary color switch. A standalone studio fixture batch is sufficient.
 const fixtureGroup=new THREE.Group();buildStudioLighting(fixtureGroup,8,5);const lenses:THREE.Color[]=[];
 fixtureGroup.traverse(o=>{const material=(o as THREE.Mesh).material;if(material instanceof THREE.MeshBasicMaterial&&!lenses.includes(material.color))lenses.push(material.color);});
 const dim=lenses.map(c=>c.getHex());
 housePower.set("studioCeiling",false);near(housePower.brightness("studioCeiling"),0);
 housePower.set("studioCeiling",true);near(housePower.brightness("studioCeiling"),1);near(housePower.brightness("studioStrip"),.52);
 if(!lenses.some((c,i)=>c.getHex()!==dim[i]))throw Error("Physical studio lens did not respond");
 const manual=measure();if(manual[1]<=film[1])throw Error("Manual studio ceiling did not immediately restore baked energy");
 housePower.set("auditorium",false);near(housePower.brightness("auditorium"),0);near(housePower.pendantBrightness(),0);
 housePower.set("auditorium",true);near(housePower.brightness("auditorium"),1);near(housePower.pendantBrightness(),1);
 // A late peer receives the host's in-progress phase, not an elapsed
 // wall-clock timestamp. Use the real shared channel, then request a scene.
 shareHousePower();const channel=(window as unknown as {SyncShared:{housePower:{get():Record<string,unknown>;set(v:Record<string,unknown>):void;guestPatch(v:Record<string,unknown>):Record<string,unknown>}}}).SyncShared.housePower;
 const host=new LightingSceneModel();host.begin(["late-host","intermission"],0);host.advance(850);
 channel.set({...channel.get(),lightingRequest:host.requestWire(),lightingPhase:host.phaseWire()});
 near(housePower.brightness("auditorium"),host.factor("auditorium"));near(housePower.pendantBrightness(),host.factor("hallPendant"));
 const patch=channel.guestPatch({lightingRequest:["guest-request","preShow"],lightingPhase:host.phaseWire(),cinemaAV:baseline.cinemaAV});
 if(Object.hasOwn(patch,"lightingPhase"))throw Error("Guest can publish an authoritative phase");
 channel.set({...channel.get(),...patch});if(housePower.lightingScene()!=="preShow")throw Error("Guest scene request not accepted");
 return {entry,mid,film,manual,controlNotifications,sceneNotifications,lightNotifications,lateJoin:true,manualOverride:true,unrelatedEstateUnchanged:true};
}
