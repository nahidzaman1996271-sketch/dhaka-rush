import { roll, sideways, type Loose } from './carts';
import { BLOCKS, CROSSINGS, crossing, HALF, PITCH, ROAD, type City } from './city';
import { between, clamp, pick, type Random, type Vec } from './math';
import { FEEL, type Van } from './van';

export type VehicleKind = 'rickshaw' | 'cng' | 'bus';
/** Half length, half width, top speed, how far from the middle of the road, and how many there are. */
export const KINDS: Record<VehicleKind, { long: number; wide: number; speed: number; lane: number; many: number }> = {
  rickshaw: { long: 1.3, wide: 0.55, speed: 3.6, lane: 4.3, many: 24 },
  cng: { long: 1.35, wide: 0.68, speed: 7.5, lane: 2.1, many: 12 },
  bus: { long: 4.3, wide: 1.2, speed: 6.2, lane: 2.3, many: 5 },
};
const SIDE = BLOCKS + 1;
/** Where vehicles wait: just before the zebra crossing. */
const LINE = ROAD / 2 + 2.2;
/** How long one direction may go before the police officer lets the other one through. */
export const TURN_TIME = 9;

type Way = 0 | 1 | 2 | 3;
export interface Vehicle extends Loose {
  readonly kind: VehicleKind;
  /** Number between 0 and 1 for its colours. */
  readonly look: number;
  heading: number; speed: number; rolled: number;
  /** The crossing it is coming to, and the way it goes now and after that. 0 is +z, then turning left each time. */
  to: number; course: Way; next: Way;
  /** Part of the trip: a straight road, or the curve over a crossing. */
  part: 'road' | 'crossing'; at: number; long: number; path: [Vec, Vec, Vec];
  /** Seconds it has stood still behind something, and seconds it stays put after a bump. */
  stuck: number; shock: number;
  /** How far it has pulled out to the right to get past something, and for how much longer it wants to. */
  shift: number; passing: number;
  /** The city needs it: it stands in a jam, or it carries a groom. `pace` is the groom's own speed. */
  held: boolean; pace: number | null;
}
export interface Traffic { vehicles: Vehicle[]; police: number[]; time: number; taken: { axis: number; many: number }[] }
export interface TrafficNews { crashed: Vehicle[]; honks: Vehicle[] }

const ahead = (w: Way): Vec => [{ x: 0, z: 1 }, { x: 1, z: 0 }, { x: 0, z: -1 }, { x: -1, z: 0 }][w];
/** Everyone keeps left, as in Bangladesh. */
const left = (w: Way): Vec => [{ x: 1, z: 0 }, { x: 0, z: -1 }, { x: -1, z: 0 }, { x: 0, z: 1 }][w];
const neighbour = (n: number, w: Way) => {
  const f = ahead(w), col = (n % SIDE) + f.x, row = Math.floor(n / SIDE) + f.z;
  return col < 0 || row < 0 || col >= SIDE || row >= SIDE ? -1 : row * SIDE + col;
};
const from = (c: Vec, f: Vec, by: number, l: Vec, lane: number): Vec => ({ x: c.x + f.x * by + l.x * lane, z: c.z + f.z * by + l.z * lane });

export function makeTraffic(random: Random, van: Vec): Traffic {
  const t: Traffic = { vehicles: [], police: [], time: 0, taken: Array.from({ length: CROSSINGS }, () => ({ axis: 0, many: 0 })) };
  // Police stand on the crossings in the middle of the city, never two next to each other.
  for (let n = 0; n < CROSSINGS; n++) { const c = n % SIDE, r = Math.floor(n / SIDE); if (c > 0 && r > 0 && c < BLOCKS && r < BLOCKS && (c + r) % 2 === 0) t.police.push(n); }
  for (const kind of Object.keys(KINDS) as VehicleKind[]) for (let n = 0; n < KINDS[kind].many; n++) {
    const v: Vehicle = { kind, look: random(), x: 0, z: 0, heading: 0, speed: 0, rolled: 0, to: 0, course: 0, next: 0, part: 'road', at: 0, long: 1, path: [van, van, van], stuck: 0, shock: 0, shift: 0, passing: 0, held: false, pace: null, state: 'stand', y: 0, vx: 0, vy: 0, vz: 0, way: 0, tilt: 0, spin: 0, turn: 0, twist: 0, wait: 0 };
    if (spawn(v, t, random, van, 26)) t.vehicles.push(v);
  }
  return t;
}

