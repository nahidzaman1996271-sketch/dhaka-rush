import { detail } from './quality';
import { type BufferGeometry, BoxGeometry, type Camera, CylinderGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial, PlaneGeometry, SphereGeometry, Quaternion, Vector3 } from 'three';
import { newCart } from '../sim/carts';
import { groundAt, type City } from '../sim/city';
import { seeded, type Vec } from '../sim/math';
import type { Run } from '../sim/run';
import { makeCrew } from '../sim/walkers';
import { Kit } from './kit';
import { LOOK } from './look';
import { ownLight, poolLight, poolShape } from './night';
import { modelFor } from './people/crowd';
import type { Model } from './people/model';
import { madeMoves } from './people/poses';
import { painted } from './street';
import { stallSigns } from './textures';

/** Small food is only drawn when you are near enough to see it. */
const NEAR = 42;
const TURN = Math.PI * 2, FLAT = Math.PI / 2;
const RED = LOOK.vanRed, YELLOW = LOOK.vanYellow, GREEN = LOOK.vanBody, STEEL = '#8d9493', CREAM = '#efe6d2';
interface Look { body: BufferGeometry; food: BufferGeometry; glass: BufferGeometry; sign: BufferGeometry }

/** Carts look along +z, at the road. The seller stands behind them. */
function fuchkaCart(): Look {
  const k = new Kit(), top = 0.92, w = 0.85, d = 0.4;
  k.box(GREEN, [w * 2, 0.42, d * 2], [0, 0.68, 0]).box('#8b5e3a', [w * 2 + 0.12, 0.05, d * 2 + 0.12], [0, top - 0.02, 0]);
  // Painted panels with a border and flowers, like rickshaw art.
  for (const x of [-0.42, 0.42]) {
    k.box(YELLOW, [0.76, 0.34, 0.012], [x, 0.67, d + 0.006]).box(RED, [0.7, 0.28, 0.014], [x, 0.67, d + 0.01]);
    for (let n = 0; n < 6; n++) { const a = (n / 6) * TURN; k.can(CREAM, 0.035, 0.035, 0.006, [x + Math.cos(a) * 0.06, 0.67 + Math.sin(a) * 0.06, d + 0.02], 8, [FLAT, 0, 0]); }
    k.can(YELLOW, 0.032, 0.032, 0.01, [x, 0.67, d + 0.023], 10, [FLAT, 0, 0]);
    for (const s of [-1, 1]) k.box('#3f9a6d', [0.13, 0.05, 0.006], [x + s * 0.2, 0.67, d + 0.019], [0, 0, s * 0.4]);
  }
  for (const s of [-1, 1]) k.box(YELLOW, [0.012, 0.32, 0.6], [s * (w + 0.006), 0.67, 0]).box(RED, [0.014, 0.26, 0.54], [s * (w + 0.01), 0.67, 0]);
  // Bicycle wheels, a stand and push handles.
  for (const s of [-1, 1]) {
    const x = s * (w + 0.1);
    k.ring('#232121', 0.34, 0.028, [x, 0.37, 0.02], [0, FLAT, 0], 22).ring(STEEL, 0.31, 0.012, [x, 0.37, 0.02], [0, FLAT, 0], 22).can(STEEL, 0.035, 0.035, 0.12, [x, 0.37, 0.02], 8, [0, 0, FLAT]);
    for (let n = 0; n < 8; n++) { const a = (n / 8) * Math.PI; k.bar('#c4c6c4', [x, 0.37 + Math.sin(a) * 0.31, 0.02 + Math.cos(a) * 0.31], [x, 0.37 - Math.sin(a) * 0.31, 0.02 - Math.cos(a) * 0.31], 0.005, 3); }
    k.bar('#54504c', [s * 0.6, 0.48, -0.3], [s * 0.62, 0, -0.34], 0.025).bar('#54504c', [s * 0.6, 0.8, -d], [s * 0.6, 0.86, -0.62], 0.02);
  }
  k.bar('#54504c', [-w - 0.1, 0.37, 0.02], [w + 0.1, 0.37, 0.02], 0.02);
  // Roof with a striped scalloped edge.
  const roof = 2.28;
  for (const x of [-w, w]) for (const z of [-d, d]) k.bar(RED, [x, top, z], [x, roof, z], 0.022, 7);
  const stripes = 12, step = (w * 2 + 0.3) / stripes;
  for (let n = 0; n < stripes; n++) {
    const x = -w - 0.15 + step * (n + 0.5), c = n % 2 ? CREAM : RED;
    for (const s of [-1, 1]) k.box(c, [step, 0.02, 0.62], [x, roof + 0.12, s * 0.29], [s * 0.38, 0, 0]);
    k.can(c, step / 2, step / 2, 0.012, [x, roof - 0.02, 0.585], 12, [FLAT, 0, 0]);
  }
  k.bar(YELLOW, [-w - 0.15, roof + 0.235, 0], [w + 0.15, roof + 0.235, 0], 0.02);
  // Frame of the glass box.
  for (const x of [-0.8, 0.12]) for (const z of [-0.06, 0.36]) k.box(YELLOW, [0.025, 0.58, 0.025], [x, top + 0.29, z]);
  for (const y of [top + 0.02, top + 0.58]) for (const z of [-0.06, 0.36]) k.box(YELLOW, [0.95, 0.025, 0.025], [-0.34, y, z]);
  for (const x of [-0.8, 0.12]) k.box(YELLOW, [0.025, 0.025, 0.42], [x, top + 0.58, 0.15]);

  const f = new Kit(), shell = new SphereGeometry(0.043, 8, 6), random = seeded(8);
  // A heap of crisp round fuchka behind the glass.
  for (let layer = 0; layer < 5; layer++) for (let x = 0; x < 10 - layer; x++) for (let z = 0; z < 4 - Math.floor(layer / 2); z++) {
    f.add(shell, ['#c98a35', '#d79a44', '#b97a2b', '#cf9340'][Math.floor(random() * 4)], [-0.73 + layer * 0.04 + x * 0.083, top + 0.06 + layer * 0.066, 0.01 + layer * 0.025 + z * 0.09], [random() * 6, random() * 6, 0], [1, 0.86, 1]);
  }
  // Tamarind water in a steel pot, mashed potato, chickpeas, onion, chillies, eggs and lemons.
  f.can(STEEL, 0.17, 0.14, 0.24, [0.36, top + 0.13, 0.14], 18).can('#4a2413', 0.155, 0.155, 0.01, [0.36, top + 0.245, 0.14], 18).ring('#d5d8d6', 0.17, 0.012, [0.36, top + 0.25, 0.14], [FLAT, 0, 0], 18).bar(STEEL, [0.4, top + 0.24, 0.12], [0.52, top + 0.46, 0.02], 0.008, 5);
  const bowl = (x: number, z: number, r: number, food: string, bits: string[]) => {
    f.can('#9aa09f', r, r * 0.7, 0.09, [x, top + 0.05, z], 16).add(new SphereGeometry(r * 0.92, 12, 5, 0, TURN, 0, FLAT), food, [x, top + 0.085, z], [0, 0, 0], [1, 0.5, 1]);
    bits.forEach((c, n) => { for (let i = 0; i < 6; i++) { const a = i * 1.05 + n * 0.5, q = r * (0.25 + ((i * 7 + n * 3) % 5) * 0.12); f.box(c, [0.02, 0.012, 0.012], [x + Math.cos(a) * q, top + 0.085 + Math.sqrt(Math.max(0, 1 - (q / r) ** 2)) * r * 0.46, z + Math.sin(a) * q], [a, a * 2, 0]); } });
  };
  bowl(0.68, 0.2, 0.13, '#d8b768', ['#4f7d2f', '#a8322a']);
  bowl(0.68, -0.13, 0.11, '#8f5a33', ['#efe6d2']);
  bowl(0.4, -0.2, 0.1, '#d9a3b4', ['#f3e4ea', '#b5527a']);
  const egg = new SphereGeometry(0.035, 9, 7);
  for (let n = 0; n < 6; n++) f.add(egg, '#f4eee2', [-0.05 + (n % 3) * 0.075, top + 0.045, -0.3 + Math.floor(n / 3) * 0.075], [0, 0, 0], [1, 1.25, 1]);
  for (let n = 0; n < 5; n++) f.add(egg, '#a9bf3f', [-0.68 + n * 0.072, top + 0.04, -0.3], [0, 0, FLAT], [0.9, 1.15, 0.9]);
  for (let n = 0; n < 9; n++) f.bar('#3f7a2c', [-0.3 + n * 0.02, top + 0.02, -0.33], [-0.27 + n * 0.021, top + 0.03, -0.22], 0.007, 4, 0.002);
  for (let n = 0; n < 9; n++) f.can(n % 2 ? '#e8e4da' : '#d6d1c4', 0.1, 0.075, 0.014, [-0.58, top + 0.62 + n * 0.014, 0.15], 16);
  f.can('#3a86a0', 0.09, 0.075, 0.2, [-0.95, 0.12, -0.5], 14).ring('#d9d9d4', 0.09, 0.008, [-0.95, 0.22, -0.5], [FLAT, 0, 0], 14);
  f.add(new SphereGeometry(0.055, 10, 8), '#fff0c2', [0.2, roof - 0.28, 0.05]).bar('#2b2828', [0.2, roof + 0.1, 0.05], [0.2, roof - 0.23, 0.05], 0.006, 3);
  const glass = new Kit().box('#ffffff', [0.92, 0.56, 0.006], [-0.34, top + 0.3, 0.36]).box('#ffffff', [0.006, 0.56, 0.42], [-0.8, top + 0.3, 0.15]).box('#ffffff', [0.006, 0.56, 0.42], [0.12, top + 0.3, 0.15]).box('#ffffff', [0.92, 0.006, 0.42], [-0.34, top + 0.585, 0.15]);
  const sign = new PlaneGeometry(1.5, 0.3).translate(0, roof - 0.21, 0.46);
  k.box('#4b2a20', [1.56, 0.35, 0.03], [0, roof - 0.21, 0.44]);
  return { body: k.build(), food: f.build(), glass: glass.build(), sign };
}

