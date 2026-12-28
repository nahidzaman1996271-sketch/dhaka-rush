import { describe, expect, it } from 'vitest';
import { Pace } from '../src/view/quality';

/** Runs for some seconds on a device where each level takes the given milliseconds. */
const run = (pace: Pace, cost: (level: number) => number, frames = 6000) => { const seen = [pace.level]; for (let n = 0; n < frames; n++) { const to = pace.next(cost(pace.level) / 1000); if (to !== null) seen.push(to); } return seen; };

describe('picture quality', () => {
  it('climbs to the top on a strong phone', () => expect(run(new Pace(2, 5, true), () => 16.7)).toEqual([2, 3, 4, 5]));
  it('goes back one step and stays there when a level is too slow', () => expect(run(new Pace(2, 5, true), l => (l > 3 ? 30 : 16.7))).toEqual([2, 3, 4, 3]));
  it('goes down on a weak phone', () => expect(run(new Pace(2, 5, true), l => 26 + l * 5)).toEqual([2, 1, 0]));
  it('steps down later, when the phone gets warm', () => {
    const pace = new Pace(2, 5, true);
    run(pace, () => 16.7);
    expect(run(pace, l => (l > 3 ? 32 : 17))).toEqual([5, 4, 3]);
  });
  it('steps computers down, and back up if that does not help', () => {
    expect(run(new Pace(3, 3, false), l => 10 + l * 10)).toEqual([3, 2, 1]);
    expect(run(new Pace(3, 3, false), () => 33)).toEqual([3, 2, 3]);
    expect(run(new Pace(3, 3, false), () => 16)).toEqual([3]);
  });
});
