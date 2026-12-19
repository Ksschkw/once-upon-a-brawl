// The guests at the Midnight Ball: real people in gowns and tails, two light models (tools/pipeline/dancers.mjs) drawn many times
// over. Their steps are posed once as they load and kept as pictures of where every point of them is, so the whole floor
// dances for the price of two draws; the shader then gives each one their own cloth, hair and skin.
import * as THREE from 'three';
import { loadGltf } from '../fighter';
import { HSV } from '../recolour';

const FRAMES = 20, ROW = 1024;                              // frames in each dance; points to a row of the picture
type V = [number, number, number];

export interface Look { cloth: THREE.ColorRepresentation; hair: THREE.ColorRepresentation; skin: THREE.ColorRepresentation }

/** Turns a bone so the line to its child points along `way`, in the model's own axes (+x their left, +y up, +z ahead). */
function aim(bones: Map<string, THREE.Object3D>, bone: string, child: string, way: V) {
  const b = bones.get(bone), c = bones.get(child);
  if (!b || !c) return;
  b.updateWorldMatrix(true, true);
  const now = c.getWorldPosition(new THREE.Vector3()).sub(b.getWorldPosition(new THREE.Vector3())).normalize();
  const turn = new THREE.Quaternion().setFromUnitVectors(now, new THREE.Vector3(...way).normalize()).multiply(b.getWorldQuaternion(new THREE.Quaternion()));
  b.quaternion.copy(b.parent!.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(turn));
  b.updateWorldMatrix(false, true);
}

/** In hold, turning about each other: long gliding steps with a rise and fall, his left hand in her right. */
function waltz(bones: Map<string, THREE.Object3D>, t: number, lady: boolean) {
  const a = t * Math.PI * 2, s = Math.sin(a) * (lady ? -1 : 1), sway = Math.sin(a) * 0.07;
  aim(bones, 'Hips', 'Spine', [sway, 1, 0.02]);
  aim(bones, 'Spine', 'Spine1', [sway * 0.6, 1, lady ? -0.12 : 0]);
  aim(bones, 'Neck', 'Head', [lady ? 0.25 : 0.12, 1, 0.05]);
  const out = lady ? -1 : 1, held = lady ? 'Right' : 'Left', free = lady ? 'Left' : 'Right';
  aim(bones, `${held}Arm`, `${held}ForeArm`, [out * 0.9, -0.12 + sway, 0.35]);
  aim(bones, `${held}ForeArm`, `${held}Hand`, [out * 0.55, 0.55, 0.6]);
  aim(bones, `${free}Arm`, `${free}ForeArm`, [-out * 0.75, lady ? -0.05 : -0.4, 0.6]);
  aim(bones, `${free}ForeArm`, `${free}Hand`, [out * 0.35, lady ? 0.3 : 0.05, 0.9]);
  for (const [side, k] of [['Left', 1], ['Right', -1]] as const) {
    const step = s * k;
    aim(bones, `${side}UpLeg`, `${side}Leg`, [k * 0.1, -1, 0.34 * step]);
    aim(bones, `${side}Leg`, `${side}Foot`, [k * 0.03, -1, step > 0 ? 0.08 * step : 0.62 * step]);
  }
}
/** Let go: fists pumping overhead in turn, knees bouncing, shoulders rocking. */
function party(bones: Map<string, THREE.Object3D>, t: number, lady: boolean) {
  const a = t * Math.PI * 2, s = Math.sin(a), dip = 0.5 - 0.5 * Math.cos(a * 2);
  aim(bones, 'Hips', 'Spine', [s * 0.16, 1, 0.1]);
  aim(bones, 'Spine', 'Spine1', [-s * 0.22, 1, 0.08]);
  aim(bones, 'Neck', 'Head', [s * 0.2, 1, 0.12 + 0.22 * dip]);
  for (const [side, k] of [['Left', 1], ['Right', -1]] as const) {
    const up = 0.5 + 0.5 * s * k * (lady ? -1 : 1);
    aim(bones, `${side}Arm`, `${side}ForeArm`, [k * 0.75, -0.35 + 1.25 * up, 0.3]);
    aim(bones, `${side}ForeArm`, `${side}Hand`, [k * (0.35 - 0.5 * up), 1, 0.35 - 0.2 * up]);
    aim(bones, `${side}UpLeg`, `${side}Leg`, [k * 0.22, -1, 0.15 + 0.3 * dip]);
    aim(bones, `${side}Leg`, `${side}Foot`, [k * 0.05, -1, -0.12 - 0.42 * dip]);
  }
}

interface Baked { geometry: THREE.BufferGeometry; map: THREE.Texture; places: THREE.DataTexture; normals: THREE.DataTexture; rows: number }

