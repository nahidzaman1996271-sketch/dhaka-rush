import { describe, expect, it } from 'vitest';
import { makeCity } from '../src/sim/city';
import { Run } from '../src/sim/run';
import { CUSTOMERS } from '../src/talk/customers';

const GO = { drive: 1, steer: 0, brake: false, horn: false };
const city = makeCity(11);
const arrive = (run: Run) => { Object.assign(run.van, { x: run.stop.x, z: run.stop.z, vx: 0, vz: 0, forward: 0 }); return run.step({ ...GO, drive: 0 }); };

describe('bargaining at a stop', () => {
  it('starts with the customer who waited, and stops the van and the clock', () => {
    const run = new Run(4, city), who = run.waiting, curb = run.stop.curb;
    run.traffic.vehicles.length = 0;
    expect(arrive(run).map(e => e.type)).toEqual(expect.arrayContaining(['delivered', 'talk']));
    expect(run.talk!.customer).toBe(who);
    // Along the road, so there is room to drive off afterwards.
    run.van.heading = Math.abs(run.van.x - curb.x) > Math.abs(run.van.z - curb.z) ? 0 : Math.PI / 2;
    const { timeLeft } = run, { x, z } = run.van;
    for (let n = 0; n < 600; n++) run.step(GO);
    expect(run.timeLeft).toBe(timeLeft);
    expect(Math.hypot(run.van.x - x, run.van.z - z)).toBeLessThan(0.3);
    run.say({ does: 'take', ask: null, tone: 'plain' });
    for (let n = 0; n < 60; n++) run.step(GO);
    expect(run.timeLeft).toBeLessThan(timeLeft);
    expect(run.van.forward).toBeGreaterThan(1);
  });

  it('pays the agreed price at the next stop, less for lost crates', () => {
    const run = new Run(4, city);
    arrive(run);
    expect(run.taka).toBe(60);
    const { offer } = run.talk!;
    run.say({ does: 'take', ask: null, tone: 'plain' });
    expect(run.job.price).toBe(offer);
    run.van.crates = 1;
    arrive(run);
    expect(run.taka).toBe(60 + Math.round(offer / 3));
  });

  it('gives a poor plain load if you walk away, worse than any first offer would be on average', () => {
    const run = new Run(4, city);
    arrive(run);
    const { offer } = run.talk!;
    run.say({ does: 'refuse', ask: null, tone: 'plain' });
    expect(run.talk).toBeNull();
    expect(run.job.from).toBeNull();
    expect(run.job.price).toBeLessThan(offer);
    expect(run.job.price).toBeGreaterThan(0);
  });

  it('brings everyone by before anyone comes back', () => {
    const run = new Run(9, city), met: string[] = [];
    for (let n = 0; n < CUSTOMERS.length; n++) { met.push(run.waiting.id); arrive(run); run.say({ does: 'take', ask: null, tone: 'plain' }); }
    expect(new Set(met).size).toBe(CUSTOMERS.length);
  });
});
