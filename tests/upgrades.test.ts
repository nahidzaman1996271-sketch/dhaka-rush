import { describe, expect, it } from 'vitest';
import { roadAt } from '../src/sim/city';
import { BoxGrid } from '../src/sim/grid';
import { STEP } from '../src/sim/run';
import { buy, NO_PARTS, PARTS, PRICES, priceOf, readGarage, type Garage, type Parts } from '../src/sim/upgrades';
import { CRATES, IDLE, newVan, stepVan, type Controls, type Van } from '../src/sim/van';

const open = new BoxGrid([]), start = { x: roadAt(2), z: -140 };
const drive = (van: Van, seconds: number, controls: (t: number) => Partial<Controls>, wet = 0) => { for (let t = 0; t < seconds; t += STEP) stepVan(van, { ...IDLE, ...controls(t) }, open, STEP, wet); return van; };
const van = (parts: Partial<Parts> = {}) => newVan(start, 0, { ...NO_PARTS, ...parts });
const swing = (t: number) => ({ drive: 1, steer: Math.floor(t / 0.55) % 2 ? 1 : -1 });

describe('upgrades', () => {
  it('sells one level at a time and never on credit', () => {
    let garage: Garage | null = { taka: PRICES[0] + PRICES[1], parts: { ...NO_PARTS } };
    garage = buy(garage, 'motor')!;
    expect(garage).toEqual({ taka: PRICES[1], parts: { ...NO_PARTS, motor: 1 } });
    garage = buy(garage, 'motor')!;
    expect(garage.taka).toBe(0);
    expect(buy(garage, 'ropes')).toBeNull();
    const best = { taka: 9999, parts: { tyres: 3, motor: 3, ropes: 3 } };
    for (const part of PARTS) { expect(priceOf(best, part)).toBeNull(); expect(buy(best, part)).toBeNull(); }
  });
  it('reads a broken or invented save as nothing', () => {
    for (const raw of [null, 7, 'x', {}, { taka: -5, parts: { tyres: 'a' } }, { taka: 1.5, parts: null }]) expect(readGarage(raw)).toEqual({ taka: 0, parts: NO_PARTS });
    expect(readGarage({ taka: 50, parts: { motor: 99, ropes: 2 } })).toEqual({ taka: 50, parts: { tyres: 0, motor: 3, ropes: 2 } });
  });
  it('makes the motor quicker', () => {
    const speed = [0, 1, 2, 3].map(motor => drive(van({ motor }), 4, () => ({ drive: 1 })).forward);
    for (let n = 1; n < 4; n++) expect(speed[n]).toBeGreaterThan(speed[n - 1] + 0.3);
  });
  it('changes nothing about a dry slide when you buy tyres', () => {
    const slide = (tyres: number) => { const v = drive(van({ tyres }), 5, t => ({ drive: 1, steer: t > 3 ? 1 : 0, brake: t > 3 && t < 4 })); return [v.x, v.z, v.heading, v.sliding]; };
    expect(slide(3)).toEqual(slide(0));
  });
  it('lets good tyres hold a wet road', () => {
    const slip = (tyres: number) => Math.abs(drive(van({ tyres }), 3.7, t => ({ drive: 1, steer: t > 3 ? 1 : 0, brake: t > 3 }), 1).sliding);
    expect(slip(3)).toBeLessThan(slip(0) - 0.5);
  });
  it('keeps more crates with better ropes', () => {
    const left = [0, 1, 2, 3].map(ropes => drive(van({ ropes }), 6, t => (t < 2 ? { drive: 1 } : swing(t))).crates);
    expect(left[0]).toBeLessThan(CRATES);
    expect(left[3]).toBeGreaterThan(left[0]);
    for (let n = 1; n < 4; n++) expect(left[n]).toBeGreaterThanOrEqual(left[n - 1]);
  });
});
