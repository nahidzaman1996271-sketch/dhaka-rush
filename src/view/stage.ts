import { ACESFilmicToneMapping, BackSide, Color, DirectionalLight, Fog, HemisphereLight, Mesh, PCFShadowMap, PerspectiveCamera, PMREMGenerator, Scene, ShaderMaterial, SphereGeometry, WebGLRenderer } from 'three';
import { Film } from './film';
import { LOOK } from './look';
import { AIR, installHaze, noise, SUN } from './surfaces';

installHaze();

/** From lowest to highest. Slow laptops step down by themselves. */
const LEVELS = [
  { pixels: 0.75, samples: 0, shadows: false, film: false },
  { pixels: 0.8, samples: 2, shadows: true, film: true },
  { pixels: 1, samples: 2, shadows: true, film: true },
  { pixels: 1.5, samples: 4, shadows: true, film: true },
];

/** Renderer, light, sky and picture quality. */
export class Stage {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(62, 1, 0.1, 420);
  readonly renderer: WebGLRenderer;
  private sun = new DirectionalLight(LOOK.sun, 4.6);
  private sky = makeSky();
  private film: Film;
  private frames = 0;
  private spent = 0;
  private previous = 0;
  private settled = false;
  private last: [x: number, z: number, fast: number, time: number] | null = null;
  quality = LEVELS.length - 1;
  calm = false;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.film = new Film(this.renderer);
    this.lightFromSky();
    this.scene.fog = new Fog(LOOK.haze, 18, 270);
    this.scene.add(new HemisphereLight(LOOK.shade, LOOK.bounce, 0.75));
    const { shadow } = this.sun;
    this.sun.castShadow = true;
    shadow.mapSize.set(2048, 2048);
    shadow.camera.left = shadow.camera.bottom = -56;
    shadow.camera.right = shadow.camera.top = 56;
    shadow.camera.far = 200;
    shadow.radius = 2.2;
    shadow.bias = -0.0004;
    shadow.normalBias = 0.06;
    this.scene.add(this.sun, this.sun.target, this.sky);
    // A paused game draws no new frames, so the last one is drawn again at the new size.
    addEventListener('resize', () => { this.resize(); if (this.last) this.render(...this.last); });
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

  /** `fast` runs from 0 (standing) to 1 (top speed). */
  render(x: number, z: number, fast: number, time: number) {
    this.last = [x, z, fast, time];
    this.sun.position.set(x + SUN.x * 90, SUN.y * 90, z + SUN.z * 90);
    this.sun.target.position.set(x, 0, z);
    this.sky.position.copy(this.camera.position);
    if (LEVELS[this.quality].film) this.film.render(this.scene, this.camera, this.calm ? 0 : 0.11 * fast ** 3, time);
    else this.renderer.render(this.scene, this.camera);
  }
}

function makeSky() {
  const sky = new Mesh(new SphereGeometry(400, 32, 20), new ShaderMaterial({
    side: BackSide, depthWrite: false, fog: false,
    uniforms: { high: { value: new Color(LOOK.sky) }, clouds: { value: noise() }, sun: { value: SUN } },
    vertexShader: 'varying vec3 dir; void main(){ dir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `
uniform vec3 high, sun; uniform sampler2D clouds; varying vec3 dir;
${AIR}
void main() {
  vec3 d = normalize(dir);
  float up = max(d.y, 0.), s = max(dot(d, sun), 0.);
  vec3 c = mix(airColor(d), high, smoothstep(.02, .62, up));
  vec2 p = d.xz / (up + .22);
  float puff = texture2D(clouds, p * .07).r * .65 + texture2D(clouds, p * .19 + .3).g * .35;
  float cover = smoothstep(.5, .68, puff) * smoothstep(.05, .3, up);
  c = mix(c, mix(vec3(.72, .66, .66), vec3(1.25, 1.08, .88), smoothstep(.75, .52, puff) * .6 + s * .4), cover * .8);
  c += vec3(1., .72, .4) * (pow(s, 24.) * .5 + pow(s, 900.) * 9.);
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  }));
  sky.renderOrder = 9;
  return sky;
}
