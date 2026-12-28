import { BoxGeometry, CapsuleGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, SphereGeometry } from 'three';
import { LOOK } from './look';

export const flat = (color: string, roughness = 0.85) => new MeshStandardMaterial({ color, roughness });

export function part(geometry: ConstructorParameters<typeof Mesh>[0], material: MeshStandardMaterial, x = 0, y = 0, z = 0) {
  const m = new Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

export interface Person { body: Group; arm: Group }

/** A small stylised person, 1.7 m tall, feet at zero. `sitting` folds the legs for the driver. */
export function makePerson(shirt: string, lungi: string, sitting = false): Person {
  const body = new Group();
  const skin = flat(LOOK.skin), top = flat(shirt), cloth = flat(lungi);
  const hip = sitting ? 0.12 : 0.82;
  if (sitting) {
    const lap = part(new CapsuleGeometry(0.19, 0.3, 4, 10), cloth, 0, hip, 0.2);
    lap.rotation.x = Math.PI / 2;
    body.add(lap, part(new CylinderGeometry(0.06, 0.05, 0.5, 8), skin, 0.12, hip - 0.28, 0.42), part(new CylinderGeometry(0.06, 0.05, 0.5, 8), skin, -0.12, hip - 0.28, 0.42));
  } else {
    body.add(part(new CylinderGeometry(0.2, 0.25, 0.75, 10), cloth, 0, 0.5, 0), part(new BoxGeometry(0.34, 0.1, 0.28), skin, 0, 0.06, 0.03));
  }
  body.add(part(new CapsuleGeometry(0.2, 0.34, 4, 10), top, 0, hip + 0.32, 0));
  body.add(part(new SphereGeometry(0.16, 14, 10), skin, 0, hip + 0.82, 0.02));
  const hair = part(new SphereGeometry(0.172, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), flat('#231c1a'), 0, hip + 0.84, -0.01);
  hair.rotation.x = -0.25;
  body.add(hair);
  const arm = new Group();
  arm.position.set(0.25, hip + 0.5, 0);
  arm.add(part(new CylinderGeometry(0.055, 0.045, 0.56, 8), top, 0, -0.26, 0), part(new SphereGeometry(0.06, 8, 6), skin, 0, -0.57, 0));
  const other = arm.clone();
  other.position.x = -0.25;
  if (sitting) { arm.rotation.x = other.rotation.x = -1.15; }
  body.add(arm, other);
  return { body, arm };
}
