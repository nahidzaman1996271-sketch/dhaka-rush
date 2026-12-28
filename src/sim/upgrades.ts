/** Parts you can buy for the van. A van without any of them drives exactly as it always did. */
export type Part = 'tyres' | 'motor' | 'ropes';
export type Parts = Record<Part, number>;
export const PARTS: readonly Part[] = ['tyres', 'motor', 'ropes'];
export const NO_PARTS: Parts = { tyres: 0, motor: 0, ropes: 0 };
export const TOP_LEVEL = 3;

/** What each level costs, and what the numbers do. The first value is the van as it comes. */
export const PRICES = [120, 300, 600];
export const EFFECT = {
  /** Part of the grip left on a wet road, and how hard a kerb shakes the load. Tyres change nothing on a dry road, so sliding feels the same. */
  wetGrip: [0.62, 0.74, 0.86, 0.96],
  kerb: [1, 0.8, 0.6, 0.45],
  /** Times the pull and the top speed of the plain van. */
  pull: [1, 1.1, 1.2, 1.3],
  speed: [1, 1.05, 1.1, 1.15],
  /** How much further the load may swing before a crate falls. */
  hold: [1, 1.12, 1.25, 1.4],
};

/** Money and parts that stay with you after a run. */
export interface Garage { taka: number; parts: Parts }

export const priceOf = (garage: Garage, part: Part): number | null => PRICES[garage.parts[part]] ?? null;

/** The garage after buying one level, or null if it is too expensive or already the best. */
export function buy(garage: Garage, part: Part): Garage | null {
  const price = priceOf(garage, part);
  if (price === null || price > garage.taka) return null;
  return { taka: garage.taka - price, parts: { ...garage.parts, [part]: garage.parts[part] + 1 } };
}

/** Reads a saved garage. Anything odd counts as nothing. */
export function readGarage(raw: unknown): Garage {
  const r = (raw && typeof raw === 'object' ? raw : {}) as { taka?: unknown; parts?: Record<string, unknown> };
  const whole = (x: unknown, most: number) => (typeof x === 'number' && Number.isInteger(x) && x > 0 ? Math.min(x, most) : 0);
  return { taka: whole(r.taka, 1e7), parts: { tyres: whole(r.parts?.tyres, TOP_LEVEL), motor: whole(r.parts?.motor, TOP_LEVEL), ropes: whole(r.parts?.ropes, TOP_LEVEL) } };
}
