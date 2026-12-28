import { type BufferGeometry, type Camera, Color, CylinderGeometry, DoubleSide, DynamicDrawUsage, Euler, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, Quaternion, SphereGeometry, Vector3 } from 'three';
import { crossing, groundAt } from '../sim/city';
import type { Run } from '../sim/run';
import { KINDS, type Vehicle, type VehicleKind } from '../sim/traffic';
import { Kit } from './kit';
import { LOOK } from './look';
import { ownLight, poolLight, poolShape } from './night';
import { painted } from './street';
import { busSide, vanArt } from './textures';

const TURN = Math.PI * 2, FLAT = Math.PI / 2, SEEN = 150;
const CHROME = '#b9bdbd', DARK = '#3b3e40', RED = LOOK.vanRed, YELLOW = LOOK.vanYellow, CREAM = '#efe6d2';

/** Everything looks along +z. Wheels are separate, so they can turn. */
interface Shape { body: BufferGeometry; wheels: { shape: BufferGeometry; radius: number; at: [number, number][] }; tint?: BufferGeometry; art?: BufferGeometry }

function bikeWheel(r: number) {
  const k = new Kit().ring('#232121', r, 0.026, [0, 0, 0], [0, FLAT, 0], 20).ring(CHROME, r - 0.03, 0.01, [0, 0, 0], [0, FLAT, 0], 18).can(CHROME, 0.03, 0.03, 0.09, [0, 0, 0], 7, [0, 0, FLAT]);
  for (let n = 0; n < 7; n++) { const a = (n / 7) * Math.PI; k.bar('#c9cccc', [0, Math.sin(a) * r, Math.cos(a) * r], [0, -Math.sin(a) * r, -Math.cos(a) * r], 0.005, 3); }
  return k.build();
}

