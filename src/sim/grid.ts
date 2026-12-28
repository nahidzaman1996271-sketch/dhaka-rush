import type { Box } from './math';

const CELL = 16;

/** Finds the boxes near a point without looking at the whole city. */
export class BoxGrid {
  private cells = new Map<number, Box[]>();

  constructor(boxes: readonly Box[]) {
    for (const box of boxes) {
      for (let cx = Math.floor(box.minX / CELL); cx <= Math.floor(box.maxX / CELL); cx++) {
        for (let cz = Math.floor(box.minZ / CELL); cz <= Math.floor(box.maxZ / CELL); cz++) {
          const key = this.key(cx, cz);
          const cell = this.cells.get(key);
          if (cell) cell.push(box);
          else this.cells.set(key, [box]);
        }
      }
    }
  }

  private key(cx: number, cz: number) { return (cx + 512) * 1024 + cz + 512; }

  /** Boxes that may touch a circle. A box can appear more than once. */
  *near(x: number, z: number, radius: number): Generator<Box> {
    for (let cx = Math.floor((x - radius) / CELL); cx <= Math.floor((x + radius) / CELL); cx++) {
      for (let cz = Math.floor((z - radius) / CELL); cz <= Math.floor((z + radius) / CELL); cz++) {
        yield* this.cells.get(this.key(cx, cz)) ?? [];
      }
    }
  }

  /** How far along the line from a to b the first box is hit: 0 at a, 1 if nothing is in the way. */
  clearPath(ax: number, az: number, bx: number, bz: number, margin = 0): number {
    const dx = bx - ax, dz = bz - az;
    let first = 1;
    for (const box of this.near((ax + bx) / 2, (az + bz) / 2, Math.hypot(dx, dz) / 2 + margin)) {
      let enter = 0, leave = 1;
      for (const [from, by, lo, hi] of [[ax, dx, box.minX, box.maxX], [az, dz, box.minZ, box.maxZ]]) {
        if (Math.abs(by) < 1e-9) {
          if (from < lo - margin || from > hi + margin) leave = -1;
          continue;
        }
        const t1 = (lo - margin - from) / by, t2 = (hi + margin - from) / by;
        enter = Math.max(enter, Math.min(t1, t2));
        leave = Math.min(leave, Math.max(t1, t2));
      }
      if (enter <= leave) first = Math.min(first, enter);
    }
    return first;
  }
}
