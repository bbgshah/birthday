// Approximate framebuffer allocation separately from backend resource
// telemetry. These ceilings are policy estimates, not driver memory queries.
export type AttachmentProfile = { samples: number; hdr: boolean; effects: boolean; advanced: boolean; mobile: boolean };
export function attachmentBytesPerPixel(p: AttachmentProfile) {
  const color = p.hdr ? 8 : 4;
  // HDR/linear intermediates use half-float; budget a conservative extra
  // resolved target plus depth even if individual backends reuse these.
  const intermediate = 8;
  const samples = Math.max(1, Math.min(8, Math.floor(p.samples) || 1));
  const sceneSamples = p.advanced ? 1 : samples;
  let bytes = color + (intermediate + 4) * sceneSamples + (samples > 1 ? intermediate : 0);
  if (p.effects) {
    bytes += intermediate + 4; // post scene color/depth
    const bloomScale = p.mobile ? .25 : .5;
    bytes += Math.ceil(intermediate * 3 * bloomScale * bloomScale * 4 / 3);
    if (p.advanced) bytes += 8 + 4 + intermediate; // normal, AO/blur, display RTT
  }
  return bytes;
}
export function estimateAttachmentBytes(width: number, height: number, ratio: number, profile: AttachmentProfile) {
  return Math.max(1, Math.floor(width * ratio)) * Math.max(1, Math.floor(height * ratio)) * attachmentBytesPerPixel(profile);
}
export function attachmentScale(width: number, height: number, requested: number, profile: AttachmentProfile, maxDimension = Infinity) {
  // Keep high resolution on the normal inexpensive path. Multisampling,
  // HDR and extra post-process targets consume more bytes than pixels alone.
  const budget = (profile.mobile ? 88 : 320) * 1024 * 1024;
  const area = Math.max(1, width * height);
  return Math.min(requested, Math.sqrt(budget / (area * attachmentBytesPerPixel(profile))), maxDimension / Math.max(1, width, height));
}
export function positiveMetric(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.round(value) : 0;
}
export function rendererMemoryEstimate(memory: Record<string, unknown>, attachments: number) {
  return {
    textureBytes: positiveMetric(memory.texturesSize),
    geometryBytes: positiveMetric(memory.attributesSize) + positiveMetric(memory.indexAttributesSize),
    trackedBytes: positiveMetric(memory.total),
    estimatedAttachmentBytes: positiveMetric(attachments),
    textures: positiveMetric(memory.textures),
    renderTargets: positiveMetric(memory.renderTargets),
  };
}
