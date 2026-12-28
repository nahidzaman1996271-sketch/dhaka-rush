// Step 2 of 2: turns Microsoft Rocketbox people and movements into one small file for the game. Run tools/people.py first.
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { MeshoptSimplifier } from 'meshoptimizer';
import { Quaternion, Vector3 } from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { load, ROCKETBOX } from './fbx.mjs';

const WHO = [
  ['Male_Adult_15', 'm'], ['Male_Adult_17', 'm'], ['Male_Adult_11', 'm', 0.9], ['Wood_Male_01', 'm', 1.03], ['Business_Male_06', 'm'],
  ['Female_Adult_06', 'f'], ['Female_Adult_10', 'f'], ['Female_Adult_09', 'f'],
]; // The number is how high a lungi is tied, in metres.
const MOVES = [ // name, file, first second (the liveliest part), how long (0 is all of it), frames a second
  ['walk', 'walk_neutral_01', 0, 0, 30], ['stroll', 'walk_stroll_01', 0, 0, 30], ['run', 'run_neutral', 0, 0, 30], ['idle', 'idle_neutral_01', { m: 1, f: 1 }, 5, 12],
  ['angry', 'gestic_talk_angry_01', { m: 20, f: 22 }, 4, 20], ['wave', 'wave_01', { m: 0.6, f: 1 }, 2, 20], ['cheer', 'cheer_01', { m: 16.5, f: 1.5 }, 4, 20],
];
const CM = 0.01, chunks = []; let size = 0;
/** Adds numbers to the file and says where they are. */
const put = array => { const b = Buffer.from(array.buffer, array.byteOffset, array.byteLength), at = size, pad = Buffer.alloc((4 - (b.length % 4)) % 4); chunks.push(b, pad); size += b.length + pad.length; return [at, array.length]; };
const round = (list, n = 1e5) => Array.from(list, v => Math.round(v * n) / n);
await MeshoptSimplifier.ready;