async function bake(file: string, height: number, lady: boolean): Promise<Baked> {
  const { scene } = await loadGltf(`props/${file}.glb`);
  let mesh: THREE.SkinnedMesh | undefined;
  const bones = new Map<string, THREE.Object3D>();
  scene.traverse((o) => {
    if (o instanceof THREE.SkinnedMesh) mesh ??= o;
    if (o instanceof THREE.Bone) bones.set(o.name.replace(/^mixamorig:?/, ''), o);
  });
  if (!mesh) throw new Error(`${file} has nobody in it`);
  const body = mesh, source = body.geometry, count = source.getAttribute('position').count;
  const index = source.index!, map = (body.material as THREE.MeshStandardMaterial).map!, v = new THREE.Vector3();
  const standing = new Map([...bones].map(([name, b]) => [name, b.quaternion.clone()]));
  const skin = (out: Float32Array) => {
    scene.updateMatrixWorld(true);
    body.skeleton.update();
    for (let i = 0; i < count; i++) body.getVertexPosition(i, v).applyMatrix4(body.matrixWorld).toArray(out, i * 3);
  };
  const rest = new Float32Array(count * 3);
  skin(rest);
  let low = Infinity, high = -Infinity;
  for (let i = 0; i < count; i++) { low = Math.min(low, rest[i * 3 + 1]!); high = Math.max(high, rest[i * 3 + 1]!); }
  const k = height / (high - low);
  for (let i = 0; i < count; i++) { rest[i * 3]! *= k; rest[i * 3 + 1] = (rest[i * 3 + 1]! - low) * k; rest[i * 3 + 2]! *= k; }
  // points split only by the picture's seams share one normal, so no seam shows
  const twin = new Int32Array(count), seen = new Map<string, number>();
  for (let i = 0; i < count; i++) { const key = [0, 1, 2].map((c) => Math.round(rest[i * 3 + c]! * 2000)).join(); if (!seen.has(key)) seen.set(key, i); twin[i] = seen.get(key)!; }
  // what each point belongs to (head, arm or skirt), by the bone that carries it: the paint is chosen by body part, as skin and
  // dress are too near in colour to tell apart
  const part = new Float32Array(count * 3), leg = new Float32Array(count), down = new Float32Array(count);
  const joints = source.getAttribute('skinIndex'), weights = source.getAttribute('skinWeight'), WAIST = 0.6;
  let hem = WAIST;
  for (let i = 0; i < count; i++) {
    let best = 0;
    for (let c = 1; c < 4; c++) if (weights.getComponent(i, c) > weights.getComponent(i, best)) best = c;
    const name = body.skeleton.bones[joints.getComponent(i, best)]!.name, y = rest[i * 3 + 1]! / height, out = Math.hypot(rest[i * 3]!, rest[i * 3 + 2]!) / height;
    part[i * 3] = /Head|HairShort/.test(name) ? 1 : 0;
    part[i * 3 + 1] = /Arm|Hand/.test(name) ? 1 : 0;
    part[i * 3 + 2] = /Skirt/.test(name) || (lady && /(Spine|Hips)$/.test(name) && y < WAIST && out > 0.06) ? 1 : 0;
    // his shorts and bare shins become one straight trouser leg: the shin filled out, the hem of the shorts taken in
    if (!lady && /Leg/.test(name)) leg[i] = 0.02 * THREE.MathUtils.smoothstep(y, 0.06, 0.1) * (1 - THREE.MathUtils.smoothstep(y, 0.27, 0.31)) - 0.012 * THREE.MathUtils.smoothstep(y, 0.29, 0.31) * (1 - THREE.MathUtils.smoothstep(y, 0.38, 0.46));
    if (part[i * 3 + 2]) hem = Math.min(hem, y);
  }
  for (let i = 0; i < count; i++) if (part[i * 3 + 2]) down[i] = Math.min(1, Math.max(0, (WAIST - rest[i * 3 + 1]! / height) / (WAIST - hem)));

  const rows = Math.ceil(count / ROW), size = ROW * rows * FRAMES * 2 * 4;
  const places = new Float32Array(size), normals = new Float32Array(size), now = new Float32Array(count * 3), normal = new Float32Array(count * 3);
  for (let dance = 0; dance < 2; dance++) for (let f = 0; f < FRAMES; f++) {
    for (const [name, b] of bones) b.quaternion.copy(standing.get(name)!);
    (dance ? party : waltz)(bones, f / FRAMES, lady);
    skin(now);
    let floor = Infinity;
    for (let i = 0; i < count; i++) floor = Math.min(floor, now[i * 3 + 1]!);
    for (let i = 0; i < count; i++) { now[i * 3]! *= k; now[i * 3 + 1] = (now[i * 3 + 1]! - floor) * k; now[i * 3 + 2]! *= k; }
    if (lady) for (let i = 0; i < count; i++) {                 // the skirt let down to the floor, and swung out by the turning
      const t = down[i]!;
      if (!t) continue;
      const wide = 1 + 0.45 * t, swing = Math.sin((f / FRAMES) * Math.PI * 2) * 0.05 * t * t;
      now[i * 3] = now[i * 3]! * wide + swing;
      now[i * 3 + 1] = Math.max(0.02, now[i * 3 + 1]! - (hem - 0.02) * height * t ** 1.15);
      now[i * 3 + 2] = now[i * 3 + 2]! * wide;
    }
    normal.fill(0);
    for (let t = 0; t < index.count; t += 3) {
      const [a, b, c] = [twin[index.getX(t)]! * 3, twin[index.getX(t + 1)]! * 3, twin[index.getX(t + 2)]! * 3];
      const ux = now[b]! - now[a]!, uy = now[b + 1]! - now[a + 1]!, uz = now[b + 2]! - now[a + 2]!, wx = now[c]! - now[a]!, wy = now[c + 1]! - now[a + 1]!, wz = now[c + 2]! - now[a + 2]!;
      const n = [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx];
      for (const at of [a, b, c]) for (let d = 0; d < 3; d++) normal[at + d]! += n[d]!;
    }
    const from = (dance * FRAMES + f) * rows * ROW * 4;
    for (let i = 0; i < count; i++) {
      const j = twin[i]! * 3, long = Math.hypot(normal[j]!, normal[j + 1]!, normal[j + 2]!) || 1;
      for (let d = 0; d < 3; d++) { places[from + i * 4 + d] = now[i * 3 + d]! + (d === 1 ? 0 : (normal[j + d]! / long) * leg[i]! * height); normals[from + i * 4 + d] = normal[j + d]! / long; }
    }
  }
  const picture = (data: Float32Array) => { const t = new THREE.DataTexture(data, ROW, rows * FRAMES * 2, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; };
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(index);
  geometry.setAttribute('position', new THREE.BufferAttribute(rest.map((x) => x / height), 3));       // where on the body each point is, as a part of their height
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal.slice(), 3));
  geometry.setAttribute('uv', source.getAttribute('uv'));
  geometry.setAttribute('aPart', new THREE.BufferAttribute(part, 3));
  geometry.setAttribute('aPoint', new THREE.BufferAttribute(Float32Array.from({ length: count }, (_, i) => i), 1));
  return { geometry, map, places: picture(places), normals: picture(normals), rows };
}

