import { CanvasTexture, Color, DataTexture, RepeatWrapping, RGBAFormat, LinearFilter, LinearMipmapLinearFilter, MeshStandardMaterial, NoColorSpace, ShaderChunk, Vector3 } from 'three';
import { HALF, PITCH, ROAD } from '../sim/city';
import { seeded } from '../sim/math';
import { LOOK } from './look';

export const SUN = new Vector3(-46, 50, 34).normalize();

/** Seconds since the game opened, shared by everything that sways or ripples. */
export const clock = { value: 0 };
/** How wet the streets are and how hard it rains, both 0 to 1. Shared by the road, the paving and the walls. */
export const wetness = { value: 0 }, falling = { value: 0 };

const vec3 = (v: { x: number; y: number; z: number }) => `vec3(${v.x.toFixed(4)}, ${v.y.toFixed(4)}, ${v.z.toFixed(4)})`;
const rgb = (hex: string) => { const c = new Color(hex); return vec3({ x: c.r, y: c.g, z: c.b }); };

/** How much warm light hangs in the air in a given direction. The sky and the haze share it, so they always meet. */
export const AIR = `
vec3 airColor(vec3 dir, float night) {
  float s = max(dot(normalize(vec3(dir.x, dir.y * .5, dir.z)), normalize(vec3(${SUN.x.toFixed(4)}, ${(SUN.y * 0.5).toFixed(4)}, ${SUN.z.toFixed(4)}))), 0.);
  // Air scatters blue light the most, so the distance turns blue on the side away from the sun.
  float away = smoothstep(.45, -.75, dot(normalize(dir.xz + 1e-5), normalize(vec2(${SUN.x.toFixed(4)}, ${SUN.z.toFixed(4)}))));
  vec3 haze = mix(${rgb(LOOK.haze)}, ${rgb(LOOK.far)}, away * .75);
  vec3 day = mix(haze, ${rgb(LOOK.glow)}, pow(s, 3.) * .85) * (1. + .35 * pow(s, 6.));
  // The sun goes down in orange, and after that the city lights warm the air a little.
  float dusk = 4. * night * (1. - night);
  day = mix(day, vec3(1.05, .38, .13), dusk * (.25 + .6 * pow(s, 1.5)));
  vec3 dark = vec3(.030, .036, .062) + vec3(.030, .036, .048) * pow(s, 3.) + vec3(.026, .015, .006) * smoothstep(.35, 0., abs(dir.y));
  return mix(day, dark, night);
}
/** Rain takes the warm colours out of the air. */
vec3 rainAir(vec3 c, float rain) { return mix(c, dot(c, vec3(.3, .55, .15)) * vec3(.60, .67, .72), rain * .9); }`;

