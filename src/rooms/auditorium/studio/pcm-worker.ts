import { unpackPCM, type PCMFormat } from "./pcm";

type Request = { file: File; format: PCMFormat; frame: number; count: number };
self.onmessage = async ({ data }: MessageEvent<Request>) => {
  try {
    const { file, format, frame, count } = data;
    const offset = format.offset + frame * format.stride;
    const raw = await file.slice(offset, offset + count * format.stride).arrayBuffer();
    const planes = Array.from({ length: format.channels }, () => new Float32Array(count));
    unpackPCM(format, new DataView(raw), planes, count);
    (self as unknown as { postMessage(value: unknown, transfer: ArrayBuffer[]): void }).postMessage(
      { planes, short: raw.byteLength < count * format.stride },
      planes.map(plane => plane.buffer),
    );
  } catch {
    self.postMessage({ error: true });
  }
};
