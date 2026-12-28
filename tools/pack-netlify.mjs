// Makes dist-netlify, a folder ready for Netlify: the built game in public/, and the server part as one edge function.
import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { build } from 'vite';

const OUT = 'dist-netlify';
await rm(OUT, { recursive: true, force: true });
await mkdir(OUT);
await cp('dist', `${OUT}/public`, { recursive: true });
await writeFile(`${OUT}/netlify.toml`, `[build]
  publish = "public"

[[headers]]
  for = "/assets/*"
  [headers.values]
    Cache-Control = "public, max-age=31536000, immutable"

[[headers]]
  for = "/*"
  [headers.values]
    X-Content-Type-Options = "nosniff"
    Referrer-Policy = "no-referrer"
`);
await build({
  configFile: false,
  publicDir: false,
  logLevel: 'warn',
  ssr: { noExternal: true, target: 'webworker' },
  build: { ssr: 'server/netlify-edge.ts', outDir: `${OUT}/netlify/edge-functions`, rollupOptions: { output: { entryFileNames: 'api.js' } } },
});
console.log(`${OUT} is ready`);
