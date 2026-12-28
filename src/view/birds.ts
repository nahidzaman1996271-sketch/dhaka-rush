import { type Camera, DoubleSide, DynamicDrawUsage, Euler, Group, InstancedMesh, Matrix4, Quaternion, SphereGeometry, Vector3 } from 'three';
import { crossing, CROSSINGS, groundAt, HALF, ROAD, type City } from '../sim/city';
import { between, clamp, lerp, pick, seeded, wrapAngle, type Random, type Vec } from '../sim/math';
import type { Run } from '../sim/run';
import { FLOOR, SHOP } from './cityView';
import { Kit } from './kit';
import { painted } from './street';

type Kind = 'pigeon' | 'crow';
interface Place { x: number; y: number; z: number }
interface Bird extends Place {
  kind: Kind; size: number;
  heading: number; pitch: number; roll: number;
  /** Sits somewhere, is on its way, or circles in the sky all day. */
  state: 'sit' | 'fly' | 'sky';
  home: Place; from: Place; to: Place;
  /** Part of the way done, how long the way takes, and how high it goes. */
  part: number; seconds: number; top: number;
  /** Time until it does something else. */
  wait: number;
  beat: number; phase: number;
  /** Only for birds in the sky. */
  round: { x: number; z: number; far: number; speed: number } | null;
}

const SEEN = 120, SEATS = 6;

function shapes(kind: Kind) {
  const crow = kind === 'crow', [body, neck, wing, tip, beak, leg] = crow ? ['#1d1e22', '#4a4a4c', '#17181b', '#0f1012', '#121212', '#161515'] : ['#6d747d', '#3c5b57', '#7f868e', '#2b2f35', '#2c2826', '#a14b41'];
  // Smooth round parts, longer than they are wide, sunk into each other.
  type Three = [number, number, number];
  const round = (k: Kit, color: string, at: Three, size: Three, tilt = 0, fine = 12) => k.add(new SphereGeometry(1, fine, Math.round(fine * 0.7)), color, at, [tilt, 0, 0], size);
  const long = crow ? 1.18 : 1, k = new Kit();
  round(k, body, [0, 0.155, -0.01], [0.068, 0.066, 0.135 * long], -0.22, 14);
  round(k, neck, [0, 0.212, 0.088 * long], [0.041, 0.062, 0.047], 0.5);
  round(k, crow ? '#1a1b1e' : '#59616b', [0, 0.27, 0.116 * long], [0.033, 0.034, 0.041]);
  k.can(beak, 0.002, crow ? 0.015 : 0.009, crow ? 0.062 : 0.032, [0, 0.264, (0.116 + (crow ? 0.062 : 0.05)) * long], 6, [Math.PI / 2 + 0.12, 0, 0]);
  k.box(tip, [0.062, 0.012, 0.15 * long], [0, 0.118, -0.18 * long], [0.24, 0, 0]);
  for (const s of [-1, 1]) {
    k.bar(leg, [s * 0.026, 0.11, 0], [s * 0.03, 0.004, 0.012], 0.005, 4).box(leg, [0.022, 0.005, 0.044], [s * 0.03, 0.003, 0.024]);
    k.ball(crow ? '#050505' : '#c2602c', 0.0055, [s * 0.0315, 0.278, 0.128 * long], [1, 1, 1], 0);
  }
  // Folded wings lie on the back. In the air they shrink away and the open ones take over.
  const folded = new Kit();
  for (const s of [-1, 1]) {
    round(folded, wing, [s * 0.05, 0.168, -0.03], [0.024, 0.046, 0.125 * long], -0.24);
    round(folded, tip, [s * 0.032, 0.146, -0.145 * long], [0.018, 0.02, 0.085], -0.2, 8);
    if (!crow) for (const z of [-0.035, -0.075]) folded.box('#23272c', [0.006, 0.046, 0.012], [s * 0.073, 0.16, z], [0.4, 0, 0]);
  }
  // One open wing, from the shoulder to +x.
  const open = new Kit().box(wing, [0.2, 0.012, 0.15 * long], [0.1, 0, 0]).box(tip, [0.17, 0.008, 0.11 * long], [0.26, 0, -0.025], [0, 0.22, 0]);
  return { body: k.build(), folded: folded.build(), open: open.build() };
}

