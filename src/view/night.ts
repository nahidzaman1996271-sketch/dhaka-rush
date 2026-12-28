import { AdditiveBlending, BoxGeometry, Color, Group, InstancedMesh, MeshBasicMaterial, type MeshStandardMaterial, Object3D, PlaneGeometry, SpotLight } from 'three';
import { soft } from './textures';

/** Round patch of lamp light on the ground. Cheap: real lamps would cost far too much for a whole city. */
export const poolShape = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
export const poolLight = new MeshBasicMaterial({ map: soft(), color: '#ffb562', transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, fog: false });
const bulb = new MeshBasicMaterial({ color: '#6f6a5c' }), OFF = new Color('#a09a88'), ON = new Color(4.2, 2.9, 1.5);

/** Makes something shine by itself after dark, as if a lamp hung over it. How dark it is comes in through the fog colour. */
export function ownLight(material: MeshStandardMaterial, power: number) {
  material.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(1.1, .86, .58) * fogColor.r * ${power.toFixed(2)};`); };
  material.customProgramCacheKey = () => `own${power}`;
  return material;
}

/** Street lamps: `lamps` are the bulbs. */
export function makeLamps(lamps: readonly { x: number; y: number; z: number; turn: number }[]) {
  const root = new Group(), o = new Object3D(), pools = new InstancedMesh(poolShape, poolLight, lamps.length), bulbs = new InstancedMesh(new BoxGeometry(0.16, 0.04, 0.42), bulb, lamps.length);
  lamps.forEach((l, n) => {
    o.rotation.y = l.turn;
    o.position.set(l.x, l.y, l.z); o.scale.setScalar(1); o.updateMatrix(); bulbs.setMatrixAt(n, o.matrix);
    o.position.y = 0.15; o.scale.setScalar(7.5); o.updateMatrix(); pools.setMatrixAt(n, o.matrix);
  });
  pools.renderOrder = 6;
  return root.add(pools, bulbs);
}

/** The van's front lamp. */
export function makeHeadlight() {
  const light = new SpotLight('#ffe2ae', 0, 34, 0.52, 0.85, 1.6);
  light.position.set(0, 1.2, 1.35);
  light.target.position.set(0, 0.1, 9);
  return light;
}

export function setLamps(night: number, headlight: SpotLight) {
  const on = Math.max(0, Math.min(1, (night - 0.35) / 0.35));
  poolLight.opacity = on * 0.42;
  poolLight.visible = on > 0;
  bulb.color.lerpColors(OFF, ON, on);
  headlight.intensity = on * 130;
}
