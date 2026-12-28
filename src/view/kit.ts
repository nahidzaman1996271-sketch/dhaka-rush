import { BoxGeometry, BufferGeometry, Color, CylinderGeometry, Euler, Float32BufferAttribute, IcosahedronGeometry, Matrix4, Mesh, type Object3D, Quaternion, TorusGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type Three = [number, number, number];

/** Builds one object out of many small coloured parts and joins them, so it is drawn in one go. */
export class Kit {
  private parts: BufferGeometry[] = [];

  add(shape: BufferGeometry, color: string, at: Three = [0, 0, 0], turn: Three = [0, 0, 0], size: number | Three = 1) {
    const g = shape.index ? shape.toNonIndexed() : shape.clone(), c = new Color(color), n = g.attributes.position.count, list = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) list.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new Float32BufferAttribute(list, 3));
    const s = typeof size === 'number' ? [size, size, size] : size;
    g.applyMatrix4(new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), new Vector3(...s)));
    this.parts.push(g);
    return this;
  }

  box(color: string, size: Three, at: Three, turn?: Three) { return this.add(new BoxGeometry(...size), color, at, turn); }
  /** A round bar between two points. */
  bar(color: string, from: Three, to: Three, radius: number, sides = 6, end = radius) {
    const a = new Vector3(...from), b = new Vector3(...to), way = b.clone().sub(a), long = way.length(), e = new Euler().setFromQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), way.normalize()));
    return this.add(new CylinderGeometry(end, radius, long, sides, 1), color, a.add(b).multiplyScalar(0.5).toArray(), [e.x, e.y, e.z]);
  }
  can(color: string, top: number, bottom: number, high: number, at: Three, sides = 12, turn?: Three) { return this.add(new CylinderGeometry(top, bottom, high, sides), color, at, turn); }
  ring(color: string, radius: number, thick: number, at: Three, turn?: Three, sides = 18, arc = Math.PI * 2) { return this.add(new TorusGeometry(radius, thick, 6, sides, arc), color, at, turn); }
  /** A small round thing: fruit, a bulb, a crisp shell. */
  ball(color: string, radius: number, at: Three, size: Three = [1, 1, 1], detail = 1) { return this.add(new IcosahedronGeometry(radius, detail), color, at, [at[0] * 7, at[2] * 9, 0], size); }

  build() { return mergeGeometries(this.parts)!; }
}

/** Joins the meshes directly inside `group` that share a material and never move alone. It looks the same and is drawn in one go. */
export function joinAlike(group: Object3D) {
  const alike = new Map<unknown, Mesh[]>();
  for (const o of group.children) if (o instanceof Mesh && !o.children.length) alike.set(o.material, [...(alike.get(o.material) ?? []), o]);
  for (const [first, ...rest] of alike.values()) {
    if (!rest.length) continue;
    const shapes = [first, ...rest].map(m => { m.updateMatrix(); return m.geometry.clone().applyMatrix4(m.matrix); }), one = mergeGeometries(shapes);
    if (!one) continue;
    first.geometry = one;
    first.position.set(0, 0, 0); first.rotation.set(0, 0, 0); first.scale.set(1, 1, 1);
    group.remove(...rest);
  }
}