/** Pigeons and crows. They only live in the picture: the rules of the game don't know them. */
export class Birds {
  readonly root = new Group();
  readonly birds: Bird[] = [];
  private random: Random = seeded(404);
  private roofs: Place[] = [];
  private meshes: Record<Kind, { body: InstancedMesh; folded: InstancedMesh; open: InstancedMesh }>;

  constructor(city: City) {
    const { random } = this;
    for (const b of city.buildings) {
      const y = SHOP + (b.floors - 1) * FLOOR + 0.79;
      // On the low walls round the roof, where you can see them from the street.
      for (let n = 0; n < SEATS; n++) { const side = Math.floor(random() * 4), t = between(random, 0.08, 0.92); this.roofs.push({ x: side === 0 ? b.minX + 0.1 : side === 1 ? b.maxX - 0.1 : lerp(b.minX, b.maxX, t), y, z: side === 2 ? b.minZ + 0.1 : side === 3 ? b.maxZ - 0.1 : lerp(b.minZ, b.maxZ, t) }); }
    }
    const free = (p: Vec) => Math.max(Math.abs(p.x), Math.abs(p.z)) < HALF - 1 && [...city.solids.near(p.x, p.z, 0.5)].every(b => p.x < b.minX - 0.3 || p.x > b.maxX + 0.3 || p.z < b.minZ - 0.3 || p.z > b.maxZ + 0.3);
    const group = (kind: Kind, at: Vec, many: number, wide: number) => {
      for (let n = 0; n < many; n++) for (let tries = 0; tries < 6; tries++) {
        const p = { x: at.x + (random() + random() - 1) * wide, z: at.z + (random() + random() - 1) * wide };
        if (!free(p)) continue;
        this.add(kind, { ...p, y: groundAt(p.x, p.z) });
        break;
      }
    };
    // Pigeons where people drop food: in the parks, near the food carts and on the road.
    for (const b of city.blocks.filter(b => b.kind === 'park')) for (const [x, z] of [[0.2, 0.25], [0.8, 0.7]]) group('pigeon', { x: lerp(b.minX, b.maxX, x), z: lerp(b.minZ, b.maxZ, z) }, 9, 3);
    city.stalls.filter((_, n) => n % 3 === 0).forEach((s, n) => group(n % 3 ? 'pigeon' : 'crow', { x: s.x + Math.sin(s.heading) * 3.5, z: s.z + Math.cos(s.heading) * 3.5 }, n % 3 ? 5 : 2, 1.6));
    for (let n = 0; n < CROSSINGS; n += 2) {
      const c = crossing(n), along = random() < 0.5, far = between(random, ROAD, 30), side = between(random, -4.5, 4.5);
      group(n % 4 ? 'pigeon' : 'crow', along ? { x: c.x + side, z: c.z + far } : { x: c.x + far, z: c.z + side }, n % 4 ? 6 : 3, 1.9);
    }
    for (let n = 0; n < 60; n++) this.add(n % 5 < 2 ? 'crow' : 'pigeon', pick(random, this.roofs));
    // Flocks that circle over the city.
    for (let flock = 0; flock < 7; flock++) {
      const kind: Kind = flock % 3 ? 'pigeon' : 'crow', x = between(random, -HALF, HALF) * 0.75, z = between(random, -HALF, HALF) * 0.75, far = between(random, 16, 34), speed = (random() < 0.5 ? -1 : 1) * between(random, 6.5, 8.5), high = between(random, 21, 33), start = random() * 7;
      for (let n = 0; n < (kind === 'crow' ? 4 : 8); n++) {
        const b = this.add(kind, { x, y: high + random() * 3.5, z });
        b.state = 'sky'; b.round = { x, z, far: far + between(random, -2.4, 2.4), speed }; b.part = start + n * 0.09 * (kind === 'crow' ? 3 : 1); b.size *= 1.25;
      }
    }
    const material = painted(0.7), wings = painted(0.75);
    wings.side = DoubleSide;
    const make = (kind: Kind) => {
      const s = shapes(kind), many = this.birds.filter(b => b.kind === kind).length;
      const mesh = (g: typeof s.body, m: typeof material, count: number) => { const i = new InstancedMesh(g, m, count); i.instanceMatrix.setUsage(DynamicDrawUsage); i.frustumCulled = false; i.castShadow = true; i.renderOrder = 2; this.root.add(i); return i; };
      return { body: mesh(s.body, material, many), folded: mesh(s.folded, material, many), open: mesh(s.open, wings, many * 2) };
    };
    this.meshes = { pigeon: make('pigeon'), crow: make('crow') };
  }

