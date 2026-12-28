import { readAnswer, type Answer, type Question } from './protocol';

/** 'off' means there is no key on the server, so the game stops asking until the page is loaded again. */
export let aiState: 'unknown' | 'on' | 'off' | 'busy' = 'unknown';

/** Sends a question to the server part. Null if the AI is off, slow or over its limit. */
export async function post(path: '/api/talk' | '/api/city', question: unknown, wait: number): Promise<unknown> {
  if (aiState === 'off') return null;
  try {
    const r = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(question), signal: AbortSignal.timeout(wait) });
    if (!r.ok || !r.headers.get('content-type')?.includes('json')) { aiState = r.status === 429 || r.status === 502 ? 'busy' : 'off'; return null; }
    const answer: unknown = await r.json();
    aiState = 'on';
    return answer;
  } catch { aiState = 'busy'; return null; }
}

/** Asks the AI customer. Returns null if it is off, slow or confused: the written lines take over. */
export async function askAi(question: Question, wait = 8500): Promise<Answer | null> {
  const raw = await post('/api/talk', question, wait), answer = readAnswer(raw);
  if (raw && !answer) aiState = 'busy';
  return answer;
}
