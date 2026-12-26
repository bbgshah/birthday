// Display-referred photometric policy shared by the shader and tests.
// Keep authored room calibration at the existing default settings.
export const DISPLAY_PHOTOMETRY={
 sdrExposure:.9,hdrExposure:.7,
 maxLinear:65504,maxExposure:16,
 luma:[.2126,.7152,.0722] as const,
 shadowStart:.035,shadowEnd:.25,
 bloomDisplayThreshold:1.62,bloomDisplayKnee:.405,
 bloomMinThreshold:1.35,bloomMaxThreshold:7.2,
 bloomMinKnee:.18,bloomMaxKnee:1.8,bloomShoulder:4,
 bloomStrength:.13,bloomMobileStrength:.085,bloomMobileShoulder:2.5,bloomRadius:.35,
} as const;
const P=DISPLAY_PHOTOMETRY;
const clamp=(v:number,a:number,b:number)=>Math.min(b,Math.max(a,v));
const finite=(v:number,otherwise=0)=>Number.isFinite(v)?v:otherwise;
export const calibratedExposure=(hdr:boolean)=>hdr?P.hdrExposure:P.sdrExposure;
export const safeExposure=(exposure:number)=>clamp(finite(exposure,P.sdrExposure),0,P.maxExposure);
export const shadowReferenceMultiplier=P.hdrExposure/P.sdrExposure;
function smooth(a:number,b:number,n:number){const t=clamp((n-a)/(b-a),0,1);return t*t*(3-2*t);}
export function filmicChannel(value:number){
 const v=clamp(finite(value),0,P.maxLinear);
 return clamp(v*(v*2.51+.03)/(v*(v*2.43+.59)+.14),0,1);
}
export function displayEncodeChannel(value:number){
 const v=Math.max(0,finite(value));
 return Math.min(v*12.92,Math.max(v,.0031308)**(1/2.4)*1.055-.055);
}
// CPU references for the actual GPU shadow branch: baseline .7 filmic
// and .9 AgX exactly match existing neutral-exposure settings, but neither
// branch ignores an explicit exposure change.
export function shadowReferenceChannel(scene:number,exposure:number){
 return filmicChannel(clamp(clamp(finite(scene),0,P.maxLinear)*safeExposure(exposure),0,P.maxLinear)*shadowReferenceMultiplier);
}
export function shadowAgxWeight(luminance:number,exposure:number){
 return smooth(P.shadowStart,P.shadowEnd,clamp(finite(luminance),0,P.maxLinear)*safeExposure(exposure)/P.sdrExposure);
}
export function roomBloomProfile(exposure:number){
 // The raw scene threshold and its transition scale with exposure. Keep
 // ordinary diffuse white below the gate even at aggressive exposure EVs.
 const e=Math.max(.05625,safeExposure(exposure));
 const threshold=clamp(P.bloomDisplayThreshold/e,P.bloomMinThreshold,P.bloomMaxThreshold);
 const knee=clamp(P.bloomDisplayKnee/e,P.bloomMinKnee,P.bloomMaxKnee);
 return {threshold,knee};
}
// Soft compression preserves the source's RGB ratios and smoothly closes
// on a finite upper radiance rather than clipping channels independently.
// This affects only the halo source, not the original rendered highlights.
export function bloomSourceGain(luminance:number,threshold:number,mobile=false){
 const L=clamp(finite(luminance),0,P.maxLinear),start=clamp(finite(threshold,1.8),P.bloomMinThreshold,P.bloomMaxThreshold)*(mobile?P.bloomMobileShoulder:P.bloomShoulder);
 const over=Math.max(0,L-start);
 return Math.min(1,(start+over/(1+over/start))/Math.max(L,1e-6));
}