export class Dancers {
  readonly group = new THREE.Group();
  private clock = { uWaltz: { value: 0 }, uParty: { value: 0 }, uLoose: { value: 0 } };
  private ladies?: THREE.InstancedMesh;
  private gents?: THREE.InstancedMesh;

  constructor(private looks: { lady: Look; gent: Look }[]) {
    void Promise.all([bake('guest_lady', 1.62, true), bake('guest_gent', 1.76, false)]).then(([lady, gent]) => {
      this.ladies = this.build(lady, true);
      this.gents = this.build(gent, false);
      this.group.add(this.ladies, this.gents);
    });
  }

  private build(b: Baked, lady: boolean) {
    const n = this.looks.length, geometry = b.geometry;
    const tint = (pick: (l: Look) => THREE.ColorRepresentation) => new THREE.InstancedBufferAttribute(Float32Array.from(this.looks.flatMap((l) => new THREE.Color(pick(lady ? l.lady : l.gent)).toArray())), 3);
    geometry.setAttribute('aCloth', tint((l) => l.cloth));
    geometry.setAttribute('aHair', tint((l) => l.hair));
    geometry.setAttribute('aSkin', tint((l) => l.skin));
    geometry.setAttribute('aLag', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n }, (_, i) => (i * 0.37) % 1), 1));
    const ramp = new THREE.DataTexture(new Uint8Array([120, 200, 255]), 3, 1, THREE.RedFormat);
    ramp.needsUpdate = true;
    const material = new THREE.MeshToonMaterial({ map: b.map, gradientMap: ramp, side: THREE.DoubleSide });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.clock, { uPlaces: { value: b.places }, uNormals: { value: b.normals } });
      shader.vertexShader = `attribute float aPoint, aLag;
attribute vec3 aCloth, aHair, aSkin, aPart;
uniform highp sampler2D uPlaces, uNormals;
uniform float uWaltz, uParty, uLoose;
varying vec3 vCloth, vHair, vSkin, vBody, vPart;
vec3 from_(highp sampler2D book, float dance, float turn) {
  float f = fract(turn) * ${FRAMES}.0, a = floor(f), b = mod(a + 1.0, ${FRAMES}.0);
  int col = int(aPoint) % ${ROW}, row = int(aPoint) / ${ROW};
  vec3 p = texelFetch(book, ivec2(col, (int(dance) * ${FRAMES} + int(a)) * ${b.rows} + row), 0).xyz, q = texelFetch(book, ivec2(col, (int(dance) * ${FRAMES} + int(b)) * ${b.rows} + row), 0).xyz;
  return mix(p, q, f - a);
}
` + shader.vertexShader
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(mix(from_(uNormals, 0.0, uWaltz + aLag), from_(uNormals, 1.0, uParty), uLoose) + 1e-5);')
        .replace('#include <begin_vertex>', 'vec3 transformed = mix(from_(uPlaces, 0.0, uWaltz + aLag), from_(uPlaces, 1.0, uParty), uLoose);\n  vCloth = aCloth; vHair = aHair; vSkin = aSkin; vBody = position; vPart = aPart;');
      const dress = lady ? /* glsl */`
    float curl = smoothstep(0.078, 0.092, hsv.x) * (1.0 - smoothstep(0.18, 0.21, hsv.x)) * smoothstep(0.34, 0.46, hsv.y);
    vec3 head = mix(face, vHair * (0.35 + 0.85 * pow(hsv.z, 1.5)), curl);
    vec3 worn = vCloth * shade;
    float frill = vPart.z > 0.5 ? step(y, 0.49) : (1.0 - smoothstep(0.14, 0.24, hsv.y)) * smoothstep(0.75, 0.85, hsv.z);
    worn = mix(worn, LINEN * shade, frill);
    worn = mix(worn, vSkin * shade, max(arm * smoothstep(0.145, 0.15, x), step(0.793, y) * step(x, 0.06)));
    worn = mix(worn, LINEN * shade, arm * smoothstep(0.185, 0.19, x));                       // long gloves` : /* glsl */`
    float cap = max(smoothstep(0.2, 0.24, hsv.x) * (1.0 - smoothstep(0.52, 0.58, hsv.x)) * smoothstep(0.12, 0.2, hsv.y), step(0.955, y));
    float ginger = smoothstep(0.6, 0.7, hsv.y) * (1.0 - smoothstep(0.07, 0.09, hsv.x));
    vec3 head = mix(face, vHair * (0.5 + 0.7 * hsv.z), max(cap, ginger));
    vec3 worn = vCloth * shade * (y < 0.5 ? 0.55 : 1.0);
    worn = mix(worn, vec3(0.015, 0.012, 0.02), step(y, 0.075));                              // black shoes
    float chest = step(0.0, vBody.z) * step(0.56, y) * step(y, 0.815) * (1.0 - arm), open = 0.006 + (y - 0.56) * 0.22;
    worn = mix(worn, worn * 0.5, chest * step(x, open + 0.014 + (y - 0.56) * 0.08));         // lapels, a white shirt front, a bow tie
    worn = mix(worn, LINEN * shade, chest * step(x, open));
    worn = mix(worn, vec3(0.02, 0.01, 0.02), chest * step(abs(y - 0.795), 0.006 + x * 0.35) * step(x, 0.034));
    worn = mix(worn, LINEN * shade, arm * smoothstep(0.2, 0.205, x));                        // gloves
    worn = mix(worn, vSkin * shade, step(0.815, y) * step(x, 0.07));`;
      shader.fragmentShader = `varying vec3 vCloth, vHair, vSkin, vBody, vPart;\n${HSV}` + shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  {
    const vec3 LINEN = vec3(0.89, 0.855, 0.81), FLESH = vec3(0.925, 0.531, 0.332);
    vec3 c = diffuseColor.rgb, hsv = toHsv_(pow(max(c, 0.0), vec3(1.0 / 2.2))), face = c * min(vSkin / FLESH, vec3(1.6));
    float shade = clamp(0.45 + 0.75 * hsv.z, 0.72, 1.12), x = abs(vBody.x), y = vBody.y, arm = step(0.5, vPart.y);
${dress}
    c = mix(worn, head, step(0.5, vPart.x));
    diffuseColor.rgb = c;
  }`);
    };
    material.customProgramCacheKey = () => `guest-${lady ? 'lady' : 'gent'}-${b.rows}`;
    const mesh = new THREE.InstancedMesh(geometry, material, n);
    mesh.frustumCulled = false;
    return mesh;
  }

  /** `turn` and `beat` count rounds of each dance; `loose` is 0 in hold and 1 once they have let go. */
  tick(turn: number, beat: number, loose: number) {
    this.clock.uWaltz.value = turn;
    this.clock.uParty.value = beat;
    this.clock.uLoose.value = loose;
    if (this.ladies && this.gents) this.ladies.instanceMatrix.needsUpdate = this.gents.instanceMatrix.needsUpdate = true;
  }
  place(i: number, lady: boolean, at: THREE.Matrix4) { (lady ? this.ladies : this.gents)?.setMatrixAt(i, at); }
}
