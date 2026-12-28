import { BoxGeometry, Color, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Quaternion, TorusGeometry, Vector3 } from 'three';
import type { Parts } from '../sim/upgrades';
import { Kit } from './kit';
import { LOOK } from './look';
import { painted } from './street';

const YELLOW = LOOK.vanYellow, RED = LOOK.vanRed, STRAPS = 6;

/** Thicker rubber with deeper treads for each level. The wheel keeps its size, so the van stands as before. */
export function tyre(level: number, radius: number): Mesh {
  const k = new Kit(), r = radius - 0.05, thick = 0.052 + level * 0.009, blocks = 24 + level * 6;
  k.add(new TorusGeometry(r - level * 0.004, thick, 9, 34), '#201e1e', [0, 0, 0], [0, 0, 0], [1, 1, 1 + level * 0.16]);
  for (let n = 0; n < blocks; n++) for (const s of [-1, 1]) { const a = ((n + (s > 0 ? 0.5 : 0)) / blocks) * Math.PI * 2; k.box('#151313', [0.022, 0.034, 0.034 + level * 0.01], [Math.cos(a) * (r + thick - level * 0.004), Math.sin(a) * (r + thick - level * 0.004), s * (0.026 + level * 0.007)], [0, 0, a + s * 0.45]); }
  // A stripe on the side wall tells how good they are: cream, yellow, then red.
  for (const s of [-1, 1]) k.ring(['', '#efe6d2', YELLOW, RED][level], r - 0.004, 0.011, [0, 0, s * (thick * (1 + level * 0.16) - 0.004)], [0, 0, 0], 34);
  const m = new Mesh(k.build(), painted(0.85));
  m.castShadow = true;
  return m;
}

/** Extra battery packs beside the seat, and a bigger motor with cooling fins on the axle. */
function motor(level: number): Group {
  const g = new Group(), paint = new Kit(), iron = new Kit(), size = 0.13 + level * 0.022;
  iron.can('#7d8486', size, size, 0.3, [0.16, 0.44, -0.78], 18, [0, 0, Math.PI / 2]);
  for (let n = 0; n < 5 + level * 2; n++) iron.ring('#4c5154', size + 0.008, 0.007, [0.02 + n * (0.28 / (4 + level * 2)), 0.44, -0.78], [0, Math.PI / 2, 0], 18);
  for (const s of level > 1 ? [-1, 1] : [1]) {
    paint.box(LOOK.vanBody, [0.17, 0.27, 0.42], [s * 0.4, 0.86, 0.3]).box('#0a4f44', [0.19, 0.025, 0.44], [s * 0.4, 1.0, 0.3]).box(YELLOW, [0.176, 0.03, 0.426], [s * 0.4, 0.79, 0.3]);
    // A flash of lightning.
    paint.box(YELLOW, [0.008, 0.075, 0.026], [s * 0.488, 0.91, 0.315], [0.5, 0, 0]).box(YELLOW, [0.008, 0.075, 0.026], [s * 0.488, 0.862, 0.288], [0.5, 0, 0]);
    for (const z of [0.2, 0.4]) iron.can('#c9cccc', 0.014, 0.014, 0.04, [s * 0.4, 1.03, z], 8);
    paint.bar(RED, [s * 0.4, 1.045, 0.2], [s * 0.2, 0.75, 0.0], 0.011, 5).bar('#1d1b1b', [s * 0.4, 1.045, 0.4], [s * 0.26, 0.75, 0.06], 0.011, 5);
    if (level > 2) { iron.bar('#e3e6e6', [s * 0.4, 0.71, 0.5], [s * 0.4, 1.1, 0.53], 0.016, 8).bar('#e3e6e6', [s * 0.4, 0.71, 0.1], [s * 0.4, 1.1, 0.07], 0.016, 8).bar('#e3e6e6', [s * 0.4, 1.1, 0.53], [s * 0.4, 1.1, 0.07], 0.016, 8); paint.box(RED, [0.176, 0.03, 0.426], [s * 0.4, 0.93, 0.3]); }
  }
  for (const [kit, look] of [[paint, painted(0.36)], [iron, painted(0.32, 0.75)]] as const) { const m = new Mesh(kit.build(), look); m.castShadow = true; g.add(m); }
  return g;
}

