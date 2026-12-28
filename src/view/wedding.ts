import { type Camera, Color, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Quaternion, SphereGeometry, Vector3 } from 'three';
import type { Run } from '../sim/run';
import { Kit } from './kit';
import { painted } from './street';

const UP = new Vector3(0, 1, 0), GOLD = '#e8a21c', RED = '#b3262e', BULBS = 46;

/** What a wedding brings along: a decorated rickshaw with lights, and drums. The people themselves are part of the crowd. */
export class WeddingView {
  readonly root = new Group();
  private frame = new Group();
  private bulbs: InstancedMesh;
  private drums: InstancedMesh;

  constructor() {
    const flowers = new Mesh(garlands(), painted(0.8));
    flowers.castShadow = true;
    this.bulbs = new InstancedMesh(new SphereGeometry(0.022, 6, 4), new MeshBasicMaterial({ color: '#ffffff' }), BULBS);
    this.bulbs.frustumCulled = false;
    const m = new Matrix4();
    lights().forEach((p, n) => this.bulbs.setMatrixAt(n, m.makeTranslation(...p)));
    this.frame.add(flowers, this.bulbs);
    this.drums = new InstancedMesh(drum(), painted(0.5), 3);
    this.drums.instanceMatrix.setUsage(DynamicDrawUsage);
    this.drums.frustumCulled = false; this.drums.castShadow = true;
    this.root.add(this.frame, this.drums);
  }

  update(run: Run, camera: Camera, time: number, night: number) {
    const w = run.director.wedding, near = !!w && Math.hypot(w.groom.x - camera.position.x, w.groom.z - camera.position.z) < 150;
    this.root.visible = near;
    if (!w || !near) return;
    // After a crash the decoration is gone from the rickshaw.
    this.frame.visible = w.groom.state === 'stand';
    this.frame.position.set(w.groom.x, 0, w.groom.z);
    this.frame.rotation.y = w.groom.heading;
    // The lights run round slowly. They glow at night and are only pretty by day.
    const bright = 0.75 + night * 2.6;
    for (let n = 0; n < BULBS; n++) this.bulbs.setColorAt(n, glow.set(n % 3 ? '#ffd27a' : n % 2 ? '#ff7a5c' : '#8fe0b0').multiplyScalar(bright * (0.55 + 0.45 * Math.sin(time * 3 - n * 0.7))));
    this.bulbs.instanceColor!.needsUpdate = true;
    let n = 0;
    for (const p of run.party) {
      if (p.march!.does !== 'drum' || p.away) continue;
      const down = p.fall === 'fly' || p.fall === 'lie' || p.fall === 'rise', sin = Math.sin(p.heading), cos = Math.cos(p.heading);
      place.compose(at.set(p.x + sin * 0.27, down ? 0.17 : 0.98 + Math.abs(Math.sin(time * 6 + n)) * 0.02, p.z + cos * 0.27), turn.setFromAxisAngle(UP, p.heading), ONE);
      this.drums.setMatrixAt(n++, place);
    }
    this.drums.count = n;
    this.drums.instanceMatrix.needsUpdate = true;
  }
}
const glow = new Color(), at = new Vector3(), turn = new Quaternion(), ONE = new Vector3(1, 1, 1), place = new Matrix4();

type Three = [number, number, number];
/** The arch over the seat of the rickshaw, a little outside its hood. */
const arch = (t: number, x: number, more = 0): Three => { const a = Math.PI * (0.26 + t * 0.78); return [x, 1.3 + Math.sin(a) * (0.77 + more), -0.62 + Math.cos(a) * (0.77 + more)]; };
const sag = (from: Three, to: Three, t: number, deep: number): Three => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t - Math.sin(t * Math.PI) * deep, from[2] + (to[2] - from[2]) * t];

function garlands() {
  const k = new Kit(), flower = (p: Three, n: number, size = 0.034) => k.ball(n % 4 ? GOLD : RED, size, p, [1, 0.85, 1], 0);
  for (const x of [-0.5, 0.5]) for (let n = 0; n <= 26; n++) flower(arch(n / 26, x), n);
  // Swags across the front of the hood and along both sides.
  for (let s = 0; s < 3; s++) for (let n = 0; n <= 9; n++) flower(sag([-0.5 + s / 3, 1.88, -0.12], [-0.5 + (s + 1) / 3, 1.88, -0.12], n / 9, 0.13), n, 0.028);
  for (const x of [-0.47, 0.47]) for (let n = 0; n <= 12; n++) flower(sag([x, 1.02, -0.28], [x, 1.02, -0.96], n / 12, 0.2), n, 0.03);
  // Strings of flowers on the handlebar.
  for (const x of [-0.24, 0.24]) for (let n = 0; n < 7; n++) flower([x, 1.06 - n * 0.055, 0.73 + n * 0.006], n, 0.026);
  return k.build();
}

const lights = (): Three[] => Array.from({ length: BULBS }, (_, n) => n < BULBS - 10 ? arch((n >> 1) / ((BULBS - 11) >> 1), n % 2 ? 0.53 : -0.53, 0.05) : sag([-0.5, 2.06, -0.3], [0.5, 2.06, -0.3], (n - BULBS + 10) / 9, 0.07));

/** A dhol: a wooden barrel with a skin at each end, worn across the belly. */
function drum() {
  const k = new Kit(), side: Three = [0, 0, Math.PI / 2];
  k.can('#7a4524', 0.15, 0.17, 0.24, [0.12, 0, 0], 14, side).can('#7a4524', 0.17, 0.15, 0.24, [-0.12, 0, 0], 14, side);
  for (const s of [-1, 1]) k.can('#efe3c8', 0.142, 0.142, 0.02, [s * 0.245, 0, 0], 14, side).ring(GOLD, 0.152, 0.014, [s * 0.232, 0, 0], [0, Math.PI / 2, 0], 14);
  for (let n = 0; n < 8; n++) { const a = (n / 8) * Math.PI * 2; k.bar('#e9dcc0', [-0.23, Math.sin(a) * 0.155, Math.cos(a) * 0.155], [0.23, Math.sin(a + 0.4) * 0.155, Math.cos(a + 0.4) * 0.155], 0.005, 3); }
  return k.ring(RED, 0.17, 0.02, [0, 0, 0], [0, Math.PI / 2, 0], 16).build();
}