/** An umbrella in eight strips of cloth, on a pole that starts at height `top`. */
function umbrella(k: Kit, top: number) {
  k.bar('#6d5a48', [0.1, top, -0.36], [0, 2.52, -0.05], 0.018);
  const cloth = [RED, CREAM, GREEN, CREAM, YELLOW, CREAM, RED, CREAM];
  cloth.forEach((c, n) => {
    const slice = new CylinderGeometry(0.04, 1.0, 0.34, 2, 1, true, (n / 8) * TURN, TURN / 8);
    k.add(slice, c, [0, 2.36, -0.05]).add(new CylinderGeometry(1.0, 1.0, 0.1, 2, 1, true, (n / 8) * TURN, TURN / 8), c, [0, 2.14, -0.05]);
    const a = ((n + 0.5) / 8) * TURN; k.bar('#4b4643', [0, 2.5, -0.05], [Math.sin(a) * 0.93, 2.2, Math.cos(a) * 0.93 - 0.05], 0.006, 3);
  });
  k.add(new SphereGeometry(0.03, 8, 6), YELLOW, [0, 2.56, -0.05]);
  return k;
}

/** The things that fly off a cart when it is hit. */
export const spillShapes = () => {
  const crumbs = (k: Kit, c: string[], r: number, y: number) => { for (let n = 0; n < 8; n++) k.box(c[n % c.length], [0.03, 0.02, 0.02], [Math.cos(n * 2.4) * r * 0.6, y, Math.sin(n * 2.4) * r * 0.6], [n, n * 2, 0]); return k; };
  return {
    fuchka: new Kit().ball('#c98a35', 0.05, [0, 0.04, 0], [1, 0.86, 1]).build(),
    plate: new Kit().can('#e4dfd2', 0.11, 0.07, 0.02, [0, 0.012, 0], 14).build(),
    bowl: crumbs(new Kit().can(STEEL, 0.17, 0.13, 0.2, [0, 0.1, 0], 14).can('#d8b768', 0.15, 0.15, 0.01, [0, 0.195, 0], 14), ['#4f7d2f', '#efe6d2', '#a8322a'], 0.15, 0.205).build(),
    tin: crumbs(new Kit().can('#939a99', 0.077, 0.077, 0.13, [0, 0.065, 0], 12).ring('#c9cccb', 0.077, 0.006, [0, 0.13, 0], [FLAT, 0, 0], 12), ['#a8322a', '#d9a23c'], 0.07, 0.135).build(),
    thonga: new Kit().add(new CylinderGeometry(0.055, 0.008, 0.19, 9, 1, true), '#e6dcc4', [0, 0.05, 0], [FLAT, 0, 0]).build(),
    umbrella: umbrella(new Kit(), 0.84).build().translate(0, -1.5, 0),
  };
};

