// A brush stroke that is painted onto the air: a tapered ribbon laid along a curve whose paint is drawn from
// its start to its end by a shader, then wiped away from the start behind it. It thins as it trails, the way
// real paint does: the width shrinks and the paint goes sheer toward the tail, which ends in a point. A soft
// ragged edge and a few bristle lines come from the fragment shader, so one mesh is every stroke.
import * as THREE from 'three';

const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FRAG = /* glsl */ `
uniform float uHead, uTail, uSeed, uFade;
uniform vec3 uColour, uEdge;
varying vec2 vUv;
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed * 17.0) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main() {
  float along = vUv.x, across = abs(vUv.y - 0.5) * 2.0;
  // the paint on the air runs from the tail (wiped away first) to the head (just laid down)
  float span = max(uHead - uTail, 0.02);
  float k = clamp((along - uTail) / span, 0.0, 1.0);
  float live = smoothstep(uTail - 0.004, uTail + 0.004, along) * (1.0 - smoothstep(uHead - 0.012, uHead + 0.004, along));
  // like real paint it thins as it trails: the width shrinks and the paint goes sheer toward the tail, which ends in a point
  float fat = pow(smoothstep(0.0, 0.7, k), 0.8);
  float sheer = mix(0.35, 1.0, smoothstep(0.0, 0.55, k));
  // a soft, ragged edge: slow wobble plus a fine tooth, never a hole
  float rough = (vnoise(vec2(along * 18.0, vUv.y * 4.0)) - 0.5) * 0.16 + (vnoise(vec2(along * 70.0, vUv.y * 16.0)) - 0.5) * 0.07;
  float edge = fat * 0.98 + rough * fat;
  float inside = 1.0 - smoothstep(edge - 0.22, edge, across);
  // a few bristle lines running the length of the stroke, lighter where the brush skipped
  float lines = vnoise(vec2(vUv.y * 26.0, along * 2.2));
  float bristle = smoothstep(0.52, 0.8, lines);
  float a = live * inside * sheer * (1.0 - 0.32 * bristle * smoothstep(0.0, 0.6, k)) * uFade;
  vec3 col = mix(uColour, uEdge, clamp(bristle * 0.75 + smoothstep(0.78, 1.0, across) * 0.4, 0.0, 1.0));
  gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
}`;

export interface Stroke {
  mesh: THREE.Mesh;
  age: number;
  /** Frames the paint takes to go on, and frames it then stays for before it is wiped off. */
  draw: number;
  stay: number;
}

const SEGMENTS = 30;

/** A ribbon along `points`, fattest `width` across about a third of the way along. */
export function ribbon(points: THREE.Vector3[], width: number): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.5);
  const position: number[] = [], uv: number[] = [], index: number[] = [];
  for (let i = 0; i <= SEGMENTS; i++) {
    const t = i / SEGMENTS, p = curve.getPoint(t), tan = curve.getTangent(t);
    // swell quickly, thin slowly: a swipe starts with the full weight of the brush and ends in a point
    const half = (width / 2) * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.62)), 0.85) * (1 - 0.3 * t);
    const nx = -tan.y, ny = tan.x;
    position.push(p.x + nx * half, p.y + ny * half, p.z, p.x - nx * half, p.y - ny * half, p.z);
    uv.push(t, 1, t, 0);
    if (i < SEGMENTS) { const k = i * 2; index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

export function paintStroke(points: THREE.Vector3[], width: number, colour: number, edge: number, seed = Math.random() * 100): Stroke {
  const material = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, transparent: true, depthWrite: false, depthTest: false,
    uniforms: { uHead: { value: 0 }, uTail: { value: 0 }, uFade: { value: 1 }, uSeed: { value: seed }, uColour: { value: new THREE.Color(colour) }, uEdge: { value: new THREE.Color(edge) } },
  });
  const mesh = new THREE.Mesh(ribbon(points, width), material);
  mesh.renderOrder = 8;                    // under the sparks, so the old effects still read on top
  mesh.frustumCulled = false;
  return { mesh, age: 0, draw: 7, stay: 7 };
}

const outCubic = (t: number) => 1 - Math.pow(1 - t, 3);

/** One frame on: the head races out, then the tail catches it. True once the stroke is gone. */
export function stepStroke(s: Stroke): boolean {
  s.age++;
  const u = (s.mesh.material as THREE.ShaderMaterial).uniforms;
  u.uHead.value = outCubic(Math.min(1, s.age / s.draw));
  // the tail starts to trail as soon as the head is out, then runs up the stroke to meet it
  const wipe = Math.max(0, (s.age - s.draw - s.stay) / 14);
  u.uTail.value = Math.min(1, wipe * wipe * 1.05);
  u.uFade.value = 1 - Math.max(0, wipe - 0.55) / 0.45;
  return wipe >= 1;
}

export function freeStroke(s: Stroke) {
  s.mesh.geometry.dispose();
  (s.mesh.material as THREE.Material).dispose();
}