/** Dhaka cycle rickshaw: painted seat box, folding hood with a fringe, and a high saddle for the puller. */
function rickshaw(): Shape {
  const k = new Kit(), r = 0.36;
  for (const s of [-1, 1]) {
    k.bar(DARK, [s * 0.07, r, 0.98], [s * 0.05, 0.92, 0.86], 0.016, 5).bar(CHROME, [0, 1.05, 0.82], [s * 0.27, 1.1, 0.7], 0.013, 5).bar('#241f1c', [s * 0.18, 1.085, 0.74], [s * 0.29, 1.1, 0.69], 0.02, 6);
    k.bar(DARK, [s * 0.32, 0.46, 0.0], [s * 0.36, 0.44, -1.0], 0.02, 5).bar(DARK, [0, 0.42, 0.42], [s * 0.32, 0.46, 0.0], 0.02, 5);
    // Mudguards over the back wheels.
    k.add(new CylinderGeometry(r + 0.05, r + 0.05, 0.11, 12, 1, true, Math.PI * 0.1, Math.PI * 0.8), YELLOW, [s * 0.5, r, -0.66], [0, 0, FLAT]);
    k.box(RED, [0.045, 0.34, 0.62], [s * 0.4, 0.82, -0.62]).box(YELLOW, [0.05, 0.03, 0.64], [s * 0.4, 1.0, -0.62]);
    k.bar(CHROME, [s * 0.4, 0.98, -0.34], [s * 0.42, 1.1, -0.45], 0.014, 5);
    k.box('#e0442f', [0.07, 0.05, 0.02], [s * 0.3, 0.5, -1.03]);
  }
  k.bar(DARK, [0, 0.42, 0.42], [0, 0.95, 0.84], 0.024, 6).bar(DARK, [0, 0.42, 0.42], [0, 0.98, 0.2], 0.022, 6).bar(DARK, [0, 0.9, 0.24], [0, 0.88, 0.83], 0.022, 6).bar(CHROME, [0, 0.88, 0.85], [0, 1.08, 0.82], 0.02, 6);
  k.box('#2b2523', [0.17, 0.05, 0.27], [0, 1.0, 0.19]).ring(CHROME, 0.085, 0.009, [-0.05, 0.42, 0.42], [0, FLAT, 0], 14).bar(DARK, [-0.05, 0.5, 0.42], [-0.05, 0.4, -0.66], 0.008, 3).bar(DARK, [-0.05, 0.34, 0.42], [-0.05, 0.33, -0.66], 0.008, 3);
  k.bar(CHROME, [-0.5, r, -0.66], [0.5, r, -0.66], 0.018, 6);
  // Foot board, seat box, cushion and back rest.
  k.box('#8a6340', [0.74, 0.035, 0.36], [0, 0.5, -0.16]).box(LOOK.vanBody, [0.76, 0.34, 0.5], [0, 0.66, -0.62]).box(YELLOW, [0.6, 0.02, 0.01], [0, 0.62, -0.365]).box('#8f352d', [0.74, 0.09, 0.5], [0, 0.88, -0.6]).box('#8f352d', [0.74, 0.44, 0.08], [0, 1.14, -0.88], [-0.12, 0, 0]);
  for (let n = 0; n < 6; n++) k.ball(YELLOW, 0.014, [-0.3 + n * 0.12, 0.89, -0.345], [1, 1, 1], 0);
  k.add(new CylinderGeometry(r + 0.05, r + 0.05, 0.08, 12, 1, true, Math.PI * 0.2, Math.PI * 0.7), RED, [0, r, 0.98], [0, 0, FLAT]);
  k.add(new SphereGeometry(0.045, 8, 5), CREAM, [0, 0.95, 0.93]);
  // The hood is white cloth: each rickshaw dyes it. Its hoops and fringe are painted.
  const hood = (from: number, arc: number, radius: number) => new CylinderGeometry(radius, radius, 0.92, 12, 1, true, from, arc);
  const h = new Kit().add(hood(Math.PI * 0.3, Math.PI * 0.75, 0.72), '#ffffff', [0, 1.3, -0.62], [0, 0, FLAT]);
  for (const s of [-1, 1]) for (const a of [0.3, 0.5, 0.72, 0.95]) k.bar('#4a3a2c', [s * 0.44, 1.0, -0.6], [s * 0.465, 1.3 + Math.sin(a * Math.PI) * 0.715, -0.62 + Math.cos(a * Math.PI) * 0.715], 0.011, 4);
  for (let n = 0; n < 11; n++) k.ball(n % 2 ? YELLOW : RED, 0.03, [-0.44 + n * 0.088, 1.3 + Math.sin(0.3 * Math.PI) * 0.72 - 0.03, -0.62 + Math.cos(0.3 * Math.PI) * 0.72], [1, 1.3, 0.6], 0);
  const art = new PlaneGeometry(0.78, 0.34).rotateY(Math.PI).translate(0, 0.72, -0.885);
  return { body: k.build(), tint: h.build(), art, wheels: { shape: bikeWheel(r), radius: r, at: [[0, 0.98], [0.5, -0.66], [-0.5, -0.66]] } };
}

