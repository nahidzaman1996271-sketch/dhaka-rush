import { BufferGeometry, type CanvasTexture, Color, CylinderGeometry, Float32BufferAttribute, Group, InstancedMesh, LineBasicMaterial, LineSegments, Matrix4, Mesh, MeshStandardMaterial, Object3D, PlaneGeometry } from 'three';
import { BLOCK, BLOCKS, HALF, PITCH, POND, pondOf, ROAD, roadAt, type Building, type City } from '../sim/city';
import { seeded, type Random, type Vec } from '../sim/math';
import { Kit } from './kit';
import { LOOK } from './look';
import { MeshBuilder } from './mesh';
import { ownLight } from './night';
import { makeCoolers, makeStreet, POLE } from './street';
import { bumps, clock, noise, plain as asNumbers, weather } from './surfaces';
import { facade, gravel, SIGN_COUNT, shops, signs, signUv } from './textures';
import { makeGrass, makeTrees } from './trees';

export const FLOOR = 3.2;
export const SHOP = 3.5;
const BAY = 3.2;

/** Everything that never moves. Built once from the rules' city. */
export function makeCityView(city: City): Group {
  const root = new Group(), random = seeded(77);
  root.add(...makeGround(city), ...makeBuildings(city, random));
  // Things that hide other things are drawn first. The road costs the most for each pixel, so it comes nearly last.
  root.add(makeTrees(city.trees), makeStreet(city), makeWires(city.poles), ...makePonds(city, random));
  for (const b of city.blocks.filter(b => b.kind === 'park')) {
    const pond = pondOf(b), tufts: Vec[] = [];
    while (tufts.length < 1500) { const p = { x: b.minX + 2.6 + random() * (BLOCK - 5.2), z: b.minZ + 2.6 + random() * (BLOCK - 5.2) }; if (p.x < pond.minX - 1.3 || p.x > pond.maxX + 1.3 || p.z < pond.minZ - 1.3 || p.z > pond.maxZ + 1.3) tufts.push(p); }
    root.add(makeGrass(tufts));
  }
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
  kerbs(city, flat);
  road.renderOrder = 5;
  return [road, ordered(4, flat.build(), weather(new MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), 'paving'))];
}

function makeBuildings(city: City, random: Random) {
  const walls = new MeshBuilder(), fronts = new MeshBuilder(), plain = new MeshBuilder(), boards = new MeshBuilder();
  const tanks: Matrix4[] = [], coolers: Parameters<typeof makeCoolers>[0][number][] = [];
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
      dressWindows(b, side, width, bays, shift, tint, random, plain, coolers);
    }
    plain.top(b, height, LOOK.roof);
    addRoof(b, height, tint, random, plain, place, tanks);
  }

  // The painted picture also gives the bumps and the shine: frames stand out, glass sits back and reflects the sky.
  const painted = (map: CanvasTexture, depth: number, kind: 'rooms' | 'shops') => weather(new MeshStandardMaterial({ map, normalMap: bumps(map.image, depth), roughnessMap: asNumbers(map.image), vertexColors: true, roughness: 1 }), kind);
  const dull = weather(new MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), 'wall');
  const tankMesh = new InstancedMesh(new CylinderGeometry(0.75, 0.8, 1.5, 12), new MeshStandardMaterial({ color: LOOK.tank, roughness: 0.6 }), tanks.length);
  tanks.forEach((m, n) => tankMesh.setMatrixAt(n, m));
  tankMesh.castShadow = true;
  return [ordered(3, walls.build(), painted(facade(), 3, 'rooms'), true), ordered(2, fronts.build(), painted(shops(), 2, 'shops'), true), still(plain.build(), dull, true), still(boards.build(), ownLight(new MeshStandardMaterial({ map: signs(), vertexColors: true, roughness: 0.45 }), 0.55)), tankMesh, makeCoolers(coolers)];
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

