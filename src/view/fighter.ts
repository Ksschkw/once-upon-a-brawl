// A rigged fighter as loaded from the pipeline: toon look, outline, frame-exact clips, face shapes.
import { Springs } from './springs';
import { asset } from './assets';
import { dye } from './recolour';
import type { CharId } from '../sim/moves';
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
  name?: string;
}

/** A forward lean added to the chest in the standing clips (radians), where a fighter's own looked too upright; the legs stay put. */
const IDLE_LEAN: Record<string, number> = { pan: 0.26 };

/**
 * Hands posed by hand for a fighter's stances, where the clip's own fingers come out as clawed, crossed or splayed:
 * the fingers (not the wrist) take the shape from a frame of another of their clips where the fist reads clean
 * (`from`: clip and frame), in the clips listed (a name covers its ~variants too), easing in and out on a change of clip.
 */
const GUARD_HANDS: Record<string, { from: [string, number]; clips: string[] }> = {
  redhood: { from: ['jL', 5], clips: ['idle', 'crouch', 'block', 'crouchBlock', 'hit', 'hitHeavy', 'walkF', 'walkB', 'backdash', 'prejump', 'land', '4S'] },
};
const FINGERS = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'].flatMap((f) => [1, 2, 3].map((j) => `Hand${f}${j}`));

/** Where a fighter's boots end (height in the modelled pose) and their leather: the model's texture has skin painted
 * onto the boot shafts in places, so below that line any skin colour is painted over in leather. */
const BOOTS: Record<string, { top: number; colour: [number, number, number] }> = { goldilocks: { top: 0.44, colour: [112, 76, 44] } };
const booted = new WeakMap<THREE.Texture, THREE.Texture>();

/** Fighters whose hair stays as modelled: Sleeping Beauty's long locks swung into her face in flat broken chunks, and
 *  Snow White's bob swung a lock across her mouth (with her lipstick painted onto it) when seen up close. */
const STILL_HAIR = new Set(['star', 'snowwhite']);

/** How much of its modelled thickness a held cushion keeps. */
const FLATTEN = 0.5;

/**
 * Something held against the body, flattened a little and dented wherever the hands press into it, so the fingers grip its surface instead of
 * sinking through: every frame each vertex inside a ball round a joint of either hand, or along either sleeve, is
 * pushed in toward the middle of the cushion, along its thin side, until it clears the hand.
 */
class Dents {
  private rest: Float32Array;
  private joints: { bone: THREE.Object3D; radius: number; along: number }[] = [];
  private bone: THREE.Bone;
  private boneInverse: THREE.Matrix4;
  private centre = new THREE.Vector3();
  private thin = new THREE.Vector3();
  private reach = 0;
  private dented = false;
  constructor(private mesh: THREE.SkinnedMesh) {
    // plain floats to write into (the stored positions may be packed integers)
    const packed = mesh.geometry.getAttribute('position'), plain = new Float32Array(packed.count * 3);
    for (let i = 0; i < packed.count; i++) { plain[i * 3] = packed.getX(i); plain[i * 3 + 1] = packed.getY(i); plain[i * 3 + 2] = packed.getZ(i); }
    const position = new THREE.BufferAttribute(plain, 3);
    mesh.geometry.setAttribute('position', position);
    let box = new THREE.Box3().setFromBufferAttribute(position), size = box.getSize(new THREE.Vector3());
    box.getCenter(this.centre);
    this.thin.set(size.x <= size.y && size.x <= size.z ? 1 : 0, size.y < size.x && size.y <= size.z ? 1 : 0, size.z < size.x && size.z < size.y ? 1 : 0);
    // flatter than modelled: as made, the cushion is so fat that her hands sit half inside it and her arms cut through
    const axis = this.thin.x ? 0 : this.thin.y ? 1 : 2, mid = this.centre.getComponent(axis);
    for (let i = axis; i < plain.length; i += 3) plain[i] = mid + (plain[i]! - mid) * FLATTEN;
    this.rest = plain.slice();
    box = new THREE.Box3().setFromBufferAttribute(position); size = box.getSize(new THREE.Vector3());
    this.reach = Math.min(size.x, size.y, size.z) * 0.45;              // never pushed in further than nearly halfway through
    const bones = mesh.skeleton.bones;
    this.bone = bones.find((b) => b.name === 'Pillow') ?? bones[0]!;
    this.boneInverse = mesh.skeleton.boneInverses[bones.indexOf(this.bone)]!;
    for (const side of ['Left', 'Right']) {
      for (const [name, radius] of [['Hand', 0.035], ['HandThumb2', 0.017], ['HandThumb3', 0.015], ['HandIndex1', 0.016], ['HandIndex2', 0.015], ['HandIndex3', 0.014],
        ['HandMiddle1', 0.016], ['HandMiddle2', 0.015], ['HandMiddle3', 0.014], ['HandRing1', 0.016], ['HandRing2', 0.015], ['HandRing3', 0.014],
        ['HandPinky1', 0.015], ['HandPinky2', 0.014], ['HandPinky3', 0.013], ['ForeArm', 0.048], ['ForeArm', 0.05], ['ForeArm', 0.052], ['ForeArm', 0.055]] as const) {
        const bone = bones.find((b) => b.name === side + name);
        if (bone) this.joints.push({ bone, radius, along: name === 'ForeArm' ? [0.85, 0.6, 0.35, 0.12][this.joints.filter((j) => j.bone === bone).length] : 0 });
      }
    }
  }

  update() {
    if (!this.joints.length) return;
    const position = this.mesh.geometry.getAttribute('position') as THREE.BufferAttribute, out = position.array as Float32Array;
    out.set(this.rest);
    this.mesh.skeleton.bones[0]!.parent?.updateMatrixWorld(true);
    // from the world into the mesh's own modelled frame, as the cushion's bone carries it
    const toMesh = new THREE.Matrix4().copy(this.bone.matrixWorld).multiply(this.boneInverse).multiply(this.mesh.bindMatrix).invert();
    const scale = new THREE.Vector3().setFromMatrixScale(toMesh), grow = (scale.x + scale.y + scale.z) / 3;
    const balls: [THREE.Vector3, number][] = [];
    const world = new THREE.Vector3();
    for (const { bone, radius, along } of this.joints) {
      bone.getWorldPosition(world);
      if (along) {                                               // along the forearm toward the wrist, where the sleeve is
        const hand = bone.children.find((c) => c.name.endsWith('Hand'));
        if (hand) world.lerp(hand.getWorldPosition(new THREE.Vector3()), along);
      }
      balls.push([world.clone().applyMatrix4(toMesh), radius * grow]);
    }
    let moved = false;
    const p = new THREE.Vector3(), towards = new THREE.Vector3();
    for (let i = 0; i < out.length; i += 3) {
      p.set(out[i]!, out[i + 1]!, out[i + 2]!);
      for (const [c, r] of balls) {
        const d2 = p.distanceToSquared(c);
        if (d2 >= r * r) continue;
        // in along the thin side, toward the middle, until clear of the ball
        const side = Math.sign(p.clone().sub(this.centre).dot(this.thin)) || 1;
        towards.copy(this.thin).multiplyScalar(-side);
        const f = p.clone().sub(c), b = f.dot(towards), q = f.lengthSq() - r * r;
        const t = -b + Math.sqrt(Math.max(0, b * b - q));     // the step along `towards` that leaves the ball
        const already = Math.abs((p.x - this.rest[i]!) * this.thin.x + (p.y - this.rest[i + 1]!) * this.thin.y + (p.z - this.rest[i + 2]!) * this.thin.z);
        p.addScaledVector(towards, Math.max(0, Math.min(t, this.reach - already)));
        moved = true;
      }
      out[i] = p.x; out[i + 1] = p.y; out[i + 2] = p.z;
    }
    if (moved || this.dented) position.needsUpdate = true;     // the modelled normals are kept: the dents are shallow
    this.dented = moved;
  }
}

