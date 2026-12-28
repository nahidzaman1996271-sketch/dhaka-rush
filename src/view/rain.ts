import { type Camera, DoubleSide, DynamicDrawUsage, Euler, Float32BufferAttribute, Group, BufferGeometry, InstancedMesh, LineSegments, Matrix4, Quaternion, ShaderMaterial, Vector3 } from 'three';
import { groundAt } from '../sim/city';
import { seeded } from '../sim/math';
import type { Walker } from '../sim/walkers';
import { Kit } from './kit';
import { clock } from './surfaces';
import { painted } from './street';

const DROPS = 2600, WIDE = 34, HIGH = 17, MANY = 70;

/** Falling rain and the umbrellas that come out with it. The drops never leave the graphics card: they fall in a box that moves along with the camera. */
export class RainView {
  readonly root = new Group();
  private drops: LineSegments<BufferGeometry, ShaderMaterial>;
  private umbrellas: InstancedMesh;

  constructor() {
    const random = seeded(66), at: number[] = [], end: number[] = [];
    for (let n = 0; n < DROPS; n++) { const p = [random() * WIDE, random() * HIGH, random() * WIDE]; at.push(...p, ...p); const own = random(); end.push(0, own, 1, own); }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(at, 3));
    g.setAttribute('end', new Float32BufferAttribute(end, 2));
    this.drops = new LineSegments(g, new ShaderMaterial({
      transparent: true, depthWrite: false, fog: false,
      uniforms: { time: clock, rain: { value: 0 }, night: { value: 0 }, lean: { value: new Vector3() } },
      vertexShader: `attribute vec2 end; uniform float time, rain; uniform vec3 lean; varying float see;
void main() {
  vec3 fall = vec3(-1.6, -15. - end.y * 4., .9), box = vec3(${WIDE}., ${HIGH}., ${WIDE}.);
  vec3 p = mod(position + fall * time - cameraPosition, box) - box * vec3(.5, .4, .5);
  // A streak shows where the drop was a moment ago, seen from the moving camera.
  p -= end.x * (fall - lean) * .034;
  see = step(end.y, rain) * smoothstep(17., 7., length(p.xz)) * smoothstep(.6, 2.2, length(p)) * (1. - .75 * end.x);
  gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + p, 1.);
}`,
      fragmentShader: 'uniform float night; varying float see; void main() { gl_FragColor = vec4(mix(vec3(.80, .86, .90), vec3(.42, .47, .56), night), see * mix(.40, .30, night)); }',
    }));
    this.drops.frustumCulled = false;
    this.drops.renderOrder = 12;
    this.drops.visible = false;
    const cloth = painted(0.55);
    cloth.side = DoubleSide;
    this.umbrellas = new InstancedMesh(umbrella(), cloth, MANY);
    this.umbrellas.instanceMatrix.setUsage(DynamicDrawUsage);
    this.umbrellas.frustumCulled = false; this.umbrellas.castShadow = true;
    this.root.add(this.drops, this.umbrellas);
  }

  /** `vx, vz` is how fast the camera moves: driving into the rain makes it slant. */
  update(rain: number, night: number, walkers: readonly Walker[], camera: Camera, vx: number, vz: number) {
    const { uniforms } = this.drops.material;
    this.drops.visible = rain > 0.01;
    uniforms.rain.value = rain; uniforms.night.value = night; uniforms.lean.value.set(vx, 0, vz);
    let n = 0;
    if (rain > 0.25) for (const w of walkers) {
      // Four in ten thought of taking one. Hands are full at work, on a rickshaw and at a wedding.
      if (n >= MANY || w.away || w.job || w.ride || w.march || w.fall !== 'no' || (w.look * 91) % 1 > 0.42) continue;
      if (Math.hypot(w.x - camera.position.x, w.z - camera.position.z) > 70) continue;
      const open = Math.min(1, (rain - 0.25) * 3), sin = Math.sin(w.heading), cos = Math.cos(w.heading);
      // In the right hand, in front of the shoulder.
      where.set(w.x + sin * 0.17 - cos * 0.13, groundAt(w.x, w.z) + 1.06 + Math.sin(w.hop * Math.PI) * 0.22, w.z + cos * 0.17 + sin * 0.13);
      this.umbrellas.setMatrixAt(n++, whole.compose(where, turn.setFromEuler(euler.set(0.1, w.heading, 0.06, 'YXZ')), size.set(open, 1, open)));
    }
    this.umbrellas.count = n; this.umbrellas.visible = n > 0;
    this.umbrellas.instanceMatrix.needsUpdate = true;
  }
}
const where = new Vector3(), size = new Vector3(), turn = new Quaternion(), euler = new Euler(), whole = new Matrix4();

/** A plain black umbrella: eight ribs, with cloth that sags a little between them. The hand is at the bottom. */
function umbrella() {
  const k = new Kit(), RIBS = 8, points: number[] = [], at = (a: number, r: number, y: number) => [Math.sin(a) * r, y, Math.cos(a) * r];
  const rings = [[0.02, 0.97], [0.24, 0.93], [0.42, 0.83], [0.54, 0.7]];
  for (let n = 0; n < RIBS * 2; n++) {
    const a = (n / RIBS) * Math.PI, b = ((n + 1) / RIBS) * Math.PI, sagA = n % 2 ? 0.94 : 1, sagB = n % 2 ? 1 : 0.94;
    for (let r = 0; r < 3; r++) {
      const [r0, y0] = rings[r], [r1, y1] = rings[r + 1], p = [at(a, r0 * sagA, y0), at(a, r1 * sagA, y1), at(b, r1 * sagB, y1), at(b, r0 * sagB, y0)];
      for (const i of [0, 1, 2, 0, 2, 3]) points.push(...p[i]);
    }
    if (n % 2 === 0) k.bar('#8d9294', at(a, 0.02, 0.95) as [number, number, number], at(a, 0.53, 0.695) as [number, number, number], 0.005, 3);
  }
  const cloth = new BufferGeometry();
  cloth.setAttribute('position', new Float32BufferAttribute(points, 3));
  cloth.computeVertexNormals();
  cloth.setAttribute('uv', new Float32BufferAttribute(new Float32Array((points.length / 3) * 2), 2));
  k.add(cloth, '#2a2c33');
  return k.bar('#8d9294', [0, 0, 0], [0, 1.03, 0], 0.009, 5).bar('#5b3d28', [0, -0.1, 0], [0, 0.05, 0], 0.016, 6).build();
}
