import type { Vec } from './math';
import { KINDS, type Vehicle } from './traffic';

/** How far you can go from one point to another before a bus is in the way: 1 is all the way, 0 is not at all. `room` is the space to keep from it. */
export function clearOfBuses(from: Vec, to: Vec, vehicles: readonly Vehicle[], room: number): number {
  let clear = 1;
  for (const v of vehicles) {
    if (v.kind !== 'bus') continue;
    const sin = Math.sin(v.heading), cos = Math.cos(v.heading), { long, wide } = KINDS.bus;
    // Seen from the bus it is a plain box, and the way is a line that goes into it and out again.
    const inside = (p: Vec) => [(p.x - v.x) * sin + (p.z - v.z) * cos, (p.x - v.x) * cos - (p.z - v.z) * sin];
    const a = inside(from), b = inside(to), half = [long + room, wide + room];
    let enter = 0, leave = 1;
    for (const n of [0, 1]) {
      const way = b[n] - a[n];
      if (Math.abs(way) < 1e-6) { if (Math.abs(a[n]) > half[n]) enter = 2; continue; }
      const one = (-half[n] - a[n]) / way, two = (half[n] - a[n]) / way;
      enter = Math.max(enter, Math.min(one, two)); leave = Math.min(leave, Math.max(one, two));
    }
    if (enter <= leave) clear = Math.min(clear, enter);
  }
  return clear;
}