/** Puffed rice in a big tin on a cane stand, with a ring of spice tins and an umbrella. */
function jhalmuriStand(): Look {
  const k = new Kit(), top = 0.84;
  for (let n = 0; n < 10; n++) { const a = (n / 10) * TURN, b = a + 1.25; k.bar(n % 2 ? '#b98d50' : '#9f7640', [Math.cos(a) * 0.34, 0, Math.sin(a) * 0.34], [Math.cos(b) * 0.36, top - 0.04, Math.sin(b) * 0.36], 0.016, 5); }
  for (const [y, r] of [[0.03, 0.35], [0.42, 0.24], [top - 0.05, 0.37]]) k.ring('#8a6233', r, 0.02, [0, y, 0], [FLAT, 0, 0], 20);
  k.can('#a5723f', 0.54, 0.5, 0.05, [0, top, 0], 24).ring(RED, 0.54, 0.028, [0, top + 0.035, 0], [FLAT, 0, 0], 26);
  k.box('#4b2a20', [0.86, 0.24, 0.025], [0, 0.6, 0.5]).bar('#4b2a20', [-0.36, 0.7, 0.49], [-0.3, top, 0.42], 0.01, 4).bar('#4b2a20', [0.36, 0.7, 0.49], [0.3, top, 0.42], 0.01, 4);

  const f = umbrella(new Kit(), top), random = seeded(15), y = top + 0.03;
  // The big tin, heaped with puffed rice.
  f.can('#c7b27a', 0.21, 0.21, 0.3, [0, y + 0.15, 0], 20).can(RED, 0.213, 0.213, 0.1, [0, y + 0.15, 0], 20).ring('#e0d6ae', 0.21, 0.01, [0, y + 0.3, 0], [FLAT, 0, 0], 20).add(new SphereGeometry(0.195, 14, 6, 0, TURN, 0, FLAT), '#ece2c9', [0, y + 0.29, 0], [0, 0, 0], [1, 0.55, 1]);
  const grain = new BoxGeometry(0.026, 0.011, 0.011);
  for (let n = 0; n < 110; n++) { const a = random() * TURN, r = Math.sqrt(random()) * 0.18; f.add(grain, random() < 0.5 ? '#fbf5e6' : '#e0d3b2', [Math.cos(a) * r, y + 0.296 + Math.sqrt(1 - (r / 0.195) ** 2) * 0.107, Math.sin(a) * r], [random() * 3, random() * 6, random() * 3]); }
  const fills = ['#a8322a', '#d9a23c', '#8a5a34', '#d7a7bb', '#4f7d2f', '#cdbb8a', '#6b3a22', '#c9572e'];
  fills.forEach((c, n) => {
    const a = (n / 8) * TURN + 0.2, x = Math.cos(a) * 0.38, z = Math.sin(a) * 0.38;
    f.can('#939a99', 0.077, 0.077, 0.13, [x, y + 0.065, z], 13).ring('#dfe2df', 0.077, 0.006, [x, y + 0.13, z], [FLAT, 0, 0], 13).can(c, 0.069, 0.069, 0.012, [x, y + 0.128, z], 13);
    for (let i = 0; i < 5; i++) f.box(c, [0.022, 0.018, 0.018], [x + Math.cos(i * 1.3) * 0.036, y + 0.142, z + Math.sin(i * 1.3) * 0.036], [i, i * 2, 0]);
  });
  // Bottles of mustard oil and a fan of paper cones.
  for (const [x, z] of [[-0.24, -0.19], [0.25, -0.18]]) f.can('#c98a1e', 0.034, 0.036, 0.17, [x, y + 0.085, z], 10).can('#c98a1e', 0.014, 0.03, 0.05, [x, y + 0.195, z], 10).can(RED, 0.016, 0.016, 0.025, [x, y + 0.23, z], 8);
  for (let n = 0; n < 6; n++) f.add(new CylinderGeometry(0.05, 0.006, 0.17, 9, 1, true), n % 2 ? '#e6dcc4' : '#d2c8b0', [-0.1 + n * 0.042, y + 0.1, 0.29], [0.35, 0, -0.35 + n * 0.14]);
  const sign = new PlaneGeometry(0.8, 0.18).translate(0, 0.6, 0.516);
  return { body: k.build(), food: f.build(), glass: new Kit().box('#ffffff', [0.01, 0.01, 0.01], [0, top, 0]).build(), sign };
}

