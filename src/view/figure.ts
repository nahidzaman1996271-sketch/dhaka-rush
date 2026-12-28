import { BoxGeometry, type BufferGeometry, CapsuleGeometry, Color, ConeGeometry, DoubleSide, Float32BufferAttribute, LatheGeometry, Matrix4, Mesh, MeshStandardMaterial, Object3D, Quaternion, SphereGeometry, TorusGeometry, Vector2, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bumps } from './surfaces';
import { fabric } from './textures';

/** Bones of one body. Every limb hangs down its own -y, and the body looks along +z. */
export const BONES = ['hips', 'skirt', 'spine', 'head', 'armL', 'armR', 'foreL', 'foreR', 'thighL', 'thighR', 'shinL', 'shinR'] as const;
export type Bone = (typeof BONES)[number];
export type Kind = 'lungi' | 'trousers' | 'saree';
/** Which of a person's own colours a part takes. */
export type Tint = 'skin' | 'top' | 'cloth' | 'hair';
export type Colors = Record<Tint, string>;
export interface Part { bone: Bone; tint: Tint; geometry: BufferGeometry; material: MeshStandardMaterial }

const HIP = 0.9, THIGH = 0.41, SHIN = 0.41, UPPER = 0.27, FORE = 0.24;

export class Skeleton {
  readonly root = new Object3D();
  readonly bones: Record<Bone, Object3D>;

  constructor() {
    const b = (this.bones = Object.fromEntries(BONES.map(n => [n, new Object3D()])) as Record<Bone, Object3D>);
    const join = (parent: Object3D, child: Object3D, x: number, y: number, z = 0) => { child.position.set(x, y, z); parent.add(child); };
    join(this.root, b.hips, 0, HIP);
    join(b.hips, b.skirt, 0, 0);
    join(b.hips, b.spine, 0, 0.04);
    join(b.spine, b.head, 0, 0.53, 0.01);
    for (const [s, arm, fore, thigh, shin] of [[1, b.armL, b.foreL, b.thighL, b.shinL], [-1, b.armR, b.foreR, b.thighR, b.shinR]] as const) {
      join(b.spine, arm, s * 0.176, 0.4); join(arm, fore, 0, -UPPER);
      join(b.hips, thigh, s * 0.095, 0); join(thigh, shin, 0, -THIGH);
    }
  }

  /** `phase` runs on as the person walks. `size` is how long the steps are, 0 for standing still. */
  walk(phase: number, size: number) {
    const b = this.bones, s = Math.sin(phase), c = Math.cos(phase);
    b.hips.position.y = HIP - 0.012 + Math.abs(c) * 0.025 * size;
    b.hips.rotation.set(0, s * 0.12 * size, 0);
    b.spine.rotation.set(0.05 * size, -s * 0.2 * size, 0);
    b.head.rotation.set(-0.03, s * 0.08 * size, 0);
    b.thighL.rotation.x = -s * 0.5 * size; b.thighR.rotation.x = s * 0.5 * size;
    b.shinL.rotation.x = 0.06 + Math.max(0, c) * 0.85 * size; b.shinR.rotation.x = 0.06 + Math.max(0, -c) * 0.85 * size;
    b.armL.rotation.set(s * 0.42 * size, 0, 0.09); b.armR.rotation.set(-s * 0.42 * size, 0, -0.09);
    b.foreL.rotation.set(-0.22 - Math.max(0, -s) * 0.4 * size, 0, 0); b.foreR.rotation.set(-0.22 - Math.max(0, s) * 0.4 * size, 0, 0);
    b.skirt.scale.set(1, 1, 1 + Math.abs(s) * 0.55 * size);
    b.skirt.rotation.x = c * 0.03 * size;
  }

  /** Both arms up and shaking: someone jumping out of the way. */
  alarm(shake: number) {
    const b = this.bones;
    b.armL.rotation.set(0, 0, 2.35 + shake * 0.2); b.armR.rotation.set(0, 0, -2.35 + shake * 0.2);
    b.foreL.rotation.set(-0.3, 0, 0.5); b.foreR.rotation.set(-0.3, 0, -0.5);
    b.spine.rotation.set(-0.16, 0, shake * 0.05);
  }