/** Puts a vehicle on a random free piece of road. */
function spawn(v: Vehicle, t: Traffic, random: Random, van: Vec, away: number): boolean {
  for (let tries = 0; tries < 60; tries++) {
    const start = Math.floor(random() * CROSSINGS), w = Math.floor(random() * 4) as Way, to = neighbour(start, w);
    if (to < 0) continue;
    v.to = to; v.course = w;
    takeRoad(v, random);
    v.at = between(random, v.long * 0.05, v.long * 0.8);
    follow(v);
    if (Math.hypot(v.x - van.x, v.z - van.z) < away || t.vehicles.some(o => o !== v && Math.hypot(o.x - v.x, o.z - v.z) < 4 + KINDS[o.kind].long + KINDS[v.kind].long)) continue;
    Object.assign(v, { state: 'stand', y: 0, vx: 0, vy: 0, vz: 0, tilt: 0, spin: 0, turn: 0, twist: 0, stuck: 0, shock: 0, shift: 0, passing: 0, speed: KINDS[v.kind].speed });
    return true;
  }
  return false;
}

function takeRoad(v: Vehicle, random: Random) {
  const f = ahead(v.course), l = left(v.course), c = crossing(v.to), { lane } = KINDS[v.kind], a = from(c, f, -(PITCH - ROAD / 2), l, lane), b = from(c, f, -LINE, l, lane);
  setPath(v, a, { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }, b);
  v.part = 'road';
  // Vehicles in the inner lane never turn right, or they would run over the police officer.
  const ways = ([0, 0, 1, ...(v.kind === 'rickshaw' ? [3] : [])] as const).map(turn => ((v.course + turn) % 4) as Way).filter(w => neighbour(v.to, w) >= 0);
  v.next = ways.length ? pick(random, ways) : (((v.course + 3) % 4) as Way);
}

function takeCrossing(v: Vehicle) {
  const c = crossing(v.to), { lane } = KINDS[v.kind], l = left(v.course), m = left(v.next), a = from(c, ahead(v.course), -LINE, l, lane), b = from(c, ahead(v.next), ROAD / 2, m, lane);
  setPath(v, a, v.next === v.course ? { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 } : { x: c.x + (l.x + m.x) * lane, z: c.z + (l.z + m.z) * lane }, b);
  v.part = 'crossing';
}

const point = ([a, b, c]: Vehicle['path'], t: number): Vec => ({ x: a.x * (1 - t) ** 2 + 2 * b.x * t * (1 - t) + c.x * t * t, z: a.z * (1 - t) ** 2 + 2 * b.z * t * (1 - t) + c.z * t * t });

function setPath(v: Vehicle, ...path: [Vec, Vec, Vec]) {
  v.path = path; v.at = 0; v.long = 0;
  let last = path[0];
  for (let n = 1; n <= 8; n++) { const p = point(path, n / 8); v.long += Math.hypot(p.x - last.x, p.z - last.z); last = p; }
}

function follow(v: Vehicle) {
  const t = clamp(v.at / v.long, 0, 1), [a, b, c] = v.path, p = point(v.path, t);
  v.x = p.x; v.z = p.z;
  v.heading = Math.atan2((b.x - a.x) * (1 - t) + (c.x - b.x) * t, (b.z - a.z) * (1 - t) + (c.z - b.z) * t);
  v.x -= Math.cos(v.heading) * v.shift; v.z += Math.sin(v.heading) * v.shift;
}

const PULL_OUT = 2.5;

/** Which roads the officer lets through now: 0 is along z, 1 along x. */
export const goes = (t: Traffic, n: number) => Math.floor((t.time + n * 2.7) / TURN_TIME) % 2;

export function stepTraffic(t: Traffic, van: Van, people: readonly Vec[], city: City, random: Random, dt: number): TrafficNews {
  const news: TrafficNews = { crashed: [], honks: [] };
  t.time += dt;
  for (const v of t.vehicles) {
    if (v.state !== 'stand') {
      roll(v, city, dt);
      v.wait += dt;
      // A wreck is cleared away once nobody is near enough to see it.
      if (v.wait > 7 && !v.held && Math.hypot(v.x - van.x, v.z - van.z) > 95 && spawn(v, t, random, van, 95)) v.wait = 0;
      continue;
    }
    drive(v, t, van, people, random, dt, news);
    if (bump(v, van)) { leaveCrossing(v, t); news.crashed.push(v); }
  }
  return news;
}

