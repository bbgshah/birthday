import { Upmixer } from "./upmix";

declare const sampleRate: number;
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}
declare function registerProcessor(name: string, processor: typeof AudioWorkletProcessor): void;

class AuditoriumUpmixer extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: "crossover", defaultValue: 80, minValue: 40, maxValue: 150, automationRate: "k-rate" },
      { name: "ambientThreshold", defaultValue: .45, minValue: 0, maxValue: 2, automationRate: "k-rate" },
      { name: "decorrelation", defaultValue: .65, minValue: 0, maxValue: 1, automationRate: "k-rate" },
    ];
  }

  private readonly dsp = new Upmixer(sampleRate);
  constructor() {
    super();
    this.port.onmessage = ({ data }) => this.dsp.setTrim(data.channel, data.dB);
  }

  process(inputs: Float32Array[][], outputs: Float32Array[][], parameters: Record<string, Float32Array>) {
    const input = inputs[0];
    this.dsp.process(input[0], input[1], outputs[0], outputs[1],
      parameters.crossover[0], parameters.ambientThreshold[0], parameters.decorrelation[0]);
    return true;
  }
}
registerProcessor("auditorium-20-4-12", AuditoriumUpmixer);
