// Test-only source adapter. The production module is copied unchanged except
// for refusing external signaling in these opt-in dev-server iframes.
// Hooks call native wire(), send(), syncShared(), retry() and receive paths.
export function instrumentPartySource(source) {
  function once(marker,replacement){
    if(source.split(marker).length!==2)throw Error("Party harness anchor changed: "+marker);
    source=source.replace(marker,replacement);
  }
  const guard='if(!import.meta.env.DEV||!location.pathname.startsWith("/__party_mesh_check/client"))throw Error("Party harness is development-only");';
  once("async function connect() {","async function connect() {\n  "+guard+"\n  return;\n");
  once("function open(asHost: boolean) {","function open(asHost: boolean) {\n  "+guard+"\n  return;\n");
  // We deliberately leave native retry() and its timer intact; the external
  // peer-opening function above is the only disabled network boundary.
  return source+`
export const __testParty={
 init(id:string,asHost:boolean){
  ${guard}
  peer={id,destroyed:false,disconnected:false,destroy(){this.destroyed=true;}} as unknown as PartyPeer;
  hosting=asHost;
  startParty(id);
 },
 bind(c:unknown){wire(c as DataConnection);},
 freeze(){clearInterval(syncTimer);clearInterval(phoneTimer);},
 tick(){syncShared();tickPose();window.updatePartyAvatars?.(1/60);},
 render(){window.updatePartyAvatars?.(1/60);},
 async capture(){
  const owner=peer;if(!owner?.id||!phoneHeld())return;
  const epoch=localPhone.observe(true);
  await capturePhone(frame=>{if(peer===owner&&phoneHeld()&&localPhone.epoch===epoch)send({k:"phone",id:owner.id,frame,epoch});},epoch+"/"+joinGeneration);
 },
 frame(frame:string,epoch?:number){if(peer?.id)send({k:"phone",id:peer.id,frame,epoch:epoch??localPhone.epoch});},
 hold(){hold();},
 mediaTick(){driveTick();},
 ageAuthority(ms:number){if(last)last={...last,at:performance.now()-ms};driveTick();},
 publish(){publish();},
 inspect(){
  const remote=Object.fromEntries([...avatars].map(([id,a])=>{
   const canvas=a.phone?.display.material.map?.image as HTMLCanvasElement|undefined;
   const screen=canvas?.getContext("2d")?.getImageData(72,155,1,1).data;
   return [id,{holding:a.holding===true,epoch:a.phoneEpoch??null,screen:screen?[...screen.slice(0,3)]:null,
    color:a.phone?.display.material.color.getHex()??null,visible:a.phone?.body.visible??false,seated:a.seated===true}];
  }));
  return {id:peer?.id??null,hosting,members:[...members.keys()].sort(),positions:Object.fromEntries(positions),remote,
   epoch:localPhone.epoch,connections:conns.size,status:partyStatus.textContent,last:last?{...last}:null};
 },
};
`;
}
