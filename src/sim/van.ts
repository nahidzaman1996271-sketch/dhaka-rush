import type { BoxGrid } from './grid';
import { clamp, lerp, type Vec } from './math';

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
  /** Size of the hardest hit in this step, in metres a second. */
  hit: number;
}

export const newVan = (at: Vec, heading: number): Van => ({
  x: at.x, z: at.z, heading, vx: 0, vz: 0, steer: 0, forward: 0, sliding: 0, lean: 0, leanSpeed: 0, sway: 0, swaySpeed: 0, crates: CRATES, hit: 0,
});

export const speedKmh = (van: Van) => Math.hypot(van.vx, van.vz) * 3.6;

/** Moves the van one step. Returns true if a crate fell off. */
export function stepVan(van: Van, c: Controls, solids: BoxGrid, dt: number): boolean {
  van.hit = 0;
  const fast = clamp(Math.abs(van.forward) / FEEL.topSpeed, 0, 1);
  van.steer += (c.steer * lerp(FEEL.steerSlow, FEEL.steerFast, Math.sqrt(fast)) - van.steer) * Math.min(1, dt * FEEL.steerSpeed);
  const sliding = c.brake && van.forward > 3;
  van.heading += (van.forward / FEEL.wheelBase) * Math.tan(van.steer) * (sliding ? FEEL.slideTurn : 1) * dt;

  const fx = Math.sin(van.heading), fz = Math.cos(van.heading);
  let forward = van.vx * fx + van.vz * fz;
  let side = van.vx * fz - van.vz * fx;
  forward = pushForward(forward, c, sliding, dt);

  // Tyres can only pull the van straight so hard. Whatever is left over is the slide.
  const grip = (sliding ? FEEL.slideGrip : FEEL.grip) * dt;
  const pulled = clamp(-side, -grip, grip);
  side += pulled;
  van.vx = fx * forward + fz * side;
  van.vz = fz * forward - fx * side;
  van.x += van.vx * dt;
  van.z += van.vz * dt;
  hitWalls(van, solids);

  van.forward = van.vx * fx + van.vz * fz;
  van.sliding = van.vx * fz - van.vz * fx;
  return shakeCargo(van, pulled / dt, dt);
}

function pushForward(forward: number, c: Controls, sliding: boolean, dt: number): number {
  const slow = (by: number) => Math.sign(forward) * Math.max(0, Math.abs(forward) - by * dt);
  if (c.brake) return slow(forward > 3 && sliding ? FEEL.slideBrake : FEEL.brake);
  if (c.drive > 0) return forward < -0.3 ? slow(FEEL.brake) : forward + c.drive * FEEL.accelerate * Math.max(0, 1 - forward / FEEL.topSpeed) * dt;
  if (c.drive < 0) return forward > 0.3 ? slow(FEEL.brake) : Math.max(-FEEL.reverseSpeed, forward + c.drive * FEEL.accelerate * 0.6 * dt);
  return slow(FEEL.roll + Math.abs(forward) * 0.12);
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
  if (Math.abs(van.sway) < FEEL.cargoLimit) return false;
  if (van.crates === 0) {
    van.sway = Math.sign(van.sway) * FEEL.cargoLimit;
    van.swaySpeed = 0;
    return false;
  }
  van.crates--;
  van.sway *= 0.25;
  van.swaySpeed = 0;
  return true;
}
