import { BoxGrid } from './grid';
import { between, distance, pick, seeded, type Box, type Random, type Vec } from './math';

export const BLOCKS = 5;
export const BLOCK = 48;
export const ROAD = 14;
export const PITCH = BLOCK + ROAD;
export const HALF = (BLOCKS * PITCH + ROAD) / 2;
const FOOTPATH = 3;
const LANE = 6.5;

export interface Building extends Box { floors: number; tint: number }
export interface Block extends Box { kind: 'homes' | 'park' }
export type PropKind = 'crate' | 'basket' | 'cone' | 'stool' | 'fuchka' | 'plate' | 'bowl' | 'tin' | 'thonga' | 'umbrella';
export interface PropSpot extends Vec { kind: PropKind }
/** A place on a road where a customer waits. `from` and `to` are the crossings at its ends. */
export interface Stop extends Vec { from: number; to: number; curb: Vec }

/** A street food seller. `heading` looks at the road. `ground` is the space the cart and its people take up. */
export interface Stall extends Vec { kind: 'fuchka' | 'jhalmuri'; heading: number; ground: Box }

export interface City {
  blocks: Block[];
  buildings: Building[];
  lanes: Box[];
  poles: Vec[];
  trees: Vec[];
  props: PropSpot[];
  stops: Stop[];
  stalls: Stall[];
  solids: BoxGrid;
}

/** The walled pond in the middle of a park. */
export const POND = 7.9;
export const pondOf = (b: Box): Box => { const x = (b.minX + b.maxX) / 2, z = (b.minZ + b.maxZ) / 2; return { minX: x - POND, maxX: x + POND, minZ: z - POND, maxZ: z + POND }; };

/** Centre of the n-th road, counted from the edge. Roads run the same way in both directions. */
export const roadAt = (n: number) => -HALF + ROAD / 2 + n * PITCH;
/** How high the ground is: footpaths and parks sit above the road. */
export const groundAt = (x: number, z: number) => { const at = (v: number) => (v + HALF) % PITCH; return Math.min(at(x), at(z)) > ROAD ? 0.13 : 0; };
export const CROSSINGS = (BLOCKS + 1) ** 2;
export const crossing = (n: number): Vec => ({ x: roadAt(n % (BLOCKS + 1)), z: roadAt(Math.floor(n / (BLOCKS + 1))) });

export function makeCity(seed: number): City {
  const random = seeded(seed);
  const city: Omit<City, 'solids'> = { blocks: [], buildings: [], lanes: [], poles: [], trees: [], props: [], stops: [], stalls: [] };
  const parks = new Set([7, 16]);

  for (let bz = 0; bz < BLOCKS; bz++) {
    for (let bx = 0; bx < BLOCKS; bx++) {
      const minX = -HALF + ROAD + bx * PITCH, minZ = -HALF + ROAD + bz * PITCH;
      const block: Block = { minX, minZ, maxX: minX + BLOCK, maxZ: minZ + BLOCK, kind: parks.has(bz * BLOCKS + bx) ? 'park' : 'homes' };
      city.blocks.push(block);
      if (block.kind === 'park') plantPark(block, city, random);
      else fillBlock(block, city, random);
    }
  }
  addEdge(city, random);
  addStreetThings(city, random);
  addStops(city);
  addStalls(city, seeded(seed + 900));

  const post = 0.22;
  const trunks = [...city.poles, ...city.trees].map(p => ({ minX: p.x - post, maxX: p.x + post, minZ: p.z - post, maxZ: p.z + post }));
  return { ...city, solids: new BoxGrid([...city.buildings, ...trunks, ...city.blocks.filter(b => b.kind === 'park').map(pondOf)]) };
}

type Draft = Omit<City, 'solids'>;

/** Most blocks get a narrow lane through the middle: a shortcut for anyone brave enough. */
function fillBlock(block: Block, city: Draft, random: Random) {
  const area: Box = { minX: block.minX + FOOTPATH, maxX: block.maxX - FOOTPATH, minZ: block.minZ + FOOTPATH, maxZ: block.maxZ - FOOTPATH };
  if (random() < 0.7) {
    const alongX = random() < 0.5;
    const middle = between(random, -5, 5);
    if (alongX) {
      const z = (area.minZ + area.maxZ) / 2 + middle;
      city.lanes.push({ minX: block.minX, maxX: block.maxX, minZ: z - LANE / 2, maxZ: z + LANE / 2 });
      split({ ...area, maxZ: z - LANE / 2 }, city, random);
      split({ ...area, minZ: z + LANE / 2 }, city, random);
    } else {
      const x = (area.minX + area.maxX) / 2 + middle;
      city.lanes.push({ minX: x - LANE / 2, maxX: x + LANE / 2, minZ: block.minZ, maxZ: block.maxZ });
      split({ ...area, maxX: x - LANE / 2 }, city, random);
      split({ ...area, minX: x + LANE / 2 }, city, random);
    }
  } else split(area, city, random);
}

/** Cuts land into plots until each is the size of one building. */
function split(land: Box, city: Draft, random: Random) {
  const w = land.maxX - land.minX, d = land.maxZ - land.minZ;
  if (Math.max(w, d) > 15) {
    const at = between(random, 0.4, 0.6);
    if (w > d) {
      const x = land.minX + w * at;
      split({ ...land, maxX: x }, city, random);
      split({ ...land, minX: x }, city, random);
    } else {
      const z = land.minZ + d * at;
      split({ ...land, maxZ: z }, city, random);
      split({ ...land, minZ: z }, city, random);
    }
    return;
  }
  city.buildings.push({ ...land, floors: 2 + Math.floor(random() ** 1.6 * 7), tint: random() });
}

