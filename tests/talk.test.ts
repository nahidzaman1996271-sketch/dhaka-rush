import { describe, expect, it } from 'vitest';
import { LIMITS, makeLimit } from '../server/gemini';
import { prompt, readQuestion, talk } from '../server/talk';
import { ANSWERS, CUSTOMERS, type Tone, withPrice } from '../src/talk/customers';
import { answer, isOver, quickAsks, startTalk } from '../src/talk/haggle';
import { goodLine, readAnswer } from '../src/talk/protocol';
import { findPrice, understand } from '../src/talk/understand';
import { seeded } from '../src/sim/math';

const TONES: Tone[] = ['plain', 'polite', 'joke', 'sad', 'rude'];
const by = (id: string) => CUSTOMERS.find(c => c.id === id)!;

describe('the customers file', () => {
  it('has complete lines in both languages, and prices that make sense', () => {
    expect(new Set(CUSTOMERS.map(c => c.id)).size).toBe(CUSTOMERS.length);
    for (const c of CUSTOMERS) {
      expect(c.first).toBeLessThan(c.top);
      expect(c.likes).not.toBe(c.hates);
      for (const lang of ['en', 'bn'] as const) for (const [end, lines] of Object.entries(c.lines[lang])) {
        expect(lines.length).toBeGreaterThan(0);
        for (const line of lines) { expect(goodLine(line, end === 'hello' ? 'more' : end as 'more'), line).toBe(true); expect(/[ঀ-৿]/.test(line)).toBe(lang === 'bn'); }
      }
    }
    for (const lang of ['en', 'bn'] as const) for (const k of ['take', 'polite', 'joke', 'sad'] as const) for (const line of ANSWERS[lang][k]) expect(line).toContain('{price}');
    expect(withPrice('{price} টাকা', 75, 'bn')).toBe('৭৫ টাকা');
  });
});

describe('bargaining', () => {
  it('always ends, and never pays above the secret top or below the first offer', () => {
    const random = seeded(5);
    for (let n = 0; n < 4000; n++) {
      const t = startTalk(CUSTOMERS[n % CUSTOMERS.length], 40 + random() * 60), first = t.offer, { top } = t;
      let moves = 0, before = first;
      while (!isOver(t)) {
        answer(t, { does: 'ask', ask: random() < 0.15 ? null : Math.floor(random() * 300) - 20, tone: TONES[Math.floor(random() * 5)] });
        expect(t.offer).toBeGreaterThanOrEqual(before);
        expect(t.offer).toBeLessThanOrEqual(top);
        expect(Number.isInteger(t.offer)).toBe(true);
        before = t.offer;
        expect(++moves).toBeLessThan(8);
      }
    }
  });

  it('pays more to someone who finds the right tone', () => {
    const play = (tone: Tone) => { const t = startTalk(by('hafiz'), 100); answer(t, { does: 'ask', ask: 135, tone }); return t.offer; };
    expect(play('polite')).toBeGreaterThan(play('plain'));
    expect(play('plain')).toBeGreaterThan(play('rude'));
  });

  it('makes a last offer, and leaves if you still ask for more', () => {
    const t = startTalk(by('nasrin'), 100);
    answer(t, { does: 'ask', ask: 900, tone: 'plain' });
    expect(t.state).toBe('last');
    expect(answer(t, { does: 'ask', ask: 900, tone: 'plain' })).toBe('bye');
  });

  it('gives quick answers that ask for more each time', () => {
    for (const fair of [30, 60, 95]) { const t = startTalk(by('jamal'), fair), q = quickAsks(t); expect(t.offer < q.polite && q.polite < q.sad && q.sad < q.joke).toBe(true); }
  });

  it('rewards bargaining over just saying yes, for every customer', () => {
    for (const c of CUSTOMERS) {
      const t = startTalk(c, 80), first = t.offer;
      for (const tone of [c.likes, 'polite', 'joke'] as Tone[]) if (!isOver(t) && t.state !== 'last') answer(t, { does: 'ask', ask: t.offer + 20, tone });
      expect(t.offer, c.id).toBeGreaterThan(first);
    }
  });
});

describe('understanding without AI', () => {
  it.each([
    ['80 taka please', 'ask', 80, 'polite'], ['৭০ টাকা দেন ভাই', 'ask', 70, 'polite'], ['I have 2 kids, give me 80 tk', 'ask', 80, 'sad'], ['1,200', 'ask', 1200, 'plain'],
    ['ok deal', 'take', null, 'plain'], ['ঠিক আছে', 'take', null, 'plain'], ['raji', 'take', null, 'plain'], ['not ok', 'ask', null, 'plain'],
    ['no thanks', 'refuse', null, 'plain'], ['যাব না', 'refuse', null, 'plain'], ['you are a thief', 'ask', null, 'rude'], ['ok 90', 'ask', 90, 'plain'],
  ])('%s', (text, does, ask, tone) => { expect(understand(text)).toEqual({ does, ask, tone }); });
  it.each([
    ['mama, amar van e AC ase! 20 taka beshi den', 85], ['20 more please', 85], ['Give me 15 tk extra', 80], ['aro 10 taka den', 75], ['আরও ২০ টাকা দেন', 85], ['২০ টাকা বেশি দেন', 85], ['+20', 85],
    ['100 taka, no more', 100], ['100 taka beshi na', 100], ['I need more, 90 taka', 90], ['80 taka', 80],
  ])('hears "%s" as %i when the offer is 65', (text, ask) => { expect(understand(text, 65).ask).toBe(ask); });
  it('finds no price where there is none', () => { expect(findPrice('hello uncle')).toBeNull(); });
});