/** Ropes from rail to rail over the crates. They stretch along when the load swings. */
export class Ropes {
  readonly mesh = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ roughness: 0.8 }), STRAPS * 5);
  private level = 0;

  constructor() { this.mesh.instanceMatrix.setUsage(DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.castShadow = true; }

  fit(level: number) {
    this.level = level;
    for (let n = 0; n < STRAPS * 5; n++) this.mesh.setColorAt(n, new Color(level < 3 ? (level < 2 ? '#c9ae74' : '#d8bf83') : Math.floor(n / 5) % 2 ? YELLOW : RED));
    this.mesh.instanceColor!.needsUpdate = true;
  }

  /** `crates` stand in `cargo`, which stands in the body of the van, like this mesh. */
  update(cargo: Group, crates: readonly Group[]) {
    let n = 0;
    const wide = this.level > 2 ? 0.05 : 0.026;
    cargo.updateMatrix();
    crates.forEach((crate, i) => {
      // The first level only ties the crate on top. The best one has two straps on each.
      if (!crate.visible || !this.level || (this.level === 1 && i !== crates.length - 1 && crates[crates.length - 1].visible)) return;
      crate.updateMatrix();
      place.multiplyMatrices(cargo.matrix, crate.matrix);
      for (const along of this.level > 2 ? [-0.14, 0.14] : [0]) {
        const at = ([[-0.395, 0.02], [-0.395, 0.395], [0.395, 0.395], [0.395, 0.02]] as const).map(([x, y], c) => corners[c].set(x, y, along).applyMatrix4(place));
        const points = [ends[0].set(-0.67, 0.9, at[0].z), ...at, ends[1].set(0.67, 0.9, at[3].z)];
        for (let p = 0; p < 5; p++) {
          const from = points[p], way = step.subVectors(points[p + 1], from), long = way.length() || 0.001;
          this.mesh.setMatrixAt(n++, piece.compose(middle.copy(from).addScaledVector(way, 0.5), turn.setFromUnitVectors(X, way.divideScalar(long)), size.set(long + 0.012, 0.014, wide)));
        }
      }
    });
    this.mesh.count = n; this.mesh.visible = n > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
const X = new Vector3(1, 0, 0), corners = [0, 1, 2, 3].map(() => new Vector3()), ends = [new Vector3(), new Vector3()], step = new Vector3(), middle = new Vector3(), size = new Vector3(), turn = new Quaternion(), place = new Matrix4(), piece = new Matrix4();

/** Puts the bought parts on the van, and takes the old ones off. */
export class VanParts {
  readonly ropes = new Ropes();
  private fitted: Parts | null = null;
  private motor: Group | null = null;
  private tyres: Mesh[] = [];

  /** `plain` is the rubber the van came with. */
  constructor(private body: Group, private wheels: readonly { wheel: Group; plain: Mesh }[], private radius: number) { body.add(this.ropes.mesh); }

  fit(parts: Parts) {
    const before = this.fitted;
    this.fitted = { ...parts };
    if (before?.ropes !== parts.ropes) this.ropes.fit(parts.ropes);
    if (before?.motor !== parts.motor) {
      if (this.motor) { this.body.remove(this.motor); this.motor.traverse(o => { if (o instanceof Mesh) o.geometry.dispose(); }); }
      this.motor = parts.motor ? motor(parts.motor) : null;
      if (this.motor) this.body.add(this.motor);
    }
    if (before?.tyres !== parts.tyres) {
      for (const t of this.tyres) { t.removeFromParent(); t.geometry.dispose(); }
      this.tyres = parts.tyres ? this.wheels.map(({ wheel }) => { const t = tyre(parts.tyres, this.radius); wheel.add(t); return t; }) : [];
      for (const { plain } of this.wheels) plain.visible = !parts.tyres;
    }
  }
}