  private add(kind: Kind, at: Place): Bird {
    const { random } = this, place = { x: at.x, y: at.y, z: at.z };
    const b: Bird = { ...place, kind, size: (kind === 'crow' ? 1.3 : 1) * between(random, 0.94, 1.1), heading: random() * 7, pitch: 0, roll: 0, state: 'sit', home: place, from: place, to: place, part: 0, seconds: 1, top: 0, wait: random() * 6, beat: 0, phase: random() * 7, round: null };
    this.birds.push(b);
    return b;
  }

  /** Returns how many took off just now, and a crow that calls. */
  update(run: Run, camera: Camera, horn: boolean, night: number, dt: number): { up: number; caw: Bird | null } {
    const { van } = run, speed = Math.hypot(van.vx, van.vz), out = { up: 0, caw: null as Bird | null };
    for (const b of this.birds) {
      b.wait -= dt;
      if (b.state === 'sky') this.circle(b, dt);
      else if (b.state === 'fly') this.fly(b, dt);
      else {
        // Pecks in little bursts, and looks round in between.
        const peck = b.kind === 'pigeon' && b.y < 1 ? Math.max(0, Math.sin(b.phase + (b.phase += dt * 5) * 0.21)) : 0;
        b.pitch = peck > 0.25 ? 0.35 + Math.abs(Math.sin(b.phase * 1.7)) * 0.5 : 0;
        const away = Math.hypot(b.x - van.x, b.z - van.z), low = b.y < 3;
        const danger = low && (away < 3.2 + speed * 0.55 || (horn && away < 14) || (Math.abs(b.x - van.x) + Math.abs(b.z - van.z) < SEEN && groundAt(b.x, b.z) === 0 && run.traffic.vehicles.some(v => Math.abs(v.x - b.x) + Math.abs(v.z - b.z) < 5.5)));
        if (danger) { if (away < 40) out.up++; this.leave(b, this.refuge(b), 0.25); }
        else if (low && night > 0.6 && b.wait < 0) this.leave(b, this.refuge(b), 1);
        else if (!low && b.home.y < 3 && b.wait < 0) { if (night < 0.4 && Math.hypot(b.home.x - van.x, b.home.z - van.z) > 24) this.leave(b, b.home, 1); else b.wait = between(this.random, 4, 9); }
        else if (b.wait < 0) {
          b.wait = between(this.random, 1.5, 7);
          b.heading += between(this.random, -1.3, 1.3);
          if (b.kind === 'crow' && away < 40 && night < 0.6 && this.random() < 0.12) out.caw = b;
          // Now and then one on a roof changes its mind.
          if (!low && this.random() < 0.08 && night < 0.6) this.leave(b, this.refuge(b), 1);
        }
      }
    }
    this.draw(camera, night);
    return out;
  }

  /** A roof edge that isn't too far away. */
  private refuge(b: Bird): Place {
    let best = this.roofs[0], score = Infinity;
    for (let n = 0; n < 14; n++) { const r = pick(this.random, this.roofs), s = Math.abs(Math.hypot(r.x - b.x, r.z - b.z) - 26); if (s < score) { best = r; score = s; } }
    return best;
  }

  private leave(b: Bird, to: Place, late: number) {
    const long = Math.hypot(to.x - b.x, to.z - b.z);
    Object.assign(b, { state: 'fly', from: { x: b.x, y: b.y, z: b.z }, to, part: -this.random() * late * 0.12, seconds: 1.2 + long / between(this.random, 8, 10.5), top: Math.max(b.y, to.y) + between(this.random, 1.5, 5), pitch: 0 });
  }