/** Haze that glows towards the sun. The fog colour isn't used as a colour: its red part tells every material how dark it is outside, its green part how hard it rains. Must run before any material is compiled. */
export function installHaze() {
  ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth;\n varying vec3 vFogDir;\n#endif';
  ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vFogDepth = -mvPosition.z;\n vFogDir = transpose(mat3(viewMatrix)) * mvPosition.xyz;\n#endif';
  ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG\n uniform vec3 fogColor;\n varying float vFogDepth;\n varying vec3 vFogDir;\n uniform float fogNear;\n uniform float fogFar;\n${AIR}\n#endif`;
  ShaderChunk.fog_fragment = '#ifdef USE_FOG\n float fogFactor = smoothstep(fogNear, fogFar, vFogDepth);\n gl_FragColor.rgb = mix(gl_FragColor.rgb, rainAir(airColor(normalize(vFogDir), fogColor.r), fogColor.g), fogFactor * .92);\n#endif';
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
  // Puddles spread out from the low places and the gutters while it rains. Between them the road only turns dark and shiny.
  damp = smoothstep(.575 - .11 * wet, .63 - .06 * wet, wide.g * .8 + close.r * .2 + gutter * .045);
  sheen = wet * .62;
  diffuseColor.rgb *= (1. - .55 * damp) * (1. - .34 * wet);
  if (falling > .02) {
    // Rings where drops land. Each cell has its own moment.
    vec2 cell = floor(p * 2.6), in_ = fract(p * 2.6) - .5; float own = fract(sin(dot(cell, vec2(41.3, 289.1))) * 43758.5), t = fract(rainTime * 1.7 + own);
    vec2 off = vec2(fract(own * 71.) - .5, fract(own * 37.) - .5) * .5; float far = length(in_ - off), ring = far - t * .32;
    ripple = normalize(in_ - off + 1e-4) * sin(clamp(ring * 60., -3.14, 3.14)) * (1. - t) * step(own, falling) * damp * smoothstep(.03, .0, fwidth(p.x) - .02);
  }`;

const WALL = `
  float upright = 1. - abs(vNormalW.y);
  vec2 p = mix(vWorld.xz, vec2(vWorld.x + vWorld.z, vWorld.y), step(.5, upright));
  vec4 wide = texture2D(grime, p * .035), close = texture2D(grime, p * .23);
  float streak = texture2D(grime, vec2(p.x * .42, p.y * .018)).b;
  float low = exp(-max(vWorld.y - .13, 0.) * .75) * upright;
  diffuseColor.rgb *= .76 + wide.r * .3 + close.g * .16;
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.5, .47, .44), upright * smoothstep(.52, .72, streak) * .6);
  diffuseColor.rgb *= 1. - low * .55;`;

/** Paving slabs on the footpaths, and grass that gives way to bare soil in the parks. */
const PAVING = `
  float up = step(.9, vNormalW.y), path = up * step(abs(vWorld.y - .13), .006), lawn = up * step(abs(vWorld.y - .15), .003);
  vec2 slab = vWorld.xz / .62, cell = floor(slab), f = abs(fract(slab) - .5), soft = fwidth(slab) + .012;
  float joint = max(smoothstep(.5 - soft.x * 1.5, .5, f.x), smoothstep(.5 - soft.y * 1.5, .5, f.y)) * smoothstep(.9, .2, max(soft.x, soft.y));
  float own = fract(sin(dot(cell, vec2(12.99, 78.23))) * 43758.5);
  diffuseColor.rgb *= mix(1., (.86 + own * .24) * (1. - .5 * joint), path) * (1. - .3 * wet * up);
  sheen = wet * path * .55; damp = max(damp, wet * path * smoothstep(.5, .62, texture2D(grime, vWorld.xz * .11).g) * .85);
  float soil = smoothstep(.47, .6, texture2D(grime, vWorld.xz * .031).b * .7 + texture2D(grime, vWorld.xz * .27).r * .3);
  vec3 turf = diffuseColor.rgb * (.72 + .6 * texture2D(grime, vWorld.xz * .9).g);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(turf, vec3(.27, .2, .125) * (.8 + .5 * texture2D(grime, vWorld.xz * .6).r), soil * .85), lawn);`;

/**
 * A room behind every window. The glass is flat; the shader follows your line of sight to the wall, floor or ceiling it would hit inside.
 * Each room is one window wide and one floor high.
 */
const ROOMS = `
#ifdef USE_MAP
{
  vec3 pane = texture2D(map, vMapUv).rgb;
  float glass = smoothstep(.02, .05, pane.b - pane.r) * step(abs(vNormalW.y), .1);
  if (glass > .01) {
    vec3 n = normalize(vNormalW), side = cross(vec3(0., 1., 0.), n), look = vRoom - cameraPosition;
    vec2 at = vMapUv * vec2(2., 1.), id = floor(at) + floor(vec2(dot(vRoom, n), dot(vRoom, side)) / 3.2) * vec2(7., 3.);
    float a = fract(sin(dot(id, vec2(27.17, 61.7))) * 9437.3), b = fract(a * 71.3), lit = step(mix(.55, .36, fogColor.r), a);
    vec3 ray = vec3(dot(look, side), look.y, -dot(look, n)), p = vec3(fract(at) * 2. - 1., -1.);
    ray = mix(ray, vec3(1e-4), step(abs(ray), vec3(1e-4)));
    vec3 k = abs(1. / ray) - p / ray; float t = min(k.x, min(k.y, k.z)); p += ray * t;
    vec3 paint = mix(vec3(.62, .5, .33), vec3(.32, .46, .43), step(.5, b)), room = paint * (.55 + .2 * p.y);
    if (k.y < k.x && k.y < k.z) room = p.y > 0. ? vec3(.7, .66, .56) : vec3(.24, .15, .09);
    else if (k.z < k.x) { vec2 q = p.xy - vec2(b * .9 - .45, .1); room = mix(room, vec3(.3, .13, .08), step(max(abs(q.x) - .32, abs(q.y) - .24), 0.)); room = mix(room, vec3(.17, .1, .07), step(p.y, -.35) * step(abs(p.x + b - .5), .55)); }
    room *= .45 + .55 * smoothstep(1.6, -.8, p.z);
    // Curtains hang just inside the glass on one side.
    vec2 w = fract(at); float cloth = step(w.x, .3 + b * .16) * step(.35, fract(a * 13.)); room = mix(room, mix(vec3(.5, .13, .1), vec3(.62, .55, .4), step(.5, b)) * (.6 + .4 * abs(sin(w.x * 90.))), cloth);
    float face = pow(1. - max(dot(normalize(-look), n), 0.), 4.);
    diffuseColor.rgb = mix(diffuseColor.rgb, room * .3, glass);
    rooms = room * mix(vec3(.12, .13, .15) * (1. - .9 * fogColor.r), vec3(1.5, 1.02, .55) * (1. + .9 * fogColor.r), lit) * glass * (1. - face * .8);
  }
}
#endif`;

/** Two of the four painted shop fronts are open. Their lamps come on when it gets dark. */
const SHOPS = `
#ifdef USE_MAP
  rooms = texture2D(map, vMapUv).rgb * vec3(1.5, 1.05, .6) * step(.5, fract(vMapUv.x * 2.)) * step(vMapUv.y, .757) * fogColor.r * 1.1;
#endif`;

/** Adds age to a material: grime, rain streaks and corner shade on walls, wear and damp patches on the road. */
export function weather(material: MeshStandardMaterial, kind: 'ground' | 'wall' | 'paving' | 'rooms' | 'shops'): MeshStandardMaterial {
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { grime: { value: noise() }, wet: wetness, falling, rainTime: clock });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorld;\nvarying vec3 vNormalW;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWorld = (modelMatrix * vec4(transformed, 1.)).xyz;\nvNormalW = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D grime;\nuniform float wet, falling, rainTime;\nvarying vec3 vWorld;\nvarying vec3 vNormalW;')
      .replace('#include <color_fragment>', `#include <color_fragment>\nfloat damp = 0., sheen = 0.; vec2 ripple = vec2(0.);\n{${kind === 'ground' ? GROUND : WALL}\n${kind === 'paving' ? PAVING : ''}}\nvec3 rooms = vec3(0.);\n${kind === 'rooms' ? ROOMS.replaceAll('vRoom', 'vWorld') : kind === 'shops' ? SHOPS : ''}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += rooms;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(roughnessFactor, .24, sheen), .06, damp);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, nonPerturbedNormal, max(damp * .96, sheen * .5)) + (viewMatrix * vec4(ripple.x, 0., ripple.y, 0.)).xyz * .16);');
  };
  material.customProgramCacheKey = () => kind;
  return material;
}
