import { BLOCKS, CROSSINGS, crossing, ROAD } from './city';
import { clamp, distance, wrapAngle, type Vec } from './math';
import type { Run } from './run';
import type { Controls } from './van';

const SIDE = BLOCKS + 1;

/** A simple driver that plays the game by itself. It is how the tests find walls to get stuck on. */
export class Robot {
  private stuck = 0;
  private backing = 0;
  private route: Vec[] = [];
  private goal: Vec | null = null;

  constructor(private caution = 1) {}

  drive(run: Run): Controls {
    const { van, stop } = run;
    if (this.goal !== stop) {
      this.goal = stop;
      this.route = plan(van, stop, stop.from, stop.to);
    }
    while (this.route.length > 1 && distance(van, this.route[0]) < ROAD * 0.62) this.route.shift();
    const target = this.route[0];
    const away = distance(van, target);
    const turn = wrapAngle(Math.atan2(target.x - van.x, target.z - van.z) - van.heading);

    this.stuck = Math.abs(van.forward) < 0.6 ? this.stuck + 1 : 0;
    if (this.stuck > 45) { this.backing = 70; this.stuck = 0; }
    if (this.backing > 0) {
      this.backing--;
      return { drive: -1, steer: -Math.sign(turn), brake: false, horn: false };
    }
    const last = this.route.length === 1;
    const wanted = Math.min(last ? Math.max(1.8, away * 0.95) : 7 + away * 0.28, Math.abs(turn) > 0.5 ? 6 : 15) * this.caution;
    return { drive: van.forward > wanted ? (van.forward > wanted + 1 ? -1 : 0) : 1, steer: clamp(turn * 2.4, -1, 1), brake: false, horn: false };
  }
}

/** Shortest way along the roads, then to the stop itself. */
function plan(from: Vec, stop: Vec, endA: number, endB: number): Vec[] {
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
  return [...route.map(crossing), stop];
}
