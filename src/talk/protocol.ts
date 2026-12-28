import type { Language, Tone } from './customers';
import type { Move, Outcome } from './haggle';

/** What the game sends to the server when a player types something. The secret top price is not in here. */
export interface Question { customer: string; language: Language; offer: number; last: boolean; said: string; before: string[] }
/** What comes back: what the player meant, and one line for each way it could end. The game picks the ending. */
export interface Answer { does: Move['does']; ask: number | null; tone: Tone; lines: Partial<Record<Outcome, string>> }

export const LONGEST = 140;
const TONES: Tone[] = ['plain', 'polite', 'joke', 'sad', 'rude'], DOES: Move['does'][] = ['ask', 'take', 'refuse'], ENDS: Outcome[] = ['more', 'last', 'deal', 'bye'];
const has = <T>(list: readonly T[], x: unknown): x is T => list.includes(x as T);

/** A line may only be shown if it is short, has no web link, and names no price of its own. */
export function goodLine(line: unknown, end: Outcome): line is string {
  if (typeof line !== 'string') return false;
  const rest = line.replaceAll('{price}', '');
  return line.trim().length > 1 && line.length <= 180 && !/[\d০-৯<>{}\n]|https?:|www\./.test(rest) && (end === 'bye' || line.includes('{price}'));
}

/** Never trust what the AI sends: anything odd is dropped, and the written lines take its place. */
export function readAnswer(raw: unknown): Answer | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (!has(DOES, r.does) || !has(TONES, r.tone)) return null;
  const ask = typeof r.ask === 'number' && Number.isFinite(r.ask) && r.ask >= 1 ? Math.min(9999, Math.round(r.ask)) : null;
  const from = (r.lines && typeof r.lines === 'object' ? r.lines : {}) as Record<string, unknown>, lines: Answer['lines'] = {};
  for (const end of ENDS) { const line = from[end]; if (goodLine(line, end)) lines[end] = line.trim(); }
  return { does: r.does, ask, tone: r.tone, lines };
}