describe('the server part', () => {
  const question = { customer: 'rahim', language: 'en', offer: 45, last: false, said: 'Give me 60, please', before: ['You: hi'] };
  const good = { does: 'ask', ask: 60, tone: 'polite', lines: { more: 'Hmm, {price}.', last: '{price}, nephew.', deal: '{price}, take tea.', bye: 'Go in peace.' } };
  const gemini = (body: unknown, status = 200) => (async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(body) }] } }] }), { status })) as typeof fetch;
  const open = () => true;

  it('passes a good answer on', async () => { expect(await talk(question, 'a', { key: 'k' }, open, gemini(good))).toEqual({ status: 200, body: good }); });

  it('sends the key only in the header, and never tells the AI the top price', async () => {
    let url = '', init: RequestInit = {};
    await talk({ ...question, top: 777 }, 'a', { key: 'secret-key' }, open, (async (u: string, i: RequestInit) => { url = u; init = i; return new Response('{}'); }) as unknown as typeof fetch);
    expect(url).not.toContain('secret-key');
    expect(String(init.body)).not.toContain('secret-key');
    expect(String(init.body)).not.toContain('777');
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe('secret-key');
  });

  it('drops lines that name their own price, hold links or miss the price', () => {
    const lines = readAnswer({ ...good, lines: { more: 'I pay 9999!', last: '৫০ টাকা {price}', deal: 'Yes!', bye: 'See www.x.com' } })!.lines;
    expect(lines).toEqual({});
    expect(readAnswer({ ...good, tone: 'hacked' })).toBeNull();
    expect(readAnswer({ ...good, ask: 1e12 })!.ask).toBe(9999);
  });

  it('refuses bad questions and says so when there is no key or the AI fails', async () => {
    for (const bad of [null, 'x', { ...question, customer: 'nobody' }, { ...question, said: 'a'.repeat(141) }, { ...question, said: '' }, { ...question, offer: 1.5 }, { ...question, before: Array(9).fill('a') }]) expect(readQuestion(bad)).toBeNull();
    expect((await talk(question, 'a', {}, open)).status).toBe(503);
    expect((await talk(question, 'a', { key: 'k' }, open, gemini(good, 500))).status).toBe(502);
    expect((await talk(question, 'a', { key: 'k' }, open, gemini(good, 429))).status).toBe(429);
    expect((await talk(question, 'a', { key: 'k' }, open, gemini('words'))).status).toBe(502);
  });

  it('asks the second model when the first one is busy', async () => {
    const urls: string[] = [];
    const reply = await talk(question, 'a', { key: 'k' }, open, (async (u: string) => { urls.push(u); return urls.length === 1 ? new Response('', { status: 503 }) : gemini(good)(u); }) as unknown as typeof fetch);
    expect(reply.status).toBe(200);
    expect(new Set(urls).size).toBe(2);
  });

  it('does not wait for a model that hangs', async () => {
    let calls = 0;
    const reply = await talk(question, 'a', { key: 'k' }, open, ((u: string) => (++calls === 1 ? new Promise(() => {}) : gemini(good)(u))) as unknown as typeof fetch);
    expect(reply.status).toBe(200);
  });

  it('drops amounts written in words, but not harmless numbers', () => {
    expect(goodLine('{price}, not fifty taka!', 'more')).toBe(false);
    expect(goodLine('পাঁচ টাকা বেশি? {price} টাকা।', 'more')).toBe(false);
    expect(goodLine('{price}, and one sweet for you.', 'deal')).toBe(true);
  });

  it('limits one person and everyone together, and forgets after a minute', () => {
    let now = 0;
    const limit = makeLimit(() => now), many = (who: string) => Array.from({ length: 20 }, () => limit(who)).filter(Boolean).length;
    expect(many('a')).toBe(LIMITS.person);
    expect(many('b')).toBe(LIMITS.everyone - LIMITS.person);
    now = 60_001;
    expect(many('a')).toBe(LIMITS.person);
  });

  it('writes a prompt for every customer', () => { for (const c of CUSTOMERS) expect(prompt({ ...question, customer: c.id, language: 'bn' })).toContain(c.name.en); });
});
