import { BufferGeometry, type CanvasTexture, Color, ConeGeometry, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, InstancedMesh, LineBasicMaterial, LineSegments, Matrix4, Mesh, MeshStandardMaterial, Object3D, PlaneGeometry, Vector3 } from 'three';
import { BLOCKS, HALF, PITCH, ROAD, roadAt, type Building, type City } from '../sim/city';
import { seeded, type Random, type Vec } from '../sim/math';
import { LOOK } from './look';
import { MeshBuilder } from './mesh';
import { bumps, plain as asNumbers, weather } from './surfaces';
import { facade, gravel, leaves, SIGN_COUNT, shops, signs, signUv } from './textures';

const FLOOR = 3.2;
const SHOP = 3.5;
const BAY = 3.2;

/** Everything that never moves. Built once from the rules' city. */
export function makeCityView(city: City): Group {
  const root = new Group(), random = seeded(77);
  root.add(...makeGround(city), ...makeBuildings(city, random));
  const poles = makePoles(city.poles), trees = makeTrees(city.trees, random);
  // Things that hide other things are drawn first. The road costs the most for each pixel, so it comes nearly last.
  for (const m of [poles, ...trees]) m.renderOrder = 2;
  root.add(...trees, poles, makeWires(city.poles));
  return root;
}

const ordered = (order: number, ...parts: Parameters<typeof still>) => { const mesh = still(...parts); mesh.renderOrder = order; return mesh; };

const still = (geometry: BufferGeometry, material: MeshStandardMaterial, casts = false) => {
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = casts;
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  return mesh;
};

function makeGround(city: City) {
  const size = HALF * 2 + 40, stones = bumps(gravel().image, 2.4);
  stones.repeat.set(size / 5, size / 5);
  const road = still(new PlaneGeometry(size, size).rotateX(-Math.PI / 2), weather(new MeshStandardMaterial({ normalMap: stones, color: LOOK.road, roughness: 0.86 }), 'ground'));
  const flat = new MeshBuilder();
  for (const b of city.blocks) {
    flat.box(b, 0, 0.13, LOOK.footpath);
    if (b.kind === 'park') {
      flat.top({ minX: b.minX + 2.5, maxX: b.maxX - 2.5, minZ: b.minZ + 2.5, maxZ: b.maxZ - 2.5 }, 0.15, LOOK.grass);
      const x = (b.minX + b.maxX) / 2, z = (b.minZ + b.maxZ) / 2;
      flat.top({ minX: x - 9, maxX: x + 9, minZ: z - 9, maxZ: z + 9 }, 0.16, LOOK.footpath);
      flat.top({ minX: x - 7.6, maxX: x + 7.6, minZ: z - 7.6, maxZ: z + 7.6 }, 0.17, LOOK.pond);
    }
  }
  for (const l of city.lanes) flat.top(l, 0.145, LOOK.lane);
  for (let n = 0; n <= BLOCKS; n++) {
    for (let block = 0; block < BLOCKS; block++) {
      const start = -HALF + ROAD + block * PITCH, line = roadAt(n);
      for (let at = start + 3; at < start + PITCH - ROAD - 3; at += 6) {
        flat.top({ minX: line - 0.09, maxX: line + 0.09, minZ: at, maxZ: at + 2.6 }, 0.012, LOOK.roadLine);
        flat.top({ minX: at, maxX: at + 2.6, minZ: line - 0.09, maxZ: line + 0.09 }, 0.012, LOOK.roadLine);
      }
      // Zebra crossings at the ends of each road.
      for (let s = -5; s <= 5; s += 1.25) {
        flat.top({ minX: line + s - 0.3, maxX: line + s + 0.3, minZ: start - 0.4, maxZ: start + 1.6 }, 0.012, LOOK.roadLine);
        flat.top({ minX: start - 0.4, maxX: start + 1.6, minZ: line + s - 0.3, maxZ: line + s + 0.3 }, 0.012, LOOK.roadLine);
      }
    }
  }
  road.renderOrder = 5;
  return [road, ordered(4, flat.build(), weather(new MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), 'wall'))];
}

