import { describe, expect, it } from 'vitest';
import { groundAt, HALF, makeCity } from '../src/sim/city';
import { Run } from '../src/sim/run';
import { KINDS } from '../src/sim/traffic';

const STILL = { drive: 0, steer: 0, brake: true, horn: false };
const city = makeCity(11);

describe('traffic', () => {
  it('keeps moving for four minutes, on the road and without standing on each other', () => {
    const run = new Run(3, city, true), { vehicles } = run.traffic, start = vehicles.map(v => v.rolled);
    let overlaps = 0, checks = 0;
    for (let n = 0; n < 60 * 240; n++) {
      run.step(STILL);
      if (n % 60) continue;
      for (const v of vehicles) {
        expect(Math.max(Math.abs(v.x), Math.abs(v.z))).toBeLessThan(HALF);
        expect(groundAt(v.x, v.z)).toBe(0);
        for (const o of vehicles) if (o !== v) { checks++; if (Math.hypot(o.x - v.x, o.z - v.z) < KINDS[v.kind].wide + KINDS[o.kind].wide) overlaps++; }
      }
    }
    expect(vehicles.length).toBeGreaterThan(38);
    vehicles.forEach((v, n) => expect(v.rolled - start[n], `${v.kind} ${n}`).toBeGreaterThan(80));
    expect(overlaps / checks).toBeLessThan(0.0005);
  }, 20_000);

  it('drives on the left', () => {
    const run = new Run(3, city), v = run.traffic.vehicles.find(v => v.part === 'road')!, before = { x: v.x, z: v.z };
    for (let n = 0; n < 20; n++) run.step(STILL);
    const fx = Math.sin(v.heading), fz = Math.cos(v.heading);
    expect((v.x - before.x) * fx + (v.z - before.z) * fz).toBeGreaterThanOrEqual(0);
    const [a] = v.path, line = Math.abs(fx) > 0.5 ? a.z : a.x;
    // The middle of the nearest road lies to the right.
    const middle = Math.round((line + HALF - 7) / 62) * 62 - HALF + 7, side = (Math.abs(fx) > 0.5 ? -fx : fz) * (line - middle);
    expect(side).toBeGreaterThan(0);
  });

  it('tips a rickshaw over when hit hard, and everyone gets up again', () => {
    const run = new Run(3, city), v = run.traffic.vehicles.find(v => v.kind === 'rickshaw' && v.part === 'road')!, { van } = run, fx = Math.sin(v.heading), fz = Math.cos(v.heading);
    run.traffic.vehicles.splice(0, Infinity, v);
    const riders = run.walkers.filter(w => w.ride?.vehicle === v), seen: string[] = [];
    v.shock = 99; v.speed = 0;
    Object.assign(van, { x: v.x - fx * 9, z: v.z - fz * 9, heading: v.heading, vx: fx * 12, vz: fz * 12, forward: 12 });
    for (let n = 0; n < 60 * 10; n++) for (const e of run.step(n < 40 ? { ...STILL, brake: false, drive: 1 } : STILL)) seen.push(e.type);
    expect(seen).toContain('tipped');
    expect(v.state).toBe('down');
    for (const w of riders) { expect(w.ride!.on).toBe(false); expect(w.fall).toBe('no'); expect(w.y).toBe(0); }
  });

  it('stops behind the van, sounds its horn, then goes round it', () => {
    const run = new Run(3, city), v = run.traffic.vehicles.find(v => v.kind === 'cng' && v.part === 'road')!, { van } = run, seen: string[] = [];
    run.traffic.vehicles.splice(0, Infinity, v);
    v.at = 2;
    Object.assign(van, { x: v.path[0].x + Math.sin(v.heading) * 22, z: v.path[0].z + Math.cos(v.heading) * 22, heading: v.heading });
    let slowest = 9;
    const start = v.rolled;
    for (let n = 0; n < 60 * 14; n++) { for (const e of run.step(STILL)) seen.push(e.type); slowest = Math.min(slowest, v.speed); }
    expect(slowest).toBeLessThan(0.2);
    expect(seen).toContain('honk');
    expect(v.rolled - start).toBeGreaterThan(30);
    expect(seen).not.toContain('hit');
  });
});

describe('the kerb', () => {
  it('lifts each wheel by itself, jolts the van, and lets it down again', () => {
    const run = new Run(1, city), { van } = run, park = city.blocks.find(b => b.kind === 'park')!, seen: string[] = [];
    run.walkers.length = run.traffic.vehicles.length = 0; run.carts.length = 0;
    // Drives along the kerb with only the left wheel on the footpath.
    Object.assign(van, { x: park.minX - 0.4, z: park.minZ + 3, heading: 0, vz: 6, forward: 6 });
    for (let n = 0; n < 30; n++) for (const e of run.step({ ...STILL, brake: false, drive: 0.5 })) seen.push(e.type);
    expect(van.wheels[1]).toBeCloseTo(0.13, 1);
    expect(van.wheels[2]).toBeLessThan(0.02);
    expect(seen).toContain('kerb');
    van.x -= 3;
    for (let n = 0; n < 60; n++) run.step(STILL);
    expect(Math.max(...van.wheels, Math.abs(van.lift))).toBeLessThan(0.01);
  });
});

describe('a free drive', () => {
  it('never ends, still pays, and counts the distance', () => {
    const run = new Run(1, city, true);
    for (let n = 0; n < 60 * 70; n++) run.step(STILL);
    expect(run.over).toBe(false);
    Object.assign(run.van, { x: run.stop.x, z: run.stop.z, vx: 0, vz: 0 });
    run.step(STILL);
    expect(run.taka).toBe(60);
    run.say({ does: 'take', ask: null, tone: 'plain' });
    run.van.vz = run.van.forward = 5;
    run.step({ ...STILL, brake: false });
    expect(run.travelled).toBeGreaterThan(0);
  });
});
