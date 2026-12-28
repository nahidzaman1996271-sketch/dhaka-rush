/** The website's server part on Netlify: answers /api/talk and /api/city. The key stays in Netlify's settings. */
import { city } from './city';
import { makeLimit, type Keys } from './gemini';
import { talk } from './talk';

declare const Netlify: { env: { get(name: string): string | undefined } };

/** The website itself needs no entry here. The Android app plays from its own made-up address, so it does. */
const APP = 'https://game.dhakarush.invalid', LONGEST = 6000;
const limit = makeLimit();

export async function answer(request: Request, who: string, keys: Keys, may = limit, send: typeof fetch = fetch): Promise<Response> {
  const from = request.headers.get('origin'), url = new URL(request.url);
  const headers: Record<string, string> = { 'content-type': 'application/json', 'cache-control': 'no-store', vary: 'origin' };
  const say = (status: number, body: unknown) => new Response(status === 204 ? null : JSON.stringify(body), { status, headers });
  if (from && from !== url.origin && from !== APP) return say(403, { error: 'other website' });
  if (from === APP) Object.assign(headers, { 'access-control-allow-origin': APP, 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type' });
  if (request.method === 'OPTIONS') return say(204, null);
  if (request.method !== 'POST') return say(405, { error: 'POST only' });
  if (Number(request.headers.get('content-length')) > LONGEST) return say(413, { error: 'too long' });
  const text = await request.text();
  if (text.length > LONGEST) return say(413, { error: 'too long' });
  let raw: unknown = null;
  try { raw = JSON.parse(text); } catch { /* the parts below refuse it */ }
  const reply = await (url.pathname === '/api/city' ? city : talk)(raw, who, keys, may, send);
  return say(reply.status, reply.body);
}

export default (request: Request, visitor: { ip: string }) =>
  answer(request, visitor.ip, { key: Netlify.env.get('DHAKA_RUSH_GEMINI_KEY'), model: Netlify.env.get('DHAKA_RUSH_GEMINI_MODEL') });

export const config = { path: ['/api/talk', '/api/city'] };