let names = null;
const people = [];
for (const [name, sex, lungi] of WHO) {
  const file = load(`Avatars/*/${name}/Export/${name}.fbx`); file.updateMatrixWorld(true);
  const all = []; let mesh; file.traverse(o => { if (o.isBone) all.push(o); if (o.isSkinnedMesh) mesh = o; });
  // Face joints never move in this game, so they become part of the head.
  const face = b => { for (let p = b.parent; p?.isBone; p = p.parent) if (p.name === 'Bip01_Head') return true; return false; };
  const bones = all.filter(b => !face(b) && !/Nub/.test(b.name));
  names ??= bones.map(b => b.name);
  if (names.some(n => !bones.find(b => b.name === n))) throw new Error(`${name} has other joints`);
  const byName = Object.fromEntries(bones.map(b => [b.name, b])), slot = mesh.skeleton.bones.map(b => { let n = b; while (!names.includes(n.name)) n = n.parent; return names.indexOf(n.name); });

  // One corner list with the three pictures' places worked out.
  let g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'skinIndex', 'skinWeight'].includes(k)) g.deleteAttribute(k);
  const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, I = g.attributes.skinIndex, W = g.attributes.skinWeight, count = P.count;
  const mask = readFileSync(`.cache/people/${name}.mask`), v = new Vector3(), nm = mesh.bindMatrix;
  const out = { p: [], n: [], u: [], i: [], w: [], t: [] };
  const legs = names.flatMap((n, k) => (/Thigh|Calf/.test(n) ? [k] : []));
  const groups = [...mesh.geometry.groups].sort((a, b) => a.start - b.start), mats = [].concat(mesh.material);
  for (const q of groups) {
    const kind = /head/.test(mats[q.materialIndex].name) ? 'head' : /opacity/.test(mats[q.materialIndex].name) ? 'extra' : 'body';
    for (let f = q.start; f < q.start + q.count && f < count; f += 3) {
      const tri = [f, f + 1, f + 2].map(k => {
        const p = v.fromBufferAttribute(P, k).applyMatrix4(nm).multiplyScalar(CM).toArray(), n = v.fromBufferAttribute(N, k).transformDirection(nm).toArray(), u = U.getX(k), t = U.getY(k);
        const joint = new Map(); for (let c = 0; c < 4; c++) { const s = slot[I.getComponent(k, c)], w = W.getComponent(k, c); if (w > 0) joint.set(s, (joint.get(s) ?? 0) + w); }
        const best = [...joint].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = best.reduce((a, b) => a + b[1], 0); while (best.length < 4) best.push([0, 0]);
        const cloth = kind === 'body' ? mask[Math.min(255, Math.floor((1 - t) * 256)) * 256 + Math.min(255, Math.floor(u * 256))] : 0;
        return { p, n, u: kind === 'body' ? [u / 2, t] : kind === 'head' ? [0.5 + u / 2, (304 + t * 720) / 1024] : [0.5 + u / 2, (t * 304) / 1024], i: best.map(b => b[0]), w: best.map(b => Math.round((b[1] / sum) * 255)), t: [cloth, 0] };
      });
      // The trousers under a lungi are not needed, and would poke through it.
      if (lungi && kind === 'body' && tri.every(c => legs.includes(c.i[0]) && c.p[1] < lungi - 0.1 && c.p[1] > 0.12)) continue;
      for (const c of tri) for (const k in out) out[k].push(...c[k]);
    }
  }
  if (lungi) wrap(out, lungi, k => names.indexOf(k));
  g = new (g.constructor)();
  const { BufferAttribute } = await import('three');
  for (const [k, n] of [['p', 3], ['n', 3], ['u', 2], ['i', 4], ['w', 4], ['t', 2]]) g.setAttribute({ p: 'position', n: 'normal', u: 'uv', i: 'skinIndex', w: 'skinWeight', t: 'cloth' }[k], new BufferAttribute(new Float32Array(out[k]), n));
  g = mergeVertices(g, 1e-4);
  const index = new Uint32Array(g.index.array), position = g.attributes.position.array;
  const lighter = (part, error, flags) => MeshoptSimplifier.simplifyWithAttributes(index, position, 3, new Float32Array(g.attributes.uv.array), 2, [0.6, 0.6], null, Math.floor((index.length * part) / 3) * 3, error, flags)[0];
  const far = lighter(0.2, 0.06, []), tiny = lighter(0.055, 0.3, ['Prune']);
  const w = g.attributes.skinWeight.array; for (let k = 0; k < w.length; k += 4) w[k] += 255 - (w[k] + w[k + 1] + w[k + 2] + w[k + 3]);
  people.push({
    name, sex, lungi: !!lungi, corners: g.attributes.position.count,
    position: put(new Float32Array(position)), normal: put(Int8Array.from(g.attributes.normal.array, x => Math.round(x * 127))), uv: put(Uint16Array.from(g.attributes.uv.array, x => Math.round(Math.min(1, Math.max(0, x)) * 65535))),
    skinIndex: put(Uint8Array.from(g.attributes.skinIndex.array)), skinWeight: put(Uint8Array.from(w)), cloth: put(Uint8Array.from(g.attributes.cloth.array)), near: put(Uint16Array.from(index)), far: put(Uint16Array.from(far)), tiny: put(Uint16Array.from(tiny)),
    rest: names.map(n => round([...byName[n].position.toArray().map(x => x * CM), ...byName[n].quaternion.toArray()])),
    inverse: names.map(n => { const m = mesh.skeleton.boneInverses[mesh.skeleton.bones.indexOf(byName[n])] ?? byName[n].matrixWorld.clone().invert(); const e = m.toArray(); for (const k of [12, 13, 14]) e[k] *= CM; return round(e, 1e6); }),
  });
  console.log(name, 'corners', g.attributes.position.count, 'triangles', index.length / 3, '->', far.length / 3, '->', tiny.length / 3);
}
const parents = names.map(n => { const f = load.last ?? (load.last = load(`Avatars/*/${WHO[0][0]}/Export/${WHO[0][0]}.fbx`)); let r = -1; f.traverse(o => { if (o.isBone && o.name === n && r < 0) r = names.indexOf(o.parent.name); }); return r; });

