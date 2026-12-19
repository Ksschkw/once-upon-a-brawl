// A second outfit for everybody: in a mirror match the second player wears it, so the two can be told apart at a glance.
// Cloth and hair change where they can; the Duckling's feathers, the Wolf's fur and Pinocchio's wood change where there is little
// else to change. Done in the shader by picking out paint by its hue, so there is no second picture to load.
import * as THREE from 'three';
import type { CharId } from '../sim/moves';

/** One dye: which paint it takes (hue from-to, which may wrap past 1; saturation from-to; value from-to) and what it becomes
 *  (hue; saturation times, plus; value times). The first dye to take a spot of paint keeps it. */
type Dye = [h0: number, h1: number, s0: number, s1: number, v0: number, v1: number, hue: number, sTimes: number, sPlus: number, vTimes: number];
export const SECOND: Record<CharId, Dye[]> = {
  goldilocks: [[0.078, 0.18, 0.36, 1, 0.25, 1, 0.93, 0.62, 0, 1]],                                                        // rose curls and dress
  snowwhite: [[0.5, 0.72, 0.2, 1, 0, 1, 0.93, 1, 0, 1]],                                                                  // wine red for blue
  pan: [[0.22, 0.5, 0.3, 1, 0, 1, 0.74, 1.05, 0, 1.05], [0.02, 0.075, 0.68, 1, 0.3, 1, 0.14, 0.8, 0, 1.1]],               // violet, and fair hair
  redhood: [[0.94, 0.03, 0.62, 1, 0, 1, 0.61, 0.95, 0, 1.05]],                                                            // a blue hood
  star: [[0.56, 0.74, 0.35, 1, 0, 1, 0.95, 0.95, 0, 1.15]],                                                               // a wine-dark night
  pinocchio: [[0.04, 0.13, 0.3, 1, 0.2, 1, 0.02, 0.85, 0, 0.62]],                                                         // mahogany for pine
  santa: [[0.94, 0.03, 0.62, 1, 0, 1, 0.38, 0.85, 0, 0.9]],                                                               // green, as he used to wear
  jack: [[0.075, 0.3, 0.04, 0.62, 0.04, 0.66, 0.6, 0.7, 0.22, 1.1]],                                                      // a blue shirt
  duckling: [[0, 1, 0, 0.22, 0.2, 1, 0.13, 1, 0.6, 1.15]],                                                                // yellow, as ducklings ought to be
  wolf: [[0, 1, 0, 0.18, 0.05, 0.85, 0.05, 1, 0.5, 1.1]],                                                                 // a russet coat
};

const middle = ([h0, h1]: Dye) => (h1 > h0 ? (h0 + h1) / 2 : ((h0 + h1 + 1) / 2) % 1);
const half = ([h0, h1]: Dye) => (h1 - h0 >= 1 ? 2 : (((h1 - h0) % 1) + 1) % 1 / 2);

export const HSV = /* glsl */`
vec3 toHsv_(vec3 c) { vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0); vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g)); vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r)); float d = q.x - min(q.w, q.y); return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + 1e-6)), d / (q.x + 1e-6), q.x); }
vec3 fromHsv_(vec3 c) { vec3 p = abs(fract(c.xxx + vec3(1.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0); return c.z * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), c.y); }
`;

/** Dyes a fighter's material in their second colours. */
export function dye(material: THREE.Material, id: CharId) {
  const dyes = SECOND[id], before = material.onBeforeCompile.bind(material), key = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    before(shader, renderer);
    shader.uniforms.uDyeHue = { value: dyes.map((d) => new THREE.Vector4(middle(d), half(d), d[6], d[9])) };
    shader.uniforms.uDyeTake = { value: dyes.map((d) => new THREE.Vector4(d[2], d[3], d[4], d[5])) };
    shader.uniforms.uDyeSat = { value: dyes.map((d) => new THREE.Vector2(d[7], d[8])) };
    shader.fragmentShader = `uniform vec4 uDyeHue[${dyes.length}], uDyeTake[${dyes.length}];\nuniform vec2 uDyeSat[${dyes.length}];\n${HSV}` + shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
{
  vec3 was_ = pow(max(diffuseColor.rgb, 0.0), vec3(1.0 / 2.2)), hsv_ = toHsv_(was_), now_ = was_;
  float left_ = 1.0;
  for (int i = 0; i < ${dyes.length}; i++) {
    vec4 h = uDyeHue[i], t = uDyeTake[i];
    float m = 1.0 - smoothstep(h.y - 0.01, h.y + 0.015, abs(fract(hsv_.x - h.x + 0.5) - 0.5));
    m *= (t.x > 0.0 ? smoothstep(t.x - 0.06, t.x + 0.02, hsv_.y) : 1.0) * (t.y < 1.0 ? 1.0 - smoothstep(t.y, t.y + 0.06, hsv_.y) : 1.0);
    m *= (t.z > 0.0 ? smoothstep(t.z - 0.03, t.z + 0.03, hsv_.z) : 1.0) * (t.w < 1.0 ? 1.0 - smoothstep(t.w, t.w + 0.06, hsv_.z) : 1.0);
    m *= left_;
    now_ = mix(now_, fromHsv_(vec3(h.z, clamp(hsv_.y * uDyeSat[i].x + uDyeSat[i].y, 0.0, 1.0), min(1.0, hsv_.z * h.w))), m);
    left_ *= 1.0 - m;
  }
  diffuseColor.rgb = pow(now_, vec3(2.2));
}`);
  };
  material.customProgramCacheKey = () => `${key()}+dye${dyes.length}`;
}

const soft = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** The same dyes on a drawn picture of them, for the screens that show one. */
export function dyed(image: CanvasImageSource, w: number, h: number, id: CharId): HTMLCanvasElement {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(image, 0, 0, w, h);
  const data = g.getImageData(0, 0, w, h), px = data.data, list = SECOND[id].map((d) => ({ d, mid: middle(d), half: half(d) }));
  for (let i = 0; i < px.length; i += 4) {
    if (!px[i + 3]) continue;
    const r = px[i]! / 255, gr = px[i + 1]! / 255, b = px[i + 2]! / 255, v = Math.max(r, gr, b), span = v - Math.min(r, gr, b), s = v ? span / v : 0;
    const hue = !span ? 0 : v === r ? (((gr - b) / span + 6) % 6) / 6 : v === gr ? ((b - r) / span + 2) / 6 : ((r - gr) / span + 4) / 6;
    let out = [r, gr, b], left = 1;
    for (const { d, mid, half } of list) {
      let m = 1 - soft(half - 0.01, half + 0.015, Math.abs(((hue - mid + 1.5) % 1) - 0.5));
      if (d[2] > 0) m *= soft(d[2] - 0.06, d[2] + 0.02, s);
      if (d[3] < 1) m *= 1 - soft(d[3], d[3] + 0.06, s);
      if (d[4] > 0) m *= soft(d[4] - 0.03, d[4] + 0.03, v);
      if (d[5] < 1) m *= 1 - soft(d[5], d[5] + 0.06, v);
      m *= left;
      if (m <= 0) continue;
      const S = Math.min(1, s * d[7] + d[8]), V = Math.min(1, v * d[9]);
      out = out.map((was, k) => { const p = Math.abs((((d[6] + [1, 2 / 3, 1 / 3][k]!) % 1) * 6) - 3); return was * (1 - m) + V * (1 - S + S * Math.min(1, Math.max(0, p - 1))) * m; });
      left *= 1 - m;
    }
    for (let k = 0; k < 3; k++) px[i + k] = out[k]! * 255;
  }
  g.putImageData(data, 0, 0);
  return c;
}
