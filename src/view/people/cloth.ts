import { Color, DoubleSide, type DataTexture, MeshDepthMaterial, MeshStandardMaterial, RGBADepthPacking, type Texture, Vector3 } from 'three';

/** Bends a body on the graphics card, from the table of movements. `pose` is: row before, row now, how far between. */
const HEAD = `
attribute vec3 pose; attribute vec4 skinIndex; attribute vec4 skinWeight;
uniform sampler2D moves; uniform vec3 movesSize;
mat3x4 jointAt(float joint, float row) {
  float y = (row + .5) / movesSize.y, x = joint * 3. + .5;
  return mat3x4(texture2D(moves, vec2(x / movesSize.x, y)), texture2D(moves, vec2((x + 1.) / movesSize.x, y)), texture2D(moves, vec2((x + 2.) / movesSize.x, y)));
}
mat3x4 bodyAt(float row) {
#ifdef SIMPLE
  return (jointAt(skinIndex.x, row) * skinWeight.x + jointAt(skinIndex.y, row) * skinWeight.y) / (skinWeight.x + skinWeight.y);
#endif
  mat3x4 m = jointAt(skinIndex.x, row) * skinWeight.x;
  if (skinWeight.y > 0.) m += jointAt(skinIndex.y, row) * skinWeight.y;
  if (skinWeight.z > 0.) m += jointAt(skinIndex.z, row) * skinWeight.z;
  if (skinWeight.w > 0.) m += jointAt(skinIndex.w, row) * skinWeight.w;
  return m;
}
`;
const BEND = `mat3x4 body = bodyAt(pose.y);
#ifndef SIMPLE
if (pose.z < 1.) body = body * pose.z + bodyAt(pose.x) * (1. - pose.z);
#endif
`;
const TINT_IN = `attribute vec2 cloth; varying vec3 vTint;\n`;
const TINT = (top: string, low: string) => `vTint = mix(vec3(1.), ${top}, cloth.x) * mix(vec3(1.), ${low}, cloth.y);\n`;

/** `simple` is for people far away: fewer joints pull at each corner, and poses don't melt into each other. */
interface Look { crowd: boolean; simple?: boolean; table?: DataTexture; top?: Color; low?: Color }

/** What a person is covered in. The picture keeps its shading and only the clothes take a colour. */
export function clothes(picture: Texture, look: Look) {
  const m = new MeshStandardMaterial({ map: picture, roughness: 0.78, alphaTest: 0.5, side: DoubleSide });
  if (look.simple) m.defines = { ...m.defines, SIMPLE: '' };
  m.customProgramCacheKey = () => `person-${look.crowd}-${look.simple}`;
  m.onBeforeCompile = s => {
    if (look.crowd) Object.assign(s.uniforms, table(look.table!));
    else Object.assign(s.uniforms, { topColor: { value: look.top }, lowColor: { value: look.low } });
    s.vertexShader = (look.crowd ? `${HEAD}attribute vec3 topColor; attribute vec3 lowColor;\n` : 'uniform vec3 topColor; uniform vec3 lowColor;\n') + TINT_IN + s.vertexShader;
    s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>\n${TINT('topColor', 'lowColor')}`);
    if (look.crowd) s.vertexShader = s.vertexShader
      .replace('#include <beginnormal_vertex>', `${BEND}vec3 objectNormal = vec4(normal, 0.) * body;`)
      .replace('#include <begin_vertex>', 'vec3 transformed = vec4(position, 1.) * body;');
    s.fragmentShader = `varying vec3 vTint;\n${s.fragmentShader}`.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= vTint;')
      // After dark, shops and lamps light people a little, or they would be black shapes.
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += (diffuseColor.rgb + .025) * vec3(1.05, .85, .62) * fogColor.r * .3;');
  };
  return m;
}

/** The same bending for shadows. */
export function shade(look: Look) {
  const m = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide });
  m.defines = look.simple ? { SIMPLE: '' } : {};
  m.customProgramCacheKey = () => `person-shadow-${look.simple}`;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, table(look.table!));
    s.vertexShader = HEAD + s.vertexShader.replace('#include <begin_vertex>', `${BEND}vec3 transformed = vec4(position, 1.) * body;`);
  };
  return m;
}
const table = (t: DataTexture) => ({ moves: { value: t }, movesSize: { value: new Vector3(t.image.width, t.image.height, 0) } });
