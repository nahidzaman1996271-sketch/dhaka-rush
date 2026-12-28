import { BufferGeometry, Color, Float32BufferAttribute, type Vector3Tuple } from 'three';

type Uv = [u0: number, v0: number, u1: number, v1: number];

/** Collects many flat pieces into one mesh, so a whole city costs a handful of draw calls. */
export class MeshBuilder {
  private position: number[] = [];
  private normal: number[] = [];
  private uv: number[] = [];
  private color: number[] = [];
  private index: number[] = [];
  private tint = new Color();

  /** Corners go anticlockwise as seen from the front, starting at the bottom left. */
  quad(corners: [Vector3Tuple, Vector3Tuple, Vector3Tuple, Vector3Tuple], color: string | Color, [u0, v0, u1, v1]: Uv = [0, 0, 1, 1]) {
    const [a, b, , d] = corners;
    const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    const size = Math.hypot(n[0], n[1], n[2]) || 1;
    const at = this.position.length / 3;
    this.tint.set(color);
    for (const c of corners) {
      this.position.push(...c);
      this.normal.push(n[0] / size, n[1] / size, n[2] / size);
      this.color.push(this.tint.r, this.tint.g, this.tint.b);
    }
    this.uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
    this.index.push(at, at + 1, at + 2, at, at + 2, at + 3);
  }

  /** One upright side of a box: 0 faces +z, 1 faces +x, 2 faces -z, 3 faces -x. */
  wall(side: number, box: { minX: number; maxX: number; minZ: number; maxZ: number }, y0: number, y1: number, color: string | Color, uv?: Uv) {
    const { minX, maxX, minZ, maxZ } = box;
    const [ax, az, bx, bz] = [[minX, maxZ, maxX, maxZ], [maxX, maxZ, maxX, minZ], [maxX, minZ, minX, minZ], [minX, minZ, minX, maxZ]][side];
    this.quad([[ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az]], color, uv);
  }

  top(box: { minX: number; maxX: number; minZ: number; maxZ: number }, y: number, color: string | Color) {
    this.quad([[box.minX, y, box.maxZ], [box.maxX, y, box.maxZ], [box.maxX, y, box.minZ], [box.minX, y, box.minZ]], color);
  }

  box(box: { minX: number; maxX: number; minZ: number; maxZ: number }, y0: number, y1: number, color: string | Color) {
    for (let side = 0; side < 4; side++) this.wall(side, box, y0, y1, color);
    this.top(box, y1, color);
  }

  build(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.position, 3));
    g.setAttribute('normal', new Float32BufferAttribute(this.normal, 3));
    g.setAttribute('uv', new Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new Float32BufferAttribute(this.color, 3));
    g.setIndex(this.index);
    return g;
  }
}
