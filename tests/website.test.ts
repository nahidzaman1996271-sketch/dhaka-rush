import { describe, expect, it } from 'vitest';
import { makeLimit } from '../server/gemini';
import { answer } from '../server/netlify-edge';
import { CUSTOMERS } from '../src/talk/customers';

const HOME = 'https://dhaka-rush.example', APP = 'https://game.dhakarush.invalid';
const question = { customer: CUSTOMERS[0].id, language: 'en', offer: 50, last: false, said: 'ten more', before: [] };
const ask = (body: unknown, more: { origin?: string; method?: string; key?: string; send?: typeof fetch; path?: string } = {}) =>
  answer(new Request(HOME + (more.path ?? '/api/talk'), { method: more.method ?? 'POST', headers: more.origin ? { origin: more.origin } : {}, body: more.method && more.method !== 'POST' ? undefined : typeof body === 'string' ? body : JSON.stringify(body) }), '1.1.1.1', { key: more.key }, makeLimit(), more.send);

describe('the website server part', () => {
  it('answers a question and never shows the key', async () => {
    const good = { does: 'ask', ask: 60, tone: 'plain', lines: { more: 'Hm, {price}?', last: '{price}, last.', deal: 'Fine, {price}.', bye: 'Bye!' } };
    const send = (async () => Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(good) }] } }] })) as unknown as typeof fetch;
    const r = await ask(question, { origin: HOME, key: 'secret-key', send }), text = await r.text();
    expect(r.status).toBe(200);
    expect(JSON.parse(text).ask).toBe(60);
    expect(text + JSON.stringify([...r.headers])).not.toContain('secret-key');
  });
  it('says so when there is no key, so the written lines take over', async () => {
    expect((await ask(question)).status).toBe(503);
  });
  it('refuses other websites, other methods, long and broken questions', async () => {
    expect((await ask(question, { origin: 'https://elsewhere.example', key: 'k' })).status).toBe(403);
    expect((await ask(null, { method: 'GET', key: 'k' })).status).toBe(405);
    expect((await ask('x'.repeat(7000), { key: 'k' })).status).toBe(413);
    expect((await ask('{broken', { key: 'k' })).status).toBe(400);
    expect((await ask('{broken', { key: 'k', path: '/api/city' })).status).toBe(400);
  });
  it('lets the Android app ask too', async () => {
    const r = await ask(null, { method: 'OPTIONS', origin: APP });
    expect(r.status).toBe(204);
    expect(r.headers.get('access-control-allow-origin')).toBe(APP);
  });
});
