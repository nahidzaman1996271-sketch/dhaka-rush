import { describe, expect, it } from 'vitest';
import { makeCity } from '../src/sim/city';
import { BoxGrid } from '../src/sim/grid';
import { STEP } from '../src/sim/run';
import { CRATES, IDLE, newVan, stepVan, type Controls, type Van } from '../src/sim/van';

const open = new BoxGrid([]);
const drive = (van: Van, seconds: number, controls: Partial<Controls> | ((t: number) => Partial<Controls>), solids = open) => {
  for (let t = 0; t < seconds; t += STEP) stepVan(van, { ...IDLE, ...(typeof controls === 'function' ? controls(t) : controls) }, solids, STEP);
  return van;
};
const van = () => newVan({ x: 0, z: 0 }, 0);

describe('the van', () => {
  it('speeds up quickly, then stops within a van length or five', () => {
    const v = drive(van(), 3, { drive: 1 });
    expect(v.forward).toBeGreaterThan(11);
    const from = v.z;
    drive(v, 1, { drive: -1 });
    expect(v.forward).toBeLessThan(1);
    expect(v.z - from).toBeLessThan(9);
  });

  it('turns left when you steer left, and slides more with the hand brake', () => {
    const left = drive(van(), 1, { drive: 1 });
    drive(left, 1, { drive: 1, steer: 1 });
    expect(left.x).toBeGreaterThan(1);
    const slide = (brake: boolean) => { const v = drive(van(), 3, { drive: 1 }); drive(v, 0.5, { steer: 1, brake, drive: 1 }); return Math.abs(v.sliding); };
    expect(slide(true)).toBeGreaterThan(slide(false) + 1);
  });

  it('keeps its cargo in one clean turn and drops it when thrown from side to side', () => {
    const clean = drive(van(), 3, { drive: 1 });
    drive(clean, 1.5, { drive: 1, steer: 1 });
    expect(clean.crates).toBe(CRATES);
    const thrown = drive(van(), 3, { drive: 1 });
    drive(thrown, 5, t => ({ drive: 1, steer: Math.floor(t / 0.55) % 2 ? 1 : -1 }));
    expect(thrown.crates).toBeLessThan(CRATES);
  });

  it('never goes through a wall, and a crash costs a crate', () => {
    const wall = new BoxGrid([{ minX: -20, maxX: 20, minZ: 30, maxZ: 31 }]);
    const v = drive(van(), 5, { drive: 1 }, wall);
    expect(v.z).toBeLessThan(30);
    expect(v.crates).toBeLessThan(CRATES);
  });
});

describe('the city', () => {
  it('is the same for the same seed and different for another', () => {
    expect(makeCity(4).buildings).toEqual(makeCity(4).buildings);
    expect(makeCity(4).buildings).not.toEqual(makeCity(5).buildings);
  });

  it('keeps every stop reachable: on the road and clear of walls', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const city = makeCity(seed);
      for (const s of city.stops) {
        for (const b of city.solids.near(s.x, s.z, 1.5)) {
          expect(s.x > b.minX - 1.5 && s.x < b.maxX + 1.5 && s.z > b.minZ - 1.5 && s.z < b.maxZ + 1.5).toBe(false);
        }
      }
    }
  });

  it('has both food sellers, clear of deliveries, lanes and each other', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const city = makeCity(seed);
      expect(new Set(city.stalls.map(s => s.kind)).size).toBe(2);
      expect(city.stalls.length).toBeGreaterThan(20);
      for (const s of city.stalls) {
        for (const stop of city.stops) expect(Math.hypot(s.x - stop.x, s.z - stop.z)).toBeGreaterThan(9);
        for (const l of city.lanes) expect(s.ground.minX < l.maxX && s.ground.maxX > l.minX && s.ground.minZ < l.maxZ && s.ground.maxZ > l.minZ).toBe(false);
        for (const o of city.stalls) if (o !== s) expect(Math.hypot(s.x - o.x, s.z - o.z)).toBeGreaterThan(8);
      }
    }
  });
});
