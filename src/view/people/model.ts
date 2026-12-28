import { BufferAttribute, BufferGeometry, DataTexture, HalfFloatType, DataUtils, LinearFilter, Matrix4, Quaternion, RGBAFormat, SRGBColorSpace, Texture, TextureLoader, Vector3 } from 'three';

/** The people and their recorded movements come from Microsoft Rocketbox (MIT). tools/people.mjs prepares the files. */
export type Move = 'walk' | 'stroll' | 'run' | 'idle' | 'angry' | 'wave' | 'cheer';
export type MadeMove = 'fly' | 'lie' | 'rise' | 'dodge' | 'serve' | 'eat' | 'sit' | 'pedal' | 'signal';
export type Clip = Move | MadeMove;
/** A movement as a list of poses. */
export interface Reel { poses: Pose[]; seconds: number; travel: number }
type Slice = [at: number, count: number];
interface PersonFile {
  name: string; sex: 'm' | 'f'; lungi: boolean; corners: number; rest: number[][]; inverse: number[][];
  position: Slice; normal: Slice; uv: Slice; skinIndex: Slice; skinWeight: Slice; cloth: Slice; near: Slice; far: Slice; tiny: Slice;
}
interface MoveFile { frames: number; seconds: number; travel: number; turns: Slice; hips: Slice }
interface Library { names: string[]; parents: number[]; people: PersonFile[]; moves: Record<'m' | 'f', Record<Move, MoveFile>> }

/** One moment of a body: how every joint is turned inside its parent, and where the hips are. */
export interface Pose { turns: Quaternion[]; hips: Vector3 }
/** Where a movement sits in the table, and how it is played. */
export interface Strip { row: number; frames: number; seconds: number; travel: number }

export interface Model {
  name: string; sex: 'm' | 'f'; lungi: boolean;
  joints: Joints;
  near: BufferGeometry; far: BufferGeometry; tiny: BufferGeometry; picture: Texture;
  move(name: Move, frame: number): Pose;
  strips: Record<Clip, Strip>;
  /** Every frame of every movement, ready for the graphics card: a row per frame, three points per joint. */
  table: DataTexture;
}

export class Joints {
  readonly index: Record<string, number>;
  constructor(readonly names: string[], readonly parents: number[], readonly rest: { position: Vector3; turn: Quaternion }[], readonly inverse: Matrix4[]) {
    this.index = Object.fromEntries(names.map((n, i) => [n.replace('Bip01_', ''), i]));
  }

  /** Works out where each joint is and how it is turned, seen from the feet. */
  place(pose: Pose, turns: Quaternion[], places: Vector3[]) {
    for (let i = 0; i < this.names.length; i++) {
      const p = this.parents[i], turn = (turns[i] ??= new Quaternion()), place = (places[i] ??= new Vector3());
      if (p < 0) { turn.copy(pose.turns[i]); place.copy(pose.hips); continue; }
      turn.multiplyQuaternions(turns[p], pose.turns[i]);
      place.copy(this.rest[i].position).applyQuaternion(turns[p]).add(places[p]);
    }
  }
}

export let cast: Model[] = [];

export async function loadPeople(bake: (model: Omit<Model, 'strips' | 'table'>) => Record<MadeMove, Reel>) {
  const base = `${import.meta.env.BASE_URL}people/`;
  const get = async (file: string) => { const r = await fetch(base + file); if (!r.ok) throw new Error(`Could not load ${file}`); return r; };
  const [lib, bytes] = await Promise.all([get('people.json').then(r => r.json() as Promise<Library>), get('people.bin').then(r => r.arrayBuffer())]);
  const pictures = await Promise.all(lib.people.map(p => new TextureLoader().loadAsync(`${base}${p.name}.webp`)));
  cast = lib.people.map((file, n) => {
    const joints = new Joints(lib.names, lib.parents, file.rest.map(([x, y, z, ...q]) => ({ position: new Vector3(x, y, z), turn: new Quaternion(...(q as [number, number, number, number])) })), file.inverse.map(m => new Matrix4().fromArray(m)));
    const near = new BufferGeometry(), f32 = ([a, c]: Slice) => new Float32Array(bytes, a, c), u8 = ([a, c]: Slice) => new Uint8Array(bytes, a, c), u16 = ([a, c]: Slice) => new Uint16Array(bytes, a, c);
    near.setAttribute('position', new BufferAttribute(f32(file.position), 3));
    near.setAttribute('normal', new BufferAttribute(new Int8Array(bytes, ...file.normal), 3, true));
    near.setAttribute('uv', new BufferAttribute(u16(file.uv), 2, true));
    near.setAttribute('skinIndex', new BufferAttribute(u8(file.skinIndex), 4));
    near.setAttribute('skinWeight', new BufferAttribute(u8(file.skinWeight), 4, true));
    near.setAttribute('cloth', new BufferAttribute(u8(file.cloth), 2, true));
    near.setIndex(new BufferAttribute(u16(file.near), 1));
    const lighter = (corners: Slice) => {
      const g = new BufferGeometry();
      for (const k in near.attributes) g.setAttribute(k, near.attributes[k]);
      return g.setIndex(new BufferAttribute(u16(corners), 1));
    };
    const picture = pictures[n];
    picture.colorSpace = SRGBColorSpace;
    picture.anisotropy = 4;
    const moves = lib.moves[file.sex], many = lib.names.length;
    const move = (name: Move, frame: number): Pose => {
      const m = moves[name], q = new Int16Array(bytes, m.turns[0], m.turns[1]), h = f32(m.hips), at = frame * many * 4;
      return { hips: new Vector3().fromArray(h, frame * 3), turns: lib.names.map((_, i) => new Quaternion().fromArray(q, at + i * 4).normalize()) };
    };
    const recorded = Object.fromEntries((Object.keys(moves) as Move[]).map(k => [k, { poses: Array.from({ length: moves[k].frames + 1 }, (_, f) => move(k, f)), seconds: moves[k].seconds, travel: moves[k].travel }]));
    const start = { name: file.name, sex: file.sex, lungi: file.lungi, joints, near, far: lighter(file.far), tiny: lighter(file.tiny), picture, move };
    return { ...start, ...table(joints, { ...recorded, ...bake(start) } as Record<Clip, Reel>) };
  });
}

function table(joints: Joints, clips: Record<Clip, Reel>) {
  const many = joints.names.length, rows = Object.values(clips).reduce((n, c) => n + c.poses.length, 0), width = many * 3, data = new Uint16Array(width * rows * 4);
  const strips = {} as Record<Clip, Strip>, turns: Quaternion[] = [], places: Vector3[] = [], m = new Matrix4(), one = new Vector3(1, 1, 1);
  let row = 0;
  for (const [name, clip] of Object.entries(clips) as [Clip, Reel][]) {
    strips[name] = { row, frames: clip.poses.length - 1, seconds: clip.seconds, travel: clip.travel };
    for (const pose of clip.poses) {
      joints.place(pose, turns, places);
      for (let i = 0; i < many; i++) {
        const e = m.compose(places[i], turns[i], one).multiply(joints.inverse[i]).elements, at = (row * width + i * 3) * 4;
        for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) data[at + r * 4 + c] = DataUtils.toHalfFloat(e[c * 4 + r]);
      }
      row++;
    }
  }
  const t = new DataTexture(data, width, rows, RGBAFormat, HalfFloatType);
  t.minFilter = t.magFilter = LinearFilter;
  t.needsUpdate = true;
  return { strips, table: t };
}