/** Where someone's left palm is while they eat. */
const hands = new Map<Model, Vector3>();
function handOf(model: Model) {
  let hand = hands.get(model);
  if (!hand) {
    const turns: Quaternion[] = [], places: Vector3[] = [];
    model.joints.place(madeMoves(model).eat.poses[0], turns, places);
    const wrist = places[model.joints.index.L_Hand], elbow = places[model.joints.index.L_Forearm];
    hands.set(model, (hand = wrist.clone().addScaledVector(wrist.clone().sub(elbow).normalize(), 0.1).add(new Vector3(0, 0.03, 0))));
  }
  return hand;
}

/** The carts and the food in the buyers' hands. The rules say where they are. */
export class StallsView {
  readonly root = new Group();
  private carts: { group: Group; loose: Mesh[]; pool: Mesh; half: [wide: number, deep: number, high: number] }[] = [];
  private held: Group[] = [];

  constructor(city: City) {
    const looks = { fuchka: fuchkaCart(), jhalmuri: jhalmuriStand() }, paint = ownLight(painted(0.48), 0.5), fresh = ownLight(painted(0.6), 0.9), glass = new MeshStandardMaterial({ color: '#dcebea', transparent: true, forceSinglePass: true, opacity: 0.16, roughness: 0.04, side: DoubleSide, depthWrite: false });
    paint.side = fresh.side = DoubleSide;
    const signs = [0, 1, 2, 3].map(n => ownLight(new MeshStandardMaterial({ map: stallSigns(n), roughness: 0.5 }), 0.8));
    const count = { fuchka: 0, jhalmuri: 0 };
    for (const s of city.stalls) {
      const group = new Group(), look = looks[s.kind], add = (shape: BufferGeometry, m: MeshStandardMaterial, casts = false) => { const mesh = new Mesh(shape, m); mesh.castShadow = casts; mesh.receiveShadow = true; group.add(mesh); return mesh; };
      add(look.body, paint, true).renderOrder = 2;
      add(look.sign, signs[(s.kind === 'fuchka' ? 0 : 2) + (count[s.kind]++ % 2)]);
      const loose = [add(look.food, fresh, s.kind === 'jhalmuri')];
      if (s.kind === 'fuchka') { const pane = add(look.glass, glass); pane.renderOrder = 10; loose.push(pane); }
      const pool = new Mesh(poolShape, poolLight);
      pool.position.set(s.x, 0.16, s.z);
      pool.scale.setScalar(3.4);
      group.rotation.order = 'YXZ';
      this.root.add(group, pool);
      this.carts.push({ group, loose, pool, half: s.kind === 'fuchka' ? [0.95, 0.5, 1.2] : [0.5, 0.5, 0.5] });
    }
    // Fuchka comes on a small plate and jhalmuri in a paper cone.
    const plate = new Kit().can('#ded8ca', 0.095, 0.06, 0.018, [0, 0, 0], 16);
    for (let n = 0; n < 4; n++) plate.ball('#c98a35', 0.034, [Math.cos(n * 1.6) * 0.045, 0.03, Math.sin(n * 1.6) * 0.045], [1, 0.85, 1]);
    const paper = new Kit().add(new CylinderGeometry(0.055, 0.008, 0.19, 10, 1, true), '#e6dcc4', [0, 0.05, 0]).ball('#f3ead4', 0.052, [0, 0.14, 0], [1, 0.5, 1]);
    const shapes = { fuchka: plate.build(), jhalmuri: paper.build() };
    for (const w of makeCrew(city.stalls.map(newCart))) {
      const holder = new Group();
      this.held.push(holder);
      if (w.job!.does === 'serve') continue;
      const mesh = new Mesh(shapes[w.job!.cart!.stall.kind], fresh);
      mesh.position.copy(handOf(modelFor(w.look)));
      mesh.position.y += 0.15;
      holder.position.set(w.x, 0, w.z);
      holder.rotation.y = w.heading;
      holder.add(mesh);
      this.root.add(holder);
    }
  }

