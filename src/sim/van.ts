import { groundAt } from './city';
import type { BoxGrid } from './grid';
import { clamp, lerp, type Vec } from './math';
import { EFFECT, NO_PARTS, type Parts } from './upgrades';

export interface Controls { drive: number; steer: number; brake: boolean; horn: boolean }
export const IDLE: Controls = { drive: 0, steer: 0, brake: false, horn: false };

/** Every number that decides how the van feels. Change these after a play test, not the code below. */
export const FEEL = {
  topSpeed: 15.5,
  reverseSpeed: 4.5,
  accelerate: 8.5,
  brake: 15,
  roll: 1.6,
  wheelBase: 2.1,
  steerSlow: 0.62,
  steerFast: 0.165,
  steerSpeed: 8.5,
  grip: 15,
  slideGrip: 6.5,
  slideTurn: 1.65,
  slideBrake: 3.2,
  bounce: 0.28,
  /** How hard the cargo pulls back upright, how quickly it calms down, and where it falls. */
  cargoSpring: 30,
  cargoCalm: 3.2,
  cargoLimit: 0.82,
  cargoBump: 0.12,
};

export const CRATES = 3;
/** The van is long and thin, so it is two circles: one at the driver, one at the bed. */
const BODY = [{ ahead: 0.85, radius: 0.62 }, { ahead: -0.75, radius: 0.72 }];

export interface Van extends Vec {
  heading: number;
  vx: number;
  vz: number;
  steer: number;
  /** Speed along the van, and how fast it slides sideways. */
  forward: number;
  sliding: number;
  lean: number;
  leanSpeed: number;
  sway: number;
  swaySpeed: number;
  crates: number;
  /** Height of the ground under the front, left and right wheel, and of the body on its springs. */
  wheels: [number, number, number];
  lift: number;
  liftSpeed: number;
  /** How hard a wheel hit a kerb in this step. */
  kerb: number;
  /** Size of the hardest hit in this step, in metres a second. */
  hit: number;
  /** What was bought for it. */
  readonly parts: Parts;
}

export const newVan = (at: Vec, heading: number, parts: Parts = NO_PARTS): Van => ({
  x: at.x, z: at.z, heading, vx: 0, vz: 0, steer: 0, forward: 0, sliding: 0, lean: 0, leanSpeed: 0, sway: 0, swaySpeed: 0, crates: CRATES, wheels: [0, 0, 0], lift: 0, liftSpeed: 0, kerb: 0, hit: 0, parts,
});

export const speedKmh = (van: Van) => Math.hypot(van.vx, van.vz) * 3.6;

/** Moves the van one step. `wet` is how wet the road is, 0 to 1. Returns true if a crate fell off. */
export function stepVan(van: Van, c: Controls, solids: BoxGrid, dt: number, wet = 0): boolean {
  van.hit = 0;
  const fast = clamp(Math.abs(van.forward) / FEEL.topSpeed, 0, 1);
  van.steer += (c.steer * lerp(FEEL.steerSlow, FEEL.steerFast, Math.sqrt(fast)) - van.steer) * Math.min(1, dt * FEEL.steerSpeed);
  const sliding = c.brake && van.forward > 3;
  van.heading += (van.forward / FEEL.wheelBase) * Math.tan(van.steer) * (sliding ? FEEL.slideTurn : 1) * dt;

  const fx = Math.sin(van.heading), fz = Math.cos(van.heading);
  let forward = van.vx * fx + van.vz * fz;
  let side = van.vx * fz - van.vz * fx;
  forward = pushForward(forward, c, sliding, dt, van.parts.motor);

  // Tyres can only pull the van straight so hard. Whatever is left over is the slide.
  const grip = (sliding ? FEEL.slideGrip : FEEL.grip) * lerp(1, EFFECT.wetGrip[van.parts.tyres], wet) * dt;
  const pulled = clamp(-side, -grip, grip);
  side += pulled;
  van.vx = fx * forward + fz * side;
  van.vz = fz * forward - fx * side;
  van.x += van.vx * dt;
  van.z += van.vz * dt;
  hitWalls(van, solids);
  rideGround(van, dt);

  van.forward = van.vx * fx + van.vz * fz;
  van.sliding = van.vx * fz - van.vz * fx;
  return shakeCargo(van, pulled / dt, dt);
}

