import { Bone, BufferGeometry, Color, ConeGeometry, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, Group, Matrix4, Mesh, MeshStandardMaterial, Quaternion, Skeleton, SkinnedMesh, TorusGeometry, Vector3 } from 'three';
import { clothes } from './people/cloth';
import { cast, type Model, type Pose } from './people/model';
import { bend } from './people/poses';
import { bumps } from './surfaces';
import { fabric, straw } from './textures';

const ROWS = 9;

const WHO = 'Wood_Male_01';
const X = new Vector3(1, 0, 0), RAD = Math.PI / 180;

/** The van driver: bamboo hat, lungi, and a gamcha that flies out behind as the van speeds up. */
export class Driver {
  readonly root = new Group();
  private model: Model;
  private bones: Bone[];
  private stand: Pose;
  private scarf: Mesh;
  private wind = 0;

  constructor() {
    const model = (this.model = cast.find(m => m.name === WHO)!), { joints } = model;
    this.stand = model.move('idle', 0);
    this.stand.hips.set(0, 0, 0);
    this.bones = joints.names.map((name, i) => { const b = new Bone(); b.name = name; b.position.copy(joints.rest[i].position); return b; });
    joints.parents.forEach((p, i) => (p < 0 ? this.root : this.bones[p]).add(this.bones[i]));
    this.bones[0].position.set(0, 0, 0);
    const skin = new SkinnedMesh(model.near, clothes(model.picture, { crowd: false, top: new Color('#f3ead8'), low: new Color('#6f97cc') }));
    skin.bind(new Skeleton(this.bones, joints.inverse), new Matrix4());
    skin.castShadow = skin.receiveShadow = true;
    skin.frustumCulled = false;
    this.root.add(skin);
    // Things he wears hang on a joint, but are placed as if he stood upright, measured from his hips.
    const turns: Quaternion[] = [], places: Vector3[] = [];
    joints.place(this.stand, turns, places);
    const hang = (name: string) => { const n = joints.index[name], g = new Group(); g.quaternion.copy(turns[n]).invert(); g.position.copy(places[n]).negate().applyQuaternion(g.quaternion); this.bones[n].add(g); return g; };
    const head = hang('Head'), chest = hang('Spine2');

    const weave = straw(), hatLook = new MeshStandardMaterial({ map: weave, normalMap: bumps(weave.image, 2.2), color: '#d9b36c', roughness: 0.82, side: DoubleSide });
    const hat = new Mesh(new ConeGeometry(0.29, 0.17, 28, 5, true), hatLook), p = hat.geometry.attributes.position;
    // A real mathal has a round crown and a brim that turns down.
    for (let n = 0; n < p.count; n++) {
      const r = Math.min(1, Math.hypot(p.getX(n), p.getZ(n)) / 0.29);
      p.setY(n, 0.17 * (1 - r) ** 0.62 * 0.95 - 0.085 + (r < 0.4 ? 0.03 * (1 - r / 0.4) : 0) - Math.max(0, r - 0.8) * 0.08);
    }
    hat.geometry.computeVertexNormals();
    hat.position.set(0, 0.9, 0.0);
    hat.rotation.x = -0.1;
    const rim = new Mesh(new TorusGeometry(0.288, 0.008, 6, 32).rotateX(Math.PI / 2), new MeshStandardMaterial({ color: '#8d6a35', roughness: 0.8 }));
    rim.position.y = -0.098;
    hat.add(rim);
    hat.castShadow = true;
    head.add(hat);

    const map = fabric('gamcha'), cloth = new MeshStandardMaterial({ map, normalMap: bumps(map.image, 1.2), roughness: 0.88, side: DoubleSide });
    const collar = new Mesh(new TorusGeometry(0.104, 0.03, 8, 24).scale(1.08, 1, 0.85), cloth);
    collar.position.set(0, 0.485, 0.005);
    collar.rotation.x = Math.PI / 2 + 0.5;
    collar.castShadow = true;
    chest.add(collar);
    chest.position.addScaledVector(new Vector3(0, 0.105, 0.0).applyQuaternion(chest.quaternion), 1);
    this.scarf = new Mesh(tails(), cloth);
    this.scarf.castShadow = true;
    this.scarf.frustumCulled = false;
    chest.add(this.scarf);
  }

  /** Hands stay on the bars, the head looks into the turn and the scarf lifts with speed. */
  ride(steer: number, lean: number, fast: number, grips: [Vector3, Vector3], time: number, dt: number) {
    const { joints } = this.model, back = 10 + fast * 7, side = -lean * 40, breath = Math.sin(time * 1.7) * 0.8;
    const pose = bend(joints, this.stand, {
      Pelvis: [-6], Spine: [back * 0.5, side * 0.4], Spine1: [back, side * 0.8], Spine2: [back + 3 + breath, side], Neck: [back * 0.8, side * 0.6, steer * 22], Head: [back * 0.35 - 2, side * 0.3, steer * 50],
      L_Thigh: [-84, 9], R_Thigh: [-84, -9], L_Calf: [-14, 4], R_Calf: [-10, -4], L_Foot: [-2, 0, 6], R_Foot: [-2, 0, -6],
    });
    this.bones.forEach((b, i) => b.quaternion.copy(pose.turns[i]));
    this.root.updateWorldMatrix(true, true);
    grips.forEach((g, n) => this.reach(n ? 'R' : 'L', g));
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

  /** Bends the shoulder and elbow so the hand is on the bar, then closes the fingers. Joints point along their own x. */
  private reach(side: 'L' | 'R', grip: Vector3) {
    const at = (n: string) => this.bones[this.model.joints.index[`${side}_${n}`]], upper = at('UpperArm'), fore = at('Forearm'), hand = at('Hand');
    const from = upper.getWorldPosition(new Vector3()), a = fore.position.length(), b = hand.position.length();
    const wrist = grip.clone().add(new Vector3(0, 0.035, 0)).add(from.clone().sub(grip).setY(0).normalize().multiplyScalar(0.075));
    const to = wrist.clone().sub(from), far = Math.min(to.length(), a + b - 0.004), across = new Vector3().setFromMatrixColumn(this.root.matrixWorld, 0).multiplyScalar(side === 'L' ? 1 : -1);
    to.normalize();
    const down = across.multiplyScalar(0.55).add(new Vector3(0, -1, 0)), out = down.addScaledVector(to, -down.dot(to)).normalize(), open = Math.acos(Math.max(-1, Math.min(1, (a * a + far * far - b * b) / (2 * a * far))));
    const elbow = to.clone().multiplyScalar(Math.cos(open)).addScaledVector(out, Math.sin(open));
    this.aim(upper, elbow);
    this.aim(fore, from.clone().addScaledVector(to, far).sub(from.clone().addScaledVector(elbow, a)).normalize());
    this.aim(hand, grip.clone().sub(hand.getWorldPosition(new Vector3())).normalize());
    for (let f = 1; f <= 4; f++) [58, 62, 34].forEach((angle, n) => at(`Finger${f}${n || ''}`).rotateZ(angle * RAD));
  }

  /** Turns a joint the shortest way so it points at something. */
  private aim(bone: Bone, way: Vector3) {
    const world = bone.getWorldQuaternion(new Quaternion()), turn = new Quaternion().setFromUnitVectors(X.clone().applyQuaternion(world), way);
    bone.quaternion.copy(bone.parent!.getWorldQuaternion(new Quaternion()).invert().multiply(turn).multiply(world));
    bone.updateWorldMatrix(false, true);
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
