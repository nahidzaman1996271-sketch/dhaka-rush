import { BLOCKS, CROSSINGS, crossing, HALF, PITCH, ROAD } from './city';
import { between, clamp, distance, lerp, pick, type Random, type Vec } from './math';
import type { Run } from './run';
import { GROOM } from './walkers';
import { fillRoad, KINDS, onRoad, type Vehicle } from './traffic';

/** Things the city can do to you. 'calm' means it leaves you alone for a while. */
export type Happening = 'rain' | 'jam' | 'wedding' | 'calm';
export const HAPPENINGS: readonly Happening[] = ['rain', 'jam', 'wedding', 'calm'];
export interface Plan { event: Happening; heavy: boolean }
/** One road, by the crossings at its ends. `a` is always the smaller number. */
export interface Road { a: number; b: number }

/** Every number that decides how hard the city can be. */
export const CITY = {
  /** Seconds of driving before the first event, and quiet seconds between events. */
  first: 12, quiet: [12, 20] as const,
  /** How long the game waits for the AI before the simple rules choose. */
  patience: 8,
  /** Nothing new starts with less time than this on the clock. */
  mercy: 14,
  lasts: { rain: [24, 34], jam: [32, 45], wedding: [40, 40], calm: [8, 8] } as Record<Happening, readonly [light: number, heavy: number]>,
  /** Part of the grip that is left on a completely wet road. */
  wetGrip: 0.62,
  /** Extra pay for crates delivered in the rain. */
  rainTip: 15,
  /** Passing a wedding slowly: how near, how slow (km/h), for how long, and what you get. */
  near: 13, slow: 14, polite: 1.1, gift: 25, giftTime: 6,
};
const SIDE = BLOCKS + 1;

/** People of the wedding, seen from the groom's rickshaw. */
export const PARTY = [
  { does: 'drum', side: 0.75, ahead: 4.9 }, { does: 'drum', side: -0.75, ahead: 4.9 }, { does: 'drum', side: 0, ahead: 5.9 },
  { does: 'dance', side: 0.85, ahead: 3.3 }, { does: 'dance', side: -0.8, ahead: 3.5 }, { does: 'dance', side: 0.1, ahead: 2.5 },
  { does: 'follow', side: 1.15, ahead: 0.5 }, { does: 'follow', side: -1.3, ahead: 0.2 },
  { does: 'follow', side: 0.7, ahead: -2.3 }, { does: 'follow', side: -0.6, ahead: -2.5 }, { does: 'follow', side: 0, ahead: -3.4 }, { does: 'follow', side: 1.0, ahead: -3.7 }, { does: 'follow', side: -1.05, ahead: -3.9 },
] as const;

export interface Wedding { groom: Vehicle; moving: boolean; gift: 'waiting' | 'given' | 'lost'; polite: number; time: number }
export type CityNews =
  | { type: 'wanted' }
  | { type: 'started'; event: Happening; heavy: boolean }
  | { type: 'ended'; event: Happening }
  | { type: 'gift'; taka: number; seconds: number };

/** Runs the city's events. The AI (or a simple rule) proposes one, and this decides if it may happen, where, and for how long. */
export class Director {
  /** What goes on now, and for how many more seconds. */
  now: Plan | null = null;
  left = 0;
  /** How hard it rains (0 to 1), and how wet the road is. The road dries slowly. */
  rain = 0; wet = 0;
  jam: Road | null = null;
  private jammed: Vehicle[] = [];
  wedding: Wedding | null = null;
  /** Everything that happened, in order. The newspaper reads it. */
  readonly history: Happening[] = [];
  private next = CITY.first;
  /** Seconds since the city asked for a plan. */
  private asked: number | null = null;
  private honk = 0;

  constructor(private run: Run, private random: Random) {}

