import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { BoxGrid } from '../src/sim/grid';
import { clearOfBuses } from '../src/sim/sight';
import { KINDS, type Vehicle } from '../src/sim/traffic';
import { newVan } from '../src/sim/van';
import { ChaseCamera } from '../src/view/chase';

const bus = (x: number, z: number, heading = 0) => ({ kind: 'bus', x, z, heading }) as Vehicle;
const open = new BoxGrid([]);

describe('the camera and buses', () => {
  it('finds a bus in the way, also when it stands across', () => {
    const from = { x: 0, z: 0 }, to = { x: 0, z: -10 };
    expect(clearOfBuses(from, to, [], 0)).toBe(1);
    expect(clearOfBuses(from, to, [bus(0, -9.3)], 0)).toBeCloseTo(0.5);
    expect(clearOfBuses(from, to, [bus(3, -9.3)], 0.5)).toBe(1);
    expect(clearOfBuses(from, to, [bus(0, -6.2, Math.PI / 2)], 0)).toBeCloseTo(0.5);
    expect(clearOfBuses(from, to, [bus(0, 12)], 0)).toBe(1);
  });

  it('never sits in a bus behind the van, and always shows the van', () => {
    for (const heading of [0, 1, -2.4]) for (let gap = 0; gap <= 8; gap += 0.5) {
      const camera = new PerspectiveCamera(60, 1.78, 0.1, 500), chase = new ChaseCamera(camera, heading), van = newVan({ x: 5, z: 5 }, heading);
      const behind = 1.75 + gap + KINDS.bus.long, b = bus(5 - Math.sin(heading) * behind, 5 - Math.cos(heading) * behind, heading);
      for (let t = 0; t < 2; t += 1 / 60) chase.update(van, van.x, van.z, heading, open, t, 1 / 60, [b]);
      const local = (p: Vector3) => ({ ahead: (p.x - b.x) * Math.sin(heading) + (p.z - b.z) * Math.cos(heading), side: (p.x - b.x) * Math.cos(heading) - (p.z - b.z) * Math.sin(heading) });
      const inBus = (p: Vector3, high: number) => { const { ahead, side } = local(p); return Math.abs(ahead) < KINDS.bus.long && Math.abs(side) < KINDS.bus.wide && p.y < high; };
      expect(inBus(camera.position, 3.6), `camera in the bus at ${gap} m`).toBe(false);
      const load = new Vector3(van.x, 1.2, van.z), at = new Vector3();
      for (let n = 0; n <= 50; n++) expect(inBus(at.lerpVectors(camera.position, load, n / 50), 3), `view blocked at ${gap} m`).toBe(false);
      camera.updateMatrixWorld();
      const seen = load.clone().project(camera);
      expect(Math.abs(seen.x)).toBeLessThan(0.5);
      expect(Math.abs(seen.y), `van out of the picture at ${gap} m`).toBeLessThan(0.85);
    }
  });
});
