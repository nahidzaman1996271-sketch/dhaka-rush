import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { CRATES, FEEL, type Van } from '../sim/van';
import { joinAlike, Kit } from './kit';
import { LOOK } from './look';
import { Driver } from './driver';
import { flat, part } from './parts';
import { painted } from './street';
import { bumps } from './surfaces';
import { EFFECT, type Parts } from '../sim/upgrades';
import { VanParts } from './vanParts';
import { planks, soft, vanArt, vanPlate } from './textures';

const WHEEL = 0.44;

/** Bare wood, shared by the crates and the bed of the van. */
const woodGrain = (() => {
  let made: MeshStandardMaterial | null = null;
  return () => {
    if (made) return made;
    const map = planks();
    return (made = new MeshStandardMaterial({ map, normalMap: bumps(map.image, 1.6), color: '#c08f60', roughness: 0.8 }));
  };
})();

let nailed: ReturnType<Kit['build']> | null = null;
export function makeCrate(): Group {
  const g = new Group(), wood = woodGrain();
  g.add(part(new BoxGeometry(0.68, 0.32, 0.48), flat('#4d3422'), 0, 0.18, 0));
  for (const y of [0.06, 0.185, 0.31]) g.add(part(new BoxGeometry(0.76, 0.1, 0.56), wood, 0, y, 0));
  if (!nailed) {
    const slats = new Kit();
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      slats.box('#8a6340', [0.05, 0.36, 0.05], [x * 0.37, 0.185, z * 0.27]);
      for (const y of [0.06, 0.185, 0.31]) slats.can('#3c3a39', 0.007, 0.007, 0.006, [x * 0.37, y, z * 0.298], 6, [Math.PI / 2, 0, 0]);
    }
    // Lid slats and a rope round the middle.
    for (let n = 0; n < 4; n++) slats.box(n % 2 ? '#a87848' : '#b98a58', [0.76, 0.02, 0.115], [0, 0.372, -0.205 + n * 0.137]);
    for (const x of [-0.17, 0.17]) { slats.box('#cbb27c', [0.022, 0.012, 0.6], [x, 0.388, 0]); for (const z of [-0.29, 0.29]) slats.box('#cbb27c', [0.022, 0.39, 0.012], [x, 0.195, z]); }
    slats.ball('#cbb27c', 0.03, [0.17, 0.4, 0.05], [1.3, 0.7, 1]);
    nailed = slats.build();
  }
  const extra = new Mesh(nailed, painted(0.8));
  extra.castShadow = true;
  g.add(extra);
  return g;
}

/** The battery rickshaw-van. It looks along +z, the same way as the rules. */
export class VanView {
  readonly root = new Group();
  private body = new Group();
  private fork = new Group();
  private cargo = new Group();
  private wheels: Group[] = [];
  private rubbers: { wheel: Group; plain: Mesh }[] = [];
  private parts: VanParts;
  private crates: Group[] = [];

  private driver = new Driver();
  private popped = 1;

  /** Puts the bought parts on. */
  fit(parts: Parts) { this.parts.fit(parts); }

  /** New crates land with a small bounce. */
  pop() { this.popped = 0; }

