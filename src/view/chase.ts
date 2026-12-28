import { type PerspectiveCamera, Quaternion, Vector3 } from 'three';
import type { BoxGrid } from '../sim/grid';
import { clamp, lerp, wrapAngle, type Vec } from '../sim/math';
import { clearOfBuses } from '../sim/sight';
import type { Vehicle } from '../sim/traffic';
import { FEEL, type Van } from '../sim/van';

/** Over the roof of a bus, luggage included, and near enough to still see the van in front of it. */
const ROOF = { up: 5, back: 2.9 };

/** Camera behind the van. It swings wide in turns, pulls back at speed and never sits inside a building. */
export class ChaseCamera {
  /** Swings slowly round the parked van, and keeps it clear of the menu. */
  show(van: Van, time: number) {
    const { camera } = this, wide = camera.aspect > 1.3, a = van.heading - 2.0 + Math.sin(time * 0.22) * 0.95, far = wide ? 4.7 : 8.4;
    camera.position.set(van.x + Math.sin(a) * far, 1.95, van.z + Math.cos(a) * far);
    camera.up.set(0, 1, 0);
    camera.fov = 45;
    camera.updateProjectionMatrix();
    camera.lookAt(van.x, 0.85, van.z);
    if (wide) camera.rotateY(Math.atan(0.34 * Math.tan(0.3927) * camera.aspect)); else camera.rotateX(-0.25);
  }

  private angle: number;
  private trauma = 0;
  calm = false;
  private room = 1;
  private low = 0;
  /** Like `room`, but for a bus behind the van. */
  private tight = 1;
  /** How far the camera has moved from the van to the person who is talking, 0 to 1, and where that is. */
  private close = 0;
  private seat = new Vector3();
  private face = new Vector3();
  private turn = new Quaternion();

  constructor(private camera: PerspectiveCamera, heading: number) { this.angle = heading; }

  /** Adds up over several hits and always dies away. The shake is its square, so small knocks stay small. */
  bump(trauma: number) { this.trauma = Math.min(1, this.trauma + trauma); }

  /** Finds a free place on the road from where both the customer and the van are in the picture. */
  meet(who: Vec, van: Van, solids: BoxGrid) {
    const to = Math.atan2(van.x - who.x, van.z - who.z), spot = (side: number) => ({ x: who.x + Math.sin(to + side) * 3.3, z: who.z + Math.cos(to + side) * 3.3 });
    const room = (side: number) => { const s = spot(side); return solids.clearPath(who.x, who.z, s.x, s.z, 0.3) - (Math.hypot(s.x - van.x, s.z - van.z) < 2.6 ? 0.5 : 0); };
    const s = spot([0.75, -0.75, 1.15, -1.15].reduce((a, b) => (room(b) > room(a) + 0.01 ? b : a)));
    this.seat.set(s.x, 1.7, s.z);
    this.face.set(who.x, 1.3, who.z);
    return s;
  }

  update(van: Van, x: number, z: number, heading: number, solids: BoxGrid, time: number, dt: number, vehicles: readonly Vehicle[], talking = false) {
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
    // A bus close behind pushes the camera forward, and in the end up over its roof.
    const gap = clearOfBuses({ x, z }, { x: x - fx * back, z: z - fz * back }, vehicles, 0.6);
    this.tight += (gap - this.tight) * (1 - Math.exp(-dt * (gap < this.tight ? 14 : 2.5)));
    const lift = clamp((0.75 - this.tight) / 0.25, 0, 1);
    const reach = Math.min(Math.max(this.tight * back, lift * ROOF.back), Math.max(0.28, this.room) * back);
    this.trauma = Math.max(0, this.trauma - dt * 1.35);
    const shake = this.calm ? 0 : this.trauma ** 2 * 0.7;
    const wave = (seed: number) => (0.6 * Math.sin(time * 33 + seed) + 0.4 * Math.sin(time * 69 + seed * 2)) * shake;
    const sx = wave(1) * 0.4, sy = wave(4) * 0.3;
    this.camera.position.set(x - fx * reach + sx, lerp(lerp(up + (1 - this.room) * 1.6, 2, this.low), ROOF.up, lift) + sy, z - fz * reach);
    const look = lerp(3.2, 1.8, lift);
    this.camera.lookAt(x + Math.sin(heading) * look, 1.35, z + Math.cos(heading) * look);
    this.camera.rotateZ((this.calm ? 0 : van.lean * 0.12) + wave(9) * 0.06);
    this.close = clamp(this.close + (talking ? dt : -dt) / 0.55, 0, 1);
    const near = this.close * this.close * (3 - 2 * this.close);
    if (near > 0) {
      this.turn.copy(this.camera.quaternion);
      this.camera.position.lerp(this.seat, near);
      const at = this.camera.position.clone();
      this.camera.position.copy(this.seat); this.camera.lookAt(this.face);
      // On a wide screen the words are on the right, so the customer goes to the left. On a phone they go above the words.
      const { aspect } = this.camera;
      if (aspect > 1.3) this.camera.rotateY(-Math.atan(0.42 * Math.tan(0.4) * aspect)); else this.camera.rotateX(-0.2);
      this.camera.quaternion.slerpQuaternions(this.turn, this.camera.quaternion.clone(), near);
      this.camera.position.copy(at);
    }
    const fov = lerp(lerp(60, this.calm ? 64 : 78, fast * fast), 46, near);
    if (Math.abs(this.camera.fov - fov) > 0.05) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
  }
}
