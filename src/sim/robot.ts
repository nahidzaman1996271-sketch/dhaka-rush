import { BLOCKS, CROSSINGS, crossing, ROAD } from './city';
import { clamp, distance, wrapAngle, type Vec } from './math';
import type { Road } from './director';
import type { Run } from './run';
import { KINDS } from './traffic';
import type { Controls } from './van';

const SIDE = BLOCKS + 1;

/** A simple driver that plays the game by itself. It is how the tests find walls to get stuck on. */
export class Robot {
  private stuck = 0;
  private backing = 0;
  private passing = 0;
  private waited = 0;
  private route: Vec[] = [];
  private goal: Vec | null = null;
  private jam: Road | null = null;

  constructor(private caution = 1) {}

  /** True if someone is close in front. */
  private behind({ van, traffic, walkers }: Run) {
    const fx = Math.sin(van.heading), fz = Math.cos(van.heading), reach = 3.2 + Math.max(0, van.forward) ** 2 / 14;
    const near = (o: Vec, long: number, wide: number) => { const dx = o.x - van.x, dz = o.z - van.z, a = dx * fx + dz * fz; return a > 0 && a - long < reach && Math.abs(dx * fz - dz * fx) < wide + 0.95; };
    return traffic.vehicles.some(v => near(v, KINDS[v.kind].long, KINDS[v.kind].wide)) || walkers.some(w => (w.job?.does === 'signal' || (w.ride && !w.ride.on) || (w.march && !w.away)) && near(w, 0.4, 0.4));
  }

  drive(run: Run): Controls {
    // Asks for a little more until the last price, then takes it.
    if (run.talk) { const { state, offer } = run.talk; run.say(state === 'last' ? { does: 'take', ask: null, tone: 'plain' } : { does: 'ask', ask: offer + 15, tone: 'polite' }); }
    const { van, stop } = run;
    if (this.goal !== stop || this.jam !== run.director.jam) {
      this.goal = stop;
      this.jam = run.director.jam;
      this.route = plan(van, stop, stop.from, stop.to, this.jam);
    }
    while (this.route.length > 1 && distance(van, this.route[0]) < ROAD * 0.62) this.route.shift();
    const target = this.route[0];
    const away = distance(van, target);
    // Waits a moment behind others, then squeezes past, like everyone in Dhaka.
    const someone = this.behind(run);
    this.waited = someone && Math.abs(van.forward) < 1 ? this.waited + 1 : Math.max(0, this.waited - 0.5);
    const blocked = someone && this.waited < 50;
    // Overtakes slow traffic on the right.
    this.passing = blocked && van.forward > 0.3 ? 80 : Math.max(0, this.passing - 1);
    const aim = this.passing && away > 12 ? 2.8 : 0;
    const turn = wrapAngle(Math.atan2(target.x - van.x - Math.cos(van.heading) * aim * Math.min(1, away / 14) * 2.2, target.z - van.z + Math.sin(van.heading) * aim * Math.min(1, away / 14) * 2.2) - van.heading);

    this.stuck = Math.abs(van.forward) < 0.6 ? this.stuck + (blocked ? 0.25 : 1) : 0;
    if (this.stuck > 45) { this.backing = 70; this.stuck = 0; }
    if (this.backing > 0) {
      this.backing--;
      return { drive: -1, steer: -Math.sign(turn), brake: false, horn: false };
    }
    const last = this.route.length === 1;
    const wanted = Math.min(last ? Math.max(1.8, away * 0.95) : 7 + away * 0.28, Math.abs(turn) > 0.5 ? 6 : 15) * this.caution;
    if (blocked && van.forward > 3) return { drive: -1, steer: clamp(turn * 2.4, -1, 1), brake: false, horn: true };
    return { drive: blocked ? (van.forward < 2 ? 0.5 : 0) : van.forward > wanted ? (van.forward > wanted + 1 ? -1 : 0) : 1, steer: clamp(turn * 2.4, -1, 1), brake: false, horn: false };
  }
}

/** Shortest way along the roads, then to the stop itself. */
function plan(from: Vec, stop: Vec, endA: number, endB: number, jam: Road | null): Vec[] {
  const all = Array.from({ length: CROSSINGS }, (_, n) => n);
  const start = all.reduce((a, b) => (distance(from, crossing(b)) < distance(from, crossing(a)) ? b : a));
  const steps = (a: number, b: number) => Math.abs((a % SIDE) - (b % SIDE)) + Math.abs(Math.floor(a / SIDE) - Math.floor(b / SIDE));
  const end = steps(start, endA) <= steps(start, endB) ? endA : endB;
  const route = [start];
  for (let at = start; at !== end;) {
    const dx = (end % SIDE) - (at % SIDE);
    at += dx !== 0 ? Math.sign(dx) : Math.sign(end - at) * SIDE;
    route.push(at);
  }
  if (jam && route.some((n, k) => k && blocks(jam, route[k - 1], n))) route.splice(0, Infinity, ...around(start, [endA, endB], jam));
  // Keep left on every road, and out of the middle of the crossings.
  const points = route.map((n, k) => {
    const c = crossing(n), last = k ? crossing(route[k - 1]) : from, long = Math.hypot(c.x - last.x, c.z - last.z) || 1, dx = (c.x - last.x) / long, dz = (c.z - last.z) / long;
    return { x: c.x + dz * 3.2, z: c.z - dx * 3.2 };
  });
  return [...points, stop];
}

const blocks = (jam: Road, a: number, b: number) => jam.a === Math.min(a, b) && jam.b === Math.max(a, b);

/** The shortest way that doesn't use the road with the jam. */
function around(start: number, ends: number[], jam: Road): number[] {
  const came = new Map<number, number>([[start, -1]]), queue = [start];
  for (let at = queue.shift(); at !== undefined; at = queue.shift()) {
    if (ends.includes(at)) { const way = [at]; while (came.get(way[0])! >= 0) way.unshift(came.get(way[0])!); return way; }
    const col = at % SIDE;
    for (const to of [col > 0 ? at - 1 : -1, col < BLOCKS ? at + 1 : -1, at - SIDE, at + SIDE]) if (to >= 0 && to < CROSSINGS && !came.has(to) && !blocks(jam, at, to)) { came.set(to, at); queue.push(to); }
  }
  return [start];
}