function pushForward(forward: number, c: Controls, sliding: boolean, dt: number, motor: number): number {
  const slow = (by: number) => Math.sign(forward) * Math.max(0, Math.abs(forward) - by * dt);
  if (c.brake) return slow(forward > 3 && sliding ? FEEL.slideBrake : FEEL.brake);
  if (c.drive > 0) return forward < -0.3 ? slow(FEEL.brake) : forward + c.drive * FEEL.accelerate * EFFECT.pull[motor] * Math.max(0, 1 - forward / (FEEL.topSpeed * EFFECT.speed[motor])) * dt;
  if (c.drive < 0) return forward > 0.3 ? slow(FEEL.brake) : Math.max(-FEEL.reverseSpeed, forward + c.drive * FEEL.accelerate * 0.6 * dt);
  return slow(FEEL.roll + Math.abs(forward) * 0.12);
}

/** Where the wheels touch the ground: ahead of the middle, and to the left. */
const WHEELS = [[1.2, 0], [-0.95, 0.72], [-0.95, -0.72]] as const;

/** Each wheel climbs a kerb by itself. That costs speed going up, and jolts the cargo both ways. */
function rideGround(van: Van, dt: number) {
  const fx = Math.sin(van.heading), fz = Math.cos(van.heading), speed = Math.hypot(van.vx, van.vz);
  van.kerb = 0;
  WHEELS.forEach(([ahead, side], n) => {
    const ground = groundAt(van.x + fx * ahead + fz * side, van.z + fz * ahead - fx * side), step = ground - van.wheels[n];
    // Counted once, at the moment the wheel meets the edge.
    if (Math.abs(step) > 0.12) {
      van.kerb = Math.max(van.kerb, speed);
      if (step > 0) { van.vx *= 0.965; van.vz *= 0.965; }
      van.swaySpeed += (side ? -Math.sign(side) * Math.sign(step) : van.sway < 0 ? -1 : 1) * Math.min(speed, 14) * 0.055 * EFFECT.kerb[van.parts.tyres];
    }
    van.wheels[n] += step * (1 - Math.exp(-dt * (6 + speed * 3.2)));
  });
  const mean = (van.wheels[0] + van.wheels[1] + van.wheels[2]) / 3;
  van.liftSpeed += ((mean - van.lift) * 420 - van.liftSpeed * 13) * dt;
  van.lift += van.liftSpeed * dt;
}

function hitWalls(van: Van, solids: BoxGrid) {
  for (const part of BODY) {
    const reach = part.radius;
    let x = van.x + Math.sin(van.heading) * part.ahead, z = van.z + Math.cos(van.heading) * part.ahead;
    for (const box of solids.near(x, z, reach)) {
      let nx = x - clamp(x, box.minX, box.maxX), nz = z - clamp(z, box.minZ, box.maxZ);
      let gap = Math.hypot(nx, nz);
      if (gap >= reach) continue;
      if (gap < 1e-6) {
        // The centre is inside: leave through the nearest side.
        const outs = [[box.minX - x, 0], [box.maxX - x, 0], [0, box.minZ - z], [0, box.maxZ - z]];
        const [ox, oz] = outs.reduce((a, b) => (Math.abs(b[0] + b[1]) < Math.abs(a[0] + a[1]) ? b : a));
        const out = Math.hypot(ox, oz) || 1e-6;
        nx = ox / out; nz = oz / out; gap = -out;
      } else { nx /= gap; nz /= gap; }
      const push = reach - gap;
      van.x += nx * push; van.z += nz * push;
      x += nx * push; z += nz * push;
      const into = van.vx * nx + van.vz * nz;
      if (into < 0) {
        van.vx -= nx * into * (1 + FEEL.bounce);
        van.vz -= nz * into * (1 + FEEL.bounce);
        van.hit = Math.max(van.hit, -into);
      }
    }
  }
}

/** The body and the cargo are two springs pushed by the turn. Swinging back and forth is what tips a crate. */
function shakeCargo(van: Van, pull: number, dt: number): boolean {
  van.leanSpeed += (-pull * 0.55 - van.lean * 60 - van.leanSpeed * 9) * dt;
  van.lean += van.leanSpeed * dt;
  van.swaySpeed += (-pull - van.sway * FEEL.cargoSpring - van.swaySpeed * FEEL.cargoCalm) * dt;
  if (van.hit > 2.5) van.swaySpeed += (van.sway < 0 ? -1 : 1) * van.hit * van.hit * FEEL.cargoBump;
  van.sway += van.swaySpeed * dt;
  const limit = FEEL.cargoLimit * EFFECT.hold[van.parts.ropes];
  if (Math.abs(van.sway) < limit) return false;
  if (van.crates === 0) {
    van.sway = Math.sign(van.sway) * limit;
    van.swaySpeed = 0;
    return false;
  }
  van.crates--;
  van.sway *= 0.25;
  van.swaySpeed = 0;
  return true;
}
