import { clamp } from '../sim/math';
import type { Customer, Tone } from './customers';

/** What the player wants, however they said it. */
export interface Move { does: 'ask' | 'take' | 'refuse'; ask: number | null; tone: Tone }
export type Outcome = 'more' | 'last' | 'deal' | 'bye';
/** One bargain. All prices are whole taka. */
export interface Talk {
  readonly customer: Customer;
  /** The most they will pay. The player never sees it, and it is never sent to the AI. */
  top: number;
  offer: number;
  /** What the trip is really worth. */
  readonly fair: number;
  patience: number;
  state: 'open' | Outcome;
  /** Ways of asking that were tried. Each one works only once. */
  tried: Tone[];
}

const MOST = 9999, STEP = 5;
const near = (taka: number) => Math.round(taka / STEP) * STEP;

export function startTalk(customer: Customer, fair: number): Talk {
  const offer = Math.max(STEP, near(fair * customer.first));
  return { customer, fair, offer, top: Math.max(offer, near(fair * customer.top)), patience: customer.patience, state: 'open', tried: [] };
}

export const isOver = (t: Talk) => t.state === 'deal' || t.state === 'bye';

/** The only place where a price changes. The AI can choose words, but it can't get past this. */
export function answer(t: Talk, move: Move): Outcome {
  if (isOver(t)) return t.state as Outcome;
  if (move.does === 'take') return (t.state = 'deal');
  if (move.does === 'refuse') return (t.state = 'bye');
  const { likes, hates, gives } = t.customer, fresh = !t.tried.includes(move.tone);
  const ask = move.ask === null ? null : clamp(Math.round(move.ask), 1, MOST);
  if (ask !== null && ask <= t.offer) return (t.state = 'deal');
  // After the last price, asking again ends it.
  if (t.state === 'last') return (t.state = 'bye');
  t.tried.push(move.tone);
  t.patience--;
  if (move.tone === 'rude') t.patience--;
  if (move.tone === hates && fresh) t.patience--;
  const charmed = move.tone === likes && fresh;
  if (ask === null) {
    // Nice words without a number are worth a little, too.
    if (charmed) t.offer = Math.min(t.top, t.offer + STEP);
  } else {
    // Asking for the moon is tiring.
    if (ask > t.top * 1.6) t.patience--;
    const room = t.top - t.offer;
    if (ask <= t.offer + room * (charmed ? 0.55 : 0.2)) { t.offer = ask; return (t.state = 'deal'); }
    const step = move.tone === 'rude' ? 0 : near((Math.min(ask, t.top) - t.offer) * Math.min(0.9, gives + (charmed ? 0.25 : 0)));
    t.offer = Math.min(t.top, t.offer + step);
    if (t.offer >= ask) { t.offer = ask; return (t.state = 'deal'); }
  }
  return (t.state = t.patience <= 0 ? 'last' : 'more');
}

/** Prices for the quick answers: a little more, clearly more, and cheeky. */
export const quickAsks = ({ offer, fair }: Talk) => ({ polite: offer + Math.max(STEP, near(fair * 0.18)), sad: offer + Math.max(STEP * 2, near(fair * 0.34)), joke: offer + Math.max(STEP * 3, near(fair * 0.52)) });
