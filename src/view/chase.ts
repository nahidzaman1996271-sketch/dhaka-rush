import type { PerspectiveCamera } from 'three';
import type { BoxGrid } from '../sim/grid';
import { clamp, lerp, wrapAngle } from '../sim/math';
import { FEEL, type Van } from '../sim/van';

/** Camera behind the van. It swings wide in turns, pulls back at speed and never sits inside a building. */
export class ChaseCamera {
  private angle: number;
  private trauma = 0;
  calm = false;
  private room = 1;
  private low = 0;

  constructor(private camera: PerspectiveCamera, heading: number) { this.angle = heading; }

  /** Adds up over several hits and always dies away. The shake is its square, so small knocks stay small. */
  bump(trauma: number) { this.trauma = Math.min(1, this.trauma + trauma); }

  update(van: Van, x: number, z: number, heading: number, solids: BoxGrid, time: number, dt: number) {
    const fast = clamp(Math.abs(van.forward) / FEEL.topSpeed, 0, 1);
    this.angle += wrapAngle(heading - this.angle) * (1 - Math.exp(-dt * 5.2));
    const back = lerp(5.6, 7, fast), up = lerp(3.2, 2.9, fast);
    const fx = Math.sin(this.angle), fz = Math.cos(this.angle);
    const free = solids.clearPath(x, z, x - fx * back, z - fz * back, 0.35);
    this.room = free < this.room ? free : lerp(this.room, free, 1 - Math.exp(-dt * 3));
    // Beside a shop the camera ducks, so it looks under the awning and not through it.
    let beside = false;
    for (const b of solids.near(x - fx * back, z - fz * back, 2.4)) beside ||= b.maxX - b.minX > 1 && Math.hypot(x - fx * back - clamp(x - fx * back, b.minX, b.maxX), z - fz * back - clamp(z - fz * back, b.minZ, b.maxZ)) < 2.4;
    this.low += ((beside ? 1 : 0) - this.low) * (1 - Math.exp(-dt * 6));
    const reach = Math.max(0.28, this.room) * back;
    this.trauma = Math.max(0, this.trauma - dt * 1.35);
    const shake = this.calm ? 0 : this.trauma ** 2 * 0.7;
    const wave = (seed: number) => (0.6 * Math.sin(time * 33 + seed) + 0.4 * Math.sin(time * 69 + seed * 2)) * shake;
    const sx = wave(1) * 0.4, sy = wave(4) * 0.3;
    this.camera.position.set(x - fx * reach + sx, lerp(up + (1 - this.room) * 1.6, 2, this.low) + sy, z - fz * reach);
    this.camera.lookAt(x + Math.sin(heading) * 3.2, 1.35, z + Math.cos(heading) * 3.2);
    this.camera.rotateZ((this.calm ? 0 : van.lean * 0.12) + wave(9) * 0.06);
    const fov = lerp(60, this.calm ? 64 : 78, fast * fast);
    if (Math.abs(this.camera.fov - fov) > 0.05) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
  }
}