/**
 * The skin under the painted mouth, lit as if the sculpted lips were not there: the model's own normals there are
 * relaxed, many times over, toward those of the face round about, so the patch turns with the head and takes the
 * same light and shade as the cheeks and chin (a fixed egg-shaped guess caught the light when the rest was in shade).
 * Stored as `faceNormal`, which the painted-face shader leans toward over the mouth.
 */
/**
 * The model's own skin round the painted mouth (linear colour): the middle value, channel by channel, of the texture
 * under the vertices in a ring about the mouth, so lips, freckles and hair at its edge don't count. Null where the
 * texture can't be read.
 */
function skinAround(geometry: THREE.BufferGeometry, toFace: THREE.Matrix4, rect: number[], map: THREE.Texture): THREE.Color | null {
  try {
    const image = map.image as CanvasImageSource & { width: number; height: number };
    const uv = geometry.getAttribute('uv'), pos = geometry.getAttribute('position');
    if (!uv || !image?.width) return null;
    const w = Math.min(512, image.width), h = Math.round((w * image.height) / image.width);
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const g = canvas.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(image, 0, 0, w, h);
    const px = g.getImageData(0, 0, w, h).data;
    const [x0, y0, x1, y1] = rect as [number, number, number, number], cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const r: number[] = [], gr: number[] = [], b: number[] = [], v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(toFace);
      const d = Math.hypot((v.x - cx) / ((x1 - x0) * 0.55), (v.y - cy) / ((y1 - y0) * 0.55));
      if (v.z < 0.03 || d < 1.0 || d > 1.7) continue;
      let u = uv.getX(i) % 1, t = uv.getY(i) % 1;
      if (u < 0) u += 1;
      if (t < 0) t += 1;
      const x = Math.min(w - 1, Math.floor(u * w)), y = Math.min(h - 1, Math.floor((map.flipY ? 1 - t : t) * h)), k = (y * w + x) * 4;
      r.push(px[k]!); gr.push(px[k + 1]!); b.push(px[k + 2]!);
    }
    if (r.length < 8) return null;
    const mid = (a: number[]) => a.sort((p, q) => p - q)[a.length >> 1]! / 255;
    return new THREE.Color().setRGB(mid(r), mid(gr), mid(b), THREE.SRGBColorSpace);
  } catch {
    return null;
  }
}

function smoothMouth(geometry: THREE.BufferGeometry, toFace: THREE.Matrix4, rect: number[]) {
  if (geometry.getAttribute('faceNormal')) return;
  const pos = geometry.getAttribute('position'), nor = geometry.getAttribute('normal'), index = geometry.index;
  if (!nor) return;
  const n = pos.count, out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { out[i * 3] = nor.getX(i); out[i * 3 + 1] = nor.getY(i); out[i * 3 + 2] = nor.getZ(i); }
  geometry.setAttribute('faceNormal', new THREE.BufferAttribute(out, 3));
  if (!index) return;
  // one point for each place, however many copies the seams of the mesh make of it
  const [x0, y0, x1, y1] = rect as [number, number, number, number], cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const weld = new Map<string, number>(), id = new Int32Array(n), free: boolean[] = [], v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(pos, i);
    const key = `${Math.round(v.x * 1e4)},${Math.round(v.y * 1e4)},${Math.round(v.z * 1e4)}`;
    let k = weld.get(key);
    if (k === undefined) { weld.set(key, (k = weld.size)); free.push(false); }
    id[i] = k;
    v.applyMatrix4(toFace);
    const d = Math.hypot((v.x - cx) / ((x1 - x0) * 0.55), (v.y - cy) / ((y1 - y0) * 0.55));
    if (v.z > 0.03 && d < 0.95) free[k] = true;
  }
  const count = weld.size, normal = new Float32Array(count * 3), seen = new Uint8Array(count);
  for (let i = 0; i < n; i++) {
    const k = id[i]!;
    if (seen[k]) continue;
    seen[k] = 1;
    normal[k * 3] = out[i * 3]!; normal[k * 3 + 1] = out[i * 3 + 1]!; normal[k * 3 + 2] = out[i * 3 + 2]!;
  }
  const near: Set<number>[] = Array.from({ length: count }, () => new Set());
  for (let t = 0; t < index.count; t += 3) {
    const a = id[index.getX(t)]!, b = id[index.getX(t + 1)]!, c = id[index.getX(t + 2)]!;
    if (free[a] || free[b] || free[c]) { near[a]!.add(b).add(c); near[b]!.add(a).add(c); near[c]!.add(a).add(b); }
  }
  const moving = [...near.keys()].filter((k) => free[k] && near[k]!.size);
  if (!moving.length) return;
  for (let pass = 0; pass < 120; pass++) {
    for (const k of moving) {
      let sx = 0, sy = 0, sz = 0;
      for (const j of near[k]!) { sx += normal[j * 3]!; sy += normal[j * 3 + 1]!; sz += normal[j * 3 + 2]!; }
      const l = Math.hypot(sx, sy, sz) || 1;
      normal[k * 3] = sx / l; normal[k * 3 + 1] = sy / l; normal[k * 3 + 2] = sz / l;
    }
  }
  for (let i = 0; i < n; i++) {
    const k = id[i]!;
    if (!free[k]) continue;
    out[i * 3] = normal[k * 3]!; out[i * 3 + 1] = normal[k * 3 + 1]!; out[i * 3 + 2] = normal[k * 3 + 2]!;
  }
}