function makeBuildings(city: City, random: Random) {
  const walls = new MeshBuilder(), fronts = new MeshBuilder(), plain = new MeshBuilder(), boards = new MeshBuilder();
  const tanks: Matrix4[] = [];
  const tint = new Color(), place = new Object3D();

  for (const b of city.buildings) {
    tint.set(LOOK.walls[Math.floor(b.tint * LOOK.walls.length)]).multiplyScalar(0.93 + random() * 0.12);
    const height = SHOP + (b.floors - 1) * FLOOR;
    for (let side = 0; side < 4; side++) {
      const width = side % 2 ? b.maxZ - b.minZ : b.maxX - b.minX;
      const bays = Math.max(1, Math.round(width / BAY));
      const shift = Math.floor(random() * 4);
      walls.wall(side, b, SHOP, height, tint, [shift / 2, 0, (shift + bays) / 2, b.floors - 1]);
      if (!facesStreet(b, side, city)) continue;
      fronts.wall(side, b, 0.13, SHOP, '#ffffff', [shift / 4, 0, (shift + bays) / 4, 1]);
      dressShops(b, side, width, bays, random, boards, plain);
    }
    plain.top(b, height, LOOK.roof);
    addRoof(b, height, tint, random, plain, place, tanks);
  }

  // The painted picture also gives the bumps and the shine: frames stand out, glass sits back and reflects the sky.
  const painted = (map: CanvasTexture, depth: number) => weather(new MeshStandardMaterial({ map, normalMap: bumps(map.image, depth), roughnessMap: asNumbers(map.image), vertexColors: true, roughness: 1 }), 'wall');
  const dull = weather(new MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), 'wall');
  const tankMesh = new InstancedMesh(new CylinderGeometry(0.75, 0.8, 1.5, 12), new MeshStandardMaterial({ color: LOOK.tank, roughness: 0.6 }), tanks.length);
  tanks.forEach((m, n) => tankMesh.setMatrixAt(n, m));
  tankMesh.castShadow = true;
  return [ordered(3, walls.build(), painted(facade(), 3), true), ordered(2, fronts.build(), painted(shops(), 2), true), still(plain.build(), dull, true), still(boards.build(), new MeshStandardMaterial({ map: signs(), vertexColors: true, roughness: 0.45 })), tankMesh];
}

/** True if there is open ground in front of this side. */
function facesStreet(b: Building, side: number, city: City) {
  const x = side === 1 ? b.maxX + 1 : side === 3 ? b.minX - 1 : (b.minX + b.maxX) / 2;
  const z = side === 0 ? b.maxZ + 1 : side === 2 ? b.minZ - 1 : (b.minZ + b.maxZ) / 2;
  if (Math.max(Math.abs(x), Math.abs(z)) > HALF) return false;
  for (const o of city.solids.near(x, z, 0.1)) if (o !== b && x > o.minX && x < o.maxX && z > o.minZ && z < o.maxZ) return false;
  return true;
}

/** Sign boards and cloth awnings above the shops. */
function dressShops(b: Building, side: number, width: number, bays: number, random: Random, boards: MeshBuilder, plain: MeshBuilder) {
  const bay = width / bays;
  for (let n = 0; n < bays; n++) {
    if (random() < 0.3) continue;
    const from = n * bay + 0.15, to = Math.min(width, from + bay * (random() < 0.4 && n < bays - 1 ? 1.7 : 0.95));
    const strip = cut(b, side, from, to);
    const y = SHOP - 0.55 + random() * 0.25, out = grow(strip, side, 0.16);
    boards.wall(side, out, y, y + 0.95, '#ffffff', signUv(Math.floor(random() * SIGN_COUNT)));
    plain.top(out, y + 0.95, '#6d655c');
    if (random() < 0.45) awning(plain, strip, side, y - 0.05, random() < 0.5 ? '#b4543f' : '#5b7f74');
    if (to > n * bay + bay) n++;
  }
}

