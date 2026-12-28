import { AdditiveBlending, CylinderGeometry, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, Group, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, RingGeometry, type Quaternion } from 'three';
import { propShapes } from './cityView';
import { LOOK } from './look';
import { Figure } from './figure';
import { looks } from './peopleView';
import { soft } from './textures';
import type { PropKind, Stop } from '../sim/city';
import type { Prop } from '../sim/props';
import { STOP_RADIUS } from '../sim/run';

const o = new Object3D();

/** Loose street things, one instanced mesh per kind. */
export class PropsView {
  readonly root = new Group();
  private meshes: Record<PropKind, InstancedMesh>;

  constructor(private props: readonly Prop[]) {
    const shapes = propShapes();
    const make = (kind: PropKind) => {
      const m = new InstancedMesh(shapes[kind].geometry, new MeshStandardMaterial({ color: shapes[kind].color, roughness: 0.85 }), props.filter(p => p.kind === kind).length + 120);
      m.instanceMatrix.setUsage(DynamicDrawUsage);
      m.castShadow = true;
      m.frustumCulled = false;
      this.root.add(m);
      return m;
    };
    this.meshes = { crate: make('crate'), basket: make('basket'), cone: make('cone'), stool: make('stool') };
  }

  update() {
    const count: Record<PropKind, number> = { crate: 0, basket: 0, cone: 0, stool: 0 };
    for (const p of this.props) {
      const mesh = this.meshes[p.kind];
      if (count[p.kind] >= mesh.instanceMatrix.count) continue;
      o.position.set(p.x, p.y + 0.13 + Math.abs(Math.sin(p.tilt)) * 0.2, p.z);
      o.rotation.set(p.tilt, p.turn, 0);
      o.updateMatrix();
      mesh.setMatrixAt(count[p.kind]++, o.matrix);
    }
    for (const kind of Object.keys(count) as PropKind[]) {
      this.meshes[kind].count = count[kind];
      this.meshes[kind].instanceMatrix.needsUpdate = true;
    }
  }
}

interface Puff { x: number; y: number; z: number; vx: number; vz: number; age: number; life: number; size: number }

const MANY = 160;

/** Soft dust from sliding wheels, crashes and dry road. */
export class Dust {
  readonly mesh = new InstancedMesh(new PlaneGeometry(2.6, 2.6), new MeshBasicMaterial({ map: soft(), color: '#cdb592', transparent: true, opacity: 0.34, depthWrite: false }), MANY);
  private puffs: Puff[] = [];

  constructor() { this.mesh.frustumCulled = false; this.mesh.count = 0; }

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
  private people: Figure[];
  private ring: Mesh;
  private beam: Mesh;
  private person = 0;

  constructor() {
    const glow = (opacity: number) => new MeshBasicMaterial({ color: LOOK.vanYellow, transparent: true, opacity, side: DoubleSide, depthWrite: false, blending: AdditiveBlending });
    this.ring = new Mesh(new RingGeometry(STOP_RADIUS - 0.45, STOP_RADIUS, 48).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: LOOK.vanYellow, transparent: true, opacity: 0.95, depthWrite: false }));
    this.ring.position.y = 0.03;
    this.beam = new Mesh(new CylinderGeometry(STOP_RADIUS, STOP_RADIUS, 14, 40, 1, true), glow(0.1));
    (this.beam.material as MeshBasicMaterial).vertexColors = true;
    this.beam.position.y = 7;
    // Fades out towards the top, so it reads as light and not as a wall.
    const { position } = this.beam.geometry.attributes, shade: number[] = [];
    for (let n = 0; n < position.count; n++) { const v = position.getY(n) > 0 ? 0 : 1; shade.push(v, v, v); }
    this.beam.geometry.setAttribute('color', new Float32BufferAttribute(shade, 3));
    this.people = [0.18, 0.13, 0.02, 0.06].map(look => { const { kind, colors } = looks(look); return new Figure(kind, colors); });
    this.root.add(this.ring, this.beam, ...this.people.map(p => p.root));
  }

  move(stop: Stop) {
    this.root.position.set(stop.x, 0, stop.z);
    this.person = (this.person + 1) % this.people.length;
    this.people.forEach((p, n) => {
      p.root.visible = n === this.person;
      p.root.position.set(stop.curb.x - stop.x, 0.13, stop.curb.z - stop.z);
      p.root.rotation.y = Math.atan2(stop.x - stop.curb.x, stop.z - stop.curb.z);
    });
  }

  update(time: number) {
    const who = this.people[this.person], { armL, foreL, armR, foreR, head } = who.bones;
    who.walk(time * 1.5, 0.12);
    armL.rotation.set(0, 0, 2.45); foreL.rotation.set(0, 0, 0.35 + Math.sin(time * 9) * 0.45);
    armR.rotation.set(0.1, 0, -0.35); foreR.rotation.set(-0.5, 0, 0.9);
    head.rotation.z = Math.sin(time * 4) * 0.06;
    who.root.position.y = 0.145 + Math.max(0, Math.sin(time * 5)) * 0.05;
    this.ring.scale.setScalar(1 + Math.sin(time * 4) * 0.03);
    (this.beam.material as MeshBasicMaterial).opacity = 0.2 + Math.sin(time * 3) * 0.04;
  }
}
