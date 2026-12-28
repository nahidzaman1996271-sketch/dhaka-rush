import { readAnswer, type Answer, type Question } from './protocol';

/** 'off' means there is no key on the server, so the game stops asking until the page is loaded again. */
export let aiState: 'unknown' | 'on' | 'off' | 'busy' = 'unknown';

/** Asks the AI customer. Returns null if it is off, slow or confused: the written lines take over. */
export async function askAi(question: Question, wait = 6000): Promise<Answer | null> {
  if (aiState === 'off') return null;
  try {
    const r = await fetch('/api/talk', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(question), signal: AbortSignal.timeout(wait) });
    if (!r.ok || !r.headers.get('content-type')?.includes('json')) { aiState = r.status === 429 || r.status === 502 ? 'busy' : 'off'; return null; }
    const answer = readAnswer(await r.json());
    aiState = answer ? 'on' : 'busy';
    return answer;
  } catch { aiState = 'busy'; return null; }
}
