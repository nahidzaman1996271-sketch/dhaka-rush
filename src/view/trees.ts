import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, InstancedMesh, MeshStandardMaterial, Object3D, Quaternion, Vector3 } from 'three';
import { seeded, type Random, type Vec } from '../sim/math';
import { bumps, clock } from './surfaces';
import { bark, leaves } from './textures';

/** Trees you see in Dhaka: a wide red-flowered krishnachura, a round dark mango and a coconut palm. */
type Kind = 'krishnachura' | 'mango' | 'palm';
const UP = new Vector3(0, 1, 0);

class Shape {
  private position: number[] = []; private normal: number[] = []; private uv: number[] = []; private color: number[] = []; private index: number[] = [];
  corner(p: Vector3, n: Vector3, u: number, v: number, c: Color) { this.position.push(p.x, p.y, p.z); this.normal.push(n.x, n.y, n.z); this.uv.push(u, v); this.color.push(c.r, c.g, c.b); return this.position.length / 3 - 1; }
  face(...n: number[]) { this.index.push(...n); }
  build() {
    const g = new BufferGeometry();
    for (const [k, list, size] of [['position', this.position, 3], ['normal', this.normal, 3], ['uv', this.uv, 2], ['color', this.color, 3]] as const) g.setAttribute(k, new Float32BufferAttribute(list, size));
    return g.setIndex(this.index);
  }
}

/** A tapering limb that bends through its points. */
function limb(wood: Shape, points: Vector3[], thick: (t: number) => number, sides: number) {
  const white = new Color('#ffffff'), rows = points.map((p, i) => {
    const way = points[Math.min(points.length - 1, i + 1)].clone().sub(points[Math.max(0, i - 1)]).normalize(), turn = new Quaternion().setFromUnitVectors(UP, way), t = i / (points.length - 1);
    return Array.from({ length: sides + 1 }, (_, s) => { const a = (s / sides) * Math.PI * 2, n = new Vector3(Math.cos(a), 0, Math.sin(a)).applyQuaternion(turn); return wood.corner(p.clone().addScaledVector(n, thick(t)), n, (s / sides) * 2, p.y * 0.55, white); });
  });
  for (let r = 0; r + 1 < rows.length; r++) for (let s = 0; s < sides; s++) { const [a, b, c, d] = [rows[r][s], rows[r + 1][s], rows[r][s + 1], rows[r + 1][s + 1]]; wood.face(a, b, c, b, d, c); }
}

/** One card with a leafy twig on it. The light treats the whole crown as round, so it shades softly. */
function twig(leaf: Shape, at: Vector3, middle: Vector3, size: number, color: Color, random: Random) {
  const o = new Object3D();
  o.position.copy(at);
  o.rotation.set(random() * 6.3, random() * 6.3, random() * 6.3);
  o.updateMatrix();
  const n = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => {
    const p = new Vector3(x * size, y * size, 0).applyMatrix4(o.matrix), out = p.clone().sub(middle).normalize();
    return leaf.corner(p, out, ((x + 1) / 2) * 0.5, (y + 1) / 2, color);
  });
  leaf.face(n[0], n[1], n[2], n[0], n[2], n[3]);
}

