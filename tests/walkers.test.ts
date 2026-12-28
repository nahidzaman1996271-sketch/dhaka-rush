import { describe, expect, it } from 'vitest';
import { makeCity } from '../src/sim/city';
import { Run } from '../src/sim/run';

const LAZY = 0.44, AWAKE = 0.03;
/** Drives straight at one person on the footpath and reports what happened. */
function meet(look: number, horn: boolean, seconds = 1.6) {
  const run = new Run(1, makeCity(11)), { van } = run, w = run.walkers.find(p => run.city.blocks[p.block].kind === 'park')!;
  run.walkers.splice(0, Infinity, w);
  run.traffic.vehicles.length = 0;
  w.look = look; w.along = 12; w.pace = 1; w.ox = w.oz = 0;
  run.step({ drive: 0, steer: 0, brake: false, horn: false });
  const [ux, uz] = [Math.sin(w.heading), Math.cos(w.heading)];
  Object.assign(van, { x: w.x - ux * 11, z: w.z - uz * 11, heading: w.heading, vx: ux * 12, vz: uz * 12, forward: 12 });
  run.taka = 100; run.streak = 3;
  const seen: string[] = [];
  for (let t = 0; t < seconds; t += 1 / 60) for (const e of run.step({ drive: t < 1 ? 1 : 0, steer: 0, brake: t > 1, horn })) seen.push(e.type);
  return { run, w, seen };
}

describe('people on the footpaths', () => {
  it('jump aside when they see the van', () => {
    const { seen } = meet(AWAKE, false);
    expect(seen).toContain('scare');
    expect(seen).not.toContain('knock');
  });

  it('get knocked over once if they are not looking, which costs money and the bonus', () => {
    const { seen, run } = meet(LAZY, false);
    expect(seen.filter(e => e === 'knock')).toHaveLength(1);
    expect(run.taka).toBe(80);
    expect(run.streak).toBe(0);
  });

  it('hear the horn and move, even if they were not looking', () => expect(meet(LAZY, true).seen).not.toContain('knock'));

  it('always get up, complain and walk on', () => {
    const { seen, w } = meet(LAZY, false, 9);
    expect(seen).toContain('angry');
    expect(w.fall).toBe('no');
    expect([w.y, w.tilt]).toEqual([0, 0]);
  });
});

describe('the bonus', () => {
  it('grows with every perfect delivery and starts over after a lost crate', () => {
    const run = new Run(1), pay: number[] = [];
    for (const crates of [3, 3, 3, 2, 3]) {
      Object.assign(run.van, { x: run.stop.x, z: run.stop.z, vx: 0, vz: 0, crates });
      run.job.price = 60;
      for (const e of run.step({ drive: 0, steer: 0, brake: false, horn: false })) if (e.type === 'delivered') pay.push(e.taka);
      run.say({ does: 'take', ask: null, tone: 'plain' });
    }
    expect(pay).toEqual([60, 70, 80, 40, 60]);
  });
});