function repaintBoots(mesh: THREE.SkinnedMesh, map: THREE.Texture, boots: { top: number; colour: [number, number, number] }) {
  const done = booted.get(map);
  if (done) return done;
  const image = map.image as CanvasImageSource & { width: number; height: number };
  if (!image?.width) return map;
  const W = image.width, H = image.height;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d')!;
  g.drawImage(image, 0, 0);
  const pixels = g.getImageData(0, 0, W, H), px = pixels.data;
  const geo = mesh.geometry, uv = geo.getAttribute('uv'), index = geo.index;
  if (!uv) return map;
  mesh.updateMatrixWorld(true);
  const v = new THREE.Vector3(), height = new Float32Array(uv.count);
  for (let i = 0; i < uv.count; i++) { mesh.getVertexPosition(i, v); height[i] = v.applyMatrix4(mesh.matrixWorld).y; }
  const [br, bg, bb] = boots.colour, count = index ? index.count : uv.count;
  const corner = (t: number) => (index ? index.getX(t) : t);
  for (let t = 0; t < count; t += 3) {
    const a = corner(t), b = corner(t + 1), c = corner(t + 2);
    if (Math.min(height[a], height[b], height[c]) > boots.top) continue;
    // the triangle in texels (glTF textures are not flipped)
    const ax = uv.getX(a) * W, ay = uv.getY(a) * H, bx = uv.getX(b) * W, by = uv.getY(b) * H, cx = uv.getX(c) * W, cy = uv.getY(c) * H;
    const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (Math.abs(area) < 1e-6) continue;
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx)) - 1), x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx)) + 1);
    const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy)) - 1), y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by, cy)) + 1);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px_ = x + 0.5, py = y + 0.5, pad = 1.5 * Math.abs(area) / Math.max(1, Math.hypot(bx - ax, by - ay) + Math.hypot(cx - bx, cy - by) + Math.hypot(ax - cx, ay - cy));
      const w0 = ((bx - px_) * (cy - py) - (cx - px_) * (by - py)) / area, w1 = ((cx - px_) * (ay - py) - (ax - px_) * (cy - py)) / area;
      const slack = pad / Math.abs(area) * 2;
      if (w0 < -slack || w1 < -slack || 1 - w0 - w1 < -slack) continue;
      if (w0 * height[a] + w1 * height[b] + (1 - w0 - w1) * height[c] > boots.top) continue;     // up to the line, through the rim
      const k = (y * W + x) * 4, R = px[k], G = px[k + 1], B = px[k + 2];
      if (!(R > 170 && G > 120 && B > 120 && R >= G && G >= B - 10 && R - B > 35)) continue;   // skin, not leather or its shine
      const shade = Math.min(1.15, Math.max(0.75, (R + G + B) / 3 / 200));
      px[k] = br * shade; px[k + 1] = bg * shade; px[k + 2] = bb * shade;
    }
  }
  g.putImageData(pixels, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = map.flipY; texture.colorSpace = map.colorSpace; texture.wrapS = map.wrapS; texture.wrapT = map.wrapT;
  texture.minFilter = map.minFilter; texture.magFilter = map.magFilter; texture.anisotropy = map.anisotropy;
  booted.set(map, texture);
  return texture;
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
  return { scene: gltf.scene, animations: gltf.animations, clips, face, name: name.replace('-mixamo', '') };
}

/** A material's colour map as pixels, read once. */
const texelCache = new WeakMap<object, ImageData | null>();
function texels(mesh: THREE.SkinnedMesh): ImageData | null {
  const map = (mesh.material as THREE.MeshStandardMaterial).map, image = map?.image as (CanvasImageSource & { width: number; height: number }) | undefined;
  if (!map || !image?.width) return null;
  if (texelCache.has(image)) return texelCache.get(image)!;
  const c = document.createElement('canvas');
  c.width = image.width; c.height = image.height;
  const g = c.getContext('2d')!;
  g.drawImage(image, 0, 0);
  const data = g.getImageData(0, 0, c.width, c.height);
  texelCache.set(image, data);
  return data;
}

/** Fighters whose cloth tears at the hip when a leg comes up: the weights there are smoothed so the change from
 *  hips to thigh spreads over a band of the mesh, not one row of triangles. */
const RELAX_HIPS = new Set(['goldilocks']);
/** How far out from the line of the thigh (in thigh lengths) its surface reaches, the back of the thigh included, short of the skirt. */
const LEG_REACH = 0.46;
/** From how far down the thigh, and how many rows of mesh out from it, the skirt-hung strip behind the thigh is handed to the thigh. */
const LEG_STRIP: [number, number] = [0.08, 4];
/** How far down the thigh (hip joint 0, knee 1) the inner thighs part, below the crotch. */

/**
 * Smooths the skin weights around the hips and the tops of the thighs, once per geometry: each vertex there takes
 * the average of its neighbours' weights a few times over, so a lifted leg bends the shorts over a band instead of
 * pulling one row of triangles into long slivers. Vertices hung on any other joint (skirt, spine) stay as they are,
 * and a vertex never picks up the far leg's weight.
 */
/** Sleeping Beauty's side locks were modelled hanging forward past her cheeks, a flat sheet that from the side stood
 *  in front of her whole face and looked cut off. Each lock at the sides is drawn back behind the line of her cheek
 *  (more the further forward it was), and a little out, so from the side her profile shows and the hair falls
 *  behind it; the front view, where the locks frame her face, hardly changes. */
function tuckLocks(mesh: THREE.SkinnedMesh) {
  const g = mesh.geometry;
  if (g.userData.tucked) return;
  g.userData.tucked = true;
  const pos = g.getAttribute('position'), si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight');
  const bones = mesh.skeleton.bones, head = bones.findIndex((b) => b.name === 'Head');
  if (!si || !sw || head < 0) return;
  const headAt = new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().copy(mesh.skeleton.boneInverses[head]).invert());
  const toBind = mesh.bindMatrix, fromBind = mesh.bindMatrixInverse;
  const v = new THREE.Vector3();
  // the face: the tip of the nose is the furthest forward of the head's own skin, near the middle
  const hairy = (i: number) => { let w = 0; for (let c = 0; c < 4; c++) if (bones[si.getComponent(i, c)]?.name.startsWith('Hair')) w += sw.getComponent(i, c); return w; };
  const headOnly = (i: number) => { for (let c = 0; c < 4; c++) if (bones[si.getComponent(i, c)] === bones[head] && sw.getComponent(i, c) > 0.95) return true; return false; };
  let nose = -Infinity, noseY = 0;
  for (let i = 0; i < pos.count; i++) {
    if (hairy(i) > 0 || !headOnly(i)) continue;
    v.fromBufferAttribute(pos, i).applyMatrix4(toBind).sub(headAt);
    if (Math.abs(v.x) < 0.015 && v.z > nose) { nose = v.z; noseY = v.y; }
  }
  if (!Number.isFinite(nose)) return;
  const cheek = nose * 0.35, brow = noseY + 0.035;      // behind the cheek line a lock no longer hides the profile
  let moved = 0;
  for (let i = 0; i < pos.count; i++) {
    const w = hairy(i);
    if (w < 0.05) continue;
    v.fromBufferAttribute(pos, i).applyMatrix4(toBind).sub(headAt);
    const side = Math.abs(v.x);
    if (side < 0.01 || v.z <= cheek || v.y > brow + 0.08) continue;   // the parting over the brow, and the crown, stay
    const k = Math.min(1, (side - 0.01) / 0.02) * Math.min(1, w * 3) * Math.min(1, (brow + 0.08 - v.y) / 0.05);
    const z = cheek + (v.z - cheek) * 0.25;
    v.z += (z - v.z) * k;
    v.x += Math.sign(v.x) * 0.015 * k;
    v.add(headAt).applyMatrix4(fromBind);
    pos.setXYZ(i, v.x, v.y, v.z);
    moved++;
  }
  pos.needsUpdate = true;
  g.userData.tuckedCount = moved;
}

