import type { IncomingMessage, ServerResponse } from 'node:http';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';
import { city } from './server/city';
import { makeLimit } from './server/gemini';
import { talk } from './server/talk';

/** Answers /api/talk and /api/city on this computer, the way the website's server part will. The key never reaches the browser. */
function talkHere(keys: { key?: string; model?: string }) {
  const limit = makeLimit();
  const answer = (part: typeof talk) => (req: IncomingMessage, res: ServerResponse) => {
    let text = '';
    req.setEncoding('utf8');
    req.on('data', part => { text += part; if (text.length > 6000) req.destroy(); });
    req.on('end', async () => {
      let raw: unknown = null;
      try { raw = JSON.parse(text); } catch { /* talk() refuses it */ }
      const reply = req.method === 'POST' ? await part(raw, req.socket.remoteAddress ?? '', keys, limit) : { status: 405, body: { error: 'POST only' } };
      res.statusCode = reply.status;
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify(reply.body));
    });
  };
  type Server = { middlewares: { use(path: string, handler: ReturnType<typeof answer>): void } };
  const serve = ({ middlewares }: Server) => { middlewares.use('/api/talk', answer(talk)); middlewares.use('/api/city', answer(city)); };
  return { name: 'talk-here', configureServer: serve, configurePreviewServer: serve };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'DHAKA_RUSH_');
  return {
    plugins: [talkHere({ key: env.DHAKA_RUSH_GEMINI_KEY, model: env.DHAKA_RUSH_GEMINI_MODEL })],
    // Only this project's own tests, not those of copies kept for comparison.
    test: { include: ['tests/**/*.test.ts'] },
    // Test browsers write thousands of small files in .cache. Watching them would slow the game down.
    server: { watch: { ignored: ['**/.cache/**'] } },
  };
});
