import { Mesh, MeshStandardMaterial } from 'three';

export const flat = (color: string, roughness = 0.85) => new MeshStandardMaterial({ color, roughness });

export function part(geometry: ConstructorParameters<typeof Mesh>[0], material: MeshStandardMaterial, x = 0, y = 0, z = 0) {
  const m = new Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}
