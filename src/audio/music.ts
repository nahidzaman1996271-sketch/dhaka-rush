import { clamp } from '../sim/math';

const STEP_SECONDS = 60 / 112 / 4;
const SA = 293.66;
/** Five-note scale, in half steps above the home note. */
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16];
const note = (n: number) => SA * 2 ** (SCALE[n] / 12);

/** An original tune for this game: four bars of sixteen steps. A dot is a rest, a digit is a place on the scale. */
const TUNE = ['0..2..3.4..3..2.', '3..4..5.4..3....', '5..4..3.2..3..4.', '2..1..0...0.1.2.'].join('');
const BASS = ['0.....0...3.....', '0.....0...4.....', '3.....3...0.....', '4.....3...0.....'].join('');
const DRUM = ['G..n..n.G.n..n..', 'G..n..n.G.n.nnn.'].join('');

/** Music in four layers that share one clock. Driving fast brings in the bass and drums; a low clock adds the rattle. */
export class Music {
  private layers: Record<'tune' | 'bass' | 'drum' | 'rush', GainNode>;
  private step = 0;
  private next = 0;
  private energy = 0;

  constructor(private ctx: AudioContext, out: AudioNode, private noise: AudioBuffer) {
    const layer = (level: number) => { const g = ctx.createGain(); g.gain.value = level; g.connect(out); return g; };
    this.layers = { tune: layer(0.5), bass: layer(0), drum: layer(0), rush: layer(0) };
  }

  restart() { this.step = 0; this.next = 0; this.energy = 0; }

  /** Call once a frame. Notes are booked a little early on the sound clock, so a slow frame never breaks the beat. */
  update(speed: number, hurry: boolean, dt: number) {
    this.energy += (speed - this.energy) * (1 - Math.exp(-dt / (speed > this.energy ? 0.7 : 2.2)));
    const now = this.ctx.currentTime, to = (g: GainNode, v: number) => g.gain.setTargetAtTime(v, now, 0.35);
    to(this.layers.bass, 0.75 * clamp((this.energy - 0.12) * 3, 0, 1));
    to(this.layers.drum, 0.8 * clamp((this.energy - 0.35) * 3, 0, 1));
    to(this.layers.rush, hurry ? 0.5 : 0);
    if (this.next < now) this.next = now + 0.06;
    while (this.next < now + 0.3) { this.play(this.step++, this.next); this.next += STEP_SECONDS; }
  }

  private play(step: number, at: number) {
    const tune = TUNE[step % 64], bass = BASS[step % 64], drum = DRUM[step % 32], soft = step % 4 ? 0.75 : 1;
    if (tune !== '.') this.pluck(note(+tune), at, 0.42 * soft);
    if (bass !== '.') this.tone(note(+bass) / 4, note(+bass) / 4, at, 0.42, 0.5, 'triangle', this.layers.bass);
    if (drum === 'G') this.tone(82, 118, at, 0.34, 0.75, 'sine', this.layers.drum);
    if (drum === 'n') { this.tone(430, 405, at, 0.13, 0.26 * soft, 'sine', this.layers.drum); this.tick(at, 0.03, 0.14, this.layers.drum); }
    if (step % 2 === 0) this.tick(at, 0.035, step % 4 ? 0.3 : 0.16, this.layers.rush);
  }

  /** Two slightly detuned strings with a quick, dull tail, like a small folk lute. */
  private pluck(f: number, at: number, loud: number) {
    this.tone(f, f, at, 0.5, loud, 'triangle', this.layers.tune);
    this.tone(f * 2.004, f * 2, at, 0.18, loud * 0.28, 'sawtooth', this.layers.tune);
  }

  private tone(from: number, to: number, at: number, length: number, loud: number, type: OscillatorType, out: AudioNode) {
    const osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + length * 0.6);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(loud, at + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain).connect(out);
    osc.start(at); osc.stop(at + length);
  }

  private tick(at: number, length: number, loud: number, out: AudioNode) {
    const src = this.ctx.createBufferSource(), gain = this.ctx.createGain(), high = this.ctx.createBiquadFilter();
    src.buffer = this.noise;
    high.type = 'highpass'; high.frequency.value = 5200;
    gain.gain.setValueAtTime(loud, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    src.connect(high).connect(gain).connect(out);
    src.start(at, (at * 7) % 1.5, length);
  }
}