  constructor() {
    this.root.rotation.order = 'YXZ';
    const green = flat(LOOK.vanBody, 0.3), wood = woodGrain(), art = new MeshStandardMaterial({ map: vanArt(), roughness: 0.3 });
    const { body } = this, bed = -0.72, joined = (kit: Kit, material: MeshStandardMaterial, to: Group = body) => { const m = new Mesh(kit.build(), material); m.castShadow = m.receiveShadow = true; to.add(m); return m; };

    // The bed: separate planks with gaps, and painted side boards.
    for (let n = 0; n < 7; n++) body.add(part(new BoxGeometry(0.168, 0.05, 1.9), wood, -0.528 + n * 0.176, 0.82, bed));
    for (const x of [-0.64, 0.64]) {
      const picture = new Mesh(new BoxGeometry(0.012, 0.27, 1.84), art);
      picture.position.set(x + Math.sign(x) * 0.03, 0.72, bed);
      body.add(part(new BoxGeometry(0.05, 0.3, 1.9), green, x, 0.72, bed), picture);
    }
    const back = new Mesh(new BoxGeometry(1.26, 0.27, 0.012), art);
    back.position.set(0, 0.72, -1.69);
    body.add(back, part(new BoxGeometry(1.24, 0.28, 0.04), green, 0, 0.72, -1.665));
    const plate = new Mesh(new BoxGeometry(0.5, 0.15, 0.014), new MeshStandardMaterial({ map: vanPlate(), roughness: 0.45 }));
    plate.position.set(0, 0.46, -1.72);
    body.add(plate);

    joined(this.paintwork(), painted(0.34));
    joined(this.ironwork(), painted(0.36, 0.75));
    this.driver.root.position.set(0, 1.13, 0.33);
    body.add(this.driver.root);
    const glow = (color: string, light: string, power: number) => new MeshStandardMaterial({ color, emissive: light, emissiveIntensity: power, roughness: 0.2 });
    for (const x of [-0.45, 0.45]) body.add(part(new CylinderGeometry(0.055, 0.055, 0.03, 16).rotateX(Math.PI / 2), glow('#e0442f', '#ff3a1c', 0.7), x, 0.5, -1.735), part(new CylinderGeometry(0.036, 0.036, 0.03, 14).rotateX(Math.PI / 2), glow('#f0a030', '#ff9a20', 0.35), x * 1.24, 0.5, -1.73));

    this.fork.position.set(0, 0, 1.2);
    joined(this.steering(), painted(0.32, 0.8), this.fork);
    joined(this.frontPaint(), painted(0.34), this.fork);
    this.fork.add(part(new SphereGeometry(0.088, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.45, 1).rotateX(Math.PI / 2), glow('#fff3d0', '#ffd98a', 1.1), 0, 1.17, 0.1));
    body.add(this.fork);

    this.addWheel(this.fork, 0, 0);
    this.addWheel(this.root, 0.72, -0.95);
    this.addWheel(this.root, -0.72, -0.95);
    body.add(this.cargo);
    this.cargo.position.set(0, 0.85, -0.78);
    for (let n = 0; n < CRATES; n++) {
      const crate = makeCrate();
      joinAlike(crate);
      this.crates.push(crate);
      this.cargo.add(crate);
    }
    joinAlike(body);
    this.parts = new VanParts(body, this.rubbers, WHEEL);
    // Shade under the van, where the sky can't reach.
    const under = new Mesh(new PlaneGeometry(2.5, 4.1).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: soft(), color: '#0d0b0c', transparent: true, opacity: 0.75, depthWrite: false }));
    under.position.set(0, 0.025, -0.15);
    this.root.add(body, under);
  }

  /** Everything with coloured paint on the body. */
  private paintwork() {
    const k = new Kit(), red = LOOK.vanRed, yellow = LOOK.vanYellow, green = LOOK.vanBody;
    for (const s of [-1, 1]) {
      k.box(yellow, [0.07, 0.045, 1.96], [s * 0.64, 0.885, -0.72]).box(red, [0.055, 0.025, 1.96], [s * 0.645, 0.575, -0.72]);
      // Rivets along the rails.
      for (let n = 0; n < 11; n++) k.can('#fff0c8', 0.011, 0.011, 0.01, [s * 0.677, 0.885, 0.18 - n * 0.18], 7, [0, 0, Math.PI / 2]);
      // Rear mudguards with a yellow edge, stays and rubber flaps.
      for (const [w, r, c] of [[0.075, WHEEL + 0.075, green], [0.012, WHEEL + 0.082, yellow]] as const) for (const at of c === yellow ? [-0.07, 0.07] : [0]) k.add(new CylinderGeometry(r, r, c === yellow ? w : 0.15, 20, 1, true, Math.PI * 0.1, Math.PI * 0.88), c, [s * 0.76 + at, WHEEL, -0.95], [0, 0, Math.PI / 2]);
      k.box('#23201f', [0.15, 0.2, 0.012], [s * 0.76, 0.33, -1.485], [0.12, 0, 0]).box(yellow, [0.09, 0.03, 0.014], [s * 0.76, 0.33, -1.493], [0.12, 0, 0]);
    }
    k.box(yellow, [1.34, 0.045, 0.07], [0, 0.885, -1.68]).box(red, [1.3, 0.025, 0.055], [0, 0.575, -1.68]);
    // Battery box with vents, a lid and a warning label.
    k.box(green, [0.74, 0.34, 0.42], [0, 0.55, -0.1]).box('#0a4f44', [0.78, 0.03, 0.46], [0, 0.73, -0.1]);
    for (const s of [-1, 1]) for (let n = 0; n < 5; n++) k.box('#08332c', [0.01, 0.014, 0.24], [s * 0.372, 0.46 + n * 0.045, -0.1]);
    k.box(yellow, [0.12, 0.1, 0.01], [0.2, 0.56, 0.112]).box('#241f1c', [0.018, 0.05, 0.012], [0.2, 0.565, 0.115]);
    // Padded seat with piping.
    k.box('#7a2a24', [0.42, 0.08, 0.42], [0, 1.02, 0.36]).box('#8f352d', [0.36, 0.03, 0.36], [0, 1.07, 0.36]).box('#241f1c', [0.44, 0.025, 0.44], [0, 0.975, 0.36]);
    for (const s of [-1, 1]) k.bar(yellow, [s * 0.212, 1.055, 0.15], [s * 0.212, 1.055, 0.57], 0.009, 5).bar(yellow, [-0.212, 1.055, 0.36 + s * 0.212], [0.212, 1.055, 0.36 + s * 0.212], 0.009, 5);
    // Foot board with grip strips.
    k.box('#8a6340', [0.58, 0.035, 0.36], [0, 0.6, 0.86]);
    for (let n = 0; n < 5; n++) k.box('#2a2726', [0.54, 0.008, 0.022], [0, 0.621, 0.74 + n * 0.06]);
    // Rope for tying the load down.
    for (const s of [-1, 1]) for (let n = 0; n < 4; n++) k.ring('#c2a873', 0.035, 0.009, [s * 0.69, 0.79, -0.25 - n * 0.36], [0, Math.PI / 2, 0], 9);
    return k;
  }

  /** Frame, axle, springs, motor, chain and pedals. */
  private ironwork() {
    const k = new Kit(), steel = '#8b9092', dark = '#4c5154', bright = '#c9cccc';
    k.bar(dark, [0, 0.52, -0.3], [0, 0.98, 1.08], 0.042, 10).bar(dark, [0, 0.5, -0.2], [0, 0.36, 0.62], 0.034, 10).bar(dark, [0, 0.36, 0.62], [0, 0.9, 1.08], 0.034, 10).bar(dark, [0, 0.36, 0.62], [0, 0.95, 0.36], 0.03, 10).can(dark, 0.055, 0.055, 0.2, [0, 0.93, 1.1], 12, [-0.2, 0, 0]);
    for (const s of [-1, 1]) {
      k.bar(dark, [s * 0.52, 0.78, 0.2], [s * 0.52, 0.78, -1.66], 0.028, 6);
      // Leaf springs hold the axle under the bed.
      for (let n = 0; n < 4; n++) { const half = 0.36 - n * 0.07, y = 0.53 - n * 0.018; k.bar(steel, [s * 0.52, y + half * 0.24, -0.95 - half], [s * 0.52, y, -0.95], 0.011, 4).bar(steel, [s * 0.52, y, -0.95], [s * 0.52, y + half * 0.24, -0.95 + half], 0.011, 4); }
      k.bar(dark, [s * 0.52, 0.61, -1.31], [s * 0.52, 0.78, -1.34], 0.016, 5).bar(dark, [s * 0.52, 0.61, -0.59], [s * 0.52, 0.78, -0.56], 0.016, 5);
      for (const z of [-1.35, -0.55]) k.bar(steel, [s * 0.66, 0.62, z], [s * 0.76, 0.66, z], 0.009, 4);
      k.ring(bright, 0.06, 0.012, [s * 0.45, 0.5, -1.722], [0, 0, 0], 16);
      // Seat springs.
      for (let n = 0; n < 4; n++) k.ring(bright, 0.03, 0.007, [s * 0.13, 0.875 + n * 0.024, 0.27], [Math.PI / 2, 0, 0], 9);
      // Pedal.
      const y = 0.36 + s * 0.15;
      k.bar(bright, [s * 0.1, 0.36, 0.62], [s * 0.12, y, 0.62], 0.013, 6).box('#262424', [0.1, 0.025, 0.08], [s * 0.18, y, 0.62]);
    }
    k.bar(steel, [-0.72, WHEEL, -0.95], [0.72, WHEEL, -0.95], 0.028, 8).can('#6d7375', 0.13, 0.13, 0.24, [0.16, 0.46, -0.78], 16, [0, 0, Math.PI / 2]);
    for (let n = 0; n < 6; n++) k.ring('#565c5e', 0.132, 0.008, [0.07 + n * 0.036, 0.46, -0.78], [0, Math.PI / 2, 0], 16);
    k.bar('#1f1d1d', [0.1, 0.5, -0.7], [0.1, 0.5, -0.3], 0.012, 5);
    // Bracket for the lamps and the name board.
    k.bar(dark, [-0.62, 0.52, -1.7], [0.62, 0.52, -1.7], 0.014, 6);
    for (const s of [-1, 1]) k.bar(dark, [s * 0.45, 0.52, -1.7], [s * 0.45, 0.62, -1.66], 0.014, 5).bar(dark, [s * 0.2, 0.52, -1.71], [s * 0.2, 0.6, -1.67], 0.012, 5);
    // Chain wheel, back cog and a chain made of links.
    const x = -0.07, front = [0.36, 0.62, 0.105], rear = [WHEEL, -0.95, 0.055];
    k.ring(bright, 0.1, 0.01, [x, front[0], front[1]], [0, Math.PI / 2, 0], 22).ring(bright, 0.05, 0.012, [x, rear[0], rear[1]], [0, Math.PI / 2, 0], 14).can(bright, 0.03, 0.03, 0.22, [0, front[0], front[1]], 10, [0, 0, Math.PI / 2]);
    for (let n = 0; n < 5; n++) { const a = (n / 5) * Math.PI * 2; k.bar(bright, [x, front[0], front[1]], [x, front[0] + Math.sin(a) * 0.1, front[1] + Math.cos(a) * 0.1], 0.009, 4); }
    for (const s of [-1, 1]) for (let n = 0; n < 40; n++) { const t = n / 39, sag = s < 0 ? Math.sin(t * Math.PI) * 0.025 : 0; k.box(n % 2 ? '#3a3d3e' : '#6a6e70', [n % 2 ? 0.02 : 0.012, 0.016, 0.034], [x, front[0] + s * front[2] + (rear[0] + s * rear[2] - front[0] - s * front[2]) * t - sag, front[1] + (rear[1] - front[1]) * t]); }
    return k;
  }

  /** Fork, handlebar, levers, cables, bell, mirror and the lamp's shell. */
  private steering() {
    const k = new Kit(), bright = '#c9cccc';
    for (const s of [-1, 1]) {
      k.bar(bright, [s * 0.085, WHEEL, 0], [s * 0.075, 0.98, -0.1], 0.02, 8).can(bright, 0.028, 0.028, 0.03, [s * 0.1, WHEEL, 0], 8, [0, 0, Math.PI / 2]);
      k.bar(bright, [s * 0.02, 1.38, -0.18], [s * 0.4, 1.4, -0.22], 0.016, 8);
      k.bar('#9a9e9f', [s * 0.2, 1.39, -0.15], [s * 0.37, 1.37, -0.12], 0.007, 5).bar('#1d1b1b', [s * 0.2, 1.39, -0.15], [s * 0.05, 1.12, 0.02], 0.005, 4).bar('#1d1b1b', [s * 0.05, 1.12, 0.02], [s * 0.06, 0.8, -0.03], 0.005, 4);
      k.bar(bright, [s * 0.36, 1.41, -0.21], [s * 0.45, 1.6, -0.18], 0.006, 5).can('#2b2d2e', 0.062, 0.062, 0.02, [s * 0.45, 1.63, -0.17], 16, [Math.PI / 2, 0, 0]).can('#dfe8ec', 0.054, 0.054, 0.006, [s * 0.45, 1.63, -0.182], 16, [Math.PI / 2, 0, 0]);
    }
    k.box(bright, [0.2, 0.035, 0.06], [0, 0.98, -0.1]).bar(bright, [0, 0.96, -0.1], [0, 1.42, -0.19], 0.026, 10);
    k.add(new SphereGeometry(0.036, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2), '#dcdedd', [0.14, 1.41, -0.19]).can('#8d9192', 0.036, 0.034, 0.014, [0.14, 1.404, -0.19], 12);
    return k.can('#aeb2b3', 0.097, 0.06, 0.12, [0, 1.17, 0.04], 18, [Math.PI / 2, 0, 0]).ring('#e2e4e3', 0.095, 0.012, [0, 1.17, 0.1], [0, 0, 0], 20).box('#54595b', [0.03, 0.12, 0.03], [0, 1.1, -0.04]);
  }

  /** Front mudguard, hand grips and tassels. */
  private frontPaint() {
    const k = new Kit(), arc = [WHEEL + 0.07, 16, 1, true] as const;
    k.add(new CylinderGeometry(arc[0], arc[0], 0.12, arc[1], arc[2], arc[3], Math.PI * 0.2, Math.PI * 0.76), LOOK.vanBody, [0, WHEEL, 0], [0, 0, Math.PI / 2]);
    for (const x of [-0.056, 0.056]) k.add(new CylinderGeometry(arc[0] + 0.006, arc[0] + 0.006, 0.012, arc[1], arc[2], arc[3], Math.PI * 0.2, Math.PI * 0.76), LOOK.vanYellow, [x, WHEEL, 0], [0, 0, Math.PI / 2]);
    for (const s of [-1, 1]) {
      k.bar('#2a2726', [s * 0.26, 1.395, -0.207], [s * 0.4, 1.4, -0.22], 0.023, 9).ring(LOOK.vanRed, 0.02, 0.008, [s * 0.4, 1.4, -0.22], [0, Math.PI / 2, 0], 9);
      for (let n = 0; n < 7; n++) k.bar([LOOK.vanRed, LOOK.vanYellow, '#efe6d2'][n % 3], [s * 0.405, 1.4, -0.22], [s * (0.42 + (n % 3) * 0.012), 1.24 - (n % 2) * 0.03, -0.25 + n * 0.012], 0.0045, 3);
    }
    return k;
  }

  private addWheel(to: Group, x: number, z: number) {
    const wheel = new Group(), rubber = new Kit(), steel = new Kit(), r = WHEEL - 0.05;
    rubber.add(new TorusGeometry(r, 0.052, 9, 34), '#262424').ring('#b9a98a', r - 0.028, 0.036, [0, 0, 0], [0, 0, 0], 34);
    for (let n = 0; n < 34; n++) { const a = (n / 34) * Math.PI * 2; for (const s of [-1, 1]) rubber.box('#191717', [0.012, 0.03, 0.04], [Math.cos(a) * (r + 0.05), Math.sin(a) * (r + 0.05), s * 0.022], [0, 0, a + s * 0.5]); }
    for (const s of [-1, 1]) steel.ring('#c9cccc', r - 0.055, 0.011, [0, 0, s * 0.026], [0, 0, 0], 34);
    steel.can('#d9b04a', 0.045, 0.045, 0.13, [0, 0, 0], 14, [Math.PI / 2, 0, 0]);
    for (const s of [-1, 1]) steel.can('#c9cccc', 0.068, 0.068, 0.012, [0, 0, s * 0.045], 16, [Math.PI / 2, 0, 0]).can('#8b9092', 0.02, 0.02, 0.03, [0, 0, s * 0.078], 6, [Math.PI / 2, 0, 0]);
    // Spokes cross each other from the hub to the rim, as on a real bicycle wheel.
    for (let n = 0; n < 28; n++) { const s = n % 2 ? 1 : -1, a = (n / 28) * Math.PI * 2, b = a + (n % 4 < 2 ? 0.85 : -0.85); steel.bar('#d5d8d8', [Math.cos(b) * 0.06, Math.sin(b) * 0.06, s * 0.045], [Math.cos(a) * (r - 0.05), Math.sin(a) * (r - 0.05), 0], 0.0042, 3); }
    // Coloured beads slide on some spokes.
    for (let n = 0; n < 7; n++) { const a = (n / 7) * Math.PI * 2; steel.ball([LOOK.vanRed, LOOK.vanYellow, '#2f8a63'][n % 3], 0.018, [Math.cos(a) * 0.23, Math.sin(a) * 0.23, 0]); }
    for (const [kit, look] of [[rubber, painted(0.85)], [steel, painted(0.3, 0.7)]] as const) { const m = new Mesh(kit.build(), look); m.castShadow = true; wheel.add(m); if (kit === rubber) this.rubbers.push({ wheel, plain: m }); }
    const mount = new Group();
    mount.position.set(x, WHEEL, z);
    mount.rotation.y = Math.PI / 2;
    mount.add(wheel);
    to.add(mount);
    this.wheels.push(wheel);
  }

  update(van: Van, x: number, z: number, heading: number, time: number, dt: number) {
    const speed = Math.abs(van.forward);
    // Three wheels on uneven ground decide how the van stands. The body follows a moment later on its springs.
    const [front, l, r] = van.wheels, back = (l + r) / 2;
    this.root.position.set(x, back + (front - back) * 0.442, z);
    this.root.rotation.set(-Math.atan((front - back) / 2.15), heading, Math.atan((l - r) / 1.44));
    const spring = Math.max(-0.07, Math.min(0.09, van.lift - (front + l + r) / 3));
    this.body.rotation.z = -van.lean * 1.15;
    this.body.rotation.x = -van.liftSpeed * 0.035;
    this.body.position.y = spring + Math.sin(time * 31) * 0.008 * Math.min(1, speed / 4) + Math.sin(time * 17) * 0.006 * Math.min(1, speed / 8);
    this.fork.rotation.y = van.steer * 1.25;
    this.root.updateMatrixWorld(true);
    const grip = (side: number) => this.fork.localToWorld(new Vector3(side * 0.32, 1.4, -0.22));
    this.driver.ride(van.steer, van.lean, Math.min(1, speed / FEEL.topSpeed), [grip(1), grip(-1)], time, dt);
    for (const w of this.wheels) w.rotation.z -= (van.forward / WHEEL) * dt;
    this.popped = Math.min(1, this.popped + dt / 0.32);
    const m = this.popped - 1, ease = 1 + 2.7 * m ** 3 + 1.7 * m ** 2;
    this.cargo.scale.set(1.2 - 0.2 * ease, 0.4 + 0.6 * ease, 1.2 - 0.2 * ease);
    // Good ropes let the load swing further, but it should not lean further than before.
    const sway = van.sway / EFFECT.hold[van.parts.ropes];
    this.crates.forEach((crate, n) => {
      crate.visible = n < van.crates;
      const top = n === 2;
      crate.position.set(sway * (top ? 0.75 : 0.28), top ? 0.4 : 0, top ? 0 : n ? 0.36 : -0.36);
      crate.rotation.set(0, [0.06, -0.08, 0.3][n], -sway * (top ? 0.75 : 0.25));
    });
    this.parts.ropes.update(this.cargo, this.crates);
  }
}
