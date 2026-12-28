import { clamp } from '../sim/math';
import { FEEL, type Van } from '../sim/van';
import { Music } from './music';
import { LINES, MOMENTS, Mouth, SPEAKERS, type Moment } from './voices';

/** Where a voice comes from: metres away, and -1 for left to 1 for right. */
export interface Place { far: number; side: number }
const HERE: Place = { far: 0, side: 0 };

/** All sound is made here with the Web Audio API. Only the voices are recordings. */
export class Sound {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private out!: GainNode;
  private musicBus!: GainNode;
  private music!: Music;
  private motor!: OscillatorNode;
  private whine!: OscillatorNode;
  private motorGain!: GainNode;
  private whineGain!: GainNode;
  private skid!: GainNode;
  private hornGain!: GainNode;
  private shower!: GainNode;
  private patter!: GainNode;
  private bandStep = 0;
  private bandNext = 0;
  private noise!: AudioBuffer;
  private on = { sound: true, music: true, voices: true };
  private voiceBus!: GainNode;
  private lines = new Map<number, AudioBuffer>();
  private mouth = new Mouth();
  private voice: AudioBufferSourceNode | null = null;
  /** Reads the finished mix. Used by checks, never by the game. */
  meter!: AnalyserNode;

  /** Browsers allow sound only after a key press or a click. */
  start() {
    if (this.ctx) { void this.ctx.resume(); return; }
    const ctx = (this.ctx = new AudioContext());
    // Effects and music meet in the master. The limiter is only a safety net against several crashes at once.
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -5; limit.knee.value = 3; limit.ratio.value = 16; limit.attack.value = 0.002; limit.release.value = 0.12;
    this.master = ctx.createGain();
    this.out = ctx.createGain();
    this.out.gain.value = 0.55;
    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = this.on.music ? 0.3 : 0;
    this.meter = ctx.createAnalyser();
    this.master.gain.value = this.on.sound ? 1 : 0;
    this.voiceBus = ctx.createGain();
    this.voiceBus.gain.value = 0.95;
    this.voiceBus.connect(this.master);
    this.out.connect(this.master); this.musicBus.connect(this.master);
    for (const file of Object.keys(LINES)) void this.load(Number(file));
    // Three quarters leaves room, so the loudest moment stays under the usual limit for games (-1 dB).
    const room = ctx.createGain();
    room.gain.value = 0.75;
    this.master.connect(limit).connect(room).connect(this.meter).connect(ctx.destination);
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let n = 0; n < data.length; n++) data[n] = Math.random() * 2 - 1;

    this.music = new Music(ctx, this.musicBus, this.noise);
    [this.motor, this.motorGain] = this.tone('sawtooth', 50, 420);
    [this.whine, this.whineGain] = this.tone('triangle', 300, 2400);
    this.skid = this.hiss('bandpass', 1500, 0.9);
    this.hiss('lowpass', 260, 0.5).gain.value = 0.05;
    this.shower = this.hiss('lowpass', 900, 0.3);
    this.patter = this.hiss('bandpass', 4200, 0.5);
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

