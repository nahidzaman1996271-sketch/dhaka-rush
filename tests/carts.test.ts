import { describe, expect, it } from 'vitest';
import { makeCity } from '../src/sim/city';
import { Run } from '../src/sim/run';

/** Drives along the kerb into a cart and reports what happened. */
function ram(kind: 'fuchka' | 'jhalmuri', speed: number, seconds = 5) {
  const run = new Run(1, makeCity(11)), cart = run.carts.find(c => c.stall.kind === kind)!, { van } = run, crew = run.crew.filter(w => w.job!.cart === cart);
  const heading = cart.stall.heading + Math.PI / 2, ux = Math.sin(heading), uz = Math.cos(heading), start = { x: cart.x, z: cart.z };
  run.walkers.splice(0, Infinity, ...crew);
  run.props.length = 0;
  run.traffic.vehicles.length = 0;
  const from = speed < 3 ? 3.4 : 5;
  Object.assign(van, { x: cart.x - ux * from, z: cart.z - uz * from, heading, vx: ux * speed, vz: uz * speed, forward: speed });
  run.taka = 100; run.streak = 3;
  const seen: string[] = [];
  let slowest = Infinity;
  for (let t = 0; t < seconds; t += 1 / 60) {
    for (const e of run.step({ drive: van.forward < speed && t < 1.5 ? 1 : 0, steer: 0, brake: t > 1.5, horn: false })) seen.push(e.type);
    if (t < 1) slowest = Math.min(slowest, van.forward);
  }
  return { run, cart, crew, seen, slowest, moved: Math.hypot(cart.x - start.x, cart.z - start.z) };
}

describe.each(['fuchka', 'jhalmuri'] as const)('a %s cart', kind => {
  it('is thrown, spills its food and takes the seller with it, and the van drives on', () => {
    const { run, cart, crew, seen, slowest, moved } = ram(kind, 12);
    expect(seen.filter(e => e === 'cart')).toHaveLength(1);
    expect(seen).toContain('knock');
    expect(cart.state).toBe('down');
    expect(moved).toBeGreaterThan(3);
    expect(slowest).toBeGreaterThan(5);
    expect(crew[0].fall).not.toBe('no');
    expect(run.props.length).toBeGreaterThan(12);
    expect(run.taka).toBeLessThan(60);
    expect(run.streak).toBe(0);
  });

  it('only tips over when pushed slowly', () => {
    const { cart, moved } = ram(kind, 1.2, 4);
    expect(cart.state).toBe('down');
    expect(moved).toBeLessThan(4);
  });

  it('gets everyone back on their feet, and they stay where they are', () => {
    const { run, crew } = ram(kind, 12, 12);
    for (const w of crew) { expect(w.fall).toBe('no'); expect([w.y, w.tilt]).toEqual([0, 0]); }
    const { x, z } = crew[0];
    for (let n = 0; n < 60; n++) run.step({ drive: 0, steer: 0, brake: true, horn: false });
    expect(Math.hypot(crew[0].x - x, crew[0].z - z)).toBeLessThan(0.5);
  });

  it('serves on when nobody hits it', () => {
    const run = new Run(1, makeCity(11));
    for (let n = 0; n < 300; n++) run.step({ drive: 0, steer: 0, brake: true, horn: false });
    expect(run.carts.every(c => c.state === 'stand')).toBe(true);
    for (const w of run.crew) expect([w.x, w.z]).toEqual([w.job!.x, w.job!.z]);
  });
});