function grow(kind: Kind, seed: number) {
  const random = seeded(seed), wood = new Shape(), leaf = new Shape(), spread = (n: number) => (random() - 0.5) * n;
  if (kind === 'palm') {
    const high = 6.8, trunk = Array.from({ length: 10 }, (_, i) => { const t = i / 9; return new Vector3(Math.sin(t * 1.3) * 0.9, t * high, t * t * 0.4); }), top = trunk[9];
    limb(wood, trunk, t => 0.2 - t * 0.09 + (t < 0.08 ? 0.07 : 0), 9);
    for (let f = 0; f < 17; f++) {
      const a = f * 2.4, lift = 1.15 - (f / 17) * 1.5, long = 2.7 + random() * 0.6, side = new Vector3(-Math.sin(a), 0, Math.cos(a)), shade = new Color('#8ba552').multiplyScalar(0.62 + (1 - f / 17) * 0.38), rows: number[][] = [];
      for (let s = 0; s <= 6; s++) {
        const t = s / 6, p = top.clone().add(new Vector3(Math.cos(a) * long * t * (1 - t * 0.18), Math.sin(lift) * long * t - t * t * 2.2, Math.sin(a) * long * t * (1 - t * 0.18))), wide = 0.62;
        const n = new Vector3(Math.cos(a) * 0.35, 1, Math.sin(a) * 0.35).normalize();
        // The two halves of a frond hang down from its spine.
        rows.push([-1, 0, 1].map(e => leaf.corner(p.clone().addScaledVector(side, e * wide).add(new Vector3(0, e ? -0.26 : 0, 0)), n, 0.5 + ((e + 1) / 2) * 0.5, t, shade)));
      }
      for (let s = 0; s < 6; s++) for (const e of [0, 1]) leaf.face(rows[s][e], rows[s][e + 1], rows[s + 1][e + 1], rows[s][e], rows[s + 1][e + 1], rows[s + 1][e]);
    }
    return { wood: wood.build(), leaf: leaf.build() };
  }
  const flat = kind === 'krishnachura', trunkTop = flat ? 2.7 : 2.3, middle = new Vector3(0, flat ? 4.1 : 4.5, 0), root = new Vector3(), fork = new Vector3(spread(0.4), trunkTop, spread(0.4));
  limb(wood, [root, new Vector3(0, 0.25, 0), new Vector3(spread(0.25), trunkTop * 0.5, spread(0.25)), fork], t => 0.34 - 0.13 * Math.min(1, t * 1.6) + (t < 0.05 ? 0.12 : 0), 9);
  const tips: Vector3[] = [], limbs = flat ? 6 : 5;
  for (let n = 0; n < limbs; n++) {
    const a = (n / limbs) * 6.28 + spread(0.7), out = flat ? 2.1 + random() * 0.6 : 1.2 + random() * 0.5, up = flat ? 1.9 + random() * 0.4 : 1.7 + random() * 0.9;
    const end = fork.clone().add(new Vector3(Math.cos(a) * out, up, Math.sin(a) * out)), bend = fork.clone().lerp(end, 0.5).add(new Vector3(0, flat ? 0.35 : -0.1, 0));
    limb(wood, [fork.clone().add(new Vector3(0, -0.15, 0)), bend, end], t => 0.13 - t * 0.085, 6);
    for (let k = 0; k < 3; k++) {
      const b = a + (k - 1) * 0.85, far = flat ? 1.25 : 0.95, tip = end.clone().add(new Vector3(Math.cos(b) * far, flat ? 0.35 + random() * 0.25 : 0.15 + random() * 0.9, Math.sin(b) * far));
      limb(wood, [end, end.clone().lerp(tip, 0.55).add(new Vector3(0, 0.12, 0)), tip], t => 0.045 - t * 0.03, 4);
      tips.push(tip, end.clone().lerp(tip, 0.45));
    }
  }
  tips.push(fork.clone().add(new Vector3(0, flat ? 2.5 : 3.4, 0)), fork.clone().add(new Vector3(0.7, flat ? 2.45 : 2.9, -0.5)), fork.clone().add(new Vector3(-0.7, flat ? 2.45 : 2.9, 0.5)));
  const green = new Color(flat ? '#93a95c' : '#6c8748'), flower = new Color('#e2512c'), color = new Color();
  for (const tip of tips) for (let k = 0; k < 4; k++) {
    const at = tip.clone().add(new Vector3(spread(1.25), spread(flat ? 0.55 : 1.1), spread(1.25))), high = Math.min(1, Math.max(0, (at.y - middle.y + 1.4) / 2.6));
    // Shade gathers low and inside. Krishnachura flowers sit on top of the crown.
    color.copy(flat && high > 0.5 && random() < 0.55 ? flower : green).multiplyScalar((0.42 + 0.58 * high) * (0.85 + random() * 0.3));
    twig(leaf, at, middle, flat ? 0.62 : 0.68, color, random);
  }
  return { wood: wood.build(), leaf: leaf.build() };
}