function relaxHips(mesh: THREE.SkinnedMesh, rounds = 6) {
  const g = mesh.geometry;
  if (g.userData.relaxed) return;
  g.userData.relaxed = true;
  const pos = g.getAttribute('position'), si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight'), index = g.index;
  if (!si || !sw || !index) return;
  const bones = mesh.skeleton.bones, find = (name: string) => bones.findIndex((b) => b.name === name);
  const hips = find('Hips'), legs = [find('LeftUpLeg'), find('RightUpLeg')];
  if (hips < 0 || legs.some((l) => l < 0)) return;
  const at = (i: number) => new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().copy(mesh.skeleton.boneInverses[i]).invert());
  const hipAt = at(hips), legAt = legs.map(at), legLen = legAt[0].distanceTo(at(find('LeftLeg') >= 0 ? find('LeftLeg') : legs[0]));
  const allowed = new Set([hips, ...legs]);
  const v = new THREE.Vector3(), n = pos.count, bind = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(mesh.bindMatrix); bind.set([v.x, v.y, v.z], i * 3); }
  const top = hipAt.y + legLen * 0.08, bottom = Math.min(legAt[0].y, legAt[1].y) - legLen * 0.38;
  // the shorts were hung on the skirt's swinging joints, so a raised thigh left them behind and tore them into
  // slivers: every vertex painted as the dark shorts cloth hands its skirt weight to the hips and the near thigh
  const pixels = texels(mesh), uv = g.getAttribute('uv'), knees = ['LeftLeg', 'RightLeg'].map((b) => at(find(b)));
  if (pixels && uv) {
    const crotch = Math.min(legAt[0].y, legAt[1].y) - legLen * 0.12;
    for (let i = 0; i < n; i++) {
      const y = bind[i * 3 + 1];
      if (y > top || y < bottom) continue;
      const x = Math.min(pixels.width - 1, Math.max(0, Math.floor(uv.getX(i) * pixels.width)));
      const yy = Math.min(pixels.height - 1, Math.max(0, Math.floor(uv.getY(i) * pixels.height)));
      const k = (yy * pixels.width + x) * 4, d = pixels.data;
      if (d[k] + d[k + 1] + d[k + 2] > 170) continue;                 // not the black cloth
      let skirt = 0;
      for (let c = 0; c < 4; c++) if (bones[si.getComponent(i, c)]?.name.startsWith('Skirt')) skirt += sw.getComponent(i, c);
      if (skirt < 0.001) continue;
      const p = new THREE.Vector3(bind[i * 3], y, bind[i * 3 + 2]);
      const near = p.distanceTo(legAt[0]) < p.distanceTo(legAt[1]) ? 0 : 1, leg = legs[near];
      const off = new THREE.Line3(legAt[near], knees[near]).closestPointToPoint(p, true, new THREE.Vector3()).distanceTo(p) / legLen;
      if (off > 0.36) continue;                                       // out at the skirt, not round the thigh
      const up = THREE.MathUtils.smoothstep(y, crotch, hipAt.y);             // higher up the shorts, more of the hips
      // up at the waist, where the skirt is sewn on, the shorts stay with it; lower down they are handed over
      const hand = 1 - THREE.MathUtils.smoothstep(y, hipAt.y - legLen * 0.32, hipAt.y - legLen * 0.08);
      if (hand < 0.001) continue;
      const ws = new Map<number, number>();
      for (let c = 0; c < 4; c++) {
        const b = si.getComponent(i, c), x2 = sw.getComponent(i, c);
        if (x2 > 0.001) ws.set(b, (ws.get(b) ?? 0) + x2 * (bones[b]?.name.startsWith('Skirt') ? 1 - hand : 1));
      }
      ws.set(hips, (ws.get(hips) ?? 0) + skirt * hand * up);
      ws.set(leg, (ws.get(leg) ?? 0) + skirt * hand * (1 - up));
      const best = [...ws].sort((a, b) => b[1] - a[1]).slice(0, 4), total = best.reduce((t, [, x2]) => t + x2, 0) || 1;
      for (let c = 0; c < 4; c++) { si.setComponent(i, c, best[c]?.[0] ?? 0); sw.setComponent(i, c, (best[c]?.[1] ?? 0) / total); }
    }
  }
  // which vertices take part: near the hips and the top third of the thighs, hung only on those three joints
  const free = new Uint8Array(n), side = new Int8Array(n);
  for (let i = 0; i < n; i++) {
    const y = bind[i * 3 + 1];
    if (y > top || y < bottom) continue;
    let ok = true;
    for (let k = 0; k < 4; k++) if (sw.getComponent(i, k) > 0.001 && !allowed.has(si.getComponent(i, k))) ok = false;
    if (!ok) continue;
    free[i] = 1;
    const p = new THREE.Vector3(bind[i * 3], y, bind[i * 3 + 2]);
    side[i] = p.distanceTo(legAt[0]) < p.distanceTo(legAt[1]) ? 0 : 1;
  }
  // neighbours, welded across UV seams by position
  const key = (i: number) => `${Math.round(bind[i * 3] * 2000)},${Math.round(bind[i * 3 + 1] * 2000)},${Math.round(bind[i * 3 + 2] * 2000)}`;
  const weld = new Map<string, number>(), root = new Int32Array(n);
  for (let i = 0; i < n; i++) { const k = key(i); if (!weld.has(k)) weld.set(k, i); root[i] = weld.get(k)!; }
  const near = new Map<number, Set<number>>();
  const link = (a: number, b: number) => { if (a === b) return; (near.get(a) ?? near.set(a, new Set()).get(a)!).add(b); };
  for (let t = 0; t < index.count; t += 3) {
    const a = root[index.getX(t)], b = root[index.getX(t + 1)], c = root[index.getX(t + 2)];
    link(a, b); link(b, a); link(b, c); link(c, b); link(a, c); link(c, a);
  }
  // weights as [hips, left, right], on welded vertices
  const w = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) {
    const b = si.getComponent(i, k), x = sw.getComponent(i, k);
    if (b === hips) w[i * 3] += x; else if (b === legs[0]) w[i * 3 + 1] += x; else if (b === legs[1]) w[i * 3 + 2] += x;
  }
  for (let r = 0; r < rounds; r++) {
    const next = w.slice();
    for (const [i, around] of near) {
      if (!free[i] || root[i] !== i) continue;
      const sum = [w[i * 3], w[i * 3 + 1], w[i * 3 + 2]];
      for (const j of around) for (let c = 0; c < 3; c++) sum[c] += w[j * 3 + c];
      const count = around.size + 1;
      sum[2 - side[i]] = 0;                                    // never the far leg
      const total = sum[0] + sum[1] + sum[2] || 1;
      for (let c = 0; c < 3; c++) next[i * 3 + c] = sum[c] / total;
      void count;
    }
    w.set(next);
  }
  for (let i = 0; i < n; i++) {
    const r = root[i];
    if (!free[r] || !free[i]) continue;
    const ws = [w[r * 3], w[r * 3 + 1], w[r * 3 + 2]], ids = [hips, legs[0], legs[1]];
    for (let k = 0; k < 4; k++) { si.setComponent(i, k, k < 3 ? ids[k] : 0); sw.setComponent(i, k, k < 3 ? ws[k] : 0); }
  }
  // the back of each thigh is stitched to a strip of mesh hung wholly on the skirt's swinging joints, so a leg
  // raised high dragged the thigh's skin back to the skirt as a long pale sheet: the strip, found by stepping a
  // few rows out from the thigh (never up to the joint, where the skirt is sewn on), goes with the thigh instead
  {
    const where = (i: number) => {
      const p = new THREE.Vector3(bind[i * 3], bind[i * 3 + 1], bind[i * 3 + 2]);
      const nearer = p.distanceTo(legAt[0]) < p.distanceTo(legAt[1]) ? 0 : 1;
      const axis = new THREE.Line3(legAt[nearer], knees[nearer]), along = axis.closestPointToPointParameter(p, false);
      return { nearer, along, off: axis.at(along, new THREE.Vector3()).distanceTo(p) / legLen };
    };
    const skirtOf = (i: number) => { let x = 0; for (let c = 0; c < 4; c++) if (bones[si.getComponent(i, c)]?.name.startsWith('Skirt')) x += sw.getComponent(i, c); return x; };
    const legW = (i: number, side2: number) => { let x = 0; for (let c = 0; c < 4; c++) if (si.getComponent(i, c) === legs[side2]) x += sw.getComponent(i, c); return x; };
    const ring = new Int8Array(n).fill(-1), sideOf = new Int8Array(n);
    let edge: number[] = [];
    for (const i of near.keys()) {
      const w2 = where(i);
      if (w2.along > LEG_STRIP[0] && w2.off < LEG_REACH && legW(i, w2.nearer) > 0.5) { ring[i] = 0; sideOf[i] = w2.nearer; edge.push(i); }
    }
    for (let r = 1; r <= LEG_STRIP[1]; r++) {
      const next: number[] = [];
      for (const i of edge) for (const j of near.get(i) ?? []) {
        if (ring[j] >= 0) continue;
        const w2 = where(j);
        if (w2.along < LEG_STRIP[0] || w2.off > LEG_REACH || skirtOf(j) < 0.001) continue;
        ring[j] = r; sideOf[j] = sideOf[i]; next.push(j);
      }
      edge = next;
    }
    let moved = 0;
    for (let i = 0; i < n; i++) {
      const r = root[i];
      if (ring[r] < 1) continue;
      const skirt = skirtOf(i), leg = legs[sideOf[r]], take = 1 - ring[r] / (LEG_STRIP[1] + 1);   // less the further out, so the pull spreads over the rows
      if (skirt < 0.001) continue;
      const ws = new Map<number, number>();
      for (let c = 0; c < 4; c++) {
        const b2 = si.getComponent(i, c), x2 = sw.getComponent(i, c);
        if (x2 > 1e-4) ws.set(b2, (ws.get(b2) ?? 0) + x2 * (bones[b2]?.name.startsWith('Skirt') ? 1 - take : 1));
      }
      ws.set(leg, (ws.get(leg) ?? 0) + skirt * take);
      const best = [...ws].sort((m, o) => o[1] - m[1]).slice(0, 4), total = best.reduce((t2, [, x2]) => t2 + x2, 0) || 1;
      for (let c = 0; c < 4; c++) { si.setComponent(i, c, best[c]?.[0] ?? 0); sw.setComponent(i, c, (best[c]?.[1] ?? 0) / total); }
      moved++;
    }
  }
  // the insides of the thighs are one sheet of mesh, sewn together down to the middle of the thigh, with weights
  // shared by both legs: a crouch or a high knee stretched that seam into a long web between the legs. Below the
  // crotch the seam is cut (the triangles that join one leg to the other go) and each side goes wholly with its own
  // leg; the body is drawn from both sides, so the cut edge reads as skin, not a hole.
  {
    const chain = [['LeftUpLeg', 'LeftLeg'], ['RightUpLeg', 'RightLeg']].map((names) => names.map(find));
    const midX = hipAt.x, below = Math.min(legAt[0].y, legAt[1].y) - legLen * 0.2, reach = legLen * 0.2;
    const hem = Math.min(legAt[0].y, legAt[1].y) - legLen * 0.43;   // the shorts' leg holes: below here it is all thigh and hem
    const legOf = (i: number) => {
      const out = [0, 0];
      let other = 0;
      for (let c = 0; c < 4; c++) {
        const b = si.getComponent(i, c), x = sw.getComponent(i, c);
        if (chain[0].includes(b)) out[0] += x; else if (chain[1].includes(b)) out[1] += x; else other += x;
      }
      return { out, other };
    };
    const skin = (i: number) => {                                    // the bare thigh, not the shorts' dark cloth
      if (!pixels || !uv) return true;
      const x0 = Math.floor(uv.getX(i) * pixels.width), y0 = Math.floor(uv.getY(i) * pixels.height);
      let bright = 0, dark = 0;                                       // a few texels round it: the seams are inked dark
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
        const x = Math.min(pixels.width - 1, Math.max(0, x0 + dx)), y = Math.min(pixels.height - 1, Math.max(0, y0 + dy));
        const k = (y * pixels.width + x) * 4, sum = pixels.data[k] + pixels.data[k + 1] + pixels.data[k + 2];
        if (sum > 420) bright++; else if (sum < 170) dark++;
      }
      return bright > dark;
    };
    const inner = (i: number) => bind[i * 3 + 1] < below && Math.abs(bind[i * 3] - midX) < reach && legOf(i).other < 0.15 && (bind[i * 3 + 1] < hem || skin(i));
    // which leg a vertex belongs to: the one that carries more of it (the thighs press together and cross the middle)
    const sideX = (i: number) => { const { out } = legOf(i); return out[0] >= out[1] ? 0 : 1; };
    // first the triangles: one that joins a vertex of one side to a vertex of the other goes
    const keep: number[] = [];
    let cut = 0;
    for (let t = 0; t < index.count; t += 3) {
      const tri = [index.getX(t), index.getX(t + 1), index.getX(t + 2)];
      if (tri.every(inner)) {
        const sides = tri.map(sideX);
        if (sides.some((s) => s !== sides[0])) { cut++; continue; }
      }
      keep.push(...tri);
    }
    if (cut) {
      g.setIndex(keep);
      // then each inner vertex hands the far leg's weight to the same joint of its own leg
      for (let i = 0; i < n; i++) {
        if (!inner(i)) continue;
        const own = sideX(i), far = 1 - own;
        for (let c = 0; c < 4; c++) {
          const k = chain[far].indexOf(si.getComponent(i, c));
          if (k >= 0) si.setComponent(i, c, chain[own][k]);
        }
      }
    }
  }
  si.needsUpdate = sw.needsUpdate = true;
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
function outlineMaterial(painted?: Record<string, THREE.IUniform>, bold: { value: number } = inkBold) {
  const m = new THREE.MeshBasicMaterial({ color: 0x2a140d, side: THREE.BackSide });
  m.userData.bold = bold;
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, outlineUniforms, { uBold: bold }, painted ?? {});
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
 * A scarf pulled up over the nose, mouth and chin and tied round the back of the head: a closed ring of cloth laid
 * round the head about an upright line through it. It stands off the skin everywhere and is drawn tight, so it bridges the nose and
 * lips without taking their shape, and is worn in the colour of the scarf round the neck. It is skinned like the skin
 * it covers, so it rides every turn of the head.
 */
