import { describe, expect, it } from 'vitest';
import { firstLevel, Pace } from '../src/view/quality';

/** Runs for some seconds on a device where each level takes the given milliseconds. */
const run = (pace: Pace, cost: (level: number) => number, frames = 6000) => { const seen = [pace.level]; for (let n = 0; n < frames; n++) { const to = pace.next(cost(pace.level) / 1000); if (to !== null) seen.push(to); } return seen; };

describe('picture quality', () => {
  it('climbs to the top on a strong phone', () => expect(run(new Pace(2, 5), () => 16.7)).toEqual([2, 3, 4, 5]));
  it('goes back one step and stays there when a level is too slow', () => expect(run(new Pace(2, 5), l => (l > 3 ? 30 : 16.7))).toEqual([2, 3, 4, 3]));
  it('goes down on a weak device and stays there, however slow it is', () => {
    expect(run(new Pace(2, 5), l => 26 + l * 5)).toEqual([2, 1, 0]);
    expect(run(new Pace(4, 4), () => 70)).toEqual([4, 3, 2, 1, 0]);
  });
  it('steps down later, when the device gets warm', () => {
    const pace = new Pace(2, 5);
    run(pace, () => 16.7);
    expect(run(pace, l => (l > 3 ? 32 : 17))).toEqual([5, 4, 3]);
  });
  it('gives the good picture back when the screen itself only shows 30 a second', () => expect(run(new Pace(4, 4), () => 33.3)).toEqual([4, 3, 2, 1, 0, 4]));
  it('does not mind a single hiccup', () => { let n = 0; expect(run(new Pace(4, 4), () => (++n % 60 ? 16.7 : 200))).toEqual([4]); });
  it('decides within three seconds, also when frames are slow', () => {
    const pace = new Pace(4, 4); let time = 0;
    while (pace.next(0.07) === null) time += 0.07;
    expect(time).toBeLessThan(3);
  });
  it('starts at the top only with a graphics card', () => {
    const chip = (name: string, phone = false) => firstLevel(`ANGLE (${name} Direct3D11 vs_5_0 ps_5_0, D3D11)`, phone);
    expect(chip('NVIDIA, NVIDIA GeForce GTX 1650')).toBe(4);
    expect(chip('Intel, Intel(R) UHD Graphics 630')).toBe(2);
    expect(chip('AMD, AMD Radeon(TM) Graphics')).toBe(2);
    expect(chip('Qualcomm, Adreno (TM) 740', true)).toBe(2);
  });
});
