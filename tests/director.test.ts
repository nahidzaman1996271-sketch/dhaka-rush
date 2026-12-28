import { describe, expect, it } from 'vitest';
import { makeCity } from '../src/sim/city';
import { CITY, type Happening } from '../src/sim/director';
import { distance } from '../src/sim/math';
import { Robot } from '../src/sim/robot';
import { Run, STEP } from '../src/sim/run';
import { KINDS } from '../src/sim/traffic';
import { IDLE } from '../src/sim/van';

const city = makeCity(11);
/** Stands still until the city asks for a plan, then proposes this one. */
function until(event: Happening, heavy = false, seed = 5) {
  for (let s = seed; s < seed + 40; s++) {
    const run = new Run(s, city, true);
    for (let n = 0; n < 60 * 20; n++) if (run.step(IDLE).some(e => e.type === 'plan')) break;
    if (run.director.options().includes(event)) { expect(run.director.propose({ event, heavy })).toBe(true); return run; }
  }
  throw new Error(`no place for ${event}`);
}
const steps = (run: Run, seconds: number) => { const out = []; for (let n = 0; n < seconds / STEP; n++) out.push(...run.step(IDLE)); return out; };

describe('the city director', () => {
  it('takes a plan only when it asked for one, and never the same twice in a row', () => {
    const run = new Run(3, city, true);
    expect(run.director.propose({ event: 'rain', heavy: true })).toBe(false);
    const rainy = until('rain');
    expect(rainy.director.propose({ event: 'jam', heavy: true })).toBe(false);
    steps(rainy, CITY.lasts.rain[0] + 1);
    expect(rainy.director.options()).not.toContain('rain');
  });

  it('chooses by itself when no plan comes', () => {
    const run = new Run(3, city, true), seen = steps(run, CITY.first + CITY.patience + 1);
    expect(seen.filter(e => e.type === 'city')).toHaveLength(1);
  });

  it('makes the road wet in the rain and lets it dry again', () => {
    const run = until('rain', true);
    steps(run, 10);
    expect(run.director.rain).toBe(1);
    expect(run.director.wet).toBeGreaterThan(0.9);
    steps(run, 40);
    expect(run.director.rain).toBe(0);
    steps(run, 20);
    expect(run.director.wet).toBeLessThan(0.05);
  });

  it.each([1, 41, 81, 121])('puts a jam out of sight, off the road of the stop, with nobody inside anybody (%i)', seed => {
    const run = until('jam', true, seed), { jam } = run.director, held = run.traffic.vehicles.filter(v => v.held);
    expect(held.length).toBeGreaterThan(8);
    expect([Math.min(run.stop.from, run.stop.to), Math.max(run.stop.from, run.stop.to)]).not.toEqual([jam!.a, jam!.b]);
    for (const v of held) {
      expect(distance(v, run.van)).toBeGreaterThan(40);
      for (const o of held) if (o !== v) expect(Math.abs(o.x - v.x) + Math.abs(o.z - v.z), `${o.kind} in ${v.kind}`).toBeGreaterThan(Math.min(KINDS[o.kind].wide + KINDS[v.kind].wide, 2.2));
    }
    steps(run, CITY.lasts.jam[1] + 1);
    expect(run.traffic.vehicles.some(v => v.held)).toBe(false);
    steps(run, 6);
    // Later everybody drives on.
    const before = held.map(v => v.rolled);
    steps(run, 25);
    expect(held.filter((v, n) => v.rolled > before[n] + 5).length).toBeGreaterThan(held.length * 0.6);
  }, 20_000);

  it('gives a present for passing a wedding slowly, once', () => {
    const run = until('wedding'), { groom } = run.director.wedding!, taka = run.taka;
    steps(run, 2);
    expect(run.party.every(p => !p.away && distance(p, groom) < 8)).toBe(true);
    Object.assign(run.van, { x: groom.x + 6, z: groom.z + 6 });
    // Off the houses, wherever the road runs.
    const seen = steps(run, 6);
    expect(seen.filter(e => e.type === 'gift')).toHaveLength(1);
    expect(run.taka).toBe(taka + CITY.gift);
  });

  it('sends the guests home when nobody looks', () => {
    const run = until('wedding');
    steps(run, CITY.lasts.wedding[0] + 20);
    if (distance(run.van, run.stop) > 1 && !run.director.wedding) expect(run.party.every(p => p.away)).toBe(true);
    expect(run.traffic.vehicles.every(v => Number.isFinite(v.x + v.z))).toBe(true);
  });

  it('is no disaster for a robot driver', () => {
    let taka = 0, all = new Set<string>();
    for (let seed = 1; seed <= 6; seed++) {
      const run = new Run(seed, city), robot = new Robot();
      while (!run.over && run.elapsed < 240) run.step(robot.drive(run));
      taka += run.taka; run.director.history.forEach(h => all.add(h));
    }
    expect(taka).toBeGreaterThan(0);
    expect(all.size).toBeGreaterThanOrEqual(3);
  }, 30_000);
});
