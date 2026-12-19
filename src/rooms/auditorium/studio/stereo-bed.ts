import { HDMI_CHANNELS as bed, CENTRE, HEIGHT, LFE } from "./channels.ts";

// Six analysis bands steer the objects. The audio stays broadband so a
// carriage never has to reproduce just a crossover residual.
export class StereoBed {
  private readonly decay: number;
  private readonly average: number;
  private readonly release: number;
  private readonly warmth: number;
  private readonly air: number;
  private readonly bass: number;
  private readonly rolloff: number;
  private readonly rearL: number;
  private readonly rearR: number;
  private peak=0; private mean=0; private attack=0;
  private lowL=0; private lowR=0; private darkL=0; private darkR=0;
  private sub=0; private rumbleL=0; private rumbleR=0;
  private stateL=0; private stateR=0;
  private midPower=0; private sidePower=0;
  left=0; right=0;

  constructor(rate:number) {
    const lp=(hz:number)=>1-Math.exp(-2*Math.PI*hz/rate);
    const pole=(hz:number)=>Math.tan(Math.PI*hz/rate);
    this.decay=Math.exp(-1/(rate*.004));
    this.average=1-Math.exp(-1/(rate*.035));
    this.release=Math.exp(-1/(rate*.009));
    this.warmth=lp(290); this.air=lp(5400);
    this.bass=lp(95); this.rolloff=lp(85);
    this.rearL=(1-pole(370))/(1+pole(370));
    this.rearR=(1-pole(960))/(1+pole(960));
  }

  render(l:number,r:number,out:Float32Array) {
    const mid=(l+r)*.5, side=(l-r)*.5;
    // Energy steering avoids division by a waveform at each zero crossing.
    this.midPower+=this.average*(mid*mid-this.midPower);
    this.sidePower+=this.average*(side*side-this.sidePower);
    const power=this.midPower+this.sidePower;
    const coherence=Math.max(0,(this.midPower-this.sidePower)/(power+1e-10));
    const level=Math.max(Math.abs(l),Math.abs(r));
    const previous=this.peak;
    this.peak=Math.max(level,this.peak*this.decay);
    this.mean+=this.average*(this.peak-this.mean);
    const onset=Math.max(0,Math.min(1,(level-1.65*Math.max(previous,this.mean))/(level+.0001)*1.8));
    this.attack=Math.max(this.attack*this.release,onset);
    // Keep coherent attacks dry at C without collapsing hard-panned instruments.
    const dry=this.attack*coherence;
    const DryTransientBus=mid*dry;
    const a=l*(1-dry), b=r*(1-dry);
    this.lowL+=this.warmth*(a-this.lowL); this.lowR+=this.warmth*(b-this.lowR);
    this.darkL+=this.air*(a-this.darkL); this.darkR+=this.air*(b-this.darkR);
    const baseL=.9*(a+.13*this.lowL+.15*(a-this.darkL));
    const baseR=.9*(b+.13*this.lowR+.15*(b-this.darkR));
    this.sub+=this.bass*((baseL+baseR)*.5-this.sub);
    for(let i=LFE;i<HEIGHT;i++)out[i]=.32*this.sub;

    // Tap the subs before widening. Reuse the shelf filters so only the
    // upper side signal expands, with a small treble lift on both sides.
    const width=.02*((a-this.lowL)-(b-this.lowR));
    const x=baseL+width+.08*(a-this.darkL);
    const y=baseR-width+.08*(b-this.darkR);
    const common=(x+y)*.5*coherence;
    out[CENTRE]=.62*common+DryTransientBus;
    out[bed[0]]=.79*(x-.31*common);
    out[bed[1]]=.79*(y-.31*common);

    // Retain a softer copy of shared instruments on both sides. Filter only
    // the very low end. Short all-pass sections replace audible rear repeats.
    const sl=x-.52*common, sr=y-.52*common;
    this.rumbleL+=this.rolloff*(sl-this.rumbleL);
    this.rumbleR+=this.rolloff*(sr-this.rumbleR);
    const send=1-.65*this.attack;
    this.left=(sl-this.rumbleL)*send;
    this.right=(sr-this.rumbleR)*send;
    out[bed[4]]=.32*this.left; out[bed[5]]=.32*this.right;
    const backL=this.stateL-this.rearL*this.left, backR=this.stateR-this.rearR*this.right;
    this.stateL=this.left+this.rearL*backL;
    this.stateR=this.right+this.rearR*backR;
    out[bed[6]]=.235*backL; out[bed[7]]=.235*backR;
  }
}
