import { clamp } from '../sim/math';
import { FEEL, type Van } from '../sim/van';

/** All sound is made here with the Web Audio API. There are no sound files. */
export class Sound {
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  private motor!: OscillatorNode;
  private whine!: OscillatorNode;
  private motorGain!: GainNode;
  private whineGain!: GainNode;
  private skid!: GainNode;
  private hornGain!: GainNode;
  private noise!: AudioBuffer;
  muted = false;

  /** Browsers allow sound only after a key press or a click. */
  start() {
    if (this.ctx) { void this.ctx.resume(); return; }
    const ctx = (this.ctx = new AudioContext());
    const squash = ctx.createDynamicsCompressor();
    this.out = ctx.createGain();
    this.out.gain.value = this.muted ? 0 : 0.6;
    this.out.connect(squash).connect(ctx.destination);
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let n = 0; n < data.length; n++) data[n] = Math.random() * 2 - 1;

    [this.motor, this.motorGain] = this.tone('sawtooth', 50, 420);
    [this.whine, this.whineGain] = this.tone('triangle', 300, 2400);
    this.skid = this.hiss('bandpass', 1500, 0.9);
    this.hiss('lowpass', 260, 0.5).gain.value = 0.05;
    this.hornGain = ctx.createGain();
    this.hornGain.gain.value = 0;
    const reed = ctx.createBiquadFilter();
    reed.type = 'bandpass'; reed.frequency.value = 1100; reed.Q.value = 0.8;
    for (const f of [392, 494]) { const osc = ctx.createOscillator(); osc.type = 'square'; osc.frequency.value = f; osc.connect(reed); osc.start(); }
    reed.connect(this.hornGain).connect(this.out);
  }

  private tone(type: OscillatorType, from: number, cutoff: number): [OscillatorNode, GainNode] {
    const osc = this.ctx!.createOscillator(), gain = this.ctx!.createGain(), filter = this.ctx!.createBiquadFilter();
    osc.type = type; osc.frequency.value = from;
    filter.type = 'lowpass'; filter.frequency.value = cutoff;
    gain.gain.value = 0;
    osc.connect(filter).connect(gain).connect(this.out);
    osc.start();
    return [osc, gain];
  }

  private hiss(type: BiquadFilterType, frequency: number, q: number): GainNode {
    const src = this.ctx!.createBufferSource(), filter = this.ctx!.createBiquadFilter(), gain = this.ctx!.createGain();
    src.buffer = this.noise; src.loop = true;
    filter.type = type; filter.frequency.value = frequency; filter.Q.value = q;
    gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(this.out);
    src.start();
    return gain;
  }

  update(van: Van, driving: number, horn: boolean, playing: boolean) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime, fast = clamp(Math.abs(van.forward) / FEEL.topSpeed, 0, 1), on = playing ? 1 : 0;
    const to = (p: AudioParam, v: number, quick = 0.05) => p.setTargetAtTime(v, now, quick);
    to(this.motor.frequency, 42 + fast * 95);
    to(this.motorGain.gain, on * (0.05 + Math.abs(driving) * 0.07 + fast * 0.05));
    to(this.whine.frequency, 260 + fast * 760);
    to(this.whineGain.gain, on * fast * (0.018 + Math.abs(driving) * 0.022));
    to(this.skid.gain, on * clamp((Math.abs(van.sliding) - 1.4) / 6, 0, 1) * 0.3);
    to(this.hornGain.gain, on * (horn ? 0.3 : 0), 0.012);
  }

  private note(frequency: number, at: number, length: number, volume: number, type: OscillatorType = 'triangle', slideTo = frequency) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + at, osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, t);
    osc.frequency.exponentialRampToValueAtTime(slideTo, t + length);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + length);
    osc.connect(gain).connect(this.out);
    osc.start(t); osc.stop(t + length);
  }

  hit(force: number) { this.note(110, 0, 0.22, clamp(force / 12, 0.1, 0.7), 'sine', 38); this.note(230, 0, 0.07, clamp(force / 20, 0.05, 0.3), 'square', 90); }
  smash() { for (let n = 0; n < 3; n++) this.note(380 + Math.random() * 500, n * 0.035, 0.07, 0.14, 'square', 200); }
  crateLost() { this.note(420, 0, 0.3, 0.3, 'triangle', 150); this.note(150, 0.22, 0.14, 0.4, 'sine', 60); }
  delivered(crates: number) { [523, 659, 784, 1047].slice(0, crates + 1).forEach((f, n) => this.note(f, n * 0.085, 0.4, 0.28)); }
  tick() { this.note(880, 0, 0.06, 0.16, 'square'); }
  over() { [392, 330, 262].forEach((f, n) => this.note(f, n * 0.2, 0.5, 0.28)); }

  toggle() {
    this.muted = !this.muted;
    if (this.ctx) this.out.gain.value = this.muted ? 0 : 0.6;
    return this.muted;
  }
}
