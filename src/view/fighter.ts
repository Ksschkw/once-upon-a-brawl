// A rigged fighter as loaded from the pipeline: toon look, outline, frame-exact clips, face shapes.
import { Springs } from './springs';
import { asset } from './assets';
import { FaceArt, FACE_NAMES, loadFace, paintedFace, patchFace, Veil } from './faces';
import * as THREE from 'three';
import { look } from './looks';
import { art, textureOf } from './paint';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

export type Face = Record<string, number>;
export interface ClipInfo { frames: number; loop: boolean; face: [number, Face][]; source?: string; travel?: [number, number] | null }

export interface FighterAsset {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
  clips: Record<string, ClipInfo>;
  face?: FaceArt;             // painted eyes and mouth, one cell per expression
}

export async function loadGltf(url: string) {
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(asset(url));
  return { scene: gltf.scene, animations: gltf.animations };
}

export async function loadFighterAsset(name: string): Promise<FighterAsset> {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const [gltf, clips, face] = await Promise.all([
    loader.loadAsync(asset(`fighters/${name}.glb`)),
    fetch(asset(`fighters/${name}.json`)).then((r) => r.json()),
    loadFace(name.replace('-mixamo', '')),
  ]);
  return { scene: gltf.scene, animations: gltf.animations, clips, face };
}

