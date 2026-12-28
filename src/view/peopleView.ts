import { Color, DynamicDrawUsage, Group, InstancedMesh } from 'three';
import type { Walker } from '../sim/walkers';
import { figureParts, Skeleton, type Colors, type Kind, type Part } from './figure';

const TOPS = ['#e6e0d2', '#8fb0ba', '#c4604c', '#6d9a8c', '#e0b75c', '#a5839e', '#d3c3a6', '#58788f'];
const CLOTHS: Record<Kind, string[]> = {
  lungi: ['#5d7fa8', '#8a5a4a', '#5f8a6a', '#8b7a9c'], trousers: ['#454c58', '#5d5348', '#6f6a60', '#39424a'], saree: ['#b8483e', '#2f7f74', '#c98a2e', '#7a4a7c', '#3f649a'],
};
const SKINS = ['#8a5a3c', '#a06d4a', '#744a30', '#b27f5c'], HAIRS = ['#1f1816', '#2a201d', '#241b18', '#7d7672'];
const KINDS: Kind[] = ['lungi', 'trousers', 'saree'];
/** Past this the haze hides them. */
const SEEN = 85;

export function looks(seed: number): { kind: Kind; colors: Colors } {
  const from = (list: string[], salt: number) => list[Math.floor(((seed * salt) % 1) * list.length)];
  const kind = KINDS[Math.floor(((seed * 13) % 1) * 3)];
  return { kind, colors: { skin: from(SKINS, 53), top: from(TOPS, 31), cloth: from(CLOTHS[kind], 17), hair: from(HAIRS, 71) } };
}

interface Set_ { parts: (Part & { mesh: InstancedMesh })[]; used: number }
const kits = new Map<Kind, Part[]>();

/** Everyone on the footpaths. People of one kind share their meshes, and only the ones in sight are drawn. */
export class PeopleView {
  readonly root = new Group();
  private sets = {} as Record<Kind, Set_>;
  private body = new Skeleton();
  private people: { kind: Kind; colors: Record<keyof Colors, Color> }[];

  constructor(walkers: readonly Walker[]) {
    this.people = walkers.map(w => { const { kind, colors } = looks(w.look); return { kind, colors: Object.fromEntries(Object.entries(colors).map(([k, v]) => [k, new Color(v)])) as Record<keyof Colors, Color> }; });
    for (const kind of KINDS) {
      if (!kits.has(kind)) kits.set(kind, figureParts(kind));
      const most = this.people.filter(p => p.kind === kind).length;
      this.sets[kind] = { used: 0, parts: kits.get(kind)!.map(p => {
        const mesh = new InstancedMesh(p.geometry, p.material, most);
        mesh.setColorAt(0, new Color());
        mesh.instanceMatrix.setUsage(DynamicDrawUsage);
        mesh.instanceColor!.setUsage(DynamicDrawUsage);
        mesh.castShadow = true;
        mesh.frustumCulled = false;
        mesh.count = 0;
        this.root.add(mesh);
        return { ...p, mesh };
      }) };
    }
  }

  update(walkers: readonly Walker[], x: number, z: number, heading: number, time: number) {
    for (const kind of KINDS) this.sets[kind].used = 0;
    const { body } = this, fx = Math.sin(heading), fz = Math.cos(heading);
    walkers.forEach((w, i) => {
      const dx = w.x - x, dz = w.z - z;
      if (Math.hypot(dx, dz) > SEEN || dx * fx + dz * fz < -22) return;
      body.root.position.set(w.x, 0.145 + Math.sin(w.hop * Math.PI) * 0.42, w.z);
      body.root.rotation.set(0, w.heading, 0, 'YXZ');
      body.root.scale.setScalar(0.92 + ((w.look * 7) % 1) * 0.13);
      body.walk(w.along * Math.sign(w.pace) * 4.4 + w.look * 9, w.scared ? 0.25 : 1);
      if (w.scared) body.alarm(Math.sin(time * 20 + w.look * 9));
      if (w.fall !== 'no') this.fallen(w, time);
      body.root.updateMatrixWorld(true);
      const { kind, colors } = this.people[i], set = this.sets[kind];
      for (const p of set.parts) { p.mesh.setMatrixAt(set.used, body.bones[p.bone].matrixWorld); p.mesh.setColorAt(set.used, colors[p.tint]); }
      set.used++;
    });
    for (const kind of KINDS) for (const { mesh } of this.sets[kind].parts) {
      mesh.count = this.sets[kind].used;
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = true;
    }
  }

  /** Tips the body over round its middle and not round its feet. */
  private fallen(w: Walker, time: number) {
    const { root } = this.body;
    if (w.fall === 'angry') { this.body.walk(0, 0); this.body.scold(time); return; }
    if (w.fall === 'rise') this.body.walk(0, 0); else this.body.tumble(time + w.look * 9, w.fall === 'fly' ? 1 : 0);
    const down = Math.min(1, Math.abs(Math.sin(w.tilt))), middle = 0.88 * (1 - down) + 0.17 * down;
    root.rotation.x = w.tilt;
    root.position.set(w.x - Math.sin(w.heading) * Math.sin(w.tilt) * 0.88, 0.12 + w.y + middle - Math.cos(w.tilt) * 0.88, w.z - Math.cos(w.heading) * Math.sin(w.tilt) * 0.88);
  }

  /** The shapes are shared between runs; only the lists of who stands where are thrown away. */
  dispose() { for (const kind of KINDS) for (const { mesh } of this.sets[kind].parts) mesh.dispose(); }
}
