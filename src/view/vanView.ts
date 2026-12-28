import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, TorusGeometry, Vector3 } from 'three';
import { CRATES, FEEL, type Van } from '../sim/van';
import { LOOK } from './look';
import { Driver } from './driver';
import { flat, part } from './parts';
import { bumps } from './surfaces';
import { planks, soft, vanArt } from './textures';

const WHEEL = 0.44;

/** Bare wood, shared by the crates and the bed of the van. */
const woodGrain = (() => {
  let made: MeshStandardMaterial | null = null;
  return () => {
    if (made) return made;
    const map = planks();
    return (made = new MeshStandardMaterial({ map, normalMap: bumps(map.image, 1.6), color: '#c08f60', roughness: 0.8 }));
  };
})();

export function makeCrate(): Group {
  const g = new Group(), wood = woodGrain(), dark = flat('#5d3f29');
  g.add(part(new BoxGeometry(0.7, 0.36, 0.5), dark, 0, 0.19, 0));
  for (const y of [0.07, 0.2, 0.33]) g.add(part(new BoxGeometry(0.76, 0.09, 0.56), wood, 0, y, 0));
  return g;
}

/** The battery rickshaw-van. It looks along +z, the same way as the rules. */
export class VanView {
  readonly root = new Group();
  private body = new Group();
  private fork = new Group();
  private cargo = new Group();
  private wheels: Group[] = [];
  private crates: Group[] = [];

  private driver = new Driver();
  private popped = 1;

  /** New crates land with a small bounce. */
  pop() { this.popped = 0; }