  /** Loose limbs in the air, then spread out flat. `air` is 1 while flying. */
  tumble(time: number, air: number) {
    const b = this.bones, wave = (n: number) => Math.sin(time * 13 + n * 2.1) * 0.7 * air;
    b.spine.rotation.set(wave(0) * 0.3, 0, wave(5) * 0.2); b.head.rotation.set(wave(1) * 0.5, 0, 0);
    b.armL.rotation.set(wave(1), 0, 1.15 + wave(2) * 0.6); b.armR.rotation.set(wave(3), 0, -1.3 + wave(4) * 0.6);
    b.foreL.rotation.set(-0.3, 0, 0.5); b.foreR.rotation.set(-0.3, 0, -0.3);
    b.thighL.rotation.x = -0.25 + wave(2); b.thighR.rotation.x = -0.1 - wave(2);
    b.shinL.rotation.x = 0.5 + 0.5 * air; b.shinR.rotation.x = 0.2 + 0.5 * air;
  }

  /** One fist in the air. */
  scold(time: number) {
    const b = this.bones, shake = Math.sin(time * 15);
    b.armR.rotation.set(-1.9 + shake * 0.12, 0, -0.35); b.foreR.rotation.set(-1.0 + shake * 0.45, 0, 0);
    b.armL.rotation.set(0.25, 0, 0.75); b.foreL.rotation.set(-0.4, 0, -1.5);
    b.head.rotation.set(0.05, shake * 0.12, 0); b.spine.rotation.x = 0.12;
  }

  /** Bends one arm so its hand is at a point, given in the space of the spine. The elbow falls down and out. */
  reach(side: 1 | -1, target: Vector3) {
    const arm = side > 0 ? this.bones.armL : this.bones.armR, fore = side > 0 ? this.bones.foreL : this.bones.foreR;
    const lower = FORE + 0.05;
    const to = target.clone().sub(arm.position), far = Math.min(to.length(), UPPER + lower - 0.005);
    to.normalize();
    const cos = (UPPER ** 2 + far ** 2 - lower ** 2) / (2 * UPPER * far), up = Math.acos(Math.max(-1, Math.min(1, cos)));
    const out = new Vector3(side * 0.6, -1, 0).addScaledVector(to, -new Vector3(side * 0.6, -1, 0).dot(to)).normalize();
    const elbow = to.clone().multiplyScalar(Math.cos(up)).addScaledVector(out, Math.sin(up));
    const hand = to.multiplyScalar(far).addScaledVector(elbow, -UPPER).normalize();
    arm.quaternion.setFromUnitVectors(DOWN, elbow);
    fore.quaternion.copy(new Quaternion().setFromUnitVectors(DOWN, hand)).premultiply(arm.quaternion.clone().invert());
  }
}
const DOWN = new Vector3(0, -1, 0);