function drive(v: Vehicle, t: Traffic, van: Van, people: readonly Vec[], random: Random, dt: number, news: TrafficNews) {
  if (v.held) {
    // A groom walks his own pace. In a jam everyone only creeps a little.
    const go = v.pace ?? 0;
    v.speed += clamp(go - v.speed, -6 * dt, 1.5 * dt);
    v.shock = v.stuck = 0;
    if (v.at < v.long - 1) { v.at += v.speed * dt; v.rolled += v.speed * dt; }
    follow(v);
    return;
  }
  const kind = KINDS[v.kind], left_ = v.long - v.at, stopFor = (gap: number) => Math.sqrt(8 * Math.max(0, gap));
  let want = v.shock > 0 ? 0 : v.part === 'crossing' && v.next !== v.course ? Math.min(kind.speed, 4.2) : kind.speed;
  v.shock -= dt;
  const free = v.part === 'road' && left_ < 12 ? mayEnter(v, t) : true;
  if (!free) want = Math.min(want, stopFor(left_ - 0.2));
  const gap = clear(v, t, van, people);
  want = Math.min(want, stopFor(gap.far - 1));
  // Something that won't move is in the lane: pull out and go round it.
  if (gap.parked && v.stuck > 2.5 && v.part === 'road') v.passing = 4;
  else if (v.passing > 0 && !gap.beside) v.passing -= dt;
  const aside = (v.passing > 0 ? PULL_OUT : 0) - v.shift;
  if (aside > 0.9) want = Math.min(want, 0.7);
  if (v.speed > 0.2) v.shift += clamp(aside, -1.5 * dt, 1.5 * dt);
  v.speed += clamp(want - v.speed, -8 * dt, 2.6 * dt);
  v.speed = Math.max(0, v.speed);
  if (v.speed < 0.15 && gap.far < 3) {
    const before = v.stuck;
    v.stuck += dt;
    if (gap.player && Math.floor(before / 1.6) !== Math.floor(v.stuck / 1.6)) news.honks.push(v);
  } else if (v.speed > 1.5) v.stuck = Math.max(0, v.stuck - dt * 2);
  v.at += v.speed * dt;
  v.rolled += v.speed * dt;
  if (v.at >= v.long - 0.25 && v.part === 'road') {
    if (mayEnter(v, t)) { const c = t.taken[v.to]; c.axis = v.course % 2; c.many++; takeCrossing(v); }
    else { v.at = v.long - 0.25; v.speed = 0; }
  } else if (v.at >= v.long) {
    leaveCrossing(v, t);
    v.to = neighbour(v.to, v.next);
    v.course = v.next;
    takeRoad(v, random);
  }
  follow(v);
}

/** Puts a vehicle on one road, `part` of the way along it. `back` is the direction from b to a. */
export function onRoad(t: Traffic, v: Vehicle, road: { a: number; b: number }, back: boolean, part: number, random: Random) {
  leaveCrossing(v, t);
  const [start, end] = back ? [road.b, road.a] : [road.a, road.b];
  v.to = end; v.course = ([0, 1, 2, 3] as const).find(w => neighbour(start, w) === end)!;
  takeRoad(v, random);
  Object.assign(v, { at: v.long * part, stuck: 0, shock: 0, shift: 0, passing: 0, speed: 0 });
  follow(v);
}

/** Queues of vehicles on one road, bumper to bumper. A heavy jam has them in both directions, with a narrow gap in the middle. */
export function fillRoad(t: Traffic, road: { a: number; b: number }, heavy: boolean, unseen: (v: Vec) => boolean, random: Random): Vehicle[] {
  const free = t.vehicles.filter(v => v.state === 'stand' && !v.held && unseen(v)), out: Vehicle[] = [];
  const take = (kinds: VehicleKind[]) => { const n = free.findIndex(v => kinds.includes(v.kind)); return n < 0 ? null : free.splice(n, 1)[0]; };
  for (const back of heavy ? [false, true] : [random() < 0.5]) for (const lane of [['bus', 'cng'], ['rickshaw']] as VehicleKind[][]) {
    let place = 1, first = true;
    for (let n = 0; n < 7; n++) {
      // One bus in each queue is enough: there are only five.
      const v = take(lane[0] === 'bus' && !first ? ['cng'] : lane);
      if (!v) break;
      first = false;
      onRoad(t, v, road, back, 0.5, random);
      place -= KINDS[v.kind].long / v.long;
      if (place * v.long < KINDS[v.kind].long + 2) { free.push(v); break; }
      v.at = place * v.long; v.held = true;
      follow(v);
      place -= (KINDS[v.kind].long + between(random, 0.7, 1.8)) / v.long;
      out.push(v);
    }
  }
  // Whoever was already driving there waits in the queue as well.
  return out;
}

const mayEnter = (v: Vehicle, t: Traffic) => { const c = t.taken[v.to], axis = v.course % 2; return (c.many === 0 || c.axis === axis) && (!t.police.includes(v.to) || goes(t, v.to) === axis); };
const leaveCrossing = (v: Vehicle, t: Traffic) => { if (v.part === 'crossing') { t.taken[v.to].many--; v.part = 'road'; } };

