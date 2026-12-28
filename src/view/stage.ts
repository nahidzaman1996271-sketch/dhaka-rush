import { ACESFilmicToneMapping, BackSide, Color, DirectionalLight, Fog, HemisphereLight, Mesh, PCFShadowMap, PerspectiveCamera, PMREMGenerator, Scene, ShaderMaterial, SphereGeometry, WebGLRenderer } from 'three';
import { PHONE } from '../device';
import { Film } from './film';
import { LOOK } from './look';
import { AIR, clock, falling, installHaze, noise, SUN, wetness } from './surfaces';

installHaze();

/** From lowest to highest. Slow laptops step down by themselves. */
const LEVELS = PHONE ? [
  { pixels: 1, samples: 0, shadows: false, film: false },
  { pixels: 1, samples: 0, shadows: true, film: false },
  { pixels: 1.25, samples: 2, shadows: true, film: true },
  { pixels: 1.6, samples: 2, shadows: true, film: true },
] : [
  { pixels: 0.75, samples: 0, shadows: false, film: false },
  { pixels: 0.8, samples: 2, shadows: true, film: true },
  { pixels: 1, samples: 2, shadows: true, film: true },
  { pixels: 1.5, samples: 4, shadows: true, film: true },
];

/** How far you see before the haze closes, and how far from the van things throw shadows. A phone draws less of both. */
const HAZE = PHONE ? 178 : 270, SHADED = PHONE ? 34 : 56;

/** Renderer, light, sky and picture quality. */
export class Stage {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(62, 1, 0.1, PHONE ? 182 : 420);
  readonly renderer: WebGLRenderer;
  private sun = new DirectionalLight(LOOK.sun, 4.6);
  private sky = makeSky();
  private roof = new HemisphereLight(LOOK.shade, LOOK.bounce, 0.75);
  /** 0 is a sunny afternoon, 1 is a clear night. */
  night = 0;
  /** How cloudy it is, 0 to 1. Left alone, it changes by itself. */
  clouds: number | null = null;
  /** How hard it rains and how wet the streets are, and the light of a far flash. All 0 to 1. */
  rain = 0; wet = 0; flash = 0;
  private shine = 4.6;
  private film: Film;
  private frames = 0;
  private spent = 0;
  private previous = 0;
  private settled = false;
  private odd = false;
  private last: [x: number, z: number, fast: number, time: number] | null = null;
  quality = LEVELS.length - (PHONE ? 2 : 1);
  calm = false;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.film = new Film(this.renderer);
    this.lightFromSky();
    this.scene.fog = new Fog(LOOK.haze, 18, HAZE);
    this.scene.add(this.roof);
    const { shadow } = this.sun;
    this.sun.castShadow = true;
    shadow.mapSize.setScalar(PHONE ? 1024 : 2048);
    shadow.camera.left = shadow.camera.bottom = -SHADED;
    shadow.camera.right = shadow.camera.top = SHADED;
    shadow.camera.far = 200;
    shadow.radius = 2.2;
    shadow.bias = -0.0004;
    shadow.normalBias = 0.06;
    this.scene.add(this.sun, this.sun.target, this.sky);
    if (PHONE) this.sky.scale.setScalar(0.42);
    // Finding errors in the drawing programs is slow, and only useful while building the game.
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV;
    this.setNight(0);
    // A paused game draws no new frames, so the last one is drawn again at the new size.
    addEventListener('resize', () => { this.resize(); if (this.last) this.render(...this.last); });
    // Some phones turn first and tell the new size a moment later.
    addEventListener('orientationchange', () => setTimeout(() => this.resize(), 350));
    this.resize();
  }

  /** The sky lights the city and shows up in glass, paint and wet road. */
  private lightFromSky() {
    const only = new Scene(), maker = new PMREMGenerator(this.renderer);
    only.add(this.sky);
    this.scene.environment = maker.fromScene(only, 0.01, 1, 900).texture;
    this.scene.environmentIntensity = 0.75;
    maker.dispose();
  }

  private resize() {
    const level = LEVELS[this.quality];
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, level.pixels));
    this.renderer.setSize(innerWidth, innerHeight, false);
    const { width, height } = this.renderer.domElement;
    if (level.film) this.film.resize(width, height, level.samples);
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
  }

  /** Lowers the quality if the laptop can't keep up. If that doesn't help, the screen itself is slow, so the quality comes back. */
  watch(dt: number) {
    if (this.settled || document.hidden || dt > 0.25) return;
    this.spent += dt;
    if (++this.frames < 150) return;
    const average = this.spent / this.frames;
    this.frames = this.spent = 0;
    if (this.previous && average > this.previous * 0.9) { this.setQuality(this.quality + 1); this.settled = true; return; }
    if (average < 1 / 40 || this.quality === 0) { this.settled = true; return; }
    this.previous = average;
    this.setQuality(this.quality - 1);
  }

  setQuality(quality: number) {
    this.quality = quality;
    this.sun.castShadow = LEVELS[quality].shadows;
    this.resize();
  }

  /** One light plays both the sun and the moon, so the shadows stay where they are. */
  setNight(night: number) {
    const mix = (day: number, dark: number) => day + (dark - day) * night;
    this.night = night;
    this.scene.fog!.color.setRGB(night, 0, 0);
    this.sky.material.uniforms.night.value = night;
    this.sun.color.set(LOOK.sun).lerp(DUSK, Math.min(1, night * 2)).lerp(MOON, Math.max(0, night * 2 - 1));
    this.shine = mix(4.6, 0.75);
    this.roof.color.set(LOOK.shade).lerp(MOON, night);
    this.roof.groundColor.set(LOOK.bounce).lerp(MOON, night * 0.6);
    this.roof.intensity = mix(0.75, 0.8);
    this.scene.environmentIntensity = mix(0.75, 0.07);
    this.renderer.toneMappingExposure = mix(1.05, 1.25);
  }

  /** Copies the picture that was just drawn, cut to the shape of a newspaper photo. */
  photo(into: HTMLCanvasElement) {
    const { domElement: from } = this.renderer, wide = Math.min(from.width, (from.height * into.width) / into.height), high = (wide * into.height) / into.width;
    into.getContext('2d')!.drawImage(from, (from.width - wide) / 2, (from.height - high) / 2, wide, high, 0, 0, into.width, into.height);
  }

  /** `fast` runs from 0 (standing) to 1 (top speed). */
  render(x: number, z: number, fast: number, time: number) {
    this.last = [x, z, fast, time];
    clock.value = time;
    this.sun.position.set(x + SUN.x * 90, SUN.y * 90, z + SUN.z * 90);
    this.sun.target.position.set(x, 0, z);
    this.sky.position.copy(this.camera.position);
    // Clouds come and go: a clear spell, then a grey one, every few minutes. Thick ones soften the sun.
    const { uniforms } = this.sky.material, wave = 0.5 + 0.32 * Math.sin(time / 31 + 0.4) + 0.18 * Math.sin(time / 13.7), amount = Math.max(this.clouds ?? wave, this.rain);
    uniforms.drift.value = time * 0.0011;
    uniforms.amount.value = amount;
    this.sun.intensity = this.shine * (1 - 0.42 * Math.max(0, amount - 0.45) / 0.55) * (1 - 0.74 * this.rain);
    // Rain: shared with every wet surface, the haze and the sky.
    const { rain, wet, night } = this, fog = this.scene.fog as Fog;
    uniforms.rain.value = rain; wetness.value = wet; falling.value = rain; fog.color.g = rain;
    fog.near = 18 - 10 * rain; fog.far = HAZE * (1 - 0.39 * rain);
    this.roof.intensity = (0.75 + 0.05 * night) * (1 + 0.35 * rain) + this.flash * 1.6;
    this.renderer.toneMappingExposure = (1.05 + 0.2 * night) * (1 + 0.1 * rain * (1 - night));
    // On a phone the shadows are drawn again in every second frame.
    if (PHONE) { this.renderer.shadowMap.autoUpdate = false; this.renderer.shadowMap.needsUpdate = this.odd = !this.odd; }
    if (LEVELS[this.quality].film) this.film.render(this.scene, this.camera, this.calm ? 0 : 0.11 * fast ** 3, time);
    else this.renderer.render(this.scene, this.camera);
  }
}