function leafLook() {
  const m = new MeshStandardMaterial({ map: leaves(), alphaTest: 0.4, side: DoubleSide, vertexColors: true, roughness: 0.72 });
  m.onBeforeCompile = s => {
    s.uniforms.clock = clock;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float clock;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vec2 root = instanceMatrix[3].xz; float loose = smoothstep(1.5, 6., position.y);
      transformed.xz += loose * (.05 * sin(clock * 1.3 + root.x) + .022 * sin(clock * 4.1 + position.x * 3. + root.y));
      transformed.y += loose * .02 * sin(clock * 3.3 + position.z * 4.);`);
    s.fragmentShader = s.fragmentShader
      // Leaves right in front of the camera thin out, so a tree never hides the road.
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (length(vViewPosition) < 4. + 5. * fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584))))) discard;')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);')
      // Sun behind a leaf shines through it.
      .replace('#include <opaque_fragment>', `#if NUM_DIR_LIGHTS > 0
      float through = pow(max(dot(normalize(-vViewPosition), directionalLights[0].direction), 0.), 2.);
      outgoingLight += diffuseColor.rgb * vec3(1.1, 1., .45) * through * .9 * (1. - .95 * fogColor.r);
      #endif
      #include <opaque_fragment>`);
  };
  return m;
}

export function makeTrees(trees: readonly Vec[]): Group {
  const root = new Group(), random = seeded(41), skin = bark(), trunk = new MeshStandardMaterial({ map: skin, normalMap: bumps(skin.image, 3), roughness: 0.95, vertexColors: true }), leaf = leafLook();
  const kinds: [Kind, number][] = [['krishnachura', 3], ['krishnachura', 9], ['mango', 5], ['mango', 14], ['palm', 1]], o = new Object3D(), tone = new Color();
  // Each park keeps its own set, so the one behind you costs nothing.
  const parks = new Map<string, Vec[]>();
  for (const t of trees) { const key = `${Math.round(t.x / 60)},${Math.round(t.z / 60)}`; parks.set(key, [...(parks.get(key) ?? []), t]); }
  const shapes = kinds.map(([kind, seed]) => grow(kind, seed));
  for (const all of parks.values()) {
    const groups: Vec[][] = kinds.map(() => []);
    for (const t of all) groups[[0, 2, 1, 3, 4, 2, 0, 3][Math.floor(random() * 8)]].push(t);
    groups.forEach((spots, k) => {
      if (!spots.length) return;
      const meshes = [new InstancedMesh(shapes[k].wood, trunk, spots.length), new InstancedMesh(shapes[k].leaf, leaf, spots.length)];
      spots.forEach((t, n) => {
        o.position.set(t.x, 0.1, t.z); o.rotation.y = random() * 6.3; o.scale.setScalar(0.92 + random() * 0.28); o.updateMatrix();
        meshes.forEach(m => m.setMatrixAt(n, o.matrix));
        meshes[1].setColorAt(n, tone.setRGB(0.9 + random() * 0.2, 0.92 + random() * 0.16, 0.85 + random() * 0.2));
      });
      for (const m of meshes) { m.castShadow = m.receiveShadow = true; m.renderOrder = 2; m.computeBoundingSphere(); root.add(m); }
    });
  }
  return root;
}

/** Tufts of grass for the parks. */
export function makeGrass(spots: readonly Vec[]) {
  const shape = new Shape(), low = new Color('#55662f'), high = new Color('#a9b566');
  for (let n = 0; n < 7; n++) {
    const a = n * 2.4, x = Math.cos(a) * 0.05 * n * 0.6, z = Math.sin(a) * 0.05 * n * 0.6, tall = 0.16 + (n % 3) * 0.05, lean = 0.09, s = new Vector3(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(0.016);
    const p = new Vector3(x, 0, z), i = [shape.corner(p.clone().sub(s), UP, 0, 0, low), shape.corner(p.clone().add(s), UP, 1, 0, low), shape.corner(new Vector3(x + Math.cos(a) * lean, tall, z + Math.sin(a) * lean), UP, 0.5, 1, high)];
    shape.face(...i);
  }
  const mesh = new InstancedMesh(shape.build(), new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: 0.9 }), spots.length), o = new Object3D();
  spots.forEach((p, n) => { o.position.set(p.x, 0.15, p.z); o.rotation.y = n * 1.7; o.scale.setScalar(0.7 + (n % 5) * 0.16); o.updateMatrix(); mesh.setMatrixAt(n, o.matrix); });
  mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  return mesh;
}
