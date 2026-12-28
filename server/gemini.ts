/** Everything that talks to Google's Gemini. It keeps the key secret and limits how often anyone can use it. */
export interface Keys { key?: string; model?: string }
export interface Reply { status: number; body: unknown }
const MODEL = 'gemini-3.5-flash-lite', BACKUP = 'gemini-3.1-flash-lite', MINUTE = 60_000, WAIT = 6000, QUIET = 1800;
/** The free Gemini limit is 15 a minute for everyone together. Typed answers may use all of it; the city leaves some over. */
export const LIMITS = { person: 8, everyone: 14, city: 9 };

/** Remembers for one minute who asked. */
export function makeLimit(now = () => Date.now()) {
  let calls: { who: string; at: number }[] = [];
  return (who: string, everyone = LIMITS.everyone) => {
    calls = calls.filter(c => c.at > now() - MINUTE);
    if (calls.length >= everyone || calls.filter(c => c.who === who).length >= LIMITS.person) return false;
    calls.push({ who, at: now() });
    return true;
  };
}
export type Limit = ReturnType<typeof makeLimit>;

export interface Task<T> { system: string; user: unknown; shape: unknown; read: (raw: unknown) => T | null }

/** The second model starts when the first one fails or is quiet for too long. The first good answer wins. */
export async function askGemini<T>({ system, user, shape, read }: Task<T>, keys: Keys, send: typeof fetch): Promise<Reply> {
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: 'user', parts: [{ text: JSON.stringify(user) }] }],
    generationConfig: { maxOutputTokens: 700, temperature: 1, responseMimeType: 'application/json', responseSchema: shape, thinkingConfig: { thinkingLevel: 'minimal' } },
  });
  let status = 502;
  const ask = async (model: string): Promise<T> => {
    try {
      const r = await send(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': keys.key! }, signal: AbortSignal.timeout(WAIT), body });
      if (r.status === 429) status = 429;
      if (!r.ok) throw new Error(`said ${r.status}`);
      const data = await r.json() as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
      const answer = read(JSON.parse(data.candidates?.[0]?.content?.parts?.map(p => p.text ?? '').join('') ?? 'null'));
      if (!answer) throw new Error('gave an odd answer');
      return answer;
    } catch (error) { console.warn(model, error instanceof Error ? error.message : 'failed'); throw error; }
  };
  const first = ask(keys.model || MODEL), quiet = new Promise<void>(go => { const t = setTimeout(go, QUIET); first.then(() => clearTimeout(t), () => { clearTimeout(t); go(); }); });
  try { return { status: 200, body: await Promise.any([first, quiet.then(() => ask(BACKUP))]) }; } catch { return { status, body: { error: 'ai failed' } }; }
}
