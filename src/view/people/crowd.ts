import { type BufferGeometry, BufferGeometry as Geometry, type Camera, Color, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Object3D, type Vector3 } from 'three';
import { detail } from '../quality';
import { groundAt } from '../../sim/city';
import type { Walker } from '../../sim/walkers';
import { clothes, shade } from './cloth';
import { cast, type Clip, type Model } from './model';

/** Someone who isn't walking anywhere: a customer. */
export interface Actor { look: number; clip: Clip; x: number; z: number; heading: number }

/** Colours that are common on a Dhaka street. They dye white and grey cloth. */
const TOPS = ['#f1ece0', '#a9c7d6', '#d98f7c', '#9cc0ae', '#e3c98d', '#b9a3c4', '#d8d2c6', '#8fa9c0'], LUNGIS = ['#7fa0cf', '#b98573', '#86b08e', '#b29cc4', '#cfc6b6'], KAMEEZ = ['#b0566a', '#4f8f8a', '#c79a4e', '#6c78b0', '#8f5f8f', '#7f9a5e'];
/** Traffic police. */
const SHIRT = new Color('#b9cbe6'), TROUSERS = new Color('#2a3350');
/** Past this the haze hides them. */
const SEEN = 85, BLEND = 0.2;
/** Nearer than this people get every detail, and past this only a rough shape. */
const fine = () => (detail.rich ? 11 : 6), rough = () => (detail.rich ? 30 : 18);

export const wears = (look: number, model: Model) => {
  const pick = (list: string[], salt: number) => list[Math.floor(((look * salt) % 1) * list.length)];
  return { top: new Color(pick(model.sex === 'f' ? KAMEEZ : TOPS, 31)), low: new Color(pick(LUNGIS, 17)) };
};
export const modelFor = (look: number) => cast[Math.floor(((look * 13) % 1) * cast.length)];

/** One level of detail of one person, drawn many times at once. */
class Copies {
  readonly mesh: InstancedMesh;
  private pose: InstancedBufferAttribute; private top: InstancedBufferAttribute; private low: InstancedBufferAttribute;
  used = 0;

  constructor(model: Model, shape: BufferGeometry, most: number, simple: boolean, shadow: boolean) {
    const g = new Geometry(), list = () => { const a = new InstancedBufferAttribute(new Float32Array(most * 3), 3); a.setUsage(DynamicDrawUsage); return a; };
    for (const k in shape.attributes) g.setAttribute(k, shape.attributes[k]);
    g.setIndex(shape.index);
    g.setAttribute('pose', (this.pose = list())); g.setAttribute('topColor', (this.top = list())); g.setAttribute('lowColor', (this.low = list()));
    this.mesh = new InstancedMesh(g, clothes(model.picture, { crowd: true, simple, table: model.table }), most);
    this.mesh.customDepthMaterial = shade({ crowd: true, simple, table: model.table });
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.castShadow = this.mesh.receiveShadow = shadow;
    this.mesh.frustumCulled = false;
  }

  add(place: Matrix4, before: number, now: number, blend: number, top: Color, low: Color) {
    const n = this.used++;
    this.mesh.setMatrixAt(n, place); this.pose.setXYZ(n, before, now, blend);
    this.top.setXYZ(n, top.r, top.g, top.b); this.low.setXYZ(n, low.r, low.g, low.b);
  }

  flush() {
    this.mesh.count = this.used; this.mesh.visible = this.used > 0; this.used = 0;
    if (this.mesh.visible) this.mesh.instanceMatrix.needsUpdate = this.pose.needsUpdate = this.top.needsUpdate = this.low.needsUpdate = true;
  }

  dispose() { (this.mesh.material as { dispose(): void }).dispose(); this.mesh.customDepthMaterial!.dispose(); this.mesh.geometry.dispose(); this.mesh.dispose(); }
}

interface Person { model: Model; top: Color; low: Color; clip: Clip; since: number; row: number; before: number; blend: number }

/** Everyone on foot. Their bodies are bent on the graphics card, so many can walk at once. */
export class Crowd {
  readonly root = new Group();
  private kinds = new Map<Model, Record<'near' | 'far' | 'tiny', Copies>>();
  private people: Person[];
  private actors = new WeakMap<Actor, Person>();
  private body = new Object3D();
  private heads = new WeakMap<Walker, number>();

  constructor(walkers: readonly Walker[]) {
    this.people = walkers.map(w => { const p = this.person(w.look); if (w.job?.does === 'signal') { p.top = SHIRT; p.low = TROUSERS; } return p; });
    for (const model of cast) {
      const most = this.people.filter(p => p.model === model).length + 3, kind = { near: new Copies(model, model.near, most, false, true), far: new Copies(model, model.far, most, true, true), tiny: new Copies(model, model.tiny, most, true, false) };
      this.kinds.set(model, kind);
      this.root.add(kind.near.mesh, kind.far.mesh, kind.tiny.mesh);
    }
    this.body.rotation.order = 'YXZ';
  }

  private person(look: number): Person {
    const model = modelFor(look), { top, low } = wears(look, model);
    return { model, top, low, clip: 'idle', since: look * 5, row: model.strips.idle.row, before: 0, blend: 1 };
  }

