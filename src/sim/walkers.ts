import type { Cart } from './carts';
import { crossing, type City } from './city';
import { clamp, seeded, type Vec } from './math';
import type { Traffic, Vehicle } from './traffic';
import type { Van } from './van';

const COUNT = 170;
const INSET = 1.9;

const LIE = 1.5;
const RISE = 1.7;
const ANGRY = 2.4;

/** Which of the eight bodies somebody has. The first five are men. */
export const bodyOf = (w: { look: number }) => Math.floor(((w.look * 13) % 1) * 8);
export const isMan = (w: { look: number }) => bodyOf(w) < 5;

/** Someone out on the footpath. `along` is how far round their block they are; `ox, oz` is how far they are from their path. */
export interface Walker extends Vec {
  block: number; along: number; pace: number; ox: number; oz: number; heading: number; hop: number; look: number; scared: boolean;
  /** What the van did to them. They always get up again. */
  fall: 'no' | 'fly' | 'lie' | 'rise' | 'angry';
  clock: number; y: number; vx: number; vy: number; vz: number;
  /** How far the body is tipped over: 0 standing, a quarter turn back when lying down. */
  tilt: number; spin: number;
  /** Only for people who work or eat in one place: food sellers, buyers and traffic police. */
  job?: { does: 'serve' | 'eat' | 'signal'; cart?: Cart; x: number; z: number; heading: number };
  /** Only for wedding guests: their place round the groom's rickshaw, and whether they are not in the city now. */
  march?: { does: 'drum' | 'dance' | 'follow'; groom: Vehicle | null; side: number; ahead: number }; away?: boolean;
  /** Only for people on a vehicle: which seat they have. `x, z` is where they stand after a fall. */
  ride?: { does: 'pedal' | 'sit'; vehicle: Vehicle; side: number; up: number; ahead: number; on: boolean; x: number; z: number };
}

export function makeWalkers(city: City, seed: number): Walker[] {
  const random = seeded(seed + 5);
  return Array.from({ length: COUNT }, () => {
    const pace = (0.8 + random() * 0.7) * (random() < 0.5 ? -1 : 1);
    const w: Walker = { ...STILL, block: Math.floor(random() * city.blocks.length), along: random() * 180, pace, look: random() };
    place(w, city);
    return w;
  });
}

const STILL = { block: 0, along: 0, pace: 0, ox: 0, oz: 0, heading: 0, hop: 0, look: 0, scared: false, x: 0, z: 0, fall: 'no', clock: 0, y: 0, vx: 0, vy: 0, vz: 0, tilt: 0, spin: 0 } satisfies Walker;

/** The seller and one or two buyers at every food cart. The first of each cart is the seller. */
export function makeCrew(carts: readonly Cart[]): Walker[] {
  return carts.flatMap((cart, n) => {
    const { stall } = cart, fuchka = stall.kind === 'fuchka', sin = Math.sin(stall.heading), cos = Math.cos(stall.heading);
    const stand = (does: 'serve' | 'eat', person: number, side: number, ahead: number, turn: number): Walker => {
      const x = stall.x + sin * ahead + cos * side, z = stall.z + cos * ahead - sin * side, heading = stall.heading + turn;
      // `look` picks one of the eight people, and the colour of their clothes.
      return { ...STILL, x, z, heading, look: (person + 0.5) / 104 + ((n * 3 + person) % 13) / 13, job: { does, cart, x, z, heading } };
    };
    const buyers = fuchka ? (n % 3 ? [-1, 1] : [1]) : [1];
    return [stand('serve', [2, 3, 0][n % 3], fuchka ? 0.2 : 0, fuchka ? -0.92 : -0.98, 0), ...buyers.map(side => stand('eat', [1, 5, 4, 6, 7][(n * 2 + (side > 0 ? 1 : 0)) % 5], side * (fuchka ? 1.42 : 0.98), -0.95, -side * 0.95))];
  });
}

/** Who sits on every fifth rickshaw, by body. The fourth list is one man alone: he can be a groom. */
const GUESTS = [[5], [1, 6], [4, 7], [0], [6, 5]];
export const GROOM = 3;

/** Pullers, drivers and passengers. */
export function makeRiders(traffic: Traffic): Walker[] {
  return traffic.vehicles.flatMap((vehicle, n) => {
    const seat = (does: 'pedal' | 'sit', person: number, side: number, up: number, ahead: number): Walker => ({ ...STILL, look: (person + 0.5) / 104 + ((n * 5 + person) % 13) / 13, ride: { does, vehicle, side, up, ahead, on: true, x: 0, z: 0 } });
    if (vehicle.kind === 'bus') return [seat('sit', 3, -0.62, 0.75, 3.05)];
    if (vehicle.kind === 'cng') return [seat('sit', [2, 0, 3][n % 3], 0, 0.32, 0.22), seat('sit', [5, 1, 6, 4][n % 4], n % 2 ? 0.28 : -0.28, 0.32, -0.62)];
    const guests = GUESTS[n % 5];
    return [seat('pedal', n % 2 ? 2 : 3, 0, 0.08, 0.2), ...guests.map((p, k) => seat('sit', p, guests.length > 1 ? (k ? -0.24 : 0.24) : 0, 0.5, -0.62))];
  });
}