/** The green three-wheeler with cage doors. */
function cng(): Shape {
  const k = new Kit(), g = '#1f7a46', d = '#155c34', r = 0.24;
  k.box(g, [1.24, 0.1, 2.0], [0, 0.34, -0.25]).box(g, [1.26, 0.55, 0.06], [0, 0.66, -1.24]).box(d, [1.2, 0.5, 0.5], [0, 0.62, -1.02]);
  // Nose, windscreen frame and glass.
  k.box(g, [0.86, 0.5, 0.3], [0, 0.62, 0.94], [-0.18, 0, 0]).box(g, [0.5, 0.3, 0.3], [0, 0.5, 1.12]).bar('#26282a', [-0.56, 0.9, 0.93], [0.56, 0.9, 0.93], 0.022, 5).bar('#26282a', [0.08, 0.92, 0.94], [0.26, 1.3, 0.87], 0.008, 3).box(CHROME, [0.4, 0.03, 0.03], [0, 0.4, 1.3]);
  k.add(new CylinderGeometry(r + 0.06, r + 0.06, 0.2, 10, 1, true, Math.PI * 0.05, Math.PI * 0.9), d, [0, r, 1.02], [0, 0, FLAT]);
  // Black canvas roof.
  k.box('#26282a', [1.22, 0.06, 2.0], [0, 1.68, -0.24]).box('#26282a', [1.26, 0.09, 0.08], [0, 1.64, 0.76]).box('#26282a', [1.22, 0.72, 0.05], [0, 1.32, -1.23]).box('#5d7a82', [0.5, 0.2, 0.012], [0, 1.4, -1.262]);
  for (const s of [-1, 1]) {
    k.bar(g, [s * 0.58, 0.88, 0.94], [s * 0.6, 1.66, 0.76], 0.026, 5).bar(g, [s * 0.61, 0.4, 0.02], [s * 0.61, 1.66, 0.02], 0.022, 5).bar(g, [s * 0.61, 0.4, -1.2], [s * 0.61, 1.66, -1.2], 0.024, 5);
    k.box(g, [0.04, 0.34, 1.2], [s * 0.61, 0.56, -0.6]).box(g, [0.04, 0.4, 0.75], [s * 0.6, 0.55, 0.42]).box(YELLOW, [0.012, 0.035, 1.9], [s * 0.633, 0.56, -0.25]);
    // Wire cage between the driver and the road.
    for (let n = 0; n < 6; n++) k.bar('#2f8f57', [s * 0.61, 0.72, -0.08 - n * 0.2], [s * 0.61, 1.62, -0.08 - n * 0.2], 0.008, 3);
    for (const y of [1.0, 1.3]) k.bar('#2f8f57', [s * 0.61, y, 0.02], [s * 0.61, y, -1.2], 0.008, 3);
    k.can(CHROME, 0.075, 0.075, 0.04, [s * 0.3, 0.72, 1.09], 12, [FLAT - 0.18, 0, 0]).can('#fff3d0', 0.06, 0.06, 0.045, [s * 0.3, 0.72, 1.095], 12, [FLAT - 0.18, 0, 0]);
    k.box('#e0442f', [0.1, 0.07, 0.02], [s * 0.5, 0.72, -1.275]).box('#2b2d2e', [0.12, 0.09, 0.03], [s * 0.68, 1.22, 0.86]);
  }
  k.box('#2b2523', [1.1, 0.1, 0.44], [0, 0.72, -0.66]).box('#2b2523', [1.1, 0.42, 0.08], [0, 0.98, -0.9]).box('#2b2523', [0.6, 0.1, 0.34], [0, 0.72, 0.2]).bar(DARK, [-0.28, 1.06, 0.62], [0.28, 1.06, 0.62], 0.016, 5).box(CREAM, [0.34, 0.12, 0.012], [0, 0.5, -1.276]);
  const tyre = new Kit().can('#232121', r, r, 0.11, [0, 0, 0], 16, [0, 0, FLAT]).can(CHROME, 0.12, 0.12, 0.12, [0, 0, 0], 10, [0, 0, FLAT]).box('#6a6e70', [0.125, 0.04, 0.2], [0, 0, 0]).build();
  return { body: k.build(), wheels: { shape: tyre, radius: r, at: [[0, 1.02], [0.54, -0.8], [-0.54, -0.8]] } };
}