/** Free space ahead, and whether it is the player who is in the way. */
function clear(v: Vehicle, t: Traffic, van: Van, people: readonly Vec[]) {
  const sin = Math.sin(v.heading), cos = Math.cos(v.heading), me = KINDS[v.kind];
  const wanted = (v.passing > 0 ? PULL_OUT : 0) - v.shift;
  let far = Infinity, player = false, parked = false, beside = false;
  const look = (o: Vec, heading: number, long: number, wide: number, isPlayer = false, still = false) => {
    const dx = o.x - v.x, dz = o.z - v.z;
    if (Math.abs(dx) + Math.abs(dz) > 26) return;
    const front = dx * sin + dz * cos, side = Math.abs(dx * cos - dz * sin + wanted), turn = Math.abs(Math.cos(heading - v.heading)), deep = long * turn + wide * (1 - turn), broad = wide * turn + long * (1 - turn);
    if (still && Math.abs(front) < 7) beside = true;
    if (front > 0 && side < me.wide + broad + 0.25 && front - me.long - deep < far) { far = front - me.long - deep; player = isPlayer; parked = still; }
  };
  look(van, van.heading, 1.8, 0.8, true, Math.hypot(van.vx, van.vz) < 1);
  for (const p of people) look(p, 0, 0.5, 0.5, false, true);
  // After waiting long enough, drivers in Dhaka squeeze past each other. They never do that to the one they are queuing behind.
  for (const o of t.vehicles) if (o !== v && !(v.stuck > 2 && v.part === 'crossing' && o.part === 'crossing') && (v.stuck < 5 || Math.cos(o.heading - v.heading) > 0.7)) look(o, o.heading, KINDS[o.kind].long, KINDS[o.kind].wide, false, o.state === 'down');
  return { far, player, parked, beside };
}

/** The van against one vehicle. Returns true if a rickshaw was knocked over. */
function bump(v: Vehicle, van: Van): boolean {
  const kind = KINDS[v.kind];
  if (Math.abs(v.x - van.x) + Math.abs(v.z - van.z) > kind.long + kind.wide + 3.5) return false;
  const sin = Math.sin(v.heading), cos = Math.cos(v.heading);
  for (const part of [{ ahead: 0.95, radius: 0.72 }, { ahead: -0.8, radius: 0.76 }]) {
    const dx = van.x + Math.sin(van.heading) * part.ahead - v.x, dz = van.z + Math.cos(van.heading) * part.ahead - v.z, a = dx * sin + dz * cos, s = dx * cos - dz * sin;
    let na = a - clamp(a, -kind.long, kind.long), ns = s - clamp(s, -kind.wide, kind.wide), gap = Math.hypot(na, ns);
    if (gap >= part.radius) continue;
    if (gap < 1e-6) { const out = kind.wide - Math.abs(s); na = 0; ns = s < 0 ? -1 : 1; gap = -out; } else { na /= gap; ns /= gap; }
    const nx = na * sin + ns * cos, nz = na * cos - ns * sin, into = (van.vx - sin * v.speed) * nx + (van.vz - cos * v.speed) * nz;
    van.x += nx * (part.radius - gap); van.z += nz * (part.radius - gap);
    if (into >= 0) continue;
    const force = -into;
    if (force > 1) van.swaySpeed += (van.sway < 0 ? -1 : 1) * Math.min(force * force * FEEL.cargoBump, 9);
    if (v.kind === 'rickshaw' && force > 4) {
      // Light enough to go over. The van keeps most of its speed.
      Object.assign(v, { state: 'fly', wait: 0, vx: sin * v.speed * 0.4 - nx * force * 0.75, vz: cos * v.speed * 0.4 - nz * force * 0.75, vy: force * 0.2, spin: 1.8 + force * 0.22, tilt: 0 });
      v.way = sideways(v.heading + Math.PI / 2, v.vx || ns, v.vz);
      v.twist = (s < 0 ? -1 : 1) * (0.5 + force * 0.12);
      van.vx += nx * force * 0.35; van.vz += nz * force * 0.35;
      van.hit = Math.max(van.hit, force * 0.6);
      return true;
    }
    van.vx += nx * force * (1 + FEEL.bounce); van.vz += nz * force * (1 + FEEL.bounce);
    van.hit = Math.max(van.hit, force);
    if (force > 1.2) { v.shock = 1.2; v.speed *= 0.3; }
  }
  if (Math.abs(van.x) > HALF - 0.8) van.x = Math.sign(van.x) * (HALF - 0.8);
  if (Math.abs(van.z) > HALF - 0.8) van.z = Math.sign(van.z) * (HALF - 0.8);
  return false;
}
