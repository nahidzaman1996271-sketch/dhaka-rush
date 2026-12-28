import { HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Mesh, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, WebGLRenderTarget, type Camera, type WebGLRenderer } from 'three';

/** The last step of the picture: glow, speed blur at the edges, film colours and a soft dark border, all in one pass. */
export class Film {
  private target: WebGLRenderTarget;
  private scene = new Scene();
  private camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private material = new ShaderMaterial({
    depthTest: false, depthWrite: false,
    defines: { SOFTEN: 0 },
    uniforms: { picture: { value: null }, blur: { value: 0 }, time: { value: 0 } },
    vertexShader: 'varying vec2 at; void main(){ at = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `
uniform sampler2D picture; uniform float blur, time; varying vec2 at;
#if SOFTEN
// Smooths jagged edges in the finished picture: finds the direction of an edge and blurs along it. Much cheaper than drawing every edge several times.
float bright(vec2 p) { vec3 c = textureLod(picture, p, 0.).rgb; return sqrt(min(dot(c, vec3(.3, .59, .11)), 1.)); }
vec3 look(vec2 p) {
  vec2 one = 1. / vec2(textureSize(picture, 0));
  float a = bright(p + vec2(-.5, -.5) * one), b = bright(p + vec2(.5, -.5) * one), c = bright(p + vec2(-.5, .5) * one), d = bright(p + vec2(.5, .5) * one);
  float low = min(min(a, b), min(c, d)), high = max(max(a, b), max(c, d));
  vec3 here = textureLod(picture, p, 0.).rgb;
  if (high - low < max(.04, high * .11)) return here;
  vec2 along = vec2(c + d - a - b, a + c - b - d);
  along = clamp(along / (min(abs(along.x), abs(along.y)) + max((a + b + c + d) * .03, .008)), -6., 6.) * one;
  vec3 near = .5 * (textureLod(picture, p - along / 6., 0.).rgb + textureLod(picture, p + along / 6., 0.).rgb);
  vec3 wide = near * .5 + .25 * (textureLod(picture, p - along * .5, 0.).rgb + textureLod(picture, p + along * .5, 0.).rgb);
  float w = sqrt(min(dot(wide, vec3(.3, .59, .11)), 1.));
  return w < low || w > high ? near : wide;
}
#else
vec3 look(vec2 p) { return texture2D(picture, p).rgb; }
#endif
void main() {
  vec2 out_ = at - vec2(.5, .47);
  float edge = smoothstep(.16, .7, length(out_ * vec2(1.25, 1.)));
  vec3 c = look(at);
  float pull = blur * edge;
  if (pull > .002) {
    float shift = fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.5);
    for (int n = 1; n < 7; n++) c += texture2D(picture, at - out_ * pull * (float(n) - shift) / 6.).rgb;
    c /= 7.;
  }
  vec3 glow = textureLod(picture, at, 3.).rgb * .4 + textureLod(picture, at, 4.5).rgb * .35 + textureLod(picture, at, 6.).rgb * .25;
  c += max(glow - .75, 0.) * .32;
  c = mix(c, glow, .035);
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  c = gl_FragColor.rgb;
  float light = dot(c, vec3(.3, .59, .11));
  c = mix(vec3(light), c, 1.1);
  c *= mix(vec3(.97, .99, 1.03), vec3(1.05, 1., .93), smoothstep(.02, .42, light));
  c = mix(c, c * c * (3. - 2. * c), .22);
  c *= 1. - .42 * smoothstep(.35, .95, length(out_ * vec2(1.05, 1.15)));
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
  gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy + time, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .014;
}`,
  });

  constructor(private renderer: WebGLRenderer) {
    this.target = new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: 4, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter });
    this.material.uniforms.picture.value = this.target.texture;
    const quad = new Mesh(new PlaneGeometry(2, 2), this.material);
    quad.frustumCulled = false;
    this.scene.add(quad);
  }

  resize(width: number, height: number, samples: number) {
    if (this.target.samples !== samples) { this.target.dispose(); this.target.samples = samples; }
    this.target.setSize(width, height);
    const soften = samples ? 0 : 1, { defines } = this.material;
    if (defines!.SOFTEN !== soften) { defines!.SOFTEN = soften; this.material.needsUpdate = true; }
  }

  render(scene: Scene, camera: Camera, blur: number, time: number) {
    this.renderer.setRenderTarget(this.target);
    this.renderer.render(scene, camera);
    this.renderer.setRenderTarget(null);
    this.material.uniforms.blur.value = blur;
    this.material.uniforms.time.value = (time * 60) % 997;
    this.renderer.render(this.scene, this.camera);
  }
}