  private fly(b: Bird, dt: number) {
    b.part += dt / b.seconds;
    const t = clamp(b.part, 0, 1), { x, y, z } = b;
    // Up first, then across, then down onto the spot.
    const across = t * t * (3 - 2 * t), up = Math.sin(Math.min(1, t * 1.7) * Math.PI / 2), down = clamp((t - 0.62) / 0.38, 0, 1), ease = down * down * (3 - 2 * down);
    b.x = lerp(b.from.x, b.to.x, across); b.z = lerp(b.from.z, b.to.z, across);
    b.y = lerp(lerp(b.from.y, b.top, up), b.to.y, ease);
    const dx = b.x - x, dy = b.y - y, dz = b.z - z, flat = Math.hypot(dx, dz);
    if (flat > 1e-4) b.heading += wrapAngle(Math.atan2(dx, dz) - b.heading) * Math.min(1, dt * 9);
    b.pitch = -clamp(Math.atan2(dy, flat + 0.02), -0.6, 0.8);
    b.beat += dt * (dy > 0 ? 58 : 34);
    if (b.part >= 1) { b.state = 'sit'; b.pitch = b.roll = 0; b.wait = between(this.random, 9, 20); }
  }

  private circle(b: Bird, dt: number) {
    const r = b.round!;
    b.part += (r.speed / r.far) * dt;
    b.x = r.x + Math.sin(b.part) * r.far; b.z = r.z + Math.cos(b.part) * r.far * 0.8;
    b.heading = Math.atan2(Math.cos(b.part) * r.speed, -Math.sin(b.part) * r.speed * 0.8);
    b.roll = Math.sign(r.speed) * -0.35;
    b.phase += dt;
    // Beats its wings for a while, then glides.
    b.beat = Math.sin(b.phase * 0.9) > 0.35 ? lerp(b.beat, 0.35, Math.min(1, dt * 6)) : (b.beat + dt * (b.kind === 'crow' ? 17 : 30)) % (Math.PI * 20);
  }

  private draw(camera: Camera, night: number) {
    const used: Record<Kind, number> = { pigeon: 0, crow: 0 };
    for (const b of this.birds) {
      if (Math.hypot(b.x - camera.position.x, b.z - camera.position.z) > SEEN) continue;
      // Flocks go to sleep after sunset.
      const size = b.size * (b.state === 'sky' ? clamp(1.6 - night * 2.4, 0, 1) : 1);
      if (size <= 0) continue;
      const m = this.meshes[b.kind], n = used[b.kind]++, air = b.state !== 'sit' && b.part > 0;
      whole.compose(spot.set(b.x, b.y, b.z), turn.setFromEuler(euler.set(b.pitch, b.heading, b.roll, 'YXZ')), big.setScalar(size));
      m.body.setMatrixAt(n, whole);
      m.folded.setMatrixAt(n, air ? NONE : whole);
      const lift = Math.sin(b.beat) * 0.85 + 0.12;
      for (const s of [0, 1]) m.open.setMatrixAt(n * 2 + s, air ? part.compose(spot.set(s ? -0.05 : 0.05, 0.2, 0.01), turn.setFromEuler(euler.set(0, 0, s ? -lift : lift)), big.set(s ? -1 : 1, 1, 1)).premultiply(whole) : NONE);
    }
    for (const kind of ['pigeon', 'crow'] as const) for (const [mesh, count] of [[this.meshes[kind].body, used[kind]], [this.meshes[kind].folded, used[kind]], [this.meshes[kind].open, used[kind] * 2]] as const) { mesh.count = count; mesh.visible = count > 0; mesh.instanceMatrix.needsUpdate = true; }
  }
}
const euler = new Euler(), spot = new Vector3(), turn = new Quaternion(), big = new Vector3(), part = new Matrix4(), whole = new Matrix4(), NONE = new Matrix4().makeScale(0, 0, 0);
