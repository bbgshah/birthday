import {doorwayAperture,equalPowerMix,octaveMix,clamp01} from "../../../audio-model.ts";
import {AUDITORIUM,CONTROL_ROOMS,TIER_Y,controlDoorZ} from "../layout.ts";
import {access} from "../service-route.ts";
type Point={x:number;y:number;z:number};
export type ListeningZone="hall"|"studio"|"gallery"|"lift";
export function hallListeningProfile(zone:ListeningZone,p:Point,open:number){
  if(zone==="hall"){
    // Upholstered seating and treated sidewalls absorb late energy. A
    // listener on the higher reflective deck hears a longer tail than a
    // listener beside the absorbers; direct calibrated gain is untouched.
    const side=Math.min(Math.abs(p.z-AUDITORIUM.z1),Math.abs(p.z-AUDITORIUM.z2));
    const wall=clamp01(1-side/3.4),seating=clamp01(1-(p.y-1.6)/7);
    const shortMix=clamp01(.14+.52*wall+.26*seating);
    return {gain:1,sub:1,cutoff:20000,wet:1,wetCutoff:octaveMix(7200,4400,shortMix),shortMix};
  }
  // The source-side gallery remains audible, even when the access door is
  // closed. The studio window and lift cabin admit much less upper-band
  // energy. A nearby opening restores the direct component, not room gain.
  const studio=CONTROL_ROOMS[0];
  const distance=zone==="gallery"?Math.hypot(p.x-access,p.z-AUDITORIUM.z1,p.y-1.6):
    zone==="studio"?Math.hypot(p.x-studio.doorX,p.z-controlDoorZ(studio),p.y-TIER_Y-1.6):0;
  const t=doorwayAperture(open,distance,zone==="gallery"?6:5);
  const profile=zone==="gallery"?{closed:.50,open:.82,bass:.70,openBass:.89,cutoff:2600,openCutoff:11000,wet:.68,wetCutoff:3800,shortMix:.24}:
    zone==="studio"?{closed:.40,open:.68,bass:.55,openBass:.77,cutoff:2100,openCutoff:9000,wet:.52,wetCutoff:3400,shortMix:.88}:
    {closed:.12,open:.70,bass:.28,openBass:.80,cutoff:720,openCutoff:8000,wet:.74,wetCutoff:2600,shortMix:.36};
  return {gain:equalPowerMix(profile.closed,profile.open,t),sub:equalPowerMix(profile.bass,profile.openBass,t),
    cutoff:octaveMix(profile.cutoff,profile.openCutoff,t),wet:profile.wet,wetCutoff:profile.wetCutoff,shortMix:profile.shortMix};
}