const gradient = (() => {
  const t = new THREE.DataTexture(new Uint8Array([150, 215, 255]), 3, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();

/**
 * How the fighters are drawn, from the "Fighter look": `inked` gives bold ink and comic shading (a hard-edged
 * shadow with halftone dots in it), `stepped` holds each pose for STEP frames like hand-drawn sprites instead of
 * flowing through every frame. Only the drawing changes; the fight underneath runs the same.
 */
const STEP = 3;
const lookNow = () => { const s = look('fighters'); return { inked: s === 'inked' || s === 'both', stepped: s === 'sprite' || s === 'both' }; };
let style = lookNow();
if (typeof window !== 'undefined') window.addEventListener('looks', () => { style = lookNow(); inkBold.value = style.inked ? 2.6 : 1; });
const inkBold = { value: style.inked ? 2.6 : 1 };
/** The comic shading's two flat tones: lit, and one hard step down into a deep shadow that reaches well round. */
const comicGradient = (() => {
  const t = new THREE.DataTexture(new Uint8Array([92, 92, 92, 92, 92, 255, 255, 255]), 8, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();

/** Comic shading over whatever the material already does: halftone dots printed into the shadow side. */
function comic(material: THREE.Material) {
  const before = material.onBeforeCompile.bind(material);
  const key = material.customProgramCacheKey.bind(material);
  material.userData.comic = true;
  material.onBeforeCompile = (shader, renderer) => {
    before(shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `{
  #if NUM_DIR_LIGHTS > 0
  float facing_ = dot(normalize(normal), directionalLights[0].direction);
  #else
  float facing_ = 1.0;
  #endif
  float dark_ = 1.0 - smoothstep(0.21, 0.29, facing_);
  vec2 cell_ = mat2(0.7071, -0.7071, 0.7071, 0.7071) * gl_FragCoord.xy / 5.0;
  float dot_ = 1.0 - smoothstep(0.31, 0.37, length(fract(cell_) - 0.5));
  // a brush contour where the surface turns away from us, as an inker would draw round the forms inside the outline
  float turn_ = 1.0 - abs(dot(normalize(normal), normalize(vViewPosition)));
  float line_ = smoothstep(0.74, 0.8, turn_);
  outgoingLight *= (1.0 - 0.45 * dark_ * dot_) * (1.0 - 0.85 * line_);
}
#include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => key() + '-comic';
}

/** Ink line: the back faces again, pushed outwards on screen by a constant number of pixels. */
export const outlineUniforms = { uWidth: { value: 0.0035 }, uAspect: { value: 1 } };

/** `painted`: the head's uniforms; no ink is drawn across a painted mouth or eyes, where creases would catch it. */
function outlineMaterial(painted?: Record<string, THREE.IUniform>) {
  const m = new THREE.MeshBasicMaterial({ color: 0x2a140d, side: THREE.BackSide });
  m.userData.bold = inkBold;
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, outlineUniforms, { uBold: inkBold }, painted ?? {});
    const hide = painted
      ? `vec3 f = (uFaceMatrix * vec4(position, 1.0)).xyz;
      if (f.z > 0.055 && ((all(greaterThan(f.xy, uMouthRect.xy)) && all(lessThan(f.xy, uMouthRect.zw)))
        || (all(greaterThan(f.xy, uEyesRect.xy)) && all(lessThan(f.xy, uEyesRect.zw))))) gl_Position.z += 0.004 * gl_Position.w;`
      : '';
    shader.vertexShader = (painted ? 'uniform mat4 uFaceMatrix;\nuniform vec4 uEyesRect, uMouthRect;\n' : '') + 'uniform float uWidth;\nuniform float uAspect;\nuniform float uBold;\n' + shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      vec2 inkDir = -transformedNormal.xy;
      gl_Position.xy += normalize(inkDir + 1e-5) * vec2(1.0 / uAspect, 1.0) * uWidth * uBold * min(gl_Position.w, 4.0);
      ${hide}`,
    );
  };
  m.customProgramCacheKey = () => (painted ? 'ink-face' : 'ink');
  return m;
}

const projected = new WeakSet<THREE.BufferGeometry>();
/** New UVs that lay an upright picture over a long thing: up its length (the fat end at the top), across its width. */
function projectAlong(geometry: THREE.BufferGeometry) {
  if (projected.has(geometry)) return;
  projected.add(geometry);
  const p = geometry.attributes.position, points = Array.from({ length: p.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(p, i));
  const mean = points.reduce((m, v) => m.add(v), new THREE.Vector3()).divideScalar(p.count);
  const centred = points.map((v) => v.clone().sub(mean));
  const axis = (not?: THREE.Vector3) => {                       // power iteration on the spread of the points
    const a = new THREE.Vector3(0.62, 0.53, 0.58);
    for (let k = 0; k < 24; k++) {
      const next = new THREE.Vector3();
      for (const v of centred) next.addScaledVector(v, v.dot(a));
      if (not) next.addScaledVector(not, -next.dot(not));
      a.copy(next.normalize());
    }
    return a;
  };
  const long = axis(), wide = axis(long);
  const t = centred.map((v) => v.dot(long)), u = centred.map((v) => v.dot(wide));
  const range = (list: number[]) => list.reduce(([lo, hi], x) => [Math.min(lo, x), Math.max(hi, x)], [Infinity, -Infinity]);
  const [t0, t1] = range(t), [u0, u1] = range(u);
  const fat = (from: number, to: number) => { const [lo, hi] = range(u.filter((_, i) => t[i] >= from && t[i] <= to)); return hi - lo; };
  const flip = fat(t0, t0 + (t1 - t0) * 0.25) > fat(t1 - (t1 - t0) * 0.25, t1);
  const uv = new Float32Array(p.count * 2);
  t.forEach((x, i) => {
    const up = (x - t0) / (t1 - t0);
    uv[i * 2] = (u[i] - u0) / (u1 - u0);
    uv[i * 2 + 1] = flip ? 1 - up : up;
  });
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

/**
 * Skin painted with its own light and shadow fights the stage lamps: a cheek lit from the left under a lamp on the
 * right reads as a mistake. On skin-coloured paint this evens out the broad light and dark (keeping freckles, lines
 * and edges, and the painted eyes and mouth laid on afterwards), so the toon shading alone says where the light is.
 */
function cleanSkin(material: THREE.Material) {
  const before = material.onBeforeCompile.bind(material);
  const key = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    before(shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
#ifdef USE_MAP
{
  vec3 albedo = diffuseColor.rgb;
  vec3 near = texture2D(map, vMapUv, 3.0).rgb, far = texture2D(map, vMapUv, 6.0).rgb;
  vec3 n = albedo / max(albedo.r, 1e-3);
  float skin = smoothstep(0.04, 0.12, albedo.r - albedo.b) * smoothstep(0.03, 0.12, albedo.r)
    * smoothstep(0.22, 0.4, n.g) * (1.0 - smoothstep(0.86, 0.97, n.g)) * step(n.b, n.g + 0.04);
  const vec3 LUM = vec3(0.2126, 0.7152, 0.0722);
  float lift = clamp(pow(max(dot(far, LUM), 1e-3) / max(dot(near, LUM), 1e-3), 0.75), 0.78, 1.32);
  vec3 smooth_ = texture2D(map, vMapUv, 1.2).rgb;
  diffuseColor.rgb = mix(albedo, mix(albedo, smooth_, 0.35) * lift, skin);
}
#endif`);
  };
  material.customProgramCacheKey = () => key() + '+clean-skin';
}

/**
 * Those who fly never quite settle: a slow rise and fall and a lazy sway, layered on whatever clip they play.
 * `t` in frames; [lift in metres, sway in radians].
 */
/** How far a head is turned off where the clip points it, at most: about 40 degrees. */
const LOOK_LIMIT = 0.7;

/** The head joint's frame for a vertex of this mesh in its modelled pose (as faces.ts paints in). */
function faceFrame(mesh: THREE.SkinnedMesh) {
  const head = mesh.skeleton.bones.findIndex((b) => b.name === 'Head');
  if (head < 0) return null;
  const inverse = mesh.skeleton.boneInverses[head];
  const turn = new THREE.Quaternion();
  inverse.decompose(new THREE.Vector3(), turn, new THREE.Vector3());
  return new THREE.Matrix4().makeRotationFromQuaternion(turn.invert()).multiply(inverse).multiply(mesh.bindMatrix);
}

/**
 * A scarf pulled up over the nose, mouth and chin: a plain sheet of cloth laid round the lower face, wrapped about an
 * upright line through the head. It stands off the skin everywhere and is drawn tight, so it bridges the nose and
 * lips without taking their shape, and is worn in the colour of the scarf round the neck. It is skinned like the skin
 * it covers, so it rides every turn of the head.
 */
function veiling(mesh: THREE.SkinnedMesh, veil: Veil) {
  const toFace = faceFrame(mesh), g = mesh.geometry;
  const pos = g.getAttribute('position'), skinIndex = g.getAttribute('skinIndex'), skinWeight = g.getAttribute('skinWeight');
  if (!toFace || !skinIndex || !skinWeight) return null;
  const fromFace = toFace.clone().invert();
  const middle = -0.01, top = (x: number) => veil.top + veil.rise * Math.abs(x);
  // the skin round the lower face, as angle round the upright line, height and distance out from it
  // only the head's own skin holds the cloth out: the scarf bundled round the neck is left to swallow its lower edge
  const headBones = new Set<number>();
  const headBone = mesh.skeleton.bones.find((b) => b.name === 'Head');
  headBone?.traverse((b) => headBones.add(mesh.skeleton.bones.indexOf(b as THREE.Bone)));
  const onHead = (v: number) => { let t = 0; for (let k = 0; k < 4; k++) if (headBones.has(skinIndex.getComponent(v, k))) t += skinWeight.getComponent(v, k); return t; };
  const skin: { a: number; y: number; r: number; v: number; held: boolean }[] = [];
  const f = new THREE.Vector3();
  for (let v = 0; v < pos.count; v++) {
    f.fromBufferAttribute(pos, v).applyMatrix4(toFace);
    if (f.z < -0.03 || Math.abs(f.x) > veil.side + 0.015 || f.y < veil.bottom - 0.015 || f.y > top(f.x) + 0.015) continue;
    skin.push({ a: Math.atan2(f.x, f.z - middle), y: f.y, r: Math.hypot(f.x, f.z - middle), v, held: onHead(v) > 0.5 });
  }
  if (skin.length < 30) return null;
  const sorted = skin.filter((s) => s.held).map((s) => s.r).sort((x, y) => x - y), radius = sorted[sorted.length >> 1];
  const reach = Math.min(Math.asin(Math.min(1, veil.side / radius)), Math.max(...skin.filter((s) => s.held).map((s) => Math.abs(s.a))));
  const cols = 41, rows = 29, near = 0.011;
  const angle = (c: number) => -reach + (2 * reach * c) / (cols - 1);
  const height = (c: number, w: number) => { const x = radius * Math.sin(angle(c)); return veil.bottom + (top(x) - veil.bottom) * (w / (rows - 1)); };
  // how far out the skin stands under each point of the sheet: the furthest of anything near it
  const floor: number[] = [], nearest: number[] = [];
  for (let w = 0; w < rows; w++) for (let c = 0; c < cols; c++) {
    const a = angle(c), y = height(c, w);
    let most = NaN, best = Infinity, who = -1;
    for (const s of skin) {
      const da = (s.a - a) * radius, dy = s.y - y, d = da * da + dy * dy;
      if (s.held && d < near * near && !(s.r <= most)) most = s.r;
      if (d < best) { best = d; who = s.v; }
    }
    floor.push(most); nearest.push(who);
  }
  for (let pass = 0; pass < 60 && floor.some(Number.isNaN); pass++) floor.forEach((r, i) => {
    if (!Number.isNaN(r)) return;
    const c = i % cols, w = (i / cols) | 0, ring = [[c - 1, w], [c + 1, w], [c, w - 1], [c, w + 1]]
      .filter(([x, y]) => x >= 0 && x < cols && y >= 0 && y < rows).map(([x, y]) => floor[y * cols + x]).filter((v) => !Number.isNaN(v));
    if (ring.length) floor[i] = ring.reduce((x, y) => x + y) / ring.length;
  });
  // drawn tight: held at its edges where it meets the skin, smoothed over and over between them, but never let
  // nearer the skin than it stands off
  let out = floor.map((r) => r + veil.off);
  for (let pass = 0; pass < 400; pass++) out = out.map((r, i) => {
    const c = i % cols, w = (i / cols) | 0;
    if (c === 0 || c === cols - 1 || w === 0) return r;
    const ring = [[c - 1, w], [c + 1, w], [c, w - 1], [c, w + 1]].filter(([x, y]) => x >= 0 && x < cols && y >= 0 && y < rows);
    const mean = ring.reduce((t, [x, y]) => t + out[y * cols + x], 0) / ring.length;
    return Math.max(floor[i] + veil.off, r + 0.6 * (mean - r));
  });
  const count = rows * cols, position = new Float32Array(count * 3), index: number[] = [];
  const index4 = new Float32Array(count * 4), weight4 = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const c = i % cols, w = (i / cols) | 0, a = angle(c);
    f.set(out[i] * Math.sin(a), height(c, w), middle + out[i] * Math.cos(a)).applyMatrix4(fromFace).toArray(position, i * 3);
    for (let k = 0; k < 4; k++) { index4[i * 4 + k] = skinIndex.getComponent(nearest[i], k); weight4[i * 4 + k] = skinWeight.getComponent(nearest[i], k); }
  }
  for (let w = 0; w + 1 < rows; w++) for (let c = 0; c + 1 < cols; c++) {
    const p = w * cols + c;
    index.push(p, p + 1, p + cols, p + 1, p + cols + 1, p + cols);
  }
  const sheet = new THREE.BufferGeometry();
  sheet.setAttribute('position', new THREE.BufferAttribute(position, 3));
  sheet.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  sheet.setAttribute('skinIndex', new THREE.BufferAttribute(index4, 4));
  sheet.setAttribute('skinWeight', new THREE.BufferAttribute(weight4, 4));
  const shade = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const c = i % cols, w = (i / cols) | 0;
    const hem = w === rows - 1 ? 0.18 : w === rows - 2 ? 0.75 : 1;
    const edge = c === 0 || c === cols - 1 ? 0.55 : 1;
    const low = 0.82 + 0.18 * Math.min(1, w / (rows * 0.4));
    shade.fill(hem * edge * low, i * 3, i * 3 + 3);
  }
  sheet.setAttribute('color', new THREE.BufferAttribute(shade, 3));
  sheet.setIndex(index);
  sheet.computeVertexNormals();
  // face the normals out from the head, whichever way round the model's frame turns the triangles
  const mid = (rows >> 1) * cols + (cols >> 1), outward = new THREE.Vector3(0, 0, 1).transformDirection(fromFace);
  if (new THREE.Vector3().fromBufferAttribute(sheet.getAttribute('normal'), mid).dot(outward) < 0) {
    for (let t = 0; t < index.length; t += 3) [index[t + 1], index[t + 2]] = [index[t + 2], index[t + 1]];
    sheet.setIndex(index);
    sheet.computeVertexNormals();
  }
  const cloth = new THREE.SkinnedMesh(sheet, mesh.material);
  cloth.name = mesh.name + '-veil';
  cloth.userData.veil = true;
  // ink only round its upper part: lower down it turns in under the scarf round the neck, and its inside would
  // show through as smudges
  const inked = sheet.clone();
  inked.setIndex(index.slice((rows >> 1) * (cols - 1) * 6));
  cloth.userData.inkGeometry = inked;
  cloth.position.copy(mesh.position); cloth.quaternion.copy(mesh.quaternion); cloth.scale.copy(mesh.scale);
  cloth.bind(mesh.skeleton, mesh.bindMatrix);
  return cloth;
}

export function hover(char: string, t: number): [number, number] {
  if (char !== 'pan') return [0, 0];
  const turn = Math.PI * 2;
  return [0.045 + 0.04 * Math.sin((t / 110) * turn) + 0.012 * Math.sin((t / 41) * turn), 0.04 * Math.sin((t / 150) * turn + 1)];
}

export class Fighter {
  readonly root = new THREE.Group();
  readonly clips: Record<string, ClipInfo>;
  private mixer: THREE.AnimationMixer;
  private actions = new Map<string, THREE.AnimationAction>();
  private current?: THREE.AnimationAction;
  private meshes: THREE.SkinnedMesh[] = [];
  private outlines: THREE.SkinnedMesh[] = [];
  private toon: THREE.Material[] = [];
  private plain: THREE.Material[] = [];
  private springs: Springs;
  private previous?: THREE.AnimationAction;
  private mixed = 0;
  private mixFrames = 0;
  private shown = -1;          // the frame on show, held on sprite-like steps
  private held = 0;            // sim frames gone by while it was held
  private heldTime = 0;        // and seconds, for the loose parts
  private shownAction?: THREE.AnimationAction;
  private stepMoved = true;
  private drawn: ReturnType<typeof paintedFace>[] = [];
  private keep: string[] | null = null;       // which shape keys a painted face still lets through
  private span?: { bone: THREE.Object3D; ends: [THREE.Vector3, THREE.Vector3] };
  clip = '';
  frame = 0;
  // where the face points in the head joint's own frame, found in the modelled pose; and what it is turned to look at
  private ahead = new THREE.Vector3(0, 0, 1);
  private aimGoal: THREE.Vector3 | null = null;
  private aimAt = new THREE.Vector3();
  private aimWant = 0;
  private aimNow = 0;

  constructor(asset: FighterAsset, tint = 0xffffff) {
    this.keep = asset.face?.keep ?? null;
    const model = SkeletonUtils.clone(asset.scene) as THREE.Group;
    this.root.add(model);
    this.springs = new Springs(model);
    this.clips = asset.clips;
    this.mixer = new THREE.AnimationMixer(model);
    for (const clip of asset.animations) this.actions.set(clip.name, this.mixer.clipAction(clip));

    model.traverse((o) => {
      if (o instanceof THREE.SkinnedMesh) this.meshes.push(o);
    });
    const veil = asset.face?.veil;
    if (veil) for (const mesh of [...this.meshes]) {
      const cloth = veiling(mesh, veil);
      if (cloth) { mesh.parent!.add(cloth); this.meshes.push(cloth); }
    }
    for (const mesh of this.meshes) {
      const source = mesh.material as THREE.MeshStandardMaterial;
      const head = mesh.skeleton.bones.findIndex((b) => b.name === 'Head');
      let ink: ReturnType<typeof paintedFace> | undefined;
      if (asset.face && head >= 0 && !mesh.userData.veil) {
        // where a vertex sits relative to the head joint in the modelled pose, axes as the model's
        const inverse = mesh.skeleton.boneInverses[head];
        const turn = new THREE.Quaternion();
        inverse.decompose(new THREE.Vector3(), turn, new THREE.Vector3());
        const matrix = new THREE.Matrix4().makeRotationFromQuaternion(turn.invert()).multiply(inverse).multiply(mesh.bindMatrix);
        this.drawn.push((ink = paintedFace(asset.face, matrix)));
        ink.show({});
      }
      const cloth = mesh.userData.veil ? new THREE.Color(veil!.colour).multiply(new THREE.Color(tint)) : null;
      const toon = new THREE.MeshToonMaterial({ map: cloth ? null : source.map, gradientMap: style.inked ? comicGradient : gradient, color: cloth ?? tint, side: THREE.DoubleSide, vertexColors: !!cloth, polygonOffset: !!cloth, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
      mesh.material = toon;
      this.toon.push(toon);
      const plain = new THREE.MeshBasicMaterial({ map: cloth ? null : source.map, color: cloth ?? tint, side: THREE.DoubleSide, vertexColors: !!cloth, polygonOffset: !!cloth, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
      if (mesh.name.startsWith('weapon')) {                        // the model has no grain to speak of: wear the painted spoon
        projectAlong(mesh.geometry);
        toon.map = plain.map = textureOf(art('cut/spoon_skin'));
      }
      this.plain.push(plain);
      if (ink) { patchFace(toon, ink.uniforms); patchFace(plain, ink.uniforms); }
      if (look('faces') === 'clean') cleanSkin(toon);
      if (style.inked) comic(toon);
      mesh.frustumCulled = false;

      const line = new THREE.SkinnedMesh(mesh.userData.inkGeometry ?? mesh.geometry, outlineMaterial(ink?.uniforms));
      line.bind(mesh.skeleton, mesh.bindMatrix);
      line.position.copy(mesh.position);
      line.quaternion.copy(mesh.quaternion);
      line.scale.copy(mesh.scale);
      line.frustumCulled = false;
      if (mesh.morphTargetInfluences) line.morphTargetInfluences = mesh.morphTargetInfluences;
      mesh.parent!.add(line);
      this.outlines.push(line);
    }
    const head = this.bone('Head');
    if (head) {
      this.root.updateMatrixWorld(true);
      const turn = new THREE.Quaternion();
      head.matrixWorld.decompose(new THREE.Vector3(), turn, new THREE.Vector3());
      this.ahead.set(0, 0, 1).applyQuaternion(turn.invert()).normalize();
    }
  }

  /**
   * Turn the head (and a little of the neck) toward a point in the world, so they look at whoever they are
   * talking to: the rival in a fight, us on the select and winning screens. The weight eases in and out, and a
   * point too far round behind them is let go rather than wrung the neck for. null lets the clip have the head.
   */
  look(target: THREE.Vector3 | null, weight = 1) {
    if (target) {
      const local = this.root.worldToLocal(target.clone());
      if (!this.aimGoal || this.aimNow < 0.02) this.aimAt.copy(local);
      this.aimGoal = local;
    }
    this.aimWant = target ? weight : 0;
  }

  private aim(passed: number, hold = false) {
    const frames = hold ? 0 : Math.max(1, passed);          // held on a sprite-like step: the look holds too
    const step = 1 - Math.pow(0.86, frames);
    this.aimNow += (this.aimWant - this.aimNow) * step;
    const head = this.bone('Head');
    if (!this.aimGoal || this.aimNow < 0.01 || !head) return;
    this.aimAt.lerp(this.aimGoal, 1 - Math.pow(0.8, frames));
    const toRoot = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), parent = new THREE.Quaternion(), s = new THREE.Vector3();
    const inverse = this.root.matrixWorld.clone().invert();
    const facingNow = () => {
      head.updateWorldMatrix(true, false);
      toRoot.multiplyMatrices(inverse, head.matrixWorld).decompose(p, q, s);
      return this.ahead.clone().applyQuaternion(q).normalize();
    };
    // where the clip has them looking, and where we would rather: a natural turn of the head is about 40 degrees,
    // and something much further round than that is left alone rather than looked at over a shoulder
    const start = facingNow(), want = this.aimAt.clone().sub(p).normalize();
    const angle = start.angleTo(want);
    if (angle < 1e-3) return;
    const behind = THREE.MathUtils.smoothstep(angle, 2.0, 1.3);
    const total = Math.min(angle, LOOK_LIMIT) * this.aimNow * behind;
    if (total < 1e-3) return;
    const goal = start.clone().applyQuaternion(new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(start, want), total / angle));
    // shared down the body: the chest gives a little, the neck some, the head the rest
    let left = 1;
    for (const [name, share] of [['Spine2', 0.2], ['Neck', 0.3], ['Head', 0.5]] as const) {
      const bone = this.bone(name);
      if (!bone?.parent) continue;
      const now = facingNow(), part = Math.min(1, share / left);
      left -= share;
      const turn = new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(now, goal), part);
      bone.parent.updateWorldMatrix(true, false);
      toRoot.multiplyMatrices(inverse, bone.parent.matrixWorld).decompose(p, parent, s);
      // in the parent's frame: undo the parent's turn, apply ours, put the parent's back
      bone.quaternion.premultiply(parent.clone().invert().multiply(turn).multiply(parent));
      bone.updateMatrixWorld(true);
    }
  }

  setStyle(outline: boolean, toon: boolean) {
    this.outlines.forEach((o) => (o.visible = outline));
    this.meshes.forEach((m, i) => (m.material = toon ? this.toon[i] : this.plain[i]));
  }

  /**
   * Show exactly frame `frame` (60 per second) of a clip. With `blend`, a change of clip eases in over that
   * many frames from the pose before it; `passed` is how many sim frames went by since the last call.
   */
  pose(clip: string, frame: number, passed = 0, blend = 0) {
    if (style.stepped) blend = 0;                 // drawn poses cut, they never cross-fade
    const info = this.clips[clip];
    const action = this.actions.get(clip);
    if (!info || !action) return;
    if (this.current !== action) {
      if (this.previous && this.previous !== action) this.previous.stop();
      this.previous = undefined;
      if (blend > 0 && this.current) {
        this.previous = this.current;            // it holds its last pose while the new one fades in
        this.mixed = 0;
        this.mixFrames = blend;
      } else this.current?.stop();
      action.play();
      this.current = action;
    } else this.mixed += passed;
    let weight = 1;
    if (this.previous) {
      const t = Math.min(1, (this.mixed + 1) / (this.mixFrames + 1));
      if (t >= 1) {
        this.previous.stop();
        this.previous = undefined;
      } else {
        weight = t * t * (3 - 2 * t);
        this.previous.setEffectiveWeight(1 - weight);
      }
    }
    action.setEffectiveWeight(weight);
    this.clip = clip;
    this.frame = info.loop ? ((frame % info.frames) + info.frames) % info.frames : Math.max(0, Math.min(frame, info.frames));
    // Sprite-like: the pose only changes every STEP frames (and with every change of clip); in between it holds,
    // the head's look and the hair with it
    const shown = style.stepped ? Math.floor(this.frame / STEP) * STEP : this.frame;
    const moved = !style.stepped || shown !== this.shown || this.current !== this.shownAction;
    this.shown = shown; this.shownAction = this.current;
    // Stay a hair short of the end: the mixer would wrap the last frame back to the first.
    action.time = Math.min(shown / 60, action.getClip().duration - 1e-4);
    this.mixer.update(0);
    if (moved) { this.aim(passed + this.held); this.held = 0; } else { this.aim(0, true); this.held += passed; }
    this.stepMoved = moved;
  }

  /** Light up for a moment: hit flashes and power-ups. */
  flash(colour: number, strength: number) {
    for (const m of this.toon) (m as THREE.MeshToonMaterial).emissive.setHex(colour).multiplyScalar(strength);
  }

  private wore?: THREE.Material[];

  /** A flat silhouette for an impact frame; null puts the real colours back. */
  paint(colour: string | null) {
    if (colour === null) {
      if (this.wore) this.meshes.forEach((m, i) => (m.material = this.wore![i]!));
      this.wore = undefined;
      return;
    }
    this.wore ??= this.meshes.map((m) => m.material as THREE.Material);
    const flat = new THREE.MeshBasicMaterial({ color: colour, side: THREE.DoubleSide });
    this.meshes.forEach((m) => (m.material = flat));
  }

  /** Turn into a flat see-through shape, for afterimages. */
  silhouette(colour: number, opacity: number): THREE.MeshBasicMaterial {
    const material = new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity, depthWrite: false });
    this.meshes.forEach((m) => (m.material = material));
    this.outlines.forEach((o) => (o.visible = false));
    return material;
  }

  /** Swing hair and other loose parts; call after pose(). Specials and showing off swing more. */
  physics(dt: number) {
    if (style.stepped) {                          // the loose parts move on the drawn steps too
      this.heldTime += dt;
      if (!this.stepMoved) return;
      dt = this.heldTime; this.heldTime = 0;
      for (; dt > 1 / 60 + 1e-6; dt -= 1 / 60) this.springs.update(1 / 60, /S|super|win|taunt/.test(this.clip));
    }
    this.springs.update(dt, /S|super|win|taunt/.test(this.clip));
  }

  /** Expression weights written for this clip at the current frame. */
  faceAt(clip = this.clip, frame = this.frame): Face {
    const keys = this.clips[clip]?.face;
    if (!keys?.length) return {};
    let a = keys[0], b = keys[keys.length - 1];
    for (let i = 0; i < keys.length; i++) {
      if (keys[i][0] <= frame) a = keys[i];
      if (keys[i][0] >= frame) { b = keys[i]; break; }
    }
    const t = b[0] > a[0] ? THREE.MathUtils.clamp((frame - a[0]) / (b[0] - a[0]), 0, 1) : 0;
    const out: Face = {};
    for (const name of new Set([...Object.keys(a[1]), ...Object.keys(b[1])])) {
      out[name] = THREE.MathUtils.lerp(a[1][name] ?? 0, b[1][name] ?? 0, t);
    }
    return out;
  }

  setFace(face: Face) {
    for (const ink of this.drawn) ink.show(face);
    for (const mesh of this.meshes) {
      const dict = mesh.morphTargetDictionary, weights = mesh.morphTargetInfluences;
      if (!dict || !weights) continue;
      weights.fill(0);
      for (const [name, value] of Object.entries(face)) if (name in dict && (this.keep?.includes(name) ?? true)) weights[dict[name]] = value;
    }
  }

  /** Where her weapon starts and ends in the world, if she carries one. */
  weaponEnds(): [THREE.Vector3, THREE.Vector3] | null {
    if (!this.span) {
      const bone = this.root.getObjectByName('Weapon') as THREE.Bone | undefined;
      const mesh = this.meshes.find((m) => m.name.startsWith('weapon'));
      if (!bone || !mesh) return null;
      mesh.geometry.computeBoundingBox();
      const box = mesh.geometry.boundingBox!, mid = box.getCenter(new THREE.Vector3());
      const inverse = mesh.skeleton.boneInverses[mesh.skeleton.bones.indexOf(bone)];
      const [a, b] = [box.min.x, box.max.x].map((x) => new THREE.Vector3(x, mid.y, mid.z).applyMatrix4(mesh.bindMatrix).applyMatrix4(inverse));
      this.span = { bone, ends: a.length() < b.length() ? [a, b] : [b, a] };       // handle first, bowl last
    }
    const { bone, ends } = this.span;
    return [bone.localToWorld(ends[0].clone()), bone.localToWorld(ends[1].clone())];
  }

  private swollen: THREE.Object3D[] = [];

  /** Grow hands, feet and the like past all sense for a moment; call after pose(), with [] to put them back. */
  bulge(names: string[], scale: number) {
    for (const bone of this.swollen) bone.scale.setScalar(1);
    this.swollen = scale === 1 ? [] : names.map((n) => this.bone(n)).filter((b) => !!b);
    for (const bone of this.swollen) bone.scale.setScalar(scale);
  }

  bone(name: string): THREE.Object3D | undefined {
    return this.root.getObjectByName(name);
  }

  faceNames(): string[] {
    if (this.drawn.length) return FACE_NAMES;
    return Object.keys(this.meshes.find((m) => m.morphTargetDictionary)?.morphTargetDictionary ?? {});
  }
}
