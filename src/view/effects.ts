import { AdditiveBlending, type Camera, Color, CylinderGeometry, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, FrontSide, Group, InstancedMesh, Mesh, MeshBasicMaterial, type MeshStandardMaterial, Object3D, PlaneGeometry, RingGeometry, type Quaternion } from 'three';
import { spillShapes } from './stalls';
import { painted, propShapes } from './street';
import { LOOK } from './look';
import type { Actor } from './people/crowd';
import { soft } from './textures';
import { groundAt, type PropKind, type Stop } from '../sim/city';
import type { Prop } from '../sim/props';
import { STOP_RADIUS } from '../sim/run';

const o = new Object3D();

/** Loose street things, one instanced mesh per kind. */
export class PropsView {
  readonly root = new Group();
  private meshes: Record<PropKind, InstancedMesh>;

  constructor(private props: readonly Prop[]) {
    const shapes = { ...propShapes(), ...spillShapes() };
    const make = (kind: PropKind) => {
      const m = new InstancedMesh(shapes[kind], painted(kind === 'stool' ? 0.42 : 0.78), props.filter(p => p.kind === kind).length + 160);
      (m.material as MeshStandardMaterial).side = kind === 'umbrella' || kind === 'thonga' ? DoubleSide : FrontSide;
      m.instanceMatrix.setUsage(DynamicDrawUsage);
      m.castShadow = true;
      m.frustumCulled = false;
      this.root.add(m);
      return m;
    };
    this.meshes = Object.fromEntries((Object.keys(shapes) as PropKind[]).map(k => [k, make(k)])) as unknown as Record<PropKind, InstancedMesh>;
  }

  update(camera: Camera) {
    const count = Object.fromEntries(Object.keys(this.meshes).map(k => [k, 0])) as Record<PropKind, number>;
    for (const p of this.props) {
      if (Math.hypot(p.x - camera.position.x, p.z - camera.position.z) > 75) continue;
      const mesh = this.meshes[p.kind];
      if (count[p.kind] >= mesh.instanceMatrix.count) continue;
      o.position.set(p.x, p.y + groundAt(p.x, p.z) + Math.abs(Math.sin(p.tilt)) * 0.2, p.z);
      o.rotation.set(p.tilt, p.turn, 0);
      o.updateMatrix();
      mesh.setMatrixAt(count[p.kind]++, o.matrix);
    }
    for (const kind of Object.keys(count) as PropKind[]) {
      this.meshes[kind].count = count[kind];
      this.meshes[kind].visible = count[kind] > 0;
      this.meshes[kind].instanceMatrix.needsUpdate = true;
    }
  }
}

interface Puff { x: number; y: number; z: number; vx: number; vz: number; age: number; life: number; size: number }

const MANY = 160, SPRAY = new Color('#c3ccd0');

/** Soft dust from sliding wheels, crashes and dry road. */
export class Dust {
  readonly mesh = new InstancedMesh(new PlaneGeometry(2.6, 2.6), new MeshBasicMaterial({ map: soft(), color: '#cdb592', transparent: true, opacity: 0.34, depthWrite: false }), MANY);
  private puffs: Puff[] = [];

  constructor() { this.mesh.frustumCulled = false; this.mesh.count = 0; }

  /** Dims the dust when it gets dark. On a wet road it is spray and not dust. */
  setNight(night: number, wet = 0) { this.mesh.material.color.set('#cdb592').lerp(SPRAY, wet).multiplyScalar(1 - night * 0.88); this.mesh.material.opacity = 0.34 - 0.17 * wet; }

  puff(x: number, z: number, size = 0.3) {
    if (this.puffs.length >= MANY) this.puffs.shift();
    this.puffs.push({ x, y: 0.15, z, vx: (Math.random() - 0.5) * 1.4, vz: (Math.random() - 0.5) * 1.4, age: 0, life: 0.45 + Math.random() * 0.4, size });
  }

  /** The cards always turn to face the camera. */
  update(dt: number, facing: Quaternion) {
    this.puffs = this.puffs.filter(p => (p.age += dt) < p.life);
    this.puffs.forEach((p, n) => {
      p.x += p.vx * dt; p.z += p.vz * dt; p.y += dt * 0.8;
      const t = p.age / p.life;
      o.position.set(p.x, p.y, p.z);
      o.quaternion.copy(facing);
      o.scale.setScalar(p.size * (0.4 + t * 1.6) * (1 - t * t));
      o.updateMatrix();
      this.mesh.setMatrixAt(n, o.matrix);
    });
    o.scale.setScalar(1);
    o.rotation.set(0, 0, 0);
    this.mesh.count = this.puffs.length;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** The customer waiting at the next stop, the ring to park in and a soft beam you can see from far away. */
export class StopView {
  readonly root = new Group();
  /** The customer who waits here, and the last one, who is happy for a moment. */
  readonly customers: Actor[] = [];
  private ring: Mesh;
  private beam: Mesh;
  /** The one who got the last crates and has the next load. */
  talker: Actor | null = null;

  constructor() {
    const glow = (opacity: number) => new MeshBasicMaterial({ color: LOOK.vanYellow, transparent: true, opacity, side: DoubleSide, forceSinglePass: true, depthWrite: false, blending: AdditiveBlending });
    this.ring = new Mesh(new RingGeometry(STOP_RADIUS - 0.45, STOP_RADIUS, 48).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: LOOK.vanYellow, transparent: true, opacity: 0.95, depthWrite: false }));
    this.ring.position.y = 0.03;
    this.beam = new Mesh(new CylinderGeometry(STOP_RADIUS, STOP_RADIUS, 14, 40, 1, true), glow(0.1));
    (this.beam.material as MeshBasicMaterial).vertexColors = true;
    this.beam.position.y = 7;
    // Fades out towards the top, so it reads as light and not as a wall.
    const { position } = this.beam.geometry.attributes, shade: number[] = [];
    for (let n = 0; n < position.count; n++) { const v = position.getY(n) > 0 ? 0 : 1; shade.push(v, v, v); }
    this.beam.geometry.setAttribute('color', new Float32BufferAttribute(shade, 3));
    this.root.add(this.ring, this.beam);
  }

  /** `served` is true when the last customer got their crates. `person` is which body the new one has. */
  move(stop: Stop, person: number, served = false) {
    this.root.position.set(stop.x, 0, stop.z);
    const last = this.customers.pop();
    this.customers.length = 0;
    this.talker = last && served ? { ...last, clip: 'cheer' } : null;
    if (this.talker) this.customers.push(this.talker);
    this.customers.push({ look: (person + 0.5) / 104 + (person * 5 % 13) / 13, clip: 'wave', x: stop.curb.x, z: stop.curb.z, heading: Math.atan2(stop.x - stop.curb.x, stop.z - stop.curb.z) });
  }

  update(time: number) {
    this.ring.scale.setScalar(1 + Math.sin(time * 4) * 0.03);
    (this.beam.material as MeshBasicMaterial).opacity = 0.2 + Math.sin(time * 3) * 0.04;
  }
}