/** Wedding guests. They wait outside the city until there is a wedding. */
export const makeParty = (places: readonly { does: 'drum' | 'dance' | 'follow'; side: number; ahead: number }[]): Walker[] => places.map((p, n) => ({ ...STILL, x: 900, z: 900, look: ([2, 3, 1, 5, 7, 1, 4, 0, 5, 6, 1, 3, 7][n % 13] + 0.5) / 104 + ((n * 4 + 2) % 13) / 13, away: true, march: { ...p, groom: null } }));

/** One officer in the middle of every busy crossing. */
export const makePolice = (traffic: Traffic): Walker[] => traffic.police.map((n, k) => { const { x, z } = crossing(n); return { ...STILL, x, z, look: (4 + 0.5) / 104 + (k % 13) / 13, job: { does: 'signal', x, z, heading: 0 } }; });

/** Turns "how far round the block" into a place and a direction. */
function place(w: Walker, city: City) {
  if (w.ride) { w.x = w.ride.x + w.ox; w.z = w.ride.z + w.oz; return w.heading; }
  if (w.march?.groom) {
    const { groom, side, ahead } = w.march, sin = Math.sin(groom.heading), cos = Math.cos(groom.heading);
    w.x = groom.x + sin * ahead + cos * side + w.ox; w.z = groom.z + cos * ahead - sin * side + w.oz;
    return groom.heading;
  }
  if (w.job) { w.x = w.job.x + w.ox; w.z = w.job.z + w.oz; return w.job.heading; }
  const b = city.blocks[w.block], side = b.maxX - b.minX - INSET * 2;
  const lap = ((w.along % (side * 4)) + side * 4) % (side * 4), edge = Math.floor(lap / side), at = lap - edge * side;
  const x0 = b.minX + INSET, x1 = b.maxX - INSET, z0 = b.minZ + INSET, z1 = b.maxZ - INSET;
  const [x, z, dx, dz] = [[x0 + at, z0, 1, 0], [x1, z0 + at, 0, 1], [x1 - at, z1, -1, 0], [x0, z1 - at, 0, -1]][edge];
  w.x = x + w.ox; w.z = z + w.oz;
  return Math.atan2(dx * w.pace, dz * w.pace);
}

export interface Reaction { scared: number; knocked: number; angry: number }

/** People walk their block and jump aside when they see the van. One in three isn't looking, unless you use the horn. */
export function stepWalkers(walkers: Walker[], van: Van, horn: boolean, city: City, dt: number, hurry = 1): Reaction {
  const fx = Math.sin(van.heading), fz = Math.cos(van.heading), speed = Math.hypot(van.vx, van.vz);
  const out: Reaction = { scared: 0, knocked: 0, angry: 0 };
  for (const w of walkers) {
    if (w.away) continue;
    if (w.ride && sitting(w)) continue;
    if (w.fall !== 'no') { if (recover(w, van, city, dt)) out.angry++; continue; }
    const dx = w.x - van.x, dz = w.z - van.z, far = dx * dx + dz * dz;
    // Nobody goes back to a cart that isn't there any more.
    const stay = w.ride || (w.job?.cart && w.job.cart.state !== 'stand');
    let wantX = stay ? w.ox : 0, wantZ = stay ? w.oz : 0, danger = false;
    if (far < 400) {
      const front = dx * fx + dz * fz, ahead = front * (van.forward < -0.5 ? -1 : 1), side = dx * fz - dz * fx;
      if (speed > 2.5 && Math.abs(front) < 1.85 && Math.abs(side) < 0.92) { knock(w, van, side, speed); out.knocked++; continue; }
      const dreaming = (w.look * 23) % 1 < 0.34;
      const sees = horn ? 4 + speed * 1.1 : dreaming ? 1.6 + speed * 0.12 : 2.6 + speed * 0.75;
      danger = ahead > -2.4 && ahead < sees && Math.abs(side) < 1.7;
      if (danger) {
        let way = side < 0 ? -1 : 1;
        if (blocked(city, w.x + fz * way, w.z - fx * way)) way = -way;
        const push = 2.1 - side * way;
        wantX = w.ox + fz * way * push; wantZ = w.oz - fx * way * push;
      } else if (far < 40) { wantX = w.ox; wantZ = w.oz; }
    }
    if (danger && !w.scared && speed > 4) { w.hop = 1; out.scared++; }
    w.scared = danger;
    const quick = danger ? 3.4 + speed * 0.25 : 1.6, gx = wantX - w.ox, gz = wantZ - w.oz, gap = Math.hypot(gx, gz);
    const go = gap > 0 ? Math.min(1, (quick * dt) / gap) : 0;
    w.ox += gx * go; w.oz += gz * go;
    w.hop = Math.max(0, w.hop - dt * 2.6);
    if (!danger) w.along += w.pace * hurry * dt;
    const facing = place(w, city);
    w.heading = danger || (stay && far < 400) ? Math.atan2(van.x - w.x, van.z - w.z) : stay ? w.heading : go > 0 && go < 1 && w.job ? Math.atan2(gx, gz) : facing;
  }
  return out;
}