const DUSK = new Color('#ff8a4a'), MOON = new Color('#8ea9dc');

function makeSky() {
  const sky = new Mesh(new SphereGeometry(400, 32, 20), new ShaderMaterial({
    side: BackSide, depthWrite: false, fog: false,
    uniforms: { night: { value: 0 }, high: { value: new Color(LOOK.sky) }, clouds: { value: noise() }, drift: { value: 0 }, amount: { value: 0.4 }, rain: { value: 0 }, sun: { value: SUN } },
    vertexShader: 'varying vec3 dir; void main(){ dir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `
uniform vec3 high, sun; uniform float night, drift, amount, rain; uniform sampler2D clouds; varying vec3 dir;
${AIR}
void main() {
  vec3 d = normalize(dir);
  float up = max(d.y, 0.), s = max(dot(d, sun), 0.);
  vec3 c = mix(rainAir(airColor(d, night), rain), mix(high, vec3(.008, .013, .032), night), smoothstep(.02, .62, up));
  vec2 p = d.xz / (up + .22);
  // Big heaps with frayed edges. The small ones slide a little faster, so the shapes change on the way.
  float puff = texture2D(clouds, p * .07 + drift).r * .55 + texture2D(clouds, p * .19 + .3 + drift * 2.9).g * .3 + texture2D(clouds, p * .53 + drift * 9.).b * .15;
  float edge = mix(.62, .4, amount), cover = smoothstep(edge, edge + .13, puff) * smoothstep(.03, .2, up);
  vec3 light = rainAir(airColor(d, night), rain);
  c = mix(c, mix(vec3(.72, .66, .66), vec3(1.25, 1.08, .88), smoothstep(edge + .26, edge + .04, puff) * .7 + s * .4) * (1. - .955 * night), cover * .88);
  // In the rain one grey lid closes the sky, with darker bellies drifting by.
  c = mix(c, light * mix(1.05, .62, smoothstep(.35, .7, puff) * smoothstep(0., .5, up)), rain * .94);
  c += (1. - rain) * vec3(1., .72, .4) * (pow(s, 24.) * .5 + pow(s, 900.) * 9.) * (1. - night);
  // Moon and stars.
  c += vec3(.75, .82, 1.) * (smoothstep(.99955, .9997, s) * 2.2 + pow(s, 260.) * .09) * night * (1. - rain);
  vec3 g = d * 170., cell = floor(g); float star = fract(sin(dot(cell, vec3(12.9, 78.2, 37.7))) * 43758.5);
  c += vec3(.8, .87, 1.) * step(.9965, star) * smoothstep(.42, .05, length(fract(g) - .5)) * (1. - cover) * smoothstep(.06, .4, up) * night * night * 1.5;
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  }));
  sky.renderOrder = 9;
  return sky;
}
