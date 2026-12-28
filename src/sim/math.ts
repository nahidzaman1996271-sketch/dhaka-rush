export interface Vec { x: number; z: number }

/** An upright box, seen from above. Everything solid in the city is one of these. */
export interface Box { minX: number; maxX: number; minZ: number; maxZ: number }

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const distance = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.z - b.z);

/** The same angle, between -PI and PI. */
export const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export type Random = () => number;

/** Small seeded generator (mulberry32), so the same seed always gives the same city and jobs. */
export function seeded(seed: number): Random {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const between = (random: Random, lo: number, hi: number) => lo + random() * (hi - lo);
export const pick = <T>(random: Random, items: readonly T[]): T => items[Math.floor(random() * items.length)];