  /** What may happen now. Never the same twice in a row, and only where there is a good place for it. */
  options(): Happening[] {
    const last = this.history.filter(h => h !== 'calm').at(-1), can = (h: Happening) => h !== last;
    return HAPPENINGS.filter(h => h === 'calm' ? this.history.at(-1) !== 'calm' && this.history.length > 0 : can(h) && (h === 'rain' || (h === 'jam' ? !!this.place(true) : !this.wedding && !!this.place(false) && !!this.freeRickshaw())));
  }

  /** A proposal, from the AI or from the simple rule. Returns false if it came too late or isn't allowed. */
  propose(plan: Plan): boolean {
    if (this.asked === null || this.now || !this.options().includes(plan.event)) return false;
    return this.start(plan);
  }

  /** Chooses without any AI: hard on a driver who is doing well, kind to one who isn't. */
  plain(): Plan | null {
    const { run } = this, options = this.options(), well = run.streak >= 2 || run.free, harsh = options.filter(o => o === 'rain' || o === 'jam'), kind = options.filter(o => o === 'wedding' || o === 'calm');
    const list = well ? (harsh.length ? harsh : kind) : this.random() < 0.55 && kind.length ? kind : options;
    return list.length ? { event: pick(this.random, list), heavy: run.streak >= 3 } : null;
  }

  step(dt: number, driving: boolean): CityNews[] {
    const news: CityNews[] = [], { run } = this;
    const raining = this.now?.event === 'rain' && this.left > 3 ? (this.now.heavy ? 1 : 0.55) : 0;
    this.rain += clamp(raining - this.rain, -dt / 5, dt / 4);
    this.wet += clamp((this.rain > 0.1 ? Math.min(1, this.rain + 0.15) : 0) - this.wet, -dt / 28, dt / 7);
    this.keepJam(dt);
    this.walkWedding(dt, news);
    if (!driving) return news;
    if (this.now) {
      this.left -= dt;
      if (this.left <= 0) {
        news.push({ type: 'ended', event: this.now.event });
        this.now = null; this.jam = null;
        for (const v of this.jammed) v.held = false;
        this.jammed = [];
        this.next = between(this.random, ...CITY.quiet);
      }
    } else if (this.asked !== null) {
      this.asked += dt;
      const plan = this.asked > CITY.patience ? this.plain() : null;
      if (this.asked > CITY.patience && !(plan && this.start(plan))) { this.asked = null; this.next = 6; }
    } else if ((this.next -= dt) <= 0 && (run.free || run.timeLeft > CITY.mercy)) { this.asked = 0; news.push({ type: 'wanted' }); }
    // The run reads `started` here, so an event that the AI began between two steps is told as well.
    if (this.fresh) { news.push({ type: 'started', ...this.fresh }); this.fresh = null; }
    return news;
  }
  private fresh: Plan | null = null;

  private start(plan: Plan): boolean {
    if (plan.event === 'jam') {
      const road = this.place(true);
      if (!road) return false;
      this.jam = road;
      this.jammed = fillRoad(this.run.traffic, road, plan.heavy, v => this.hidden(v), this.random);
      if (this.jammed.length < 5) { for (const v of this.jammed) v.held = false; this.jammed = []; this.jam = null; return false; }
    }
    if (plan.event === 'wedding' && !this.startWedding()) return false;
    this.asked = null;
    this.now = plan; this.fresh = plan;
    this.left = CITY.lasts[plan.event][plan.heavy ? 1 : 0];
    this.history.push(plan.event);
    return true;
  }

  /** True if the player can't see something appear there: it is far away or behind a building. */
  private hidden(p: Vec) {
    const { van, city } = this.run, far = distance(p, van);
    return far > 125 || (far > 42 && city.solids.clearPath(van.x, van.z, p.x, p.z) < 0.97);
  }

  /** Only a rickshaw with one man in the seat can carry the groom. */
  private freeRickshaw() { return this.run.traffic.vehicles.find((v, n) => n % 5 === GROOM && v.kind === 'rickshaw' && v.state === 'stand' && v.part === 'road' && !v.held && this.hidden(v)); }