  update(run: Run, camera: Camera) {
    const near = (p: Vec) => Math.hypot(p.x - camera.position.x, p.z - camera.position.z) < NEAR;
    run.carts.forEach((c, n) => {
      const { group, loose, pool, half } = this.carts[n], stands = c.state === 'stand', turn = c.stall.heading;
      group.visible = detail.rich || Math.hypot(c.x - camera.position.x, c.z - camera.position.z) < 80;
      loose.forEach(m => { m.visible = stands && near(c); });
      pool.visible = stands && poolLight.visible && group.visible;
      if (stands) { group.position.set(c.x, 0, c.z); group.rotation.set(0, turn, 0); return; }
      // Roll round the middle, in the direction it was thrown, and rest on whichever side is down.
      const [wide, deep, high] = half, local = c.way - turn, down = Math.abs(Math.sin(c.tilt)), side = Math.abs(Math.sin(local)) * wide + Math.abs(Math.cos(local)) * deep;
      axis.set(Math.cos(c.way + c.turn), 0, -Math.sin(c.way + c.turn));
      group.quaternion.setFromAxisAngle(axis, c.tilt).multiply(spun.setFromAxisAngle(UP, turn + c.turn));
      middle.set(0, high, 0).applyQuaternion(group.quaternion);
      group.position.set(c.x - middle.x, groundAt(c.x, c.z) + c.y + high * Math.abs(Math.cos(c.tilt)) + side * down - middle.y, c.z - middle.z);
    });
    run.crew.forEach((w, n) => { this.held[n].visible = w.job!.cart!.state === 'stand' && w.fall === 'no' && !w.scared && Math.hypot(w.ox, w.oz) < 0.05 && near(w); });
  }
}
const axis = new Vector3(), middle = new Vector3(), UP = new Vector3(0, 1, 0), spun = new Quaternion();