  constructor() {
    const metal = flat(LOOK.metal, 0.5), green = flat(LOOK.vanBody, 0.32), yellow = flat(LOOK.vanYellow, 0.38), wood = woodGrain();
    const art = new MeshStandardMaterial({ map: vanArt(), roughness: 0.32 });
    const { body } = this;

    body.add(part(new BoxGeometry(1.24, 0.09, 1.9), wood, 0, 0.8, -0.72));
    for (const x of [-0.64, 0.64]) {
      const panel = part(new BoxGeometry(0.05, 0.3, 1.9), green, x, 0.72, -0.72);
      const picture = new Mesh(new BoxGeometry(0.012, 0.27, 1.84), art);
      picture.position.set(x + Math.sign(x) * 0.03, 0.72, -0.72);
      body.add(panel, picture, part(new BoxGeometry(0.06, 0.05, 1.94), yellow, x, 0.89, -0.72));
    }
    const back = new Mesh(new BoxGeometry(1.26, 0.3, 0.012), art);
    back.position.set(0, 0.72, -1.69);
    body.add(back, part(new BoxGeometry(1.3, 0.05, 0.06), yellow, 0, 0.89, -1.68));
    for (const x of [-0.45, 0.45]) body.add(part(new BoxGeometry(0.16, 0.08, 0.04), flat('#e0442f', 0.35), x, 0.5, -1.7));
    // Frame, battery box and seat.
    const beam = part(new CylinderGeometry(0.045, 0.045, 1.5, 8), metal, 0, 0.72, 0.62);
    beam.rotation.x = Math.PI / 2 - 0.12;
    body.add(beam, part(new BoxGeometry(0.72, 0.34, 0.42), green, 0, 0.55, -0.1), part(new BoxGeometry(0.42, 0.1, 0.42), flat('#7a2a24'), 0, 1.0, 0.36), part(new CylinderGeometry(0.05, 0.05, 0.3, 8), metal, 0, 0.83, 0.36));
    this.driver.root.position.set(0, 1.13, 0.33);
    body.add(this.driver.root, part(new BoxGeometry(0.56, 0.04, 0.34), wood, 0, 0.6, 0.86));

    this.fork.position.set(0, 0, 1.2);
    const stem = part(new CylinderGeometry(0.04, 0.04, 1.0, 8), metal, 0, 0.92, -0.1);
    stem.rotation.x = -0.2;
    const bar = part(new CylinderGeometry(0.03, 0.03, 0.78, 8), metal, 0, 1.4, -0.22);
    bar.rotation.z = Math.PI / 2;
    const lamp = part(new CylinderGeometry(0.1, 0.07, 0.12, 12), new MeshStandardMaterial({ color: '#fff3d0', emissive: '#ffd98a', emissiveIntensity: 0.9 }), 0, 1.2, 0.02);
    lamp.rotation.x = Math.PI / 2;
    const guard = part(new TorusGeometry(WHEEL + 0.06, 0.05, 6, 14, Math.PI), green, 0, WHEEL, 0);
    guard.rotation.y = Math.PI / 2;
    this.fork.add(stem, bar, lamp, guard);
    body.add(this.fork);

    this.addWheel(this.fork, 0, 0);
    this.addWheel(this.root, 0.72, -0.95);
    this.addWheel(this.root, -0.72, -0.95);
    body.add(this.cargo);
    this.cargo.position.set(0, 0.85, -0.78);
    for (let n = 0; n < CRATES; n++) {
      const crate = makeCrate();
      this.crates.push(crate);
      this.cargo.add(crate);
    }
    // Shade under the van, where the sky can't reach.
    const under = new Mesh(new PlaneGeometry(2.5, 4.1).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: soft(), color: '#0d0b0c', transparent: true, opacity: 0.75, depthWrite: false }));
    under.position.set(0, 0.025, -0.15);
    this.root.add(body, under);
  }

  private addWheel(to: Group, x: number, z: number) {
    const wheel = new Group();
    const tyre = part(new TorusGeometry(WHEEL - 0.05, 0.055, 8, 22), flat(LOOK.rubber));
    const hub = part(new CylinderGeometry(0.07, 0.07, 0.14, 10), flat(LOOK.vanYellow, 0.5));
    hub.rotation.x = Math.PI / 2;
    wheel.add(tyre, hub);
    const steel = flat('#b9bcbc', 0.35);
    for (let n = 0; n < 6; n++) {
      const spoke = part(new CylinderGeometry(0.011, 0.011, (WHEEL - 0.06) * 2, 4), steel);
      spoke.rotation.z = (n * Math.PI) / 6;
      wheel.add(spoke);
    }
    const mount = new Group();
    mount.position.set(x, WHEEL, z);
    mount.rotation.y = Math.PI / 2;
    mount.add(wheel);
    to.add(mount);
    this.wheels.push(wheel);
  }

  update(van: Van, x: number, z: number, heading: number, time: number, dt: number) {
    const speed = Math.abs(van.forward);
    this.root.position.set(x, 0, z);
    this.root.rotation.y = heading;
    this.body.rotation.z = -van.lean * 1.15;
    this.body.position.y = Math.sin(time * 31) * 0.008 * Math.min(1, speed / 4) + Math.sin(time * 17) * 0.006 * Math.min(1, speed / 8);
    this.fork.rotation.y = van.steer * 1.25;
    this.root.updateMatrixWorld(true);
    const grip = (side: number) => this.fork.localToWorld(new Vector3(side * 0.32, 1.4, -0.22));
    this.driver.ride(van.steer, van.lean, Math.min(1, speed / FEEL.topSpeed), [grip(1), grip(-1)], time, dt);
    for (const w of this.wheels) w.rotation.z -= (van.forward / WHEEL) * dt;
    this.popped = Math.min(1, this.popped + dt / 0.32);
    const m = this.popped - 1, ease = 1 + 2.7 * m ** 3 + 1.7 * m ** 2;
    this.cargo.scale.set(1.2 - 0.2 * ease, 0.4 + 0.6 * ease, 1.2 - 0.2 * ease);
    this.crates.forEach((crate, n) => {
      crate.visible = n < van.crates;
      const top = n === 2;
      crate.position.set(van.sway * (top ? 0.75 : 0.28), top ? 0.4 : 0, top ? 0 : n ? 0.36 : -0.36);
      crate.rotation.set(0, [0.06, -0.08, 0.3][n], -van.sway * (top ? 0.75 : 0.25));
    });
  }
}