  /** A road out of sight, near the way to the next stop. Never the road of the stop itself, so you can always get there. */
  private place(jam: boolean): Road | null {
    const { van, stop } = this.run, whole = distance(van, stop);
    let best: Road | null = null, score = 120;
    for (let a = 0; a < CROSSINGS; a++) for (const b of [a % SIDE < BLOCKS ? a + 1 : -1, a + SIDE < CROSSINGS ? a + SIDE : -1]) {
      if (b < 0 || (a === Math.min(stop.from, stop.to) && b === Math.max(stop.from, stop.to))) continue;
      const p = crossing(a), q = crossing(b), at = (t: number) => ({ x: lerp(p.x, q.x, t), z: lerp(p.z, q.z, t) }), m = at(0.5);
      const detour = distance(van, m) + distance(m, stop) - whole + (Math.abs(m.x) > HALF - ROAD || Math.abs(m.z) > HALF - ROAD ? 25 : 0);
      if (detour >= score || !(jam ? [0.18, 0.35, 0.5, 0.65, 0.82] : [0.15, 0.25, 0.4]).every(t => this.hidden(at(t)))) continue;
      best = { a, b }; score = detour;
    }
    return best;
  }

  /** Drivers in a jam lose their patience too. */
  private keepJam(dt: number) {
    if (!this.jam || (this.honk -= dt) > 0) return;
    this.honk = between(this.random, 0.5, 1.7);
    const near = this.jammed.filter(v => v.state === 'stand' && distance(v, this.run.van) < 40);
    if (near.length) this.run.horns.push(pick(this.random, near));
  }

  private startWedding(): boolean {
    const road = this.place(false), groom = this.freeRickshaw();
    if (!road || !groom) return false;
    const { traffic, party } = this.run;
    onRoad(traffic, groom, road, false, 0.12, this.random);
    // Nobody else may stand where the guests appear.
    for (const v of traffic.vehicles) if (v !== groom && v.state === 'stand' && distance(v, groom) < 11 && v.part === 'road') onRoad(traffic, v, road, true, 0.35 + this.random() * 0.5, this.random);
    groom.held = true;
    this.wedding = { groom, moving: true, gift: 'waiting', polite: 0, time: 0 };
    for (const w of party) Object.assign(w, { away: false, fall: 'no', ox: 0, oz: 0, tilt: 0, y: 0, scared: false, march: { ...w.march!, groom } });
    return true;
  }

  private walkWedding(dt: number, news: CityNews[]) {
    const w = this.wedding;
    if (!w) return;
    const { groom } = w, { van, party } = this.run, far = distance(groom, van);
    w.time += dt;
    // Walk a little, then stop to dance. At the end of the road they only dance.
    w.moving = groom.state === 'stand' && w.time % 13 < 8.5 && groom.at < groom.long - 9 && far > KINDS.rickshaw.long + 2;
    groom.pace = w.moving ? 0.95 : 0;
    if (groom.state !== 'stand' || party.some(p => p.fall !== 'no')) w.gift = w.gift === 'given' ? 'given' : 'lost';
    const kmh = Math.hypot(van.vx, van.vz) * 3.6;
    if (w.gift === 'waiting' && far < CITY.near) {
      w.polite = kmh < CITY.slow ? w.polite + dt : 0;
      if (w.polite > CITY.polite) { w.gift = 'given'; news.push({ type: 'gift', taka: CITY.gift, seconds: this.run.free ? 0 : CITY.giftTime }); }
    }
    // They go home when nobody is looking.
    if (this.now?.event !== 'wedding' && far > 30 && this.hidden(groom)) {
      this.wedding = null;
      groom.held = false; groom.pace = null;
      for (const p of party) p.away = true;
    }
  }
}

/** Middle of the road that a jam blocks, for the map. */
export const roadEnds = ({ a, b }: Road): [Vec, Vec] => {
  const p = crossing(a), q = crossing(b), cut = ROAD / 2 / PITCH;
  return [{ x: lerp(p.x, q.x, cut), z: lerp(p.z, q.z, cut) }, { x: lerp(p.x, q.x, 1 - cut), z: lerp(p.z, q.z, 1 - cut) }];
};
