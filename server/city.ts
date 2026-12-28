import { readCityQuestion, readPaper, readPlan, type CityQuestion, type Paper, type PlanAnswer } from '../src/news/protocol';
import { askGemini, LIMITS, type Keys, type Limit, type Reply } from './gemini';

const text = { type: 'STRING' };
const PLAN = (options: string[]) => ({ type: 'OBJECT', properties: { event: { type: 'STRING', enum: options }, heavy: { type: 'BOOLEAN' }, line: text }, required: ['event', 'heavy', 'line'] });
const PAPER = { type: 'OBJECT', properties: { headline: text, story: text, advert: text }, required: ['headline', 'story', 'advert'] };
const talk = (q: CityQuestion) => q.language === 'bn' ? 'Everyday, lively Bangla in Bangla script.' : 'Simple, natural English that a learner can read.';
const KIND = 'Warm, dry humour about traffic, tea, umbrellas and cousins. Never mean, and never about politics, religion, romance, real people, real brands, injuries or death. People who fall over always get up again and complain.';

export function planPrompt(q: CityQuestion) {
  return `You are the city of Dhaka in a cheerful game about a battery rickshaw van that delivers crates. You decide what happens next in the streets. Make the run feel like a good story: tension, then relief.

The events:
- rain: a downpour. The roads get slippery for a while, but deliveries in the rain pay more.
- jam: one road near the driver's way fills up with buses and rickshaws. They must find another way or squeeze through.
- wedding: a groom on a decorated rickshaw with drummers. A driver who passes slowly gets a present and a little more time.
- calm: nothing for a few seconds.

How to choose:
- A driver who does well (streak of 2 or more, plenty of time) gets something harder: jam or rain, and heavy: true from a streak of 3.
- A driver in trouble (few crates, little time, many people knocked over) gets wedding or calm, or something light.
- Do something else than the events before. Use calm rarely.

line: one funny news flash about the event for the driver, at most 100 characters. ${talk(q)} No numbers, neither in digits nor in words. It is news, so don't give advice and don't promise anything. ${KIND}`;
}

export function paperPrompt(q: CityQuestion) {
  return `You are the only reporter of "The Daily Jam", a small silly newspaper in Dhaka. Write about the run that a battery rickshaw van driver just finished in a cheerful game. ${talk(q)}

What the numbers mean: delivered = deliveries made, taka = money earned, knocked = people who fell over and got up again, carts = snack carts sent flying, tipped = rickshaws tipped over, lost = crates that fell off, gifts = presents from weddings, bestDeal = best price bargained with a customer, minutes = how long it took, before = what the city did, in order.

- headline: at most 70 characters, about the funniest or most unusual fact.
- story: two or three short sentences, at most 300 characters. Tell it like a real little news story about the two or three best facts, with one quote from a witness. Don't list the facts. Don't mention things that are 0, and don't invent events. A wedding present was given to the driver by the guests.
- advert: one absurd small ad that fits the story, at most 120 characters, without any number.
- Write counts and money in digits, exactly as given, and money with ৳ in front. Use no other numbers. Call the driver "the driver" or "a van driver", never he or she.
- ${KIND}`;
}

/** Answers what the city does next, or writes the newspaper at the end of a run. */
export async function city(raw: unknown, who: string, keys: Keys, limit: Limit, send: typeof fetch = fetch): Promise<Reply> {
  const q = readCityQuestion(raw);
  if (!q) return { status: 400, body: { error: 'bad question' } };
  if (!keys.key) return { status: 503, body: { error: 'no key' } };
  if (!limit(who, LIMITS.city)) return { status: 429, body: { error: 'too many' } };
  if (q.wants === 'plan') return askGemini<PlanAnswer>({ system: planPrompt(q), user: { ...q.facts, before: q.before, options: q.options }, shape: PLAN(q.options), read: x => readPlan(x, q.options) }, keys, send);
  const { timeLeft, streak, crates, ...facts } = q.facts;
  return askGemini<Paper>({ system: paperPrompt(q), user: { ...facts, before: q.before }, shape: PAPER, read: x => readPaper(x, q.facts) }, keys, send);
}