/** An old city bus with scrapes, a roof rack and invented lettering. */
function bus(): Shape {
  const k = new Kit(), w = 1.16, l = 4.25, r = 0.48;
  k.box(CREAM, [w * 2, 0.5, l * 2], [0, 2.62, 0]).box('#e2d8c2', [w * 2 - 0.1, 0.08, l * 2 - 0.12], [0, 2.9, 0]).box('#2a2c2e', [w * 2 - 0.12, 0.3, l * 2 - 0.2], [0, 0.45, 0]);
  k.box('#142229', [w * 2 - 0.08, 0.95, l * 2 - 0.1], [0, 1.95, 0]).box('#8a2a24', [w * 2, 0.62, l * 2], [0, 1.2, 0]).box('#c9b68e', [w * 2 + 0.01, 0.3, l * 2 + 0.01], [0, 0.76, 0]);
  for (const s of [-1, 1]) {
    for (let n = 0; n < 9; n++) k.box(CREAM, [0.05, 0.98, 0.09], [s * (w - 0.015), 1.95, -l + 0.06 + n * 0.98]);
    k.box(CREAM, [0.02, 0.035, l * 2 - 1.4], [s * (w - 0.01), 2.05, -0.5]);
    // Grey scars where other buses rubbed along it.
    for (const [z, y, long] of [[1.4, 1.1, 1.3], [-1.9, 1.32, 1.8], [-0.4, 0.94, 0.8]]) k.box('#8f8a80', [0.012, 0.035, long], [s * (w + 0.004), y + s * 0.05, z], [s * 0.03, 0, 0]);
    k.can('#fff3d0', 0.13, 0.13, 0.05, [s * 0.82, 0.92, l + 0.01], 14, [FLAT, 0, 0]).ring(CHROME, 0.14, 0.018, [s * 0.82, 0.92, l + 0.03], [0, 0, 0], 14).box('#e0442f', [0.2, 0.13, 0.03], [s * 0.88, 1.0, -l - 0.01]);
    k.bar(DARK, [s * w, 2.35, l - 0.15], [s * (w + 0.26), 2.2, l + 0.1], 0.016, 4).box('#23292c', [0.14, 0.32, 0.05], [s * (w + 0.26), 2.02, l + 0.1]);
    for (const z of [-2.6, 2.65]) k.box('#1b1c1d', [0.03, 0.75, 1.24], [s * (w - 0.005), 0.72, z]);
  }
  // Windscreen in two halves, grille, bumper and the open door on the left.
  k.box(CREAM, [0.07, 0.98, 0.04], [0, 1.95, l - 0.03]).box('#3b3e40', [1.0, 0.34, 0.03], [0, 0.98, l + 0.005]);
  for (let n = 0; n < 5; n++) k.box('#8b9092', [0.96, 0.02, 0.02], [0, 0.86 + n * 0.06, l + 0.025]);
  k.box('#4b4f51', [w * 2 + 0.06, 0.16, 0.1], [0, 0.56, l + 0.05]).box('#4b4f51', [w * 2 + 0.06, 0.16, 0.1], [0, 0.56, -l - 0.05]).box('#17191a', [0.03, 1.75, 0.72], [w + 0.004, 1.5, 3.2]).bar(CHROME, [w + 0.03, 0.95, 2.82], [w + 0.03, 2.2, 2.82], 0.014, 5);
  k.box('#e9b7a0', [0.3, 0.16, 0.012], [0.4, 1.72, l + 0.0]);
  for (const s of [-1, 1]) k.bar(CHROME, [s * 0.95, 3.12, -3.6], [s * 0.95, 3.12, 1.2], 0.018, 4); for (let n = 0; n < 6; n++) k.bar(CHROME, [-0.95, 3.12, -3.6 + n * 0.96], [0.95, 3.12, -3.6 + n * 0.96], 0.014, 4).bar(CHROME, [-0.95, 2.93, -3.6 + n * 0.96], [-0.95, 3.12, -3.6 + n * 0.96], 0.014, 4).bar(CHROME, [0.95, 2.93, -3.6 + n * 0.96], [0.95, 3.12, -3.6 + n * 0.96], 0.014, 4);
  k.box('#7c5a3b', [0.8, 0.36, 0.7], [-0.3, 3.32, -2.6]).box('#5b7f74', [0.7, 0.3, 0.9], [0.35, 3.28, -1.5]);
  const tyre = new Kit().can('#1f1e1e', r, r, 0.3, [0, 0, 0], 20, [0, 0, FLAT]).can('#9b9486', 0.25, 0.25, 0.31, [0, 0, 0], 12, [0, 0, FLAT]);
  for (let n = 0; n < 6; n++) { const a = (n / 6) * TURN; tyre.can('#4b4f51', 0.03, 0.03, 0.33, [0, Math.sin(a) * 0.16, Math.cos(a) * 0.16], 5, [0, 0, FLAT]); }
  // Lettering along both sides, above the front and at the back.
  const g = new Kit(), side = new PlaneGeometry(5.6, 0.42);
  g.add(side, '#ffffff', [w + 0.012, 2.62, -0.4], [0, FLAT, 0]).add(side, '#ffffff', [-w - 0.012, 2.62, -0.4], [0, -FLAT, 0]).add(new PlaneGeometry(2.1, 0.4), '#ffffff', [0, 2.62, l + 0.012]).add(new PlaneGeometry(2.1, 0.4), '#ffffff', [0, 2.62, -l - 0.012], [0, Math.PI, 0]);
  return { body: k.build(), art: g.build(), wheels: { shape: tyre.build(), radius: r, at: [[w - 0.13, 2.65], [-w + 0.13, 2.65], [w - 0.13, -2.6], [-w + 0.13, -2.6]] } };
}