/** A tube of cloth from the waist to the ankles. It hangs from the hips and is pushed by both legs. */
function wrap(out, top, at) {
  const RINGS = 16, SIDES = 36, low = 0.1, rings = [];
  for (let r = 0; r <= RINGS; r++) {
    const y = top + (low - top) * (r / RINGS); let x = 0.13, front = 0.08, back = 0.08;
    for (let k = 0; k < out.p.length; k += 3) if (Math.abs(out.p[k + 1] - y) < 0.05 && Math.abs(out.p[k]) < 0.27) { x = Math.max(x, Math.abs(out.p[k])); front = Math.max(front, out.p[k + 2]); back = Math.max(back, -out.p[k + 2]); }
    rings.push([y, x, front, back]);
  }
  // The legs were cut away, so the width runs evenly from the waist to a loose hem.
  const [, wx, wf, wb] = rings[0];
  const corner = (r, s) => {
    const t = r / RINGS, a = (s / SIDES) * Math.PI * 2, y = rings[r][0], sn = Math.sin(a), cs = Math.cos(a), fold = 1 + Math.sin(a * 9) * 0.02 * t + Math.sin(a * 5 + 1) * 0.02 * t;
    const x = (wx + 0.012 + (0.225 - wx) * Math.min(1, t * 1.5)) * fold, z = (cs > 0 ? wf + 0.012 + (0.15 - wf) * t : wb + 0.012 + (0.165 - wb) * t) * fold;
    const left = Math.min(1, Math.max(0, sn * 0.75 + 0.5)), hips = Math.max(0, 1 - t * 3.2), shin = Math.min(1, Math.max(0, (0.56 - y) / 0.3)) * 0.75;
    const w = [[at('Bip01_Pelvis'), hips], [at('Bip01_L_Thigh'), (1 - hips) * left * (1 - shin)], [at('Bip01_R_Thigh'), (1 - hips) * (1 - left) * (1 - shin)], [at('Bip01_L_Calf'), (1 - hips) * left * shin], [at('Bip01_R_Calf'), (1 - hips) * (1 - left) * shin]].sort((p, q) => q[1] - p[1]).slice(0, 4), sum = w.reduce((p, q) => p + q[1], 0);
    const n = new Vector3(sn / x, 0.02, cs / z).normalize().toArray();
    return { p: [sn * x, y, cs * z], n, u: [0.5 + 0.5 * (0.02 + 0.96 * (s / SIDES)), (0.02 + 0.96 * (1 - t)) * (304 / 1024)], i: w.map(q => q[0]), w: w.map(q => Math.round((q[1] / sum) * 255)), t: [0, 255] };
  };
  for (let r = 0; r < RINGS; r++) for (let s = 0; s < SIDES; s++) for (const [a, b] of [[r, s], [r + 1, s], [r, s + 1], [r + 1, s], [r + 1, s + 1], [r, s + 1]]) { const c = corner(a, b); for (const k in out) out[k].push(...c[k]); }
}

const moves = {};
for (const sex of ['m', 'f']) for (const [name, file, first, to, rate] of MOVES) {
  const clip = load(`Animations/*/${sex}_${file}.max.fbx`).animations[0], from = first[sex] ?? 0, end = to ? from + to : clip.duration, frames = Math.round((end - from) * rate), fade = to ? Math.round(rate * 0.5) : 0;
  const turn = names.map(n => clip.tracks.find(t => t.name === `${n}.quaternion`)?.createInterpolant()), hips = clip.tracks.find(t => t.name === 'Bip01.position').createInterpolant();
  const start = [...hips.evaluate(from)], last = [...hips.evaluate(end)], travel = to ? 0 : last[2] - start[2];
  const at = f => { const s = Math.min(clip.duration, from + f / rate); return { q: turn.map(t => (t ? new Quaternion(...t.evaluate(s)) : new Quaternion())), p: (([x, y, z]) => new Vector3(x, y, z - (travel ? start[2] + (travel * f) / frames : 0)).multiplyScalar(CM))(hips.evaluate(s)) }; };
  const q = new Int16Array((frames + 1) * names.length * 4), p = new Float32Array((frames + 1) * 3);
  for (let f = 0; f <= frames; f++) {
    let now = at(f);
    // The end of a cut-out piece melts into the moment before its start, so it can repeat without a jump.
    if (fade && f > frames - fade) { const k = (f - frames + fade) / fade, s = k * k * (3 - 2 * k), then = at(f - frames); now = { q: now.q.map((a, i) => a.clone().slerp(then.q[i], s)), p: now.p.clone().lerp(then.p, s) }; }
    now.q.forEach((a, i) => q.set(a.normalize().toArray().map(x => Math.round(x * 32767)), (f * names.length + i) * 4)); p.set(now.p.toArray(), f * 3);
  }
  (moves[sex] ??= {})[name] = { frames, seconds: end - from, travel: Math.round(travel * CM * 1e4) / 1e4, turns: put(q), hips: put(p) };
}
writeFileSync('public/people/people.bin', Buffer.concat(chunks));
writeFileSync('public/people/people.json', JSON.stringify({ about: 'Made by tools/people.mjs from Microsoft Rocketbox (MIT, see LICENSE.md)', names, parents, people, moves }));
copyFileSync(`${ROCKETBOX}/LICENSE.md`, 'public/people/LICENSE.md');
console.log('joints', names.length, 'file', Math.round(size / 1024), 'KB', JSON.stringify(Object.fromEntries(Object.entries(moves.m).map(([k, m]) => [k, [m.frames, m.travel]]))));
