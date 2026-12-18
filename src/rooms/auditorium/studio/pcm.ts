import { CHANNELS } from "./channels.ts";

export interface PCMFormat {
  channels: number;
  rate: number;
  stride: number;
  bytesPerSample: number;
  encoding: number;
  offset: number;
  frames: number;
}

function fourCC(view: DataView, offset: number) {
  return String.fromCharCode(view.getUint8(offset), view.getUint8(offset + 1), view.getUint8(offset + 2), view.getUint8(offset + 3));
}

export async function readPCM(file: Blob, rate: number): Promise<PCMFormat> {
  const read = async (offset: number, length: number) => new DataView(await file.slice(offset, offset + length).arrayBuffer());
  const header = await read(0, 12);
  if (header.byteLength < 12 || fourCC(header, 0) !== "RIFF" || fourCC(header, 8) !== "WAVE") {
    throw new Error("Open a RIFF PCM WAV file.");
  }
  const end = Math.min(file.size, header.getUint32(4, true) + 8);
  let format: PCMFormat | undefined;
  for (let offset = 12; offset + 8 <= end;) {
    const chunk = await read(offset, 8);
    const kind = fourCC(chunk, 0), size = chunk.getUint32(4, true), start = offset + 8;
    if (start + size > end) break;
    if (kind === "fmt " && size >= 16) {
      const fmt = await read(start, Math.min(size, 40));
      let encoding = fmt.getUint16(0, true);
      if (encoding === 0xfffe) {
        if (size < 40 || fmt.getUint16(16, true) < 22 || fmt.getUint16(18, true) !== fmt.getUint16(14, true) ||
          fmt.getUint16(26, true) || fmt.getUint32(28, true) !== 0x00100000 ||
          fmt.getUint32(32, true) !== 0xaa000080 || fmt.getUint32(36, true) !== 0x719b3800) {
          throw new Error("Unsupported extensible PCM format.");
        }
        encoding = fmt.getUint16(24, true);
      }
      const channels = fmt.getUint16(2, true), fileRate = fmt.getUint32(4, true);
      const stride = fmt.getUint16(12, true), bytesPerSample = fmt.getUint16(14, true) / 8;
      if (channels < CHANNELS.length || channels > CHANNELS.length + 2) throw new Error(`WAV must contain ${CHANNELS.length}, ${CHANNELS.length + 1} or ${CHANNELS.length + 2} channels.`);
      if (fileRate !== rate) throw new Error(`Export the programme at ${rate} Hz to match the sample clock.`);
      if (stride !== channels * bytesPerSample ||
        !(encoding === 1 && (bytesPerSample === 2 || bytesPerSample === 3) || encoding === 3 && bytesPerSample === 4)) {
        throw new Error("Use 16-bit or 24-bit integer PCM, or 32-bit float PCM.");
      }
      format = { channels, rate, stride, bytesPerSample, encoding, offset: 0, frames: 0 };
    }
    if (kind === "data" && format && size >= format.stride && size % format.stride === 0) {
      return { ...format, offset: start, frames: size / format.stride };
    }
    offset = start + size + (size & 1);
  }
  throw new Error("WAV is missing complete PCM frames.");
}

export function unpackPCM(format: PCMFormat, source: DataView, target: Float32Array[], frames: number) {
  const { encoding, stride, bytesPerSample, channels } = format;
  const available = Math.min(frames, Math.floor(source.byteLength / stride));
  for (let channel = 0; channel < channels; channel++) {
    const out = target[channel];
    if (!out) continue;
    const length = Math.min(out.length, available);
    for (let frame = 0, offset = channel * bytesPerSample; frame < length; frame++, offset += stride) {
      let value: number;
      if (encoding === 3) value = source.getFloat32(offset, true);
      else if (bytesPerSample === 2) value = source.getInt16(offset, true) / 32768;
      else value = (source.getUint16(offset, true) | source.getInt8(offset + 2) << 16) / 8388608;
      out[frame] = Number.isFinite(value) ? value : 0;
    }
    out.fill(0, length);
  }
}
