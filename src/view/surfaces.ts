import { CanvasTexture, Color, DataTexture, RepeatWrapping, RGBAFormat, LinearFilter, LinearMipmapLinearFilter, MeshStandardMaterial, NoColorSpace, ShaderChunk, Vector3 } from 'three';
import { HALF, PITCH, ROAD } from '../sim/city';
import { seeded } from '../sim/math';
import { LOOK } from './look';

export const SUN = new Vector3(-46, 50, 34).normalize();

const vec3 = (v: { x: number; y: number; z: number }) => `vec3(${v.x.toFixed(4)}, ${v.y.toFixed(4)}, ${v.z.toFixed(4)})`;
const rgb = (hex: string) => { const c = new Color(hex); return vec3({ x: c.r, y: c.g, z: c.b }); };

/** How much warm light hangs in the air in a given direction. The sky and the haze share it, so they always meet. */
export const AIR = `
vec3 airColor(vec3 dir) {
  float s = max(dot(normalize(vec3(dir.x, dir.y * .5, dir.z)), normalize(vec3(${SUN.x.toFixed(4)}, ${(SUN.y * 0.5).toFixed(4)}, ${SUN.z.toFixed(4)}))), 0.);
  return mix(${rgb(LOOK.haze)}, ${rgb(LOOK.glow)}, pow(s, 3.) * .85) * (1. + .35 * pow(s, 6.));
}`;

/** Haze that glows towards the sun instead of one flat fog colour. Must run before any material is compiled. */
export function installHaze() {
  ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth;\n varying vec3 vFogDir;\n#endif';
  ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vFogDepth = -mvPosition.z;\n vFogDir = transpose(mat3(viewMatrix)) * mvPosition.xyz;\n#endif';
  ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG\n uniform vec3 fogColor;\n varying float vFogDepth;\n varying vec3 vFogDir;\n uniform float fogNear;\n uniform float fogFar;\n${AIR}\n#endif`;
  ShaderChunk.fog_fragment = '#ifdef USE_FOG\n float fogFactor = smoothstep(fogNear, fogFar, vFogDepth);\n gl_FragColor.rgb = mix(gl_FragColor.rgb, airColor(normalize(vFogDir)), fogFactor * .92);\n#endif';
}

/** Tiling noise with four different patterns in its colour channels. Everything dirty or damp in the city reads from it. */
const NOISE = 256;
let shared: DataTexture | null = null;
export function noise(): DataTexture {
  if (shared) return shared;
  const data = new Uint8Array(NOISE * NOISE * 4);
  for (let channel = 0; channel < 4; channel++) {
    const random = seeded(31 + channel), sum = new Float32Array(NOISE * NOISE);
    let weight = 0;
    for (let cells = 4, power = 1; cells <= 128; cells *= 2, power *= 0.55) {
      const grid = Array.from({ length: cells * cells }, random);
      const at = (x: number, y: number) => grid[(y % cells) * cells + (x % cells)];
      for (let y = 0; y < NOISE; y++) for (let x = 0; x < NOISE; x++) {
        const gx = (x / NOISE) * cells, gy = (y / NOISE) * cells, ix = Math.floor(gx), iy = Math.floor(gy);
        const fx = (gx - ix) ** 2 * (3 - 2 * (gx - ix)), fy = (gy - iy) ** 2 * (3 - 2 * (gy - iy));
        const a = at(ix, iy) * (1 - fx) + at(ix + 1, iy) * fx, b = at(ix, iy + 1) * (1 - fx) + at(ix + 1, iy + 1) * fx;
        sum[y * NOISE + x] += (a * (1 - fy) + b * fy) * power;
      }
      weight += power;
    }
    sum.forEach((v, n) => { data[n * 4 + channel] = (v / weight) * 255; });
  }
  shared = new DataTexture(data, NOISE, NOISE, RGBAFormat);
  shared.wrapS = shared.wrapT = RepeatWrapping;
  shared.magFilter = LinearFilter;
  shared.minFilter = LinearMipmapLinearFilter;
  shared.generateMipmaps = true;
  shared.anisotropy = 4;
  shared.needsUpdate = true;
  return shared;
}

