import type { PropKind, PropSpot } from './city';
import type { Van } from './van';

export interface Prop { kind: PropKind; x: number; y: number; z: number; vx: number; vy: number; vz: number; spin: number; tilt: number; turn: number; awake: boolean }

export const newProp = (p: PropSpot): Prop => ({ kind: p.kind, x: p.x, y: 0, z: p.z, vx: 0, vy: 0, vz: 0, spin: 0, tilt: 0, turn: (p.x * 7 + p.z * 3) % 6, awake: false });

/** Too small to feel through the wheels. */
const CRUMBS = new Set<PropKind>(['fuchka', 'plate', 'thonga']);

/** Loose things on the street. Only the ones that were hit cost any work. Returns how many the van hit. */
export function stepProps(props: Prop[], van: Van, dt: number): number {
  const fx = Math.sin(van.heading), fz = Math.cos(van.heading);
  const speed = Math.hypot(van.vx, van.vz);
  let hits = 0;
  for (const p of props) {
    const dx = p.x - van.x, dz = p.z - van.z;
    if (speed > 0.5 && p.y < 1.2 && !CRUMBS.has(p.kind) && dx * dx + dz * dz < 5) {
      const ahead = dx * fx + dz * fz, side = dx * fz - dz * fx;
      if (Math.abs(ahead) < 1.75 && Math.abs(side) < 0.95 && (dx * van.vx + dz * van.vz > 0 || !p.awake)) {
        const out = side < 0 ? -1 : 1;
        p.vx = van.vx * 1.15 + fz * out * speed * 0.3;
        p.vz = van.vz * 1.15 - fx * out * speed * 0.3;
        p.vy = 1.5 + speed * 0.32;
        p.spin = out * (3 + speed * 0.8);
        p.awake = true;
        hits++;
        van.vx *= 0.985;
        van.vz *= 0.985;
      }
    }
    if (!p.awake) continue;
    p.vy -= 14 * dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    p.tilt += p.spin * dt; p.turn += p.spin * 0.6 * dt;
    if (p.y <= 0) {
      p.y = 0;
      p.vy = p.vy < -2 ? -p.vy * 0.35 : 0;
      p.vx *= 0.72; p.vz *= 0.72; p.spin *= 0.6;
      if (p.vy === 0 && Math.hypot(p.vx, p.vz) < 0.25) p.awake = false;
    }
  }
  return hits;
}