const HOODS = ['#a5342c', '#27627a', '#d29a2e', '#2f7a55', '#7a3b63', '#c4602f'].map(c => new Color(c));
const COATS = ['#ffffff', '#c3d4ff', '#c9ffd8', '#ffe2b0'].map(c => new Color(c));
const UP = new Vector3(0, 1, 0), HIGH: Record<VehicleKind, number> = { rickshaw: 0.8, cng: 0.85, bus: 1.6 };

/** All other vehicles, one set of meshes per kind, and what the police need for their work. */
export class VehiclesView {
  readonly root = new Group();
  private kinds: Record<VehicleKind, { shape: Shape; body: InstancedMesh; wheels: InstancedMesh; tint?: InstancedMesh; art?: InstancedMesh; pools?: InstancedMesh }>;
  private caps: Group[] = [];

  constructor(run: Run) {
    const paint = ownLight(painted(0.42), 0.1), rubber = painted(0.6, 0.2);
    const make = (kind: VehicleKind, shape: Shape, art?: MeshStandardMaterial) => {
      const { many } = KINDS[kind], mesh = (g: BufferGeometry, m: MeshStandardMaterial, count = many) => {
        const i = new InstancedMesh(g, m, count);
        i.instanceMatrix.setUsage(DynamicDrawUsage);
        i.castShadow = i.receiveShadow = true; i.frustumCulled = false; i.renderOrder = 2;
        this.root.add(i);
        return i;
      };
      const out = { shape, body: mesh(shape.body, paint), wheels: mesh(shape.wheels.shape, rubber, many * shape.wheels.at.length), tint: shape.tint && mesh(shape.tint, new MeshStandardMaterial({ roughness: 0.55, side: DoubleSide })), art: shape.art && mesh(shape.art, art!), pools: undefined as InstancedMesh | undefined };
      if (out.art) out.art.castShadow = false;
      if (kind !== 'rickshaw') { const p = (out.pools = new InstancedMesh(poolShape, poolLight, many)); p.frustumCulled = false; p.renderOrder = 6; this.root.add(p); }
      return out;
    };
    this.kinds = { rickshaw: make('rickshaw', rickshaw(), ownLight(new MeshStandardMaterial({ map: vanArt(), roughness: 0.35 }), 0.3)), cng: make('cng', cng()), bus: make('bus', bus(), ownLight(new MeshStandardMaterial({ map: busSide(), roughness: 0.5 }), 0.7)) };
    const island = policeIsland(), cap = policeCap();
    for (const n of run.traffic.police) {
      const c = crossing(n), ground = new Mesh(island, painted(0.8)), hat = new Group();
      ground.position.set(c.x, 0, c.z); ground.receiveShadow = true;
      const worn = new Mesh(cap, painted(0.6)); worn.castShadow = true; hat.add(worn);
      this.root.add(ground, hat);
      this.caps.push(hat);
    }
  }

