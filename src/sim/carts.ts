import type { City, PropKind, Stall } from './city';
import { clamp, seeded, type Vec } from './math';
import { newProp, type Prop } from './props';
import type { Van } from './van';
import { blocked } from './walkers';

/** Something big that can be thrown: it stands, flies and comes to rest on its side. */
export interface Loose extends Vec {
  state: 'stand' | 'fly' | 'down';
  y: number; vx: number; vy: number; vz: number;
  /** Direction it was thrown in, and how far it has rolled over that way. */
  way: number; tilt: number; spin: number;
  /** How far it has turned on the spot, and how fast. */
  turn: number; twist: number;
  /** Time until it can be hit again. */
  wait: number;
}
/** A food cart. It stands until a van hits it; then it is only a loose thing with wheels. */
export interface Cart extends Loose { readonly stall: Stall }

export const newCart = (stall: Stall): Cart => ({ stall, x: stall.x, z: stall.z, state: 'stand', y: 0, vx: 0, vy: 0, vz: 0, way: 0, tilt: 0, spin: 0, turn: 0, twist: 0, wait: 0 });

/** What was on the cart, and how many of each. */
const LOAD: Record<Stall['kind'], [PropKind, number][]> = {
  fuchka: [['fuchka', 26], ['plate', 6], ['bowl', 3], ['stool', 1]],
  jhalmuri: [['tin', 8], ['thonga', 6], ['bowl', 1], ['umbrella', 1]],
};
const QUARTER = Math.PI / 2;
/** Even creeping into a cart tips it over; only below this does nothing happen. */
const TOUCH = 0.5;

/** Moves the carts one step. Returns the ones that were hit for the first time. */
export function stepCarts(carts: Cart[], van: Van, props: Prop[], city: City, dt: number): Cart[] {
  const speed = Math.hypot(van.vx, van.vz), broken: Cart[] = [];
  for (const c of carts) {
    c.wait -= dt;
    if (c.wait <= 0 && speed > TOUCH && Math.abs(c.x - van.x) < 5 && Math.abs(c.z - van.z) < 5 && touches(c, van) && (c.x - van.x) * van.vx + (c.z - van.z) * van.vz > 0) {
      if (c.state === 'stand') { spill(c, van, props, speed); broken.push(c); }
      toss(c, van, speed);
    }
    if (c.state === 'fly' || c.vx || c.vz) roll(c, city, dt);
  }
  return broken;
}

/** The van is a box; a cart is one or three circles. */
function touches(c: Cart, van: Van) {
  const fx = Math.sin(van.heading), fz = Math.cos(van.heading), long = c.stall.kind === 'fuchka' ? [-0.55, 0, 0.55] : [0], sx = Math.cos(c.stall.heading), sz = -Math.sin(c.stall.heading);
  return long.some(at => {
    const dx = c.x + sx * at - van.x, dz = c.z + sz * at - van.z, ahead = dx * fx + dz * fz, side = dx * fz - dz * fx;
    return Math.hypot(ahead - clamp(ahead, -1.75, 1.75), side - clamp(side, -0.78, 0.78)) < 0.45;
  });
}

function toss(c: Cart, van: Van, speed: number) {
  const heavy = c.stall.kind === 'fuchka', fx = Math.sin(van.heading), fz = Math.cos(van.heading), side = (c.x - van.x) * fz - (c.z - van.z) * fx, out = clamp(side, -1, 1) * (0.6 + speed * 0.22);
  c.vx = van.vx * (heavy ? 0.85 : 1) + fz * out;
  c.vz = van.vz * (heavy ? 0.85 : 1) - fx * out;
  // Slow pushes tip it over. Fast ones lift it off the ground.
  c.vy = Math.max(0, speed - 2) * (heavy ? 0.3 : 0.42);
  if (c.state === 'stand') c.way = sideways(c.stall.heading, c.vx, c.vz);
  c.twist = (side < 0 ? -1 : 1) * (0.6 + speed * 0.16);
  c.spin = 1.8 + speed * (heavy ? 0.32 : 0.55);
  c.state = 'fly';
  c.wait = 0.45;
  const keep = 1 - (heavy ? 0.3 : 0.12) * clamp(speed / 8, 0.25, 1);
  van.vx *= keep; van.vz *= keep;
  van.swaySpeed += (van.sway < 0 ? -1 : 1) * speed * (heavy ? 0.1 : 0.05);
}

/** Long things roll over their long side. `front` is the way the short side looks. */
export const sideways = (front: number, vx: number, vz: number) => (Math.sin(front) * vx + Math.cos(front) * vz < 0 ? front + Math.PI : front);

export function roll(c: Loose, city: City, dt: number) {
  if (blocked(city, c.x + c.vx * dt, c.z)) c.vx *= -0.35;
  if (blocked(city, c.x, c.z + c.vz * dt)) c.vz *= -0.35;
  c.x += c.vx * dt; c.z += c.vz * dt;
  c.turn += c.twist * dt;
  c.twist *= Math.exp(-dt * (c.y > 0 ? 0.3 : 3));
  if (c.state === 'fly') {
    c.vy -= 13 * dt;
    c.y += c.vy * dt;
    // It comes to rest on its side: a quarter turn, or a half turn more for every extra roll.
    const rest = QUARTER * (2 * Math.max(0, Math.ceil((c.tilt / QUARTER - 1) / 2)) + 1);
    c.tilt += c.spin * dt;
    if (c.y > 0) return;
    c.y = 0;
    c.vy = c.vy < -2.2 ? c.vy * -0.3 : 0;
    if (c.vy === 0 && c.tilt >= rest) { c.tilt = rest; c.spin = 0; c.state = 'down'; }
    else if (c.vy === 0) c.spin = Math.max(c.spin, 1.6) + 5 * dt;
    if (c.vy === 0 || c.state === 'down') drag(c, 3, dt);
  } else drag(c, 4.5, dt);
}

function drag(c: Loose, by: number, dt: number) {
  const slow = Math.exp(-by * dt);
  c.vx *= slow; c.vz *= slow;
  if (Math.hypot(c.vx, c.vz) < 0.15) c.vx = c.vz = 0;
}

/** Everything on the cart takes off in its own direction. */
function spill(c: Cart, van: Van, props: Prop[], speed: number) {
  const random = seeded(Math.round(c.x * 31 + c.z * 17)), sin = Math.sin(c.stall.heading), cos = Math.cos(c.stall.heading), wide = c.stall.kind === 'fuchka' ? 1.4 : 0.7, lift = Math.min(1.4, 0.35 + speed * 0.1);
  for (const [kind, many] of LOAD[c.stall.kind]) for (let n = 0; n < many; n++) {
    const along = (random() - 0.5) * wide, deep = (random() - 0.5) * 0.5, a = random() * Math.PI * 2, out = random() * (0.8 + speed * 0.2), carry = 0.5 + random() * 0.65;
    props.push({
      ...newProp({ kind, x: c.x + cos * along + sin * deep, z: c.z - sin * along + cos * deep }), y: kind === 'stool' ? 0 : 0.85 + random() * 0.3,
      vx: van.vx * carry + Math.cos(a) * out, vz: van.vz * carry + Math.sin(a) * out, vy: (kind === 'umbrella' ? 6 : 1.6 + random() * 4) * lift, spin: (random() - 0.5) * (6 + speed), awake: true,
    });
  }
}
