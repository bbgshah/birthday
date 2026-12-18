import { DiscreteMixer } from "./discrete";

declare const sampleRate: number;
declare abstract class AudioWorkletProcessor {
  readonly port: MessagePort;
  abstract process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean;
}
declare function registerProcessor(name: string, processor: typeof AudioWorkletProcessor): void;

class AuditoriumProcessor extends AudioWorkletProcessor {
  private readonly mixer = new DiscreteMixer(sampleRate);
  constructor() {
    super();
    this.port.onmessage = ({ data }) => this.mixer.setGain(data?.channel, data?.gain);
  }
  process(inputs: Float32Array[][], outputs: Float32Array[][]) {
    this.mixer.render(inputs, outputs);
    return true;
  }
}
registerProcessor("auditorium-discrete", AuditoriumProcessor);