  update(run: Run, camera: Camera, heads: (n: number) => { x: number; y: number; z: number; turn: number } | null) {
    const used: Record<VehicleKind, number> = { rickshaw: 0, cng: 0, bus: 0 };
    for (const v of run.traffic.vehicles) {
      if (Math.hypot(v.x - camera.position.x, v.z - camera.position.z) > SEEN) continue;
      const k = this.kinds[v.kind], n = used[v.kind]++, m = place(v);
      k.body.setMatrixAt(n, m);
      if (v.kind === 'bus') k.body.setColorAt(n, COATS[Math.floor(v.look * COATS.length)]);
      k.tint?.setMatrixAt(n, m); k.tint?.setColorAt(n, HOODS[Math.floor(v.look * HOODS.length)]);
      k.art?.setMatrixAt(n, m);
      const { at, radius } = k.shape.wheels;
      at.forEach(([x, z], w) => k.wheels.setMatrixAt(n * at.length + w, part.compose(spot.set(x, radius, z), turn.setFromEuler(euler.set(v.rolled / radius, 0, 0)), ONE).premultiply(m)));
      k.pools?.setMatrixAt(n, part.compose(spot.set(v.x + Math.sin(v.heading) * (KINDS[v.kind].long + 2.6), 0.05, v.z + Math.cos(v.heading) * (KINDS[v.kind].long + 2.6)), turn.setFromAxisAngle(UP, v.heading), size.set(1.6, 1, 3.4)));
    }
    for (const kind of Object.keys(used) as VehicleKind[]) {
      const k = this.kinds[kind];
      for (const [mesh, count] of [[k.body, used[kind]], [k.wheels, used[kind] * k.shape.wheels.at.length], [k.tint, used[kind]], [k.art, used[kind]], [k.pools, used[kind]]] as const) if (mesh) { mesh.count = count; mesh.visible = count > 0; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; }
    }
    // Caps sit on the officers' heads, and lie on the road after a fall.
    this.caps.forEach((cap, n) => {
      const at = heads(n);
      if (at) { cap.position.set(at.x, at.y, at.z); cap.rotation.set(0, at.turn, 0); }
      else if (cap.position.y > 0.1) cap.position.y = Math.max(0.05, cap.position.y - 0.06);
    });
  }
}
const euler = new Euler(), spot = new Vector3(), turn = new Quaternion(), size = new Vector3(), ONE = new Vector3(1, 1, 1), part = new Matrix4(), whole = new Matrix4(), over = new Quaternion(), axis = new Vector3(), middle = new Vector3();

/** Where a vehicle stands, or how it lies after a crash. */
function place(v: Vehicle) {
  turn.setFromAxisAngle(UP, v.heading + v.turn);
  if (v.state === 'stand') return whole.compose(spot.set(v.x, 0, v.z), turn, ONE);
  const high = HIGH[v.kind], { wide, long } = KINDS[v.kind], local = v.way - v.heading, half = Math.abs(Math.sin(local)) * wide + Math.abs(Math.cos(local)) * long * 0.8;
  over.setFromAxisAngle(axis.set(Math.cos(v.way + v.turn), 0, -Math.sin(v.way + v.turn)), v.tilt).multiply(turn);
  middle.set(0, high, 0).applyQuaternion(over);
  return whole.compose(spot.set(v.x - middle.x, groundAt(v.x, v.z) + v.y + high * Math.abs(Math.cos(v.tilt)) + half * Math.abs(Math.sin(v.tilt)) - middle.y, v.z - middle.z), over, ONE);
}

/** Low round stand in the middle of a crossing, painted in stripes. */
function policeIsland() {
  const k = new Kit();
  k.can('#d6ccb6', 0.95, 1.0, 0.1, [0, 0.05, 0], 24).can('#8d8375', 0.8, 0.8, 0.012, [0, 0.105, 0], 24);
  for (let n = 0; n < 12; n++) k.add(new CylinderGeometry(0.957, 1.007, 0.098, 2, 1, true, (n / 12) * TURN, TURN / 12), n % 2 ? '#2b2827' : YELLOW, [0, 0.05, 0]);
  return k.build();
}

function policeCap() {
  return new Kit().can('#f3f1ea', 0.135, 0.108, 0.05, [0, 0.075, 0], 18).can('#1d2433', 0.108, 0.108, 0.05, [0, 0.03, 0], 18).add(new CylinderGeometry(0.115, 0.13, 0.012, 12, 1, false, -Math.PI * 0.32, Math.PI * 0.64), '#14161a', [0, 0.012, 0.035], [0.22, 0, 0]).ball(YELLOW, 0.018, [0, 0.045, 0.108], [1, 1.3, 0.5]).build();
}