function plantPark(block: Block, city: Draft, random: Random) {
  for (let tries = 0; tries < 400 && city.trees.length < 400; tries++) {
    const tree = { x: between(random, block.minX + 4, block.maxX - 4), z: between(random, block.minZ + 4, block.maxZ - 4) };
    const middle = distance(tree, { x: (block.minX + block.maxX) / 2, z: (block.minZ + block.maxZ) / 2 });
    if (middle > 11 && city.trees.every(t => distance(t, tree) > 6.5)) city.trees.push(tree);
  }
}

/** A row of buildings all the way round, so the city has an end but no invisible wall. */
function addEdge(city: Draft, random: Random) {
  for (let side = 0; side < 4; side++) {
    for (let at = -HALF - 14; at < HALF + 14;) {
      const to = Math.min(HALF + 14, at + between(random, 9, 15));
      const near = HALF, far = HALF + 13;
      const box = side === 0 ? { minX: at, maxX: to, minZ: near, maxZ: far }
        : side === 1 ? { minX: at, maxX: to, minZ: -far, maxZ: -near }
        : side === 2 ? { minX: near, maxX: far, minZ: at, maxZ: to }
        : { minX: -far, maxX: -near, minZ: at, maxZ: to };
      city.buildings.push({ ...box, floors: 3 + Math.floor(random() * 6), tint: random() });
      at = to;
    }
  }
}

const inside = (p: Vec, b: Box, margin = 0) => p.x > b.minX - margin && p.x < b.maxX + margin && p.z > b.minZ - margin && p.z < b.maxZ + margin;

function addStreetThings(city: Draft, random: Random) {
  const kinds: PropKind[] = ['crate', 'basket', 'cone', 'stool'];
  for (const block of city.blocks) {
    for (let at = 6; at < BLOCK; at += 18) {
      for (const pole of [{ x: block.minX + at, z: block.minZ + 0.7 }, { x: block.minX + 0.7, z: block.minZ + at }]) {
        if (!city.lanes.some(l => inside(pole, l, 1))) city.poles.push(pole);
      }
    }
    // Heaps of things that fly when you hit them, on footpaths and at the sides of the road.
    for (let heap = 0; heap < 3; heap++) {
      const kind = pick(random, kinds);
      const along = between(random, 5, BLOCK - 5), out = between(random, -1.6, 1.2);
      const spot = pick(random, [
        { x: block.minX + along, z: block.minZ + out }, { x: block.minX + along, z: block.maxZ - out },
        { x: block.minX + out, z: block.minZ + along }, { x: block.maxX - out, z: block.minZ + along },
      ]);
      for (let n = 0; n < 5; n++) city.props.push({ kind, x: spot.x + between(random, -1.3, 1.3), z: spot.z + between(random, -1.3, 1.3) });
    }
  }
}

function addStops(city: Draft) {
  const side = ROAD / 2 - 2.6;
  for (let a = 0; a < CROSSINGS; a++) {
    const col = a % (BLOCKS + 1), row = Math.floor(a / (BLOCKS + 1));
    for (const [b, east] of [[a + 1, true], [a + BLOCKS + 1, false]] as const) {
      if (east ? col === BLOCKS : row === BLOCKS) continue;
      const p = crossing(a), q = crossing(b);
      const mid = { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 };
      // Always beside a block, never against the edge of the city.
      const way = east ? (row === BLOCKS ? -1 : 1) : (col === BLOCKS ? -1 : 1);
      const at = (d: number): Vec => (east ? { x: mid.x, z: mid.z + way * d } : { x: mid.x + way * d, z: mid.z });
      const stop: Stop = { ...at(side), from: a, to: b, curb: at(ROAD / 2 + 1.3) };
      city.stops.push(stop);
    }
  }
  city.props = city.props.filter(p => city.stops.every(s => distance(s, p) > 5));
}

/** Food sellers stand where the footpath meets the road, away from the places where you deliver. */
function addStalls(city: Draft, random: Random) {
  city.blocks.forEach((block, n) => {
    // Parks always have both kinds. Other blocks have one.
    const kinds = block.kind === 'park' ? (['fuchka', 'jhalmuri', 'fuchka', 'jhalmuri'] as const) : ([n % 2 ? 'fuchka' : 'jhalmuri'] as const);
    for (const kind of kinds) for (let tries = 0; tries < 40; tries++) {
      const side = Math.floor(random() * 4), along = between(random, 9, BLOCK - 9), wide = kind === 'fuchka' ? 1.7 : 1.2;
      const [x, z, ox, oz] = ([[block.minX + along, block.minZ, 0, -1], [block.maxX, block.minZ + along, 1, 0], [block.minX + along, block.maxZ, 0, 1], [block.minX, block.minZ + along, -1, 0]] as const)[side];
      const spot = { x: x + ox * 0.75, z: z + oz * 0.75 }, out = 1.35, back = 0.55;
      const ground: Box = { minX: x + (ox ? Math.min(ox * out, -ox * back) : -wide), maxX: x + (ox ? Math.max(ox * out, -ox * back) : wide), minZ: z + (oz ? Math.min(oz * out, -oz * back) : -wide), maxZ: z + (oz ? Math.max(oz * out, -oz * back) : wide) };
      if (city.stops.some(s => distance(s, spot) < 10) || city.stalls.some(s => distance(s, spot) < 9) || city.lanes.some(l => inside(spot, l, 3))) continue;
      city.stalls.push({ kind, ...spot, heading: Math.atan2(ox, oz), ground });
      break;
    }
  });
  city.props = city.props.filter(p => city.stalls.every(s => distance(s, p) > 3));
}