function veiling(mesh: THREE.SkinnedMesh, veil: Veil) {
  const toFace = faceFrame(mesh), g = mesh.geometry;
  const pos = g.getAttribute('position'), skinIndex = g.getAttribute('skinIndex'), skinWeight = g.getAttribute('skinWeight');
  if (!toFace || !skinIndex || !skinWeight) return null;
  const fromFace = toFace.clone().invert();
  const middle = -0.01, TAU = Math.PI * 2;
  // its top edge: over the bridge of the nose in front, rising a little toward the cheeks, then sloping down past the
  // ears to the knot at the nape, so it goes all the way round the head like a real scarf tied behind
  const cheek = veil.top + veil.rise * veil.side, nape = veil.top - 0.045;
  const wrap = (a: number) => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;
  // the skin round the lower face, as angle round the upright line, height and distance out from it
  // only the head's own skin (and hair) holds the cloth out: the scarf bundled round the neck is left to swallow its lower edge
  const headBones = new Set<number>();
  const headBone = mesh.skeleton.bones.find((b) => b.name === 'Head');
  headBone?.traverse((b) => headBones.add(mesh.skeleton.bones.indexOf(b as THREE.Bone)));
  const onHead = (v: number) => { let t = 0; for (let k = 0; k < 4; k++) if (headBones.has(skinIndex.getComponent(v, k))) t += skinWeight.getComponent(v, k); return t; };
  const skin: { a: number; y: number; r: number; v: number; held: boolean }[] = [];
  const f = new THREE.Vector3();
  for (let v = 0; v < pos.count; v++) {
    f.fromBufferAttribute(pos, v).applyMatrix4(toFace);
    const r = Math.hypot(f.x, f.z - middle);
    if (f.y < veil.bottom - 0.015 || f.y > cheek + 0.015 || r > 0.24) continue;
    skin.push({ a: Math.atan2(f.x, f.z - middle), y: f.y, r, v, held: onHead(v) > 0.5 });
  }
  if (skin.length < 30) return null;
  const front = skin.filter((s) => s.held && Math.abs(s.a) < 0.6).map((s) => s.r).sort((x, y) => x - y), radius = front[front.length >> 1] ?? 0.1;
  const cols = 72, rows = 29, near = 0.011, BACK = [1.4, 2.4];
  const angle = (c: number) => -Math.PI + (TAU * c) / cols;              // a closed ring: c = 0 meets c = cols - 1 at the back
  const topAt = (a: number) => {
    const t = Math.abs(a);
    if (t <= Math.PI / 2) return veil.top + veil.rise * Math.min(veil.side, radius * Math.sin(t));
    const k = (t - Math.PI / 2) / (Math.PI / 2), e = k * k * (3 - 2 * k);
    return cheek + (nape - cheek) * e;
  };
  const height = (c: number, w: number) => veil.bottom + (topAt(angle(c)) - veil.bottom) * (w / (rows - 1));
  // how far out the skin and hair stand under each point of the ring: the furthest of anything near it; round the
  // back it stands a little further off the hair, which swings
  const floor: number[] = [], nearest: number[] = [];
  for (let w = 0; w < rows; w++) for (let c = 0; c < cols; c++) {
    const a = angle(c), y = height(c, w);
    let most = NaN, best = Infinity, who = -1;
    for (const s of skin) {
      const da = wrap(s.a - a) * radius, dy = s.y - y, d = da * da + dy * dy;
      if (s.held && d < near * near && !(s.r <= most)) most = s.r;
      if (d < best) { best = d; who = s.v; }
    }
    const k = Math.min(1, Math.max(0, (Math.abs(a) - BACK[0]) / (BACK[1] - BACK[0])));
    floor.push(most + 0.03 * k * k * (3 - 2 * k)); nearest.push(who);
  }
  const at = (c: number, w: number) => w * cols + ((c % cols) + cols) % cols;
  for (let pass = 0; pass < 80 && floor.some(Number.isNaN); pass++) floor.forEach((r, i) => {
    if (!Number.isNaN(r)) return;
    const c = i % cols, w = (i / cols) | 0, ring = [[c - 1, w], [c + 1, w], [c, w - 1], [c, w + 1]]
      .filter(([, y]) => y >= 0 && y < rows).map(([x, y]) => floor[at(x, y)]).filter((v) => !Number.isNaN(v));
    if (ring.length) floor[i] = ring.reduce((x, y) => x + y) / ring.length;
  });
  for (let i = 0; i < floor.length; i++) if (Number.isNaN(floor[i])) floor[i] = radius;
  // drawn tight: smoothed over and over round the ring, so it bridges the nose and lips and lies across the hair at
  // the back, but never nearer than it stands off; only its bottom edge is held where it tucks into the neck scarf
  let out = floor.map((r) => r + veil.off);
  for (let pass = 0; pass < 400; pass++) out = out.map((r, i) => {
    const c = i % cols, w = (i / cols) | 0;
    if (w === 0) return r;
    const ring = [[c - 1, w], [c + 1, w], [c, w - 1], [c, w + 1]].filter(([, y]) => y >= 0 && y < rows);
    const mean = ring.reduce((t, [x, y]) => t + out[at(x, y)], 0) / ring.length;
    return Math.max(floor[i] + veil.off, r + 0.6 * (mean - r));
  });
  const count = rows * cols, position = new Float32Array(count * 3), index: number[] = [];
  const index4 = new Float32Array(count * 4), weight4 = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const c = i % cols, w = (i / cols) | 0, a = angle(c);
    f.set(out[i] * Math.sin(a), height(c, w), middle + out[i] * Math.cos(a)).applyMatrix4(fromFace).toArray(position, i * 3);
    for (let k = 0; k < 4; k++) { index4[i * 4 + k] = skinIndex.getComponent(nearest[i], k); weight4[i * 4 + k] = skinWeight.getComponent(nearest[i], k); }
  }
  for (let w = 0; w + 1 < rows; w++) for (let c = 0; c < cols; c++) {
    const p = at(c, w), q = at(c + 1, w);
    index.push(p, q, p + cols, q, q + cols, p + cols);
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
    const low = 0.82 + 0.18 * Math.min(1, w / (rows * 0.4));
    const behind = 0.86 + 0.14 * Math.cos(angle(c));           // a touch darker round the back, where the light seldom reaches
    shade.fill(hem * low * behind, i * 3, i * 3 + 3);
  }
  sheet.setAttribute('color', new THREE.BufferAttribute(shade, 3));
  sheet.setIndex(index);
  sheet.computeVertexNormals();
  // face the normals out from the head, whichever way round the model's frame turns the triangles
  const mid = at(cols >> 1, rows >> 1), outward = new THREE.Vector3(0, 0, 1).transformDirection(fromFace);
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
  // and round the back only along its top hem, where the shell of the ring would otherwise show through itself
  const hemmed: number[] = [];
  for (let w = rows >> 1; w + 1 < rows; w++) for (let c = 0; c < cols; c++)
    if (w >= rows - 3 || Math.abs(angle(c)) < Math.PI / 2) hemmed.push(...index.slice((w * cols + c) * 6, (w * cols + c) * 6 + 6));
  inked.setIndex(hemmed);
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
  private leanBy = 0;
  private dents: Dents[] = [];
  private leanNow = 0;
  private leaned: [THREE.Object3D, THREE.Quaternion][] = [];
  private guard: { bones: THREE.Object3D[]; shape: THREE.Quaternion[]; clips: string[]; now: number } | null = null;

  /** `second` dresses them in their other colours, for a mirror match.
   *  `inked` forces the bold-ink comic drawing whatever the Fighter look says (the story scenes are always inked). */
  constructor(asset: FighterAsset, tint = 0xffffff, opts: { inked?: boolean; second?: boolean } = {}) {
    const inked = opts.inked ?? style.inked, bold = opts.inked ? { value: 2.6 } : inkBold;
    this.keep = asset.face?.keep ?? null;
    this.leanBy = IDLE_LEAN[asset.name ?? ''] ?? 0;
    const model = SkeletonUtils.clone(asset.scene) as THREE.Group;
    this.root.add(model);
    this.springs = new Springs(model, STILL_HAIR.has(asset.name ?? ''));
    this.clips = asset.clips;
    this.mixer = new THREE.AnimationMixer(model);
    for (const clip of asset.animations) this.actions.set(clip.name, this.mixer.clipAction(clip));
    const guard = GUARD_HANDS[asset.name ?? ''];
    const donor = guard && asset.animations.find((c) => c.name === guard.from[0]);
    if (guard && donor) {
      const bones: THREE.Object3D[] = [], shape: THREE.Quaternion[] = [];
      for (const side of ['Left', 'Right']) for (const finger of FINGERS) {
        const name = side + finger, track = donor.tracks.find((t) => t.name === `${name}.quaternion`);
        const bone = model.getObjectByName(name);
        if (!track || !bone) continue;
        const at = Math.min(guard.from[1] / 60, donor.duration - 1e-4);
        bones.push(bone); shape.push(new THREE.Quaternion().fromArray(new THREE.QuaternionLinearInterpolant(track.times, track.values, 4, new Float32Array(4)).evaluate(at) as unknown as number[]).normalize());
      }
      this.guard = { bones, shape, clips: guard.clips, now: -1 };
    }

    model.traverse((o) => {
      if (o instanceof THREE.SkinnedMesh) this.meshes.push(o);
    });
    for (const mesh of this.meshes) if (mesh.name === 'pillow') {
      mesh.geometry = mesh.geometry.clone();                       // its own copy: each fighter dents their own
      this.dents.push(new Dents(mesh));
    }
    const veil = asset.face?.veil;
    if (veil) for (const mesh of [...this.meshes]) {
      const cloth = veiling(mesh, veil);
      if (cloth) { mesh.parent!.add(cloth); this.meshes.push(cloth); }
    }
    const boots = BOOTS[asset.name ?? ''];
    if (boots) model.updateMatrixWorld(true);
    if (RELAX_HIPS.has(asset.name ?? '')) for (const mesh of this.meshes) if (mesh.name === 'body') relaxHips(mesh);
    if (asset.name === 'star') for (const mesh of this.meshes) if (mesh.name === 'body') tuckLocks(mesh);
    for (const mesh of this.meshes) {
      const source = mesh.material as THREE.MeshStandardMaterial;
      if (boots && source.map && !mesh.userData.veil && mesh.name === 'body') source.map = repaintBoots(mesh, source.map, boots);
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
        smoothMouth(mesh.geometry, matrix, asset.face.mouth.rect);
        const skin = source.map && skinAround(mesh.geometry, matrix, asset.face.mouth.rect, source.map);
        if (skin) (ink.uniforms.uMouthAround.value as THREE.Color).copy(skin);
      }
      const cloth = mesh.userData.veil ? new THREE.Color(veil!.colour).multiply(new THREE.Color(tint)) : null;
      const toon = new THREE.MeshToonMaterial({ map: cloth ? null : source.map, gradientMap: inked ? comicGradient : gradient, color: cloth ?? tint, side: THREE.DoubleSide, vertexColors: !!cloth, polygonOffset: !!cloth, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
      mesh.material = toon;
      this.toon.push(toon);
      const plain = new THREE.MeshBasicMaterial({ map: cloth ? null : source.map, color: cloth ?? tint, side: THREE.DoubleSide, vertexColors: !!cloth, polygonOffset: !!cloth, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
      if (mesh.name.startsWith('weapon')) {                        // the model has no grain to speak of: wear the painted spoon
        projectAlong(mesh.geometry);
        toon.map = plain.map = textureOf(art('cut/spoon_skin'));
      }
      this.plain.push(plain);
      if (ink) { patchFace(toon, ink.uniforms); patchFace(plain, ink.uniforms); }
      if (opts.second && asset.name && !cloth && /^body/.test(mesh.name)) { dye(toon, asset.name as CharId); dye(plain, asset.name as CharId); }
      if (look('faces') === 'clean') cleanSkin(toon);
      if (inked) comic(toon);
      mesh.frustumCulled = false;

      const line = new THREE.SkinnedMesh(mesh.userData.inkGeometry ?? mesh.geometry, outlineMaterial(ink?.uniforms, bold));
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

  /** Bend the chest forward from the waist, shared up the spine, easing in and out as the clip changes; the hips and legs keep the clip's pose. */
  /** The fighter's own hand shape over the clip's fingers in the clips that need it (taken off again next frame, with the lean). */
  private guardHands(clip: string, passed: number) {
    const g = this.guard!;
    const want = g.clips.includes(clip.split('~')[0]) ? 1 : 0;
    g.now = g.now < 0 ? want : g.now + (want - g.now) * (1 - Math.pow(0.75, passed));
    if (g.now < 1e-3) return;
    g.bones.forEach((bone, i) => {
      this.leaned.push([bone, bone.quaternion.clone()]);
      bone.quaternion.slerp(g.shape[i]!, g.now);
    });
  }

  private lean(want: number, passed: number) {
    this.leanNow += (want - this.leanNow) * (1 - Math.pow(0.88, passed));
    if (Math.abs(this.leanNow) < 1e-3) return;
    const inverse = this.root.matrixWorld.clone().invert(), toRoot = new THREE.Matrix4();
    const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    for (const [name, share] of [['Spine', 0.4], ['Spine1', 0.35], ['Spine2', 0.25]] as const) {
      const bone = this.bone(name);
      if (!bone?.parent) continue;
      bone.parent.updateWorldMatrix(true, false);
      toRoot.multiplyMatrices(inverse, bone.parent.matrixWorld).decompose(p, q, s);
      const side = new THREE.Vector3(1, 0, 0).applyQuaternion(q.invert());     // the fighter's own left-right, in the parent's frame
      this.leaned.push([bone, bone.quaternion.clone()]);
      bone.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(side, this.leanNow * share));
      bone.updateMatrixWorld(true);
    }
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
    for (const [bone, q] of this.leaned) bone.quaternion.copy(q);   // take last frame's lean off: a held frame would add it again
    this.leaned = [];
    this.mixer.update(0);
    if (this.leanBy) this.lean(clip === 'idle' || clip.startsWith('idle~') ? this.leanBy : 0, moved ? passed + this.held : 0);
    if (this.guard) this.guardHands(clip, moved ? Math.max(1, passed + this.held) : 0);
    if (moved) { this.aim(passed + this.held); this.held = 0; } else { this.aim(0, true); this.held += passed; }
    this.stepMoved = moved;
    if (moved) for (const d of this.dents) d.update();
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
    for (const d of this.dents) d.update();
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

  private noseGrown?: { cone: THREE.Group; unit: number };

  /**
   * A wooden nose that grows out of the end of the face, `metres` long (0 puts it away). It is made once, from the
   * tip of the modelled nose: the vertex of the head furthest the way the face points, in the head joint's frame.
   */
  nose(metres: number, thick = 1) {
    const head = this.bone('Head');
    if (!head || (!this.noseGrown && metres <= 0.001)) return;
    if (!this.noseGrown) {
      const body = this.meshes.find((m) => m.skeleton.bones.includes(head as THREE.Bone));
      if (!body) return;
      const index = body.skeleton.bones.indexOf(head as THREE.Bone), inverse = body.skeleton.boneInverses[index];
      const pos = body.geometry.getAttribute('position'), skin = body.geometry.getAttribute('skinIndex'), weight = body.geometry.getAttribute('skinWeight');
      const at = new THREE.Vector3(), tip = new THREE.Vector3(), mine: THREE.Vector3[] = [];
      let far = -Infinity;
      for (let v = 0; v < pos.count; v++) {
        let w = 0;
        for (let k = 0; k < 4; k++) if (skin.getComponent(v, k) === index) w += weight.getComponent(v, k);
        if (w < 0.9) continue;
        at.fromBufferAttribute(pos, v).applyMatrix4(body.bindMatrix).applyMatrix4(inverse);
        mine.push(at.clone());
        const d = at.dot(this.ahead);
        if (d > far) { far = d; tip.copy(at); }
      }
      if (!isFinite(far)) return;
      // how many of the head joint's own units make a metre
      head.updateWorldMatrix(true, false);
      const unit = 1 / Math.max(1e-4, Math.abs(head.getWorldScale(new THREE.Vector3()).x));       // abs: a model exported mirrored reads -0.01, and clamping that to 1e-4 made the nose a hundred times too long
      // the nose's own line: from the middle of what is near the tip out to the tip
      const near = new THREE.Vector3();
      let count = 0;
      for (const v of mine) if (v.distanceTo(tip) < 0.05 * unit) { near.add(v); count++; }
      const line = count > 3 ? tip.clone().sub(near.divideScalar(count)).normalize() : this.ahead.clone();
      if (line.dot(this.ahead) < 0.5) line.copy(this.ahead);
      const cone = new THREE.Group();
      const shape = (radius: number, material: THREE.Material, side: THREE.Side) => {
        const geo = new THREE.CylinderGeometry(radius * 0.22, radius, 1, 12, 1, false);     // a blunt, tapering wooden nose
        geo.translate(0, 0.5, 0);
        return new THREE.Mesh(geo, Object.assign(material, { side }));
      };
      const r = 0.017 * unit;
      const wood = shape(r, new THREE.MeshToonMaterial({ color: 0xe2b070 }), THREE.FrontSide);
      const ink = shape(r * 1.35, new THREE.MeshBasicMaterial({ color: 0x120a0c }), THREE.BackSide);
      ink.scale.set(1, 1.04, 1);
      cone.add(ink, wood);
      cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), line);
      cone.position.copy(tip).addScaledVector(line, -0.02 * unit);
      cone.traverse((o) => { o.frustumCulled = false; });
      head.add(cone);
      this.noseGrown = { cone, unit };
    }
    const { cone, unit } = this.noseGrown;
    cone.visible = metres > 0.001;
    cone.scale.set(thick, Math.max(0.001, metres * unit), thick);
  }

  bone(name: string): THREE.Object3D | undefined {
    return this.root.getObjectByName(name);
  }

  faceNames(): string[] {
    if (this.drawn.length) return FACE_NAMES;
    return Object.keys(this.meshes.find((m) => m.morphTargetDictionary)?.morphTargetDictionary ?? {});
  }
}
