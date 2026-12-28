import { BufferGeometry, ConeGeometry, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, Mesh, MeshStandardMaterial, TorusGeometry, Vector3 } from 'three';
import { Figure } from './figure';
import { LOOK } from './look';
import { bumps } from './surfaces';
import { fabric, straw } from './textures';

const ROWS = 9;

/** The van driver: bamboo hat, checked lungi, and a gamcha that flies out behind as the van speeds up. */
export class Driver extends Figure {
  private scarf: Mesh;
  private wind = 0;

  constructor() {
    super('lungi', { skin: LOOK.skin, top: '#e9e2d2', cloth: '#4c79a6', hair: '#2a211e' }, true);
    const { bones } = this;
    bones.hips.position.y = 0;
    bones.spine.rotation.x = 0.2;
    bones.thighL.rotation.set(-1.42, 0, 0.13); bones.thighR.rotation.set(-1.42, 0, -0.13);
    bones.shinL.rotation.x = bones.shinR.rotation.x = 1.3;

    const weave = straw(), hatLook = new MeshStandardMaterial({ map: weave, normalMap: bumps(weave.image, 2.2), color: '#d9b36c', roughness: 0.82, side: DoubleSide });
    const hat = new Mesh(new ConeGeometry(0.29, 0.17, 28, 5, true), hatLook), p = hat.geometry.attributes.position;
    // A real mathal has a round crown and a brim that turns down.
    for (let n = 0; n < p.count; n++) {
      const r = Math.min(1, Math.hypot(p.getX(n), p.getZ(n)) / 0.29);
      p.setY(n, 0.17 * (1 - r) ** 0.62 * 0.95 - 0.085 + (r < 0.4 ? 0.03 * (1 - r / 0.4) : 0) - Math.max(0, r - 0.8) * 0.08);
    }
    hat.geometry.computeVertexNormals();
    hat.position.set(0, 0.275, -0.005);
    hat.rotation.x = -0.1;
    const rim = new Mesh(new TorusGeometry(0.288, 0.008, 6, 32).rotateX(Math.PI / 2), new MeshStandardMaterial({ color: '#8d6a35', roughness: 0.8 }));
    rim.position.y = -0.098;
    hat.add(rim);
    hat.castShadow = true;
    bones.head.add(hat);

    const map = fabric('gamcha'), cloth = new MeshStandardMaterial({ map, normalMap: bumps(map.image, 1.2), roughness: 0.88, side: DoubleSide });
    const collar = new Mesh(new TorusGeometry(0.088, 0.036, 8, 20).scale(1.12, 1, 0.8), cloth);
    collar.position.set(0, 0.485, 0.005);
    collar.rotation.x = Math.PI / 2 - 0.22;
    collar.castShadow = true;
    bones.spine.add(collar);
    this.scarf = new Mesh(tails(), cloth);
    this.scarf.castShadow = true;
    this.scarf.frustumCulled = false;
    bones.spine.add(this.scarf);
  }

  /** Hands stay on the bars, the head looks into the turn and the scarf lifts with speed. */
  ride(steer: number, lean: number, fast: number, grips: [Vector3, Vector3], time: number, dt: number) {
    const { bones } = this;
    bones.spine.rotation.z = lean * 0.7;
    bones.spine.rotation.x = 0.2 + fast * 0.1;
    bones.head.rotation.set(-0.16 - fast * 0.08, steer * 0.9, -lean * 0.5);
    this.root.updateMatrixWorld(true);
    grips.forEach((g, n) => this.reach(n ? -1 : 1, bones.spine.worldToLocal(g.clone())));
    this.wind += (fast - this.wind) * (1 - Math.exp(-dt * 3));
    const p = this.scarf.geometry.attributes.position;
    for (let strip = 0, n = 0; strip < 2; strip++) for (let row = 0; row < ROWS; row++) {
      const t = row / (ROWS - 1), long = 0.42 - strip * 0.08, lift = this.wind * 1.25, side = strip ? -1 : 1;
      const flap = Math.sin(time * (7 + this.wind * 9) - t * 5 + strip * 2) * t * (0.015 + this.wind * 0.07);
      const y = 0.47 - long * t * Math.cos(lift * Math.min(1, t * 1.6)), z = -0.105 - long * t * Math.sin(lift * Math.min(1, t * 1.6)) - 0.02 * t + flap;
      for (const edge of [-1, 1]) p.setXYZ(n++, side * (0.05 + t * 0.02) + edge * 0.05 + flap * 0.5, y, z);
    }
    p.needsUpdate = true;
    this.scarf.geometry.computeVertexNormals();
  }
}

function tails() {
  const g = new BufferGeometry(), uv: number[] = [], index: number[] = [];
  for (let strip = 0; strip < 2; strip++) for (let row = 0; row < ROWS; row++) {
    uv.push(0, (row / (ROWS - 1)) * 3, 0.8, (row / (ROWS - 1)) * 3);
    const a = (strip * ROWS + row) * 2;
    if (row < ROWS - 1) index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const position = new Float32BufferAttribute(new Float32Array(ROWS * 12), 3);
  position.setUsage(DynamicDrawUsage);
  g.setAttribute('position', position);
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}