  update(van: Van, driving: number, horn: boolean, playing: boolean, hurry: boolean, dt: number) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime, fast = clamp(Math.abs(van.forward) / FEEL.topSpeed, 0, 1), on = playing ? 1 : 0;
    const to = (p: AudioParam, v: number, quick = 0.05) => p.setTargetAtTime(v, now, quick);
    to(this.motor.frequency, 42 + fast * 95);
    to(this.motorGain.gain, on * (0.05 + Math.abs(driving) * 0.07 + fast * 0.05));
    to(this.whine.frequency, 260 + fast * 760);
    to(this.whineGain.gain, on * fast * (0.018 + Math.abs(driving) * 0.022));
    to(this.skid.gain, on * clamp((Math.abs(van.sliding) - 1.4) / 6, 0, 1) * 0.3);
    to(this.hornGain.gain, on * (horn ? 0.3 : 0), 0.012);
    this.music.update(playing ? fast : 0, playing && hurry, dt);
  }

  /** Rain on the road and on the roofs. */
  rain(hard: number, playing: boolean) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime, on = playing ? hard : 0;
    this.shower.gain.setTargetAtTime(on * 0.2, now, 0.3);
    this.patter.gain.setTargetAtTime(on * on * 0.075, now, 0.3);
  }

  /** Far thunder: a long low rumble that comes in waves. */
  thunder() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + 0.5 + Math.random(), src = this.ctx.createBufferSource(), low = this.ctx.createBiquadFilter(), gain = this.ctx.createGain();
    src.buffer = this.noise; src.loop = true;
    low.type = 'lowpass'; low.frequency.setValueAtTime(210, t); low.frequency.exponentialRampToValueAtTime(60, t + 3);
    gain.gain.setValueAtTime(0.0001, t);
    for (const [at, v] of [[0.12, 0.75], [0.5, 0.28], [0.8, 0.6], [1.5, 0.2], [2, 0.32], [3.4, 0.001]]) gain.gain.exponentialRampToValueAtTime(v, t + at);
    src.connect(low).connect(gain).connect(this.out);
    src.start(t, Math.random()); src.stop(t + 3.5);
  }

  /** The wedding band: two drum hands and a reed that plays an own little tune. `near` is 0 (silent) to 1. Call it every frame. */
  band(near: number, dancing: boolean) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime, beat = dancing ? 0.125 : 0.145;
    if (near <= 0.01) { this.bandNext = 0; return; }
    if (this.bandNext < now) this.bandNext = now + 0.05;
    for (; this.bandNext < now + 0.2; this.bandNext += beat, this.bandStep++) {
      const s = this.bandStep, at = this.bandNext - now, low = 'X..x..X.X.x.X...'[s % 16], high = '..o.oo.o..o.oo.o'[s % 16], tune = '5.6.8.654.5.3...3.4.5.653.2.1...'[s % 32];
      if (low !== '.') this.note(low === 'X' ? 118 : 100, at, 0.2, (low === 'X' ? 0.5 : 0.3) * near, 'sine', 52);
      if (high !== '.') { this.note(410 + Math.random() * 20, at, 0.045, 0.15 * near, 'square', 300); this.note(860, at, 0.03, 0.09 * near, 'triangle', 600); }
      if (tune !== '.') { const f = 293.66 * 2 ** ([0, 0, 2, 4, 5, 7, 9, 11, 12][Number(tune)] / 12); this.note(f * 0.97, at, beat * 1.9, 0.055 * near, 'sawtooth', f); this.note(f * 2.01, at, beat * 1.7, 0.02 * near, 'square'); }
    }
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

  /** Each crash is a little higher or lower, so the same sound never repeats exactly. */
  hit(force: number) { const p = 0.88 + Math.random() * 0.24; this.note(110 * p, 0, 0.22, clamp(force / 12, 0.1, 0.7), 'sine', 38); this.note(230 * p, 0, 0.07, clamp(force / 20, 0.05, 0.3), 'square', 90); }
  /** A tyre against a kerb stone. */
  kerb(force: number) { this.note(82 + Math.random() * 14, 0, 0.12, clamp(force / 22, 0.08, 0.4), 'sine', 46); this.note(300, 0.01, 0.04, clamp(force / 60, 0.02, 0.12), 'square', 140); }
  /** Rickshaws ring a bell; everything else has a horn. Quieter from far away. */
  honk(kind: 'rickshaw' | 'cng' | 'bus', far: number) {
    const loud = clamp(1 - far / 40, 0, 1);
    if (!loud) return;
    if (kind === 'rickshaw') for (const at of [0, 0.13, 0.26]) this.note(2350, at, 0.22, 0.09 * loud, 'sine');
    else for (const at of [0, 0.2]) this.note(kind === 'bus' ? 233 : 415, at, 0.16, 0.13 * loud, 'sawtooth');
  }
  smash() { for (let n = 0; n < 3; n++) this.note(380 + Math.random() * 500, n * 0.035, 0.07, 0.14, 'square', 200); }
  crateLost() { this.note(420, 0, 0.3, 0.3, 'triangle', 150); this.note(150, 0.22, 0.14, 0.4, 'sine', 60); }
  /** Rises with every perfect delivery in a row. */
  delivered(crates: number, streak: number) { const up = 2 ** ((Math.min(streak, 6) - (streak ? 1 : 0)) / 6); [587, 740, 880, 1175].slice(0, crates + 1).forEach((f, n) => this.note(f * up, n * 0.085, 0.4, 0.26)); }
  /** Coins and a cheer. */
  gift() { [784, 988, 1175, 1568].forEach((f, n) => this.note(f, n * 0.06, 0.35, 0.2)); for (let n = 0; n < 5; n++) this.note(300 + Math.random() * 260, 0.15 + n * 0.05, 0.3, 0.05, 'sawtooth', 420 + Math.random() * 200); }
  /** A spanner turning, then a click. */
  fit() { for (let n = 0; n < 4; n++) this.note(1500 + n * 90, n * 0.07, 0.03, 0.1, 'square', 900); this.note(520, 0.34, 0.12, 0.3, 'triangle', 260); this.note(1047, 0.42, 0.35, 0.16); }
  /** Two quick bell strokes: the newspaper boy has something to say. */
  news() { for (const at of [0, 0.16]) this.note(1320, at, 0.3, 0.12, 'sine'); }
  tick() { this.note(880, 0, 0.06, 0.16, 'square'); }
  over() { [392, 330, 262].forEach((f, n) => this.note(f, n * 0.2, 0.5, 0.28)); }

  /** Wings of birds taking off. */
  flap(many: number) { for (let n = 0; n < clamp(many * 2, 5, 14); n++) this.note(150 + Math.random() * 130, n * 0.045 + Math.random() * 0.02, 0.045, 0.1, 'triangle', 70); }
  /** Kaa, kaa. */
  caw(far: number) {
    const loud = clamp(1 - far / 45, 0, 1) * 0.07, f = 470 + Math.random() * 90;
    if (loud) for (let n = 0; n < 2 + Math.random() * 2; n++) { this.note(f, n * 0.34, 0.2, loud, 'sawtooth', f * 0.72); this.note(f * 1.52, n * 0.34, 0.17, loud * 0.6, 'square', f); }
  }

  /** Somebody talking: a short mumble for every few letters, as in old adventure games. */
  talk(pitch: number, letters: number) { if (this.voice) return; for (let n = 0; n < clamp(Math.round(letters / 7), 3, 13); n++) { const f = pitch * (0.88 + Math.random() * 0.34); this.note(f, n * 0.085 + Math.random() * 0.02, 0.09, 0.13, 'triangle', f * (0.85 + Math.random() * 0.3)); this.note(f * 2.6, n * 0.085, 0.05, 0.03, 'sawtooth'); } }

  /** Someone shouting "Oi!" as they jump aside. */
  shout() { const f = 210 + Math.random() * 190; this.note(f, 0, 0.09, 0.14, 'sawtooth', f * 1.35); this.note(f * 1.35, 0.08, 0.2, 0.16, 'sawtooth', f * 0.85); }

  /** A line that fails to load is simply never heard. */
  private async load(file: number) {
    try {
      const got = await fetch(`${import.meta.env.BASE_URL}voices/${file}.mp3`);
      if (got.ok) this.lines.set(file, await this.ctx!.decodeAudioData(await got.arrayBuffer()));
    } catch { /* the game works without voices */ }
  }

  /** Somebody says something. Gives back the line and how long its caption should stay, or null if nobody speaks. */
  say(moment: Moment, place: Place = HERE): { file: number; seconds: number } | null {
    const { ctx } = this;
    if (!ctx || !this.on.sound || !this.on.voices) return null;
    const { wait, by } = MOMENTS[moment], { pitch } = SPEAKERS[by], file = this.mouth.pick(moment, ctx.currentTime, n => (this.lines.get(n)?.duration ?? 0) / pitch);
    if (file === null) return null;
    this.hush();
    const line = this.lines.get(file)!, long = line.duration / pitch;
    const src = ctx.createBufferSource(), near = ctx.createGain(), pan = ctx.createStereoPanner(), from = ctx.currentTime + wait, to = from + long, { music, out } = { music: this.musicBus.gain, out: this.out.gain };
    src.buffer = line;
    src.playbackRate.value = pitch;
    near.gain.value = clamp(1.1 - place.far / 40, 0.3, 1);
    pan.pan.value = clamp(place.side, -1, 1) * 0.6;
    src.connect(near).connect(pan).connect(this.voiceBus);
    src.start(from);
    this.voice = src;
    // Everything else steps back while somebody speaks.
    out.setTargetAtTime(0.36, from, 0.06); out.setTargetAtTime(0.55, to, 0.2);
    if (this.on.music) { music.setTargetAtTime(0.13, from, 0.06); music.setTargetAtTime(0.3, to, 0.3); }
    src.onended = () => { if (this.voice === src) this.voice = null; };
    return { file, seconds: wait + long + 0.5 };
  }

  /** Stops the speaker in the middle of a word and lets the other sounds come back. */
  hush() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.voice) { this.voice.onended = null; this.voice.stop(); this.voice = null; }
    for (const [gain, full] of [[this.out.gain, 0.55], [this.musicBus.gain, this.on.music ? 0.3 : 0]] as const) { gain.cancelScheduledValues(now); gain.setTargetAtTime(full, now, 0.1); }
  }

  /** For a new run. */
  freshVoice() { this.hush(); this.mouth.reset(); }

  /** A soft thump and a surprised "Aah!" */
  knock() { const f = 330 + Math.random() * 150; this.note(95, 0, 0.18, 0.6, 'sine', 42); this.note(f, 0.03, 0.34, 0.17, 'sawtooth', f * 0.55); }

  set(sound: boolean, music: boolean, voices: boolean) {
    this.on = { sound, music, voices };
    if (!this.ctx) return;
    this.master.gain.setTargetAtTime(sound ? 1 : 0, this.ctx.currentTime, 0.02);
    this.musicBus.gain.setTargetAtTime(music ? 0.3 : 0, this.ctx.currentTime, 0.1);
    if (!voices || !music) this.hush();
  }

  pause() { void this.ctx?.suspend(); }
  resume() { void this.ctx?.resume(); }
}