  /** Changes to another movement by melting the old pose into the new one. `at` is how far through it they are, or empty to let it play. */
  private play(p: Person, clip: Clip, dt: number, at?: number) {
    if (clip !== p.clip) { p.before = p.row; p.blend = 0; p.clip = clip; p.since = 0; }
    p.since += dt;
    p.blend = Math.min(1, p.blend + dt / BLEND);
    const s = p.model.strips[clip], part = at ?? p.since / s.seconds, once = clip === 'rise' || clip === 'lie';
    p.row = s.row + (once ? Math.min(1, part) : part - Math.floor(part)) * s.frames;
  }

  update(walkers: readonly Walker[], actors: readonly Actor[], camera: Camera, dt: number) {
    const { body } = this, eye = camera.position, e = camera.matrixWorld.elements, fx = -e[8], fz = -e[10];
    const draw = (p: Person, far: number) => {
      body.updateMatrix();
      this.kinds.get(p.model)![far < fine() ? 'near' : far < rough() ? 'far' : 'tiny'].add(body.matrix, p.before, p.row, p.blend * p.blend * (3 - 2 * p.blend), p.top, p.low);
    };
    walkers.forEach((w, i) => {
      if (w.away) return;
      const dx = w.x - eye.x, dz = w.z - eye.z, far = Math.hypot(dx, dz);
      if (far > SEEN || dx * fx + dz * fz < -14) return;
      const p = this.people[i], { strips } = p.model, size = 0.94 + ((w.look * 7) % 1) * 0.1;
      const KERB = groundAt(w.x, w.z);
      body.position.set(w.x, KERB + Math.sin(w.hop * Math.PI) * 0.22 + (w.job?.does === 'signal' && w.fall === 'no' && w.ox === 0 ? 0.11 : 0), w.z);
      body.rotation.set(0, w.heading, 0);
      body.scale.setScalar(size);
      if (w.ride?.on) {
        const { vehicle, does, up } = w.ride;
        body.position.y = up;
        body.scale.setScalar(does === 'sit' && vehicle.kind === 'cng' ? 0.86 : 0.94);
        // One turn of the pedals moves a rickshaw about four metres.
        this.play(p, does, dt, does === 'pedal' ? vehicle.rolled / 4 : undefined);
      } else if (w.fall === 'rise') this.play(p, 'rise', dt, w.clock / strips.rise.seconds);
      else if (w.fall !== 'no' && w.fall !== 'angry') {
        this.play(p, w.fall, dt);
        // Tip over round the middle of the body and not round the feet.
        const down = Math.min(1, Math.abs(Math.sin(w.tilt))), middle = 0.9 * (1 - down) + 0.12 * down, half = 0.9 * size;
        body.rotation.x = w.tilt;
        body.position.set(w.x - Math.sin(w.heading) * Math.sin(w.tilt) * half, KERB + w.y + middle - Math.cos(w.tilt) * half, w.z - Math.cos(w.heading) * Math.sin(w.tilt) * half);
      } else if (w.fall === 'angry') this.play(p, 'angry', dt);
      else if (w.scared) this.play(p, 'dodge', dt);
      else if (w.ride) this.play(p, 'idle', dt);
      else if (w.march?.groom) {
        // The guests walk while the rickshaw rolls. When it stops, they dance.
        const { groom, does } = w.march, goes = groom.speed > 0.3;
        this.play(p, goes ? 'stroll' : does === 'follow' ? (w.look * 53 % 1 < 0.5 ? 'cheer' : 'idle') : does === 'drum' ? 'idle' : 'cheer', dt, goes ? groom.rolled / (strips.stroll.travel * size) + w.look * 9 : undefined);
      }
      else if (w.job) this.play(p, w.job.cart && w.job.cart.state !== 'stand' ? (w.job.does === 'serve' && far < 25 ? 'angry' : 'idle') : Math.hypot(w.ox, w.oz) > 0.05 ? 'walk' : w.job.does, dt);
      else {
        // The feet move exactly as far as the ground does, so they don't slide.
        const clip = Math.abs(w.pace) > 1.12 ? 'walk' : 'stroll';
        this.play(p, clip, dt, (w.along * Math.sign(w.pace)) / (strips[clip].travel * size) + w.look * 9);
      }
      draw(p, far);
    });
    for (const a of actors) {
      const far = Math.hypot(a.x - eye.x, a.z - eye.z);
      if (far > SEEN) continue;
      let p = this.actors.get(a);
      if (!p) this.actors.set(a, (p = this.person(a.look)));
      this.play(p, a.clip, dt);
      body.position.set(a.x, groundAt(a.x, a.z), a.z); body.rotation.set(0, a.heading, 0); body.scale.setScalar(1);
      draw(p, far);
    }
    for (const kind of this.kinds.values()) for (const c of Object.values(kind)) c.flush();
  }

  /** Where a cap sits on someone who stands still. */
  headTop(w: Walker) {
    const { joints, move } = modelFor(w.look), size = 0.94 + ((w.look * 7) % 1) * 0.1, places: Vector3[] = [];
    let high = this.heads.get(w);
    if (!high) { joints.place(move('idle', 0), [], places); this.heads.set(w, (high = places[joints.index.Head].y + 0.12)); }
    return groundAt(w.x, w.z) + (w.ox === 0 ? 0.11 : 0) + high * size;
  }

  /** The shapes and pictures are shared between runs; only the lists of who stands where are thrown away. */
  dispose() { for (const kind of this.kinds.values()) for (const c of Object.values(kind)) c.dispose(); }
}