const cut = (b: Building, side: number, from: number, to: number) => {
  const box = { minX: b.minX, maxX: b.maxX, minZ: b.minZ, maxZ: b.maxZ };
  if (side % 2) { box.minZ = b.minZ + from; box.maxZ = b.minZ + to; } else { box.minX = b.minX + from; box.maxX = b.minX + to; }
  return box;
};
const grow = (box: ReturnType<typeof cut>, side: number, by: number) => {
  const o = { ...box };
  if (side === 0) o.maxZ += by; else if (side === 1) o.maxX += by; else if (side === 2) o.minZ -= by; else o.minX -= by;
  return o;
};

function awning(plain: MeshBuilder, s: ReturnType<typeof cut>, side: number, y: number, color: string) {
  const reach = 1.5, low = y - 0.5;
  const [ax, az, bx, bz, ox, oz] = [[s.minX, s.maxZ, s.maxX, s.maxZ, 0, reach], [s.maxX, s.maxZ, s.maxX, s.minZ, reach, 0], [s.maxX, s.minZ, s.minX, s.minZ, 0, -reach], [s.minX, s.minZ, s.minX, s.maxZ, -reach, 0]][side];
  plain.quad([[ax + ox, low, az + oz], [bx + ox, low, bz + oz], [bx, y, bz], [ax, y, az]], color);
  plain.quad([[bx + ox, low - 0.02, bz + oz], [ax + ox, low - 0.02, az + oz], [ax, y - 0.02, az], [bx, y - 0.02, bz]], color);
}

/** Low walls round the roof, a stair room, a black water tank and sometimes washing on a line. */
function addRoof(b: Building, y: number, tint: Color, random: Random, plain: MeshBuilder, place: Object3D, tanks: Matrix4[]) {
  const t = 0.2;
  for (const edge of [{ ...b, maxX: b.minX + t }, { ...b, minX: b.maxX - t }, { ...b, maxZ: b.minZ + t }, { ...b, minZ: b.maxZ - t }]) plain.box(edge, y - 0.01, y + 0.8, tint);
  const x = b.minX + 2 + random() * 2, z = b.minZ + 2 + random() * 2;
  plain.box({ minX: x - 1.3, maxX: x + 1.3, minZ: z - 1.3, maxZ: z + 1.3 }, y, y + 2.5, tint);
  if (random() < 0.75) {
    place.position.set(x, y + 3.25, z);
    place.updateMatrix();
    tanks.push(place.matrix.clone());
  }
  if (random() < 0.4) {
    const line = b.maxZ - 1.5;
    for (let at = b.minX + 4.5; at < b.maxX - 1.5; at += 1.3) {
      const cloth = ['#e9e1d0', '#b4543f', '#5b7f74', '#d6a94c'][Math.floor(random() * 4)], long = 0.8 + random() * 0.7;
      plain.quad([[at, y + 2 - long, line], [at + 0.95, y + 2 - long, line], [at + 0.95, y + 2, line], [at, y + 2, line]], cloth);
      plain.quad([[at + 0.95, y + 2 - long, line], [at, y + 2 - long, line], [at, y + 2, line], [at + 0.95, y + 2, line]], cloth);
    }
  }
}

function instances(geometry: BufferGeometry, color: string, spots: readonly Vec[], set: (o: Object3D, p: Vec) => void) {
  const mesh = new InstancedMesh(geometry, new MeshStandardMaterial({ color, roughness: 0.95 }), spots.length), o = new Object3D();
  spots.forEach((p, n) => { set(o, p); o.updateMatrix(); mesh.setMatrixAt(n, o.matrix); });
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

function makeTrees(trees: readonly Vec[], random: Random) {
  const crowns = trees.flatMap(t => Array.from({ length: 3 }, (_, n) => ({ x: t.x + (random() - 0.5) * 2.4, z: t.z + (random() - 0.5) * 2.4, y: 4.6 + n * 0.8, s: 1.5 + random() * 0.8 })));
  const crown = instances(crownShape(random), LOOK.leaves, crowns, (o, p) => { const c = p as (typeof crowns)[number]; o.position.set(c.x, c.y, c.z); o.rotation.y = c.x * 9; o.scale.set(c.s * 1.15, c.s, c.s * 1.15); });
  // Leaves right in front of the camera thin out, so a tree never hides the road.
  crown.material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (length(vViewPosition) < 4. + 5. * fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584))))) discard;');
  };
  Object.assign(crown.material, { map: leaves(), alphaTest: 0.45, side: DoubleSide, vertexColors: true });
  return [
    instances(new CylinderGeometry(0.16, 0.26, 4.4, 7), LOOK.trunk, trees, (o, p) => o.position.set(p.x, 2.2, p.z)),
    crown,
  ];
}

