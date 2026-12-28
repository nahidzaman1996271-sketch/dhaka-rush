import type { Language } from '../talk/customers';
import { HAPPENINGS, type Happening, type Plan } from '../sim/director';

/** What the game tells the AI about the run. Only counts, never anything the player typed. */
export interface RunFacts { free: boolean; night: boolean; timeLeft: number; delivered: number; streak: number; crates: number; taka: number; knocked: number; carts: number; tipped: number; lost: number; gifts: number; bestDeal: number; minutes: number }
export const FACTS = ['timeLeft', 'delivered', 'streak', 'crates', 'taka', 'knocked', 'carts', 'tipped', 'lost', 'gifts', 'bestDeal', 'minutes'] as const;
export type CityQuestion =
  | { wants: 'plan'; language: Language; facts: RunFacts; before: Happening[]; options: Happening[] }
  | { wants: 'paper'; language: Language; facts: RunFacts; before: Happening[] };
export interface PlanAnswer extends Plan { line: string | null }
export interface Paper { headline: string; story: string; advert: string }

const plainText = (x: unknown, most: number): x is string => typeof x === 'string' && x.trim().length > 3 && x.length <= most && !/[<>{}\n]|https?:|www\./.test(x);
/** All numbers in a text, also in Bangla digits. */
export const numbersIn = (text: string) => (text.replace(/[০-৯]/g, d => String('০১২৩৪৫৬৭৮৯'.indexOf(d))).replace(/(\d),(?=\d{3})/g, '$1').match(/\d+/g) ?? []).map(Number);

/** The AI may only choose from the list it was given. Its news line may not hold any number, because it can't know one. */
export function readPlan(raw: unknown, options: readonly Happening[]): PlanAnswer | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (!options.includes(r.event as Happening)) return null;
  return { event: r.event as Happening, heavy: r.heavy === true, line: plainText(r.line, 130) && !numbersIn(r.line).length ? r.line.trim() : null };
}

/** The newspaper may be silly, but every number in it must be one that really happened. */
export function readPaper(raw: unknown, facts: RunFacts): Paper | null {
  if (!raw || typeof raw !== 'object') return null;
  const { headline, story, advert } = raw as Record<string, unknown>, real = new Set<number>(FACTS.filter(f => f !== 'timeLeft' && f !== 'streak').map(f => facts[f]));
  if (!plainText(headline, 100) || !plainText(story, 420) || !plainText(advert, 170)) return null;
  if (![...numbersIn(headline), ...numbersIn(story)].every(n => real.has(n)) || numbersIn(advert).length) return null;
  return { headline: headline.trim(), story: story.trim(), advert: advert.trim() };
}

/** Checks a question from the internet. */
export function readCityQuestion(raw: unknown): CityQuestion | null {
  if (!raw || typeof raw !== 'object') return null;
  const q = raw as Record<string, unknown>, f = q.facts as Record<string, unknown> | null, list = (x: unknown, most: number): x is Happening[] => Array.isArray(x) && x.length <= most && x.every(h => HAPPENINGS.includes(h as Happening));
  if ((q.language !== 'en' && q.language !== 'bn') || !f || typeof f !== 'object' || !list(q.before, 40)) return null;
  if (typeof f.free !== 'boolean' || typeof f.night !== 'boolean' || !FACTS.every(k => Number.isInteger(f[k]) && (f[k] as number) >= 0 && (f[k] as number) < 1e6)) return null;
  const facts = { free: f.free, night: f.night, ...Object.fromEntries(FACTS.map(k => [k, f[k]])) } as unknown as RunFacts;
  if (q.wants === 'paper') return { wants: 'paper', language: q.language, facts, before: q.before };
  return q.wants === 'plan' && list(q.options, 4) && q.options.length ? { wants: 'plan', language: q.language, facts, before: q.before, options: q.options } : null;
}
