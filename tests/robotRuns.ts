import { expect, it } from 'vitest';
import { HALF } from '../src/sim/city';
import { Robot } from '../src/sim/robot';
import { Run } from '../src/sim/run';

/** The robot plays one whole run in each city. The cities are spread over several files, so they run side by side. */
export function robotPlays(cities: number[]) {
  it.each(cities)('delivers in city %i without getting stuck, lost or outside', seed => {
    const run = new Run(seed), robot = new Robot();
    let lastDelivery = 0;
    while (!run.over && run.elapsed < 300) {
      for (const e of run.step(robot.drive(run))) if (e.type === 'delivered') lastDelivery = run.elapsed;
      const { x, z, sway } = run.van;
      if (!Number.isFinite(x + z + sway) || Math.max(Math.abs(x), Math.abs(z)) >= HALF) throw new Error(`left the map at ${x}, ${z}`);
      if (run.elapsed - lastDelivery > 75) throw new Error(`stuck near ${x}, ${z}`);
    }
    expect(run.delivered).toBeGreaterThanOrEqual(1);
  }, 20_000);
}