/** Ponds with small moving waves, a brick wall round them and lily leaves. */
function makePonds(city: City, random: Random) {
  const water = new MeshBuilder(), wall = new MeshBuilder(), pads = new Kit();
  for (const b of city.blocks.filter(b => b.kind === 'park')) {
    const p = pondOf(b), t = 0.3;
    water.top(p, 0.24, '#ffffff');
    for (const edge of [{ ...p, maxX: p.minX + t }, { ...p, minX: p.maxX - t }, { ...p, maxZ: p.minZ + t }, { ...p, minZ: p.maxZ - t }]) {
      wall.box(edge, 0.1, 0.5, '#a5614a');
      wall.box({ minX: edge.minX - 0.05, maxX: edge.maxX + 0.05, minZ: edge.minZ - 0.05, maxZ: edge.maxZ + 0.05 }, 0.5, 0.57, '#cbbfa8');
    }
    for (let n = 0; n < 34; n++) {
      const x = p.minX + 1 + random() * (POND * 2 - 2) * 0.45 + (n % 2 ? POND * 0.95 : 0), z = p.minZ + 1 + random() * (POND * 2 - 2) * (n % 3 ? 0.4 : 1), r = 0.16 + random() * 0.2;
      pads.add(new CylinderGeometry(r, r, 0.012, 12, 1, false, random() * 6, 5.8), ['#5d7d3a', '#6d8f45', '#4d6e33'][n % 3], [x, 0.25, z]);
      if (n % 5 === 0) for (let k = 0; k < 7; k++) { const a = (k / 7) * 6.28; pads.ball('#e9b7c4', 0.06, [x + Math.cos(a) * 0.06, 0.32, z + Math.sin(a) * 0.06], [0.5, 1.2, 0.5], 0); }
    }
  }
  const look = new MeshStandardMaterial({ color: '#37564f', roughness: 0.07, metalness: 0.1 });
  look.onBeforeCompile = s => {
    s.uniforms.clock = clock; s.uniforms.grime = { value: noise() };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPond;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPond = position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float clock; uniform sampler2D grime; varying vec2 vPond;')
      .replace('#include <normal_fragment_maps>', `vec2 wave = texture2D(grime, vPond * .11 + clock * vec2(.012, .007)).rg + texture2D(grime, vPond * .23 - clock * vec2(.009, .015)).ba - 1.;
        normal = normalize(normal + (viewMatrix * vec4(wave.x, 0., wave.y, 0.)).xyz * .22);`);
  };
  return [ordered(4, water.build(), look), still(wall.build(), weather(new MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), 'wall'), true), still(pads.build(), new MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }))];
}

/** Kerb stones painted in turns, light and dark. */
function kerbs(city: City, flat: MeshBuilder) {
  const long = 1.5, wide = 0.26, y = 0.137;
  for (const b of city.blocks) for (let n = 0; n * long < BLOCK; n++) {
    const c = n % 2 ? '#4a4643' : '#d6ccb6', a = n * long, e = a + long;
    for (const [side, s] of [{ minX: b.minX + a, maxX: b.minX + e, minZ: b.maxZ - wide, maxZ: b.maxZ + 0.02 }, { minX: b.maxX - wide, maxX: b.maxX + 0.02, minZ: b.minZ + a, maxZ: b.minZ + e }, { minX: b.minX + a, maxX: b.minX + e, minZ: b.minZ - 0.02, maxZ: b.minZ + wide }, { minX: b.minX - 0.02, maxX: b.minX + wide, minZ: b.minZ + a, maxZ: b.minZ + e }].entries()) {
      if (city.lanes.some(l => s.minX < l.maxX && s.maxX > l.minX && s.minZ < l.maxZ && s.maxZ > l.minZ)) continue;
      flat.top(s, y, c); flat.wall(side, s, 0, y, c);
    }
  }
}

/** Sun shades over the windows of the lower floors, and air conditioners under some of them. */
function dressWindows(b: Building, side: number, width: number, bays: number, shift: number, tint: Color, random: Random, plain: MeshBuilder, coolers: Parameters<typeof makeCoolers>[0][number][]) {
  const bay = width / bays, turned = side === 1 || side === 2;
  for (let f = 0; f < Math.min(b.floors - 1, 5); f++) for (let n = 0; n < bays; n++) {
    if ((n + shift) % 2) continue;
    // Pictures on two of the four sides run the other way.
    const from = turned ? width - (n + 1) * bay : n * bay, mid = from + bay * 0.5, y = SHOP + f * FLOOR, reach = 0.42;
    const s = cut(b, side, mid - bay * 0.31, mid + bay * 0.31), slab = side === 0 ? { ...s, minZ: b.maxZ, maxZ: b.maxZ + reach } : side === 1 ? { ...s, minX: b.maxX, maxX: b.maxX + reach } : side === 2 ? { ...s, minZ: b.minZ - reach, maxZ: b.minZ } : { ...s, minX: b.minX - reach, maxX: b.minX };
    plain.box(slab, y + 2.56, y + 2.64, tint);
    plain.quad([[slab.minX, y + 2.56, slab.minZ], [slab.maxX, y + 2.56, slab.minZ], [slab.maxX, y + 2.56, slab.maxZ], [slab.minX, y + 2.56, slab.maxZ]], tint);
    if (random() < 0.24) coolers.push({ x: side === 1 ? b.maxX : side === 3 ? b.minX : (s.minX + s.maxX) / 2, z: side === 0 ? b.maxZ : side === 2 ? b.minZ : (s.minZ + s.maxZ) / 2, y: y + 0.6, turn: [0, Math.PI / 2, Math.PI, -Math.PI / 2][side] });
  }
}