/** Bumps for the light to catch, worked out from how bright each spot of a picture is. */
export function bumps(from: HTMLCanvasElement, strength: number): CanvasTexture {
  const { width: w, height: h } = from, out = document.createElement('canvas');
  out.width = w; out.height = h;
  const c = out.getContext('2d')!, src = from.getContext('2d')!.getImageData(0, 0, w, h).data, img = c.createImageData(w, h);
  const high = (x: number, y: number) => src[(((y + h) % h) * w + ((x + w) % w)) * 4 + 1] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (high(x - 1, y) - high(x + 1, y)) * strength, dy = (high(x, y + 1) - high(x, y - 1)) * strength;
    const size = Math.hypot(dx, dy, 1), n = (y * w + x) * 4;
    img.data[n] = (dx / size) * 127 + 128; img.data[n + 1] = (dy / size) * 127 + 128; img.data[n + 2] = (1 / size) * 127 + 128; img.data[n + 3] = 255;
  }
  c.putImageData(img, 0, 0);
  return plain(out);
}

/** The same picture read as numbers and not as colours: dark glass is smooth, pale plaster is rough. */
export function plain(from: HTMLCanvasElement): CanvasTexture {
  const t = new CanvasTexture(from);
  t.colorSpace = NoColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

const GROUND = `
  vec2 p = vWorld.xz;
  vec4 wide = texture2D(grime, p * .021), close = texture2D(grime, p * .19);
  vec2 lane = abs(mod(p + ${(HALF - ROAD / 2 + PITCH / 2).toFixed(2)}, ${PITCH.toFixed(1)}) - ${(PITCH / 2).toFixed(1)});
  float across = min(lane.x, lane.y), gutter = smoothstep(${(ROAD / 2 - 2.2).toFixed(2)}, ${(ROAD / 2).toFixed(2)}, across);
  float worn = smoothstep(.9, 0., abs(across - 2.1)) + smoothstep(.9, 0., abs(across - 4.3));
  diffuseColor.rgb *= .62 + wide.r * .5 + close.g * .28;
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.32, 1.27, 1.2), worn * wide.b * .6);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.21, .165, .115), gutter * smoothstep(.25, .75, close.b) * .6);
  damp = smoothstep(.575, .63, wide.g * .8 + close.r * .2 + gutter * .045);
  diffuseColor.rgb *= 1. - .55 * damp;`;

const WALL = `
  float upright = 1. - abs(vNormalW.y);
  vec2 p = mix(vWorld.xz, vec2(vWorld.x + vWorld.z, vWorld.y), step(.5, upright));
  vec4 wide = texture2D(grime, p * .035), close = texture2D(grime, p * .23);
  float streak = texture2D(grime, vec2(p.x * .42, p.y * .018)).b;
  float low = exp(-max(vWorld.y - .13, 0.) * .75) * upright;
  diffuseColor.rgb *= .76 + wide.r * .3 + close.g * .16;
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.5, .47, .44), upright * smoothstep(.52, .72, streak) * .6);
  diffuseColor.rgb *= 1. - low * .55;`;

/** Adds age to a material: grime, rain streaks and corner shade on walls, wear and damp patches on the road. */
export function weather(material: MeshStandardMaterial, kind: 'ground' | 'wall'): MeshStandardMaterial {
  material.onBeforeCompile = shader => {
    shader.uniforms.grime = { value: noise() };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorld;\nvarying vec3 vNormalW;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWorld = (modelMatrix * vec4(transformed, 1.)).xyz;\nvNormalW = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D grime;\nvarying vec3 vWorld;\nvarying vec3 vNormalW;')
      .replace('#include <color_fragment>', `#include <color_fragment>\nfloat damp = 0.;\n{${kind === 'ground' ? GROUND : WALL}\n}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .06, damp);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, nonPerturbedNormal, damp * .96));');
  };
  material.customProgramCacheKey = () => kind;
  return material;
}