/** A ball of leafy cards. The light treats it as round, so it shades softly like a real tree. */
function crownShape(random: Random) {
  const position: number[] = [], normal: number[] = [], uv: number[] = [], color: number[] = [], index: number[] = [];
  const card = new Object3D(), v = new Vector3();
  for (let n = 0; n < 34; n++) {
    const y = 1 - (2 * (n + 0.5)) / 34, a = n * 2.4, r = Math.sqrt(1 - y * y);
    card.position.set(Math.cos(a) * r, y, Math.sin(a) * r).multiplyScalar(0.72);
    card.rotation.set(random() * 6, random() * 6, random() * 6);
    card.updateMatrix();
    const at = position.length / 3;
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      v.set(x * 0.62, z * 0.62, 0).applyMatrix4(card.matrix);
      const long = v.length() || 1, shade = 0.42 + 0.58 * Math.min(1, Math.max(0, v.y * 0.6 + 0.6));
      position.push(v.x, v.y, v.z); normal.push(v.x / long, v.y / long, v.z / long); uv.push((x + 1) / 2, (z + 1) / 2); color.push(shade, shade, shade);
    }
    index.push(at, at + 1, at + 2, at, at + 2, at + 3);
  }
  const g = new BufferGeometry();
  for (const [name, list, size] of [['position', position, 3], ['normal', normal, 3], ['uv', uv, 2], ['color', color, 3]] as const) g.setAttribute(name, new Float32BufferAttribute(list, size));
  g.setIndex(index);
  return g;
}

const POLE = 7.6;
function makePoles(poles: readonly Vec[]) {
  return instances(new CylinderGeometry(0.1, 0.15, POLE, 8), LOOK.pole, poles, (o, p) => o.position.set(p.x, POLE / 2, p.z));
}

/** Dhaka's tangle of overhead wires: several sagging lines between neighbouring poles. */
function makeWires(poles: readonly Vec[]) {
  const points: number[] = [];
  poles.forEach((a, n) => {
    for (const b of poles.slice(n + 1)) {
      const straight = Math.abs(a.x - b.x) < 0.1 || Math.abs(a.z - b.z) < 0.1;
      if (!straight || Math.hypot(a.x - b.x, a.z - b.z) > 27) continue;
      for (let wire = 0; wire < 5; wire++) {
        const y = POLE - 0.15 - wire * 0.22, sag = 0.5 + ((wire * 37 + n * 13) % 10) * 0.09;
        for (let s = 0; s < 8; s++) for (const t of [s / 8, (s + 1) / 8]) points.push(a.x + (b.x - a.x) * t, y - 4 * sag * t * (1 - t), a.z + (b.z - a.z) * t);
      }
    }
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(points, 3));
  return new LineSegments(g, new LineBasicMaterial({ color: '#2c2a2b', transparent: true, opacity: 0.8 }));
}

export const propShapes = () => ({
  crate: { geometry: new CylinderGeometry(0.42, 0.42, 0.5, 4, 1).rotateY(Math.PI / 4).translate(0, 0.25, 0), color: LOOK.wood },
  basket: { geometry: new CylinderGeometry(0.4, 0.27, 0.34, 10).translate(0, 0.17, 0), color: '#c9a062' },
  cone: { geometry: new ConeGeometry(0.24, 0.7, 10).translate(0, 0.35, 0), color: '#c8573a' },
  stool: { geometry: new CylinderGeometry(0.24, 0.2, 0.42, 8).translate(0, 0.21, 0), color: '#4f7f8f' },
});
