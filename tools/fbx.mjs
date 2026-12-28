import { readFileSync, globSync } from 'node:fs';
// The loader only needs a page to load pictures, which we handle ourselves.
globalThis.window ??= globalThis;
globalThis.document ??= { createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }) };
const { FBXLoader } = await import('three/addons/loaders/FBXLoader.js');

export const ROCKETBOX = process.env.ROCKETBOX ?? 'D:/github plugin/rocketbox';
export const find = pattern => { const f = globSync(`${ROCKETBOX}/Assets/${pattern}`)[0]; if (!f) throw new Error(`missing ${pattern}`); return f; };
export function load(pattern) { const b = readFileSync(find(pattern)); return new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), ''); }
