import { PHONE } from '../device';
import { type BufferGeometry, CircleGeometry, CylinderGeometry, Group, InstancedMesh, MeshStandardMaterial, Object3D, PlaneGeometry, RingGeometry, SphereGeometry, TorusGeometry } from 'three';
import { BLOCKS, PITCH, roadAt, type City } from '../sim/city';
import { seeded, type Vec } from '../sim/math';
import { Kit } from './kit';
import { makeLamps } from './night';

export const POLE = 7.6;
export const painted = (roughness: number, metalness = 0) => new MeshStandardMaterial({ vertexColors: true, roughness, metalness });
const TURN = Math.PI * 2;

/** Wooden box made of slats, with fruit packed in straw. */
function crate() {
  const k = new Kit(), w = 0.29, d = 0.2;
  const wood = ['#b98a58', '#a87848', '#c49a68', '#9c6e42'];
  for (const y of [0.05, 0.17, 0.29]) {
    for (const s of [-1, 1]) k.box(wood[Math.round(y * 20) % 4], [w * 2 + 0.05, 0.095, 0.018], [0, y + 0.01, s * d]).box(wood[Math.round(y * 30) % 4], [0.018, 0.095, d * 2], [s * w, y + 0.01, 0]);
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.box('#7d5735', [0.04, 0.35, 0.04], [x * (w - 0.03), 0.175, z * (d - 0.03)]);
  k.box('#6b4a2e', [w * 2, 0.02, d * 2], [0, 0.02, 0]).box('#c9b277', [w * 2 - 0.05, 0.02, d * 2 - 0.05], [0, 0.25, 0]);
  const fruit = new SphereGeometry(0.07, 7, 5);
  for (let x = 0; x < 4; x++) for (let z = 0; z < 3; z++) k.add(fruit, ['#d9772b', '#e08a32', '#cf6a26'][(x + z * 2) % 3], [-0.2 + x * 0.133, 0.3 + ((x + z) % 2) * 0.02, -0.12 + z * 0.12]);
  return k.build();
}

/** Woven cane basket of vegetables. */
function basket() {
  const k = new Kit(), rows = 7, sides = 14;
  for (let r = 0; r < rows; r++) k.add(new CylinderGeometry(0.27 + (r + 1) * 0.018, 0.27 + r * 0.018, 0.045, sides, 1, true), r % 2 ? '#c9a062' : '#a87f45', [0, 0.03 + r * 0.043, 0], [0, (r * Math.PI) / sides, 0]);
  for (let n = 0; n < sides; n++) { const a = (n / sides) * TURN; k.bar('#8f6a38', [Math.cos(a) * 0.275, 0, Math.sin(a) * 0.275], [Math.cos(a) * 0.405, 0.31, Math.sin(a) * 0.405], 0.009, 3); }
  k.ring('#b98d50', 0.4, 0.022, [0, 0.32, 0], [Math.PI / 2, 0, 0], 16).add(new CylinderGeometry(0.36, 0.3, 0.02, sides), '#5c4427', [0, 0.2, 0]);
  const ball = new SphereGeometry(0.085, 7, 5), greens = ['#6f8f3a', '#7fa046', '#b7352a', '#5d7d33', '#7a4a7f'];
  for (let n = 0; n < 11; n++) { const a = n * 2.4, r = Math.sqrt(n / 11) * 0.27; k.add(ball, greens[n % 5], [Math.cos(a) * r, 0.28 + (n < 4 ? 0.05 : 0), Math.sin(a) * r], [a, 0, n], [1, 0.85, 1.25]); }
  return k.build();
}

function cone() {
  const k = new Kit(), at = (y: number) => 0.17 - y * 0.2;
  k.box('#2c2a2a', [0.44, 0.045, 0.44], [0, 0.022, 0]);
  const bands: [number, number, string][] = [[0.045, 0.24, '#cf5630'], [0.24, 0.36, '#efe8d8'], [0.36, 0.48, '#cf5630'], [0.48, 0.57, '#efe8d8'], [0.57, 0.72, '#cf5630']];
  for (const [a, b, c] of bands) k.can(c, at(b), at(a), b - a, [0, (a + b) / 2, 0], 14);
  return k.ring('#a8431f', 0.035, 0.008, [0, 0.72, 0], [Math.PI / 2, 0, 0], 10).build();
}

/** Moulded plastic stool, the kind every tea stall has. */
function stool() {
  const k = new Kit(), c = '#3f7486', dark = '#2f5a69';
  k.can(c, 0.16, 0.175, 0.03, [0, 0.415, 0], 16).ring(dark, 0.165, 0.012, [0, 0.4, 0], [Math.PI / 2, 0, 0], 16).can('#1f3d47', 0.028, 0.028, 0.004, [0, 0.432, 0], 8);
  for (let n = 0; n < 4; n++) {
    const a = n * (Math.PI / 2) + Math.PI / 4, x = Math.cos(a), z = Math.sin(a), b = a + Math.PI / 2;
    k.bar(c, [x * 0.13, 0.41, z * 0.13], [x * 0.2, 0, z * 0.2], 0.03, 5, 0.026);
    k.bar(dark, [x * 0.17, 0.18, z * 0.17], [Math.cos(b) * 0.17, 0.18, Math.sin(b) * 0.17], 0.014, 4);
  }
  return k.build();
}

export const propShapes = () => ({ crate: crate(), basket: basket(), cone: cone(), stool: stool() });

/** Concrete pole with cross-arms, insulators, a meter box and rings of old wire. */
function pole() {
  const k = new Kit(), grey = '#8d867c';
  k.can(grey, 0.1, 0.17, POLE, [0, POLE / 2, 0], 10).can('#6f675e', 0.23, 0.27, 0.25, [0, 0.2, 0], 10);
  for (const [y, turn] of [[POLE - 0.2, 0], [POLE - 0.2, Math.PI / 2], [POLE - 0.75, 0], [POLE - 0.75, Math.PI / 2]] as const) {
    k.box('#5a5a58', [1.1, 0.07, 0.07], [0, y, 0], [0, turn, 0]);
    for (const s of [-0.48, -0.25, 0.25, 0.48]) k.can('#8a4b35', 0.028, 0.04, 0.11, [Math.cos(turn) * s, y + 0.085, -Math.sin(turn) * s], 5);
  }
  k.box('#7c8480', [0.3, 0.42, 0.16], [0, 1.75, 0.2]).box('#4c5452', [0.22, 0.13, 0.01], [0, 1.83, 0.285]).bar('#2b2a2a', [0.05, 1.96, 0.18], [0.07, 5.8, 0.13], 0.014, 4);
  k.box('#c99a2c', [0.24, 0.17, 0.012], [0, 2.5, 0.155]);
  // Black loops of spare cable.
  for (const [r, y, t] of [[0.34, 5.7, 0.3], [0.28, 5.55, -0.25], [0.4, 5.35, 0.1]]) k.add(new TorusGeometry(r, 0.022, 3, 12), '#262425', [0.05, y, 0.17], [t, t * 0.6, 0]);
  for (const y of [1.2, 3.4, 5.1]) k.can('#6a645b', 0.165 - y * 0.009, 0.167 - y * 0.009, 0.035, [0, y, 0], 10);
  return k.build();
}

function transformer() {
  const k = new Kit(), g = '#6f7a76';
  k.box('#4a4b4a', [1.3, 0.09, 0.5], [0, 0, 0.35]).box(g, [0.85, 0.85, 0.5], [0, 0.5, 0.38]).box('#59625f', [0.93, 0.06, 0.58], [0, 0.95, 0.38]);
  for (let n = 0; n < 7; n++) k.box('#5e6865', [0.03, 0.62, 0.14], [-0.36 + n * 0.12, 0.47, 0.7]);
  for (const x of [-0.27, 0, 0.27]) k.can('#8a4b35', 0.035, 0.06, 0.24, [x, 1.08, 0.38], 8).ring('#a35f45', 0.055, 0.014, [x, 1.05, 0.38], [Math.PI / 2, 0, 0], 8);
  return k.box('#c99a2c', [0.2, 0.16, 0.01], [0.2, 0.3, 0.775]).build();
}

function lamp() {
  const k = new Kit();
  k.bar('#6a6c6a', [0, 0, 0], [0, 0.55, -1.0], 0.035).bar('#6a6c6a', [0, 0.55, -1.0], [0, 0.6, -1.7], 0.03).box('#54585a', [0.2, 0.1, 0.5], [0, 0.6, -1.9]);
  return k.build();
}

function manhole() {
  const k = new Kit();
  k.can('#3b3937', 0.42, 0.42, 0.012, [0, 0.006, 0], 20).ring('#55504c', 0.38, 0.018, [0, 0.01, 0], [Math.PI / 2, 0, 0], 20);
  for (let n = -3; n <= 3; n++) k.box('#5a5550', [Math.sqrt(0.13 - (n * 0.095) ** 2) * 1.8, 0.012, 0.03], [0, 0.014, n * 0.095]);
  return k.build();
}

/** Iron grate at the kerb where the rain runs away. */
function drain() {
  const k = new Kit().box('#1c1b1b', [0.8, 0.01, 0.42], [0, 0.006, 0]);
  for (const s of [-1, 1]) k.box('#4d4a47', [0.8, 0.02, 0.05], [0, 0.012, s * 0.2]);
  for (let n = 0; n < 9; n++) k.box('#4d4a47', [0.035, 0.02, 0.4], [-0.38 + n * 0.095, 0.012, 0]);
  return k.build();
}

type Spot = Vec & { y?: number; turn?: number };
const AREA = PITCH * 1.5;
/** Copies of one shape, grouped by part of the city, so the parts you can't see cost nothing. */
function many(shape: BufferGeometry, material: MeshStandardMaterial, spots: readonly Spot[], casts = true) {
  const areas = new Map<string, Spot[]>(), root = new Group(), o = new Object3D(), light = shape.attributes.position.count < 1200;
  // On a phone every separate group costs more than the few extra triangles of a small shape.
  const area = PHONE && light ? AREA * 3 : AREA;
  for (const p of spots) { const key = `${Math.floor(p.x / area)},${Math.floor(p.z / area)}`; areas.set(key, [...(areas.get(key) ?? []), p]); }
  for (const part of areas.values()) {
    const mesh = new InstancedMesh(shape, material, part.length);
    part.forEach((p, n) => { o.position.set(p.x, p.y ?? 0, p.z); o.rotation.y = p.turn ?? 0; o.updateMatrix(); mesh.setMatrixAt(n, o.matrix); });
    mesh.castShadow = casts;
    mesh.receiveShadow = true;
    mesh.renderOrder = 2;
    mesh.computeBoundingSphere();
    root.add(mesh);
  }
  return root;
}

/** Everything bolted to the street. */
export function makeStreet(city: City): Group {
  const root = new Group(), random = seeded(63), dull = painted(0.82), iron = painted(0.55, 0.3);
  // A pole stands on the side of its block that has the road behind it, so its lamp can lean over the road.
  const facing = (p: Vec) => { const b = city.blocks.find(b => p.x > b.minX && p.x < b.maxX && p.z > b.minZ && p.z < b.maxZ)!; return p.z - b.minZ < p.x - b.minX ? 0 : Math.PI / 2; };
  const poles = city.poles.map(p => ({ ...p, turn: facing(p) }));
  root.add(many(pole(), dull, poles));
  root.add(many(transformer(), dull, poles.filter((_, n) => n % 7 === 3).map(p => ({ ...p, y: 4.1 }))));
  root.add(many(lamp(), iron, poles.filter((_, n) => n % 2 === 0).map(p => ({ ...p, y: 6.1 }))));
  root.add(makeLamps(poles.filter((_, n) => n % 2 === 0).map(p => ({ x: p.x - Math.sin(p.turn) * 1.9, y: 6.63, z: p.z - Math.cos(p.turn) * 1.9, turn: p.turn }))));
  const covers: Spot[] = [], drains: Spot[] = [];
  for (let n = 0; n <= BLOCKS; n++) for (let m = 0; m < BLOCKS; m++) {
    const mid = (roadAt(m) + roadAt(m + 1)) / 2;
    covers.push({ x: roadAt(n) + 1.7, z: mid + (random() - 0.5) * 24, turn: random() * 6 }, { x: mid + (random() - 0.5) * 24, z: roadAt(n) - 1.9, turn: random() * 6 });
  }
  for (const b of city.blocks) for (const at of [13, 35]) drains.push({ x: b.minX + at, z: b.minZ - 0.28 }, { x: b.minX + at, z: b.maxZ + 0.28 }, { x: b.minX - 0.28, z: b.minZ + at, turn: Math.PI / 2 }, { x: b.maxX + 0.28, z: b.minZ + at, turn: Math.PI / 2 });
  root.add(many(manhole(), iron, covers, false), many(drain(), iron, drains, false));
  return root;
}

/** Air conditioners on the walls. `turn` faces the street. */
export function makeCoolers(spots: readonly Required<Spot>[]) {
  const k = new Kit(), face = (w: number, h: number) => new PlaneGeometry(w, h);
  // There are hundreds of these, all high up, so each one is only a box, a fan and a few lines.
  k.box('#d8d3c7', [0.86, 0.56, 0.3], [0, 0, 0.17]).add(new CircleGeometry(0.21, 12), '#3c4040', [-0.13, 0, 0.324]).add(new RingGeometry(0.1, 0.13, 10), '#a9a59b', [-0.13, 0, 0.328]).add(face(0.4, 0.02), '#a9a59b', [-0.13, 0, 0.33]).add(face(0.02, 0.4), '#a9a59b', [-0.13, 0, 0.33]);
  for (let n = 0; n < 4; n++) k.add(face(0.18, 0.025), '#8d8a82', [0.29, -0.15 + n * 0.1, 0.324]);
  k.box('#5a5a58', [0.8, 0.04, 0.34], [0, -0.3, 0.17]).add(face(0.04, 1.2), '#4a4744', [0.4, -0.88, 0.02]);
  return many(k.build(), painted(0.7), spots, false);
}