const paintIt = (g: BufferGeometry, color: string) => {
  const c = new Color(color), n = g.attributes.position.count, list = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) list.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new Float32BufferAttribute(list, 3));
  return g;
};
const at = (g: BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(new Matrix4().makeRotationX(rx).premultiply(new Matrix4().makeRotationY(ry)).premultiply(new Matrix4().makeRotationZ(rz)).setPosition(x, y, z));
const ball = (r: number, sx = 1, sy = 1, sz = 1, detail = 12) => new SphereGeometry(r, detail, Math.ceil(detail * 0.7)).scale(sx, sy, sz);
/** A shape turned on a lathe, then squashed front to back: that is most of a body. Points run from the bottom up. */
const turned = (points: [r: number, y: number][], flat = 1, detail = 14) => new LatheGeometry(points.map(([r, y]) => new Vector2(r, y)), detail).scale(1, 1, flat);
const WHITE = '#ffffff';

function face(kind: Kind) {
  const skull = ball(0.108, 0.94, 1.2, 1.04, 28), p = skull.attributes.position;
  for (let n = 0; n < p.count; n++) {
    // Narrow the lower half into a jaw and push the chin a little forward.
    const y = p.getY(n), low = Math.max(0, -y / 0.13);
    p.setX(n, p.getX(n) * (1 - low * 0.32));
    p.setZ(n, p.getZ(n) * (1 - low * 0.16) + low * 0.016);
  }
  skull.computeVertexNormals();
  paintIt(skull, WHITE);
  const tone = skull.attributes.color;
  for (let n = 0; n < p.count; n++) {
    const x = p.getX(n), y = p.getY(n), z = p.getZ(n);
    const cheek = z > 0.03 ? Math.exp(-((Math.abs(x) - 0.055) ** 2 + (y + 0.022) ** 2) / 0.0007) : 0;
    const jaw = kind !== 'saree' && z > -0.02 ? Math.min(1, Math.max(0, (-y - 0.045) / 0.03)) * 0.16 : 0;
    const socket = z > 0.05 ? Math.exp(-((Math.abs(x) - 0.039) ** 2 + (y - 0.022) ** 2) / 0.0004) * 0.14 : 0;
    const dim = 1 - jaw - socket;
    tone.setXYZ(n, dim, dim * (1 - cheek * 0.16), dim * (1 - cheek * 0.18));
  }
  const parts = [at(skull, 0, 0.13, 0), paintIt(turned([[0.058, -0.03], [0.05, 0.02], [0.054, 0.07]]), '#ece4de')];
  parts.push(paintIt(at(new ConeGeometry(0.02, 0.055, 7).scale(1, 1, 0.9), 0, 0.128, 0.115, -0.3), '#f3e9e2'), paintIt(at(ball(0.018, 1.25, 0.75, 1, 8), 0, 0.106, 0.119), '#f3e9e2'));
  for (const s of [-1, 1]) {
    parts.push(
      paintIt(at(ball(0.026, 0.5, 1.2, 0.8, 8), s * 0.1, 0.125, -0.002), '#e9ddd6'),
      paintIt(at(ball(0.0165, 1.25, 0.75, 0.6, 10), s * 0.039, 0.148, 0.096), '#fffaf4'),
      paintIt(at(ball(0.0085, 1, 1, 0.7, 8), s * 0.039, 0.148, 0.1055), '#1b1210'),
      paintIt(at(new SphereGeometry(0.0185, 10, 5, 0, Math.PI * 2, 0, Math.PI * 0.42).scale(1.25, 0.8, 0.66), s * 0.039, 0.148, 0.096, 0.25), '#d8c6bc'),
      paintIt(at(new CapsuleGeometry(0.0048, 0.03, 2, 6), s * 0.04, 0.174, 0.1, 0, 0, Math.PI / 2 - s * 0.12), '#2a1d19'),
    );
  }
  parts.push(paintIt(at(new CapsuleGeometry(0.0062, 0.034, 2, 6), 0, 0.076, 0.105, 0, 0, Math.PI / 2), kind === 'saree' ? '#a8483f' : '#a56a5c'));
  if (kind === 'saree') parts.push(paintIt(at(ball(0.007, 1, 1, 0.5, 8), 0, 0.182, 0.109), '#b3261e'));
  return mergeGeometries(parts)!;
}

function hair(kind: Kind) {
  const cap = new SphereGeometry(0.1145, 40, 18, 0, Math.PI * 2, 0, Math.PI * 0.62).scale(0.98, 1.2, 1.06), p = cap.attributes.position;
  // Comb it: ridges run back from a side parting, and the hairline is higher over the face than behind the ears.
  for (let n = 0; n < p.count; n++) {
    const x = p.getX(n), y = p.getY(n), z = p.getZ(n), front = Math.max(0, z / 0.12);
    const line = -0.045 + front * 0.128 - (kind === 'saree' ? Math.max(0, front - 0.7) * -0.02 : 0), under = Math.max(0, line - y);
    const strand = Math.sin((x * 1.25 + z * 0.35) * 260) * 0.0016, volume = kind === 'saree' ? 0 : Math.max(0, y - 0.07) * (0.16 + 0.1 * Math.sin(x * 40 + 1));
    const size = 1 + strand / 0.11 + volume - Math.min(0.14, under * 5);
    p.setXYZ(n, x * size, y * size, z * size);
  }
  cap.computeVertexNormals();
  const parts = [paintIt(at(cap, 0, 0.134, -0.004), WHITE)];
  if (kind === 'saree') parts.push(paintIt(at(ball(0.055, 1, 1, 0.9), 0, 0.12, -0.125), WHITE));
  else for (let n = 0; n < 7; n++) parts.push(paintIt(at(new CapsuleGeometry(0.0125, 0.042, 3, 7), -0.048 + n * 0.0165, 0.231 - Math.abs(n - 2.5) * 0.0045, 0.074 - Math.abs(n - 3) * 0.004, 1.05, 0, -0.55), WHITE));
  // Moustache on the men in lungis.
  if (kind === 'lungi') for (const s of [-1, 1]) parts.push(paintIt(at(new CapsuleGeometry(0.0075, 0.026, 2, 6), s * 0.018, 0.092, 0.109, 0, 0, Math.PI / 2 + s * 0.3), WHITE));
  return mergeGeometries(parts)!;
}

function hand(side: number) {
  const parts = [at(ball(0.036, 0.62, 1.15, 1, 9), 0, -FORE - 0.035, 0)];
  for (let n = 0; n < 4; n++) parts.push(at(new CapsuleGeometry(0.0095, 0.05, 2, 5), 0, -FORE - 0.092 + Math.abs(n - 1.4) * 0.006, 0.026 - n * 0.0175, -0.12));
  parts.push(at(new CapsuleGeometry(0.0105, 0.036, 2, 5), -side * 0.012, -FORE - 0.05, 0.043, -0.65));
  return parts;
}

/** A hand closed round the handlebar, which runs from side to side. */
function fist() {
  const parts = [at(ball(0.034, 1.15, 0.9, 0.75, 9), 0, -FORE - 0.008, 0.012)];
  for (let n = 0; n < 4; n++) parts.push(at(new TorusGeometry(0.041, 0.0115, 6, 14).rotateY(Math.PI / 2), -0.031 + n * 0.0205, -FORE - 0.05, 0));
  return parts;
}

const foot = () => [
  paintIt(at(ball(0.05, 0.85, 0.62, 1), 0, -SHIN - 0.03, -0.012), WHITE),
  paintIt(at(new CapsuleGeometry(0.036, 0.12, 3, 8).scale(1.1, 1, 0.75), 0, -SHIN - 0.045, 0.075, Math.PI / 2), WHITE),
];
const sandal = (color: string) => [
  paintIt(at(new BoxGeometry(0.092, 0.018, 0.25), 0, -SHIN - 0.078, 0.052), color),
  paintIt(at(new TorusGeometry(0.043, 0.0075, 5, 10, Math.PI), 0, -SHIN - 0.05, 0.085, 0.35), color),
];

/** All the pieces of one kind of person. White areas take the person's own colour. */
export function figureParts(kind: Kind, seated = false): Part[] {
  const cloth = (name: Parameters<typeof fabric>[0], rough = 0.86) => { const map = fabric(name); return new MeshStandardMaterial({ map, normalMap: bumps(map.image, 1.1), roughness: rough, vertexColors: true, side: DoubleSide }); };
  const skin = new MeshStandardMaterial({ roughness: 0.62, vertexColors: true }), dark = new MeshStandardMaterial({ roughness: 0.55, vertexColors: true });
  const weave = cloth('plain'), check = cloth(kind === 'lungi' ? 'check' : kind === 'saree' ? 'saree' : 'plain');
  const parts: Part[] = [];
  const add = (bone: Bone, tint: Tint, material: MeshStandardMaterial, list: BufferGeometry[]) => parts.push({ bone, tint, material, geometry: mergeGeometries(list.map(g => (g.attributes.color ? g : paintIt(g, WHITE))))! });

  add('head', 'skin', skin, [face(kind)]);
  add('head', 'hair', dark, [hair(kind)]);

  const torso = turned([[0.0, -0.04], [0.158, -0.04], [0.15, 0.06], [0.148, 0.16], [0.168, 0.28], [0.184, 0.37], [0.176, 0.415], [0.135, 0.455], [0.078, 0.49], [0.056, 0.52]], 0.68, 20);
  const top = [torso, at(ball(0.054, 1, 0.9, 1), 0.16, 0.398, 0), at(ball(0.054, 1, 0.9, 1), -0.16, 0.398, 0)];
  if (kind !== 'saree') {
    // Collar, button line and the loose hem of a shirt worn outside.
    top.push(paintIt(at(new TorusGeometry(0.062, 0.015, 6, 16), 0, 0.505, 0.002, Math.PI / 2 - 0.25), '#e4ded6'));
    const front = (y: number) => 0.68 * (y < 0.16 ? 0.15 : y < 0.38 ? 0.148 + (y - 0.16) * 0.155 : 0.182);
    for (let n = 0; n < 4; n++) top.push(paintIt(at(ball(0.0075, 1, 1, 0.5, 6), 0, 0.08 + n * 0.09, front(0.08 + n * 0.09) + 0.002), '#5a524c'));
    if (!seated) add('skirt', 'top', weave, [turned([[0.214, -0.19], [0.208, -0.17], [0.196, -0.06], [0.166, 0.04], [0.1, 0.09]], 0.86, 20)]);
  }
  add('spine', 'top', weave, top);
  if (kind === 'saree') {
    // The loose end of the saree goes over the left shoulder and hangs down the back.
    const drape = at(new TorusGeometry(0.21, 0.045, 7, 26, Math.PI * 1.25).scale(1, 1.25, 1.1), 0.0, 0.24, 0, 0, Math.PI / 2 - 0.5, -0.45);
    const fall = turned([[0.2, -0.42], [0.185, -0.1], [0.176, 0.2], [0.17, 0.42]], 0.76, 20), p = fall.attributes.position;
    for (let n = 0; n < p.count; n++) if (p.getZ(n) > -0.03 || p.getX(n) < -0.05) p.setXYZ(n, 0.1, 0.3, -0.05);
    fall.computeVertexNormals();
    add('spine', 'cloth', check, [drape, fall]);
  }

  for (const [s, arm, fore, thigh, shin] of [[1, 'armL', 'foreL', 'thighL', 'shinL'], [-1, 'armR', 'foreR', 'thighR', 'shinR']] as const) {
    add(arm, 'top', weave, [turned([[0.054, -0.2], [0.05, -0.19], [0.05, -0.08], [0.05, 0.0], [0.036, 0.028], [0.0, 0.036]], 1, 11)]);
    add(arm, 'skin', skin, [turned([[0.036, -UPPER - 0.01], [0.041, -0.2], [0.044, -0.1]], 1, 10), ball(0.0375, 1, 1, 1, 8).translate(0, -UPPER, 0)]);
    add(fore, 'skin', skin, [turned([[0.025, -FORE], [0.03, -0.17], [0.039, -0.06], [0.036, 0.01]], 1, 10), ...(seated ? fist() : hand(s))]);
    const long = kind === 'trousers';
    if (long || seated) {
      const wide = seated && !long ? 1.32 : 1;
      add(thigh, 'cloth', check, [turned([[0.064 * wide, -THIGH - 0.02], [0.077 * wide, -0.22], [0.092 * wide, -0.02], [0.05, 0.06]], 1, 12)]);
      add(shin, 'cloth', check, [turned(long ? [[0.06, -SHIN + 0.01], [0.058, -0.2], [0.064, 0.02], [0.03, 0.06]] : [[0.1, -0.2], [0.094, -0.08], [0.084, 0.02], [0.03, 0.07]], 1, 12)]);
    }
    add(shin, 'skin', skin, [...(long ? [] : [turned([[0.034, -SHIN - 0.03], [0.036, -0.32], [0.053, -0.14], [0.05, 0.0], [0.04, 0.05]], 1, 10)]), ...foot()]);
    add(shin, 'hair', dark, sandal(WHITE));
  }
  if (seated) add('hips', 'cloth', check, [at(ball(0.165, 1.08, 0.7, 0.95), 0, 0.0, 0.0), at(ball(0.12, 1.1, 0.6, 1.5), 0, -0.02, 0.17)]);
  else if (kind === 'lungi') add('skirt', 'cloth', check, [turned([[0.207, -0.66], [0.202, -0.64], [0.192, -0.35], [0.184, -0.12], [0.14, 0.0]], 0.82, 22)]);
  else if (kind === 'saree') add('skirt', 'cloth', check, [turned([[0.24, -0.79], [0.226, -0.6], [0.2, -0.3], [0.184, -0.1], [0.156, 0.05]], 0.84, 24)]);
  else add('hips', 'cloth', check, [at(ball(0.155, 1, 0.72, 0.76), 0, -0.01, 0)]);
  return parts;
}

/** One person with their own meshes: the driver, and the customer at the stop. */
export class Figure extends Skeleton {
  constructor(kind: Kind, colors: Colors, seated = false) {
    super();
    for (const p of figureParts(kind, seated)) {
      const material = p.material.clone();
      material.color.set(colors[p.tint]);
      const mesh = new Mesh(p.geometry, material);
      mesh.castShadow = mesh.receiveShadow = true;
      this.bones[p.bone].add(mesh);
    }
  }
}
