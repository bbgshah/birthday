// The display's dynamic-range media query is only a prerequisite. The
// browser must also accept an extended-range floating-point GPU canvas.
export type HdrStatus = "checking" | "ready" | "display-sdr" | "webgpu-unavailable" | "apple-protected" | "canvas-sdr" | "unverified";

export function hdrEligibility({highDynamicRange,hasWebGPU,appleProtected}: {
  highDynamicRange:boolean;hasWebGPU:boolean;appleProtected:boolean;
}): HdrStatus {
  if(!highDynamicRange)return "display-sdr";
  if(appleProtected)return "apple-protected";
  if(!hasWebGPU)return "webgpu-unavailable";
  return "checking";
}

export function isExtendedHdrCanvas(configuration?: {
  format?:string; toneMapping?:{mode?:string};
} | null) {
  return configuration?.format === "rgba16float" && configuration.toneMapping?.mode === "extended";
}

export function hdrStatusText(status: HdrStatus): string {
  switch(status){
    case "checking": return "Checking actual browser HDR output…";
    case "ready": return "Extended HDR canvas confirmed. The game checks again at launch.";
    case "display-sdr": return "This display reports standard dynamic range. HDR presets are previewed in SDR.";
    case "webgpu-unavailable": return "HDR display detected, but browser WebGPU is unavailable. The game uses SDR.";
    case "apple-protected": return "HDR display detected. The protected iPhone/iPad graphics path uses SDR.";
    case "canvas-sdr": return "HDR display detected, but extended WebGPU canvas output is unavailable. The game uses SDR.";
    case "unverified": return "HDR canvas could not be verified. The game retries the capability check at launch and falls back to SDR if needed.";
  }
}