/** Moves someone along with their vehicle. Returns false if they fell off and it hasn't come back for them. */
function sitting(w: Walker): boolean {
  const r = w.ride!, v = r.vehicle;
  if (!r.on) { if (v.state !== 'stand' || w.fall !== 'no') return false; r.on = true; w.ox = w.oz = 0; }
  const sin = Math.sin(v.heading), cos = Math.cos(v.heading);
  w.x = v.x + sin * r.ahead + cos * r.side; w.z = v.z + cos * r.ahead - sin * r.side;
  w.heading = v.heading; w.scared = false;
  return true;
}

/** Throws someone off their seat. */
export function unseat(w: Walker, van: Van) {
  const r = w.ride!, v = r.vehicle;
  Object.assign(r, { on: false, x: w.x, z: w.z });
  w.ox = w.oz = 0;
  const speed = Math.hypot(v.vx, v.vz);
  knock(w, { ...van, vx: v.vx * 1.1, vz: v.vz * 1.1 }, r.side || r.ahead, speed);
  w.y = r.up + 0.3;
}

/** Sends someone flying, and shakes the cargo. */
export function knock(w: Walker, van: Van, side: number, speed: number) {
  const way = side < 0 ? -1 : 1, out = 1 + speed * 0.12;
  w.vx = van.vx * 0.85 + Math.cos(van.heading) * way * out;
  w.vz = van.vz * 0.85 - Math.sin(van.heading) * way * out;
  w.vy = 2 + speed * 0.24;
  w.spin = -(3 + speed * 0.45);
  w.heading = Math.atan2(-van.vx, -van.vz);
  w.fall = 'fly'; w.clock = 0; w.y = 0.05; w.tilt = 0; w.hop = 0; w.scared = false;
  van.vx *= 0.82; van.vz *= 0.82;
  van.swaySpeed += (van.sway < 0 ? -1 : 1) * speed * 0.07;
}

/** Fly, slide, lie still, get up, complain. Returns true at the moment they start to complain. */
function recover(w: Walker, van: Van, city: City, dt: number): boolean {
  w.clock += dt;
  if (w.fall === 'fly' || w.fall === 'lie') {
    if (blocked(city, w.x + w.vx * dt, w.z)) w.vx *= -0.3;
    if (blocked(city, w.x, w.z + w.vz * dt)) w.vz *= -0.3;
    w.ox += w.vx * dt; w.oz += w.vz * dt;
  }
  if (w.fall === 'fly') {
    w.vy -= 13 * dt; w.y += w.vy * dt; w.tilt += w.spin * dt;
    if (w.y <= 0) {
      w.y = 0;
      w.vx *= 0.6; w.vz *= 0.6; w.spin *= 0.5;
      if (w.vy < -2.4) w.vy *= -0.32;
      else { w.fall = 'lie'; w.clock = 0; w.vy = 0; w.tilt = ((w.tilt % FULL) - FULL) % FULL; }
    }
  } else if (w.fall === 'lie') {
    const stop = Math.exp(-dt * 5);
    w.vx *= stop; w.vz *= stop;
    w.tilt += (-Math.PI / 2 - w.tilt) * (1 - Math.exp(-dt * 14));
    if (w.clock > LIE) { w.fall = 'rise'; w.clock = 0; }
  } else if (w.fall === 'rise') {
    const t = clamp(w.clock / RISE, 0, 1);
    w.tilt = (-Math.PI / 2) * (1 - t * t * (3 - 2 * t));
    if (t === 1) { w.fall = 'angry'; w.clock = 0; w.tilt = 0; place(w, city); return true; }
  } else {
    w.heading = Math.atan2(van.x - w.x, van.z - w.z);
    if (w.clock > ANGRY) w.fall = 'no';
  }
  place(w, city);
  return false;
}
const FULL = Math.PI * 2;

export function blocked(city: City, x: number, z: number) {
  for (const b of city.solids.near(x, z, 0.4)) if (x > b.minX - 0.3 && x < b.maxX + 0.3 && z > b.minZ - 0.3 && z < b.maxZ + 0.3) return true;
  return false;
}
