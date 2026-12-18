// Cover kit: any of the cast, posed on any frame of any motion they own, with hands, gaze and props set by hand.
// Characters load only when a cover asks for them.
import * as THREE from 'three';
import { asset } from '../assets';
import { ClipInfo, Face, Fighter, FighterAsset, loadFighterAsset, loadGltf } from '../fighter';

export const PLAYABLE = ['goldilocks', 'snowwhite', 'pan', 'redhood', 'star'] as const;
export const CAST = ['wolf', 'pinocchio', 'santa', 'jack', 'duckling'] as const;
export type Who = (typeof PLAYABLE)[number] | (typeof CAST)[number];
export type V3 = [number, number, number];

const loaded = new Map<Who, Promise<FighterAsset>>();
export function load(who: Who): Promise<FighterAsset> {
  let p = loaded.get(who);
  if (!p) {
    p = (PLAYABLE as readonly string[]).includes(who) ? loadFighterAsset(`${who}-mixamo`) : loadCast(who);
    loaded.set(who, p);
  }
  return p;
}

async function loadCast(who: Who): Promise<FighterAsset> {
  const [{ scene, animations }, meta] = await Promise.all([
    loadGltf(`cast/${who}-mixamo.glb`),
    fetch(asset(`cast/${who}-mixamo.json`)).then((r) => r.json() as Promise<Record<string, { loop: boolean }>>),
  ]);
  const clips: Record<string, ClipInfo> = {};
  for (const a of animations) clips[a.name] = { frames: Math.max(1, Math.round(a.duration * 60)), loop: meta[a.name]?.loop ?? false, face: [] };
  return { scene, animations, clips, name: who };
}

export interface Pose {
  clip: string;
  /** How far through the motion, 0 to 1. */
  t: number;
  at?: V3;
  /** Turn of the whole body: yaw, then pitch and roll. */
  turn?: V3;
  scale?: number;
  face?: Face;
  /** Bones pointed by hand, in the character's own frame (x their left, y up, z the way they face). */
  aims?: [string, string, V3][];
  /** Extra turns of single bones, radians, in the character's own frame. */
  twist?: [string, V3][];
  /** A point in the world the head turns to, or the lens. */
  look?: V3 | 'lens';
  /** Where the head turns, measured from the head itself; only with `put`. */
  gaze?: V3;
  /** Put the head at this place in the frame (0 to 1 from the top left), this far from the lens; replaces `at`. */
  put?: [number, number, number];
  /** Which way each palm faces, in the character's own frame: the hand is rolled about its length. */
  palms?: { Left?: V3; Right?: V3 };
  /** How far the fingers close, 0 open to 1 fist. */
  grip?: { Left?: number; Right?: number };
  /** Sleeping Beauty's pillow hung by a corner from this fist: the way it hangs and the way its face turns, in her own frame. */
  pillow?: { hand: 'Left' | 'Right'; hang: V3; face: V3 };
  tint?: number;
  /** Bones drawn bigger for forced perspective. */
  big?: [string, number][];
}

const FINGERS = ['Index', 'Middle', 'Ring', 'Pinky'];

/** Turn a bone by a world-space rotation, whatever frame its parent is in. */
function turnWorld(bone: THREE.Object3D, by: THREE.Quaternion) {
  const parent = bone.parent!.getWorldQuaternion(new THREE.Quaternion());
  const world = bone.getWorldQuaternion(new THREE.Quaternion());
  bone.quaternion.copy(parent.invert().multiply(by.clone().multiply(world)));
  bone.updateMatrixWorld(true);
}

export function aim(view: Fighter, from: string, to: string, dir: V3) {
  const a = view.bone(from), b = view.bone(to);
  if (!a || !b) throw new Error(`no bone ${from} or ${to}`);
  view.root.updateWorldMatrix(true, true);
  const now = b.getWorldPosition(new THREE.Vector3()).sub(a.getWorldPosition(new THREE.Vector3())).normalize();
  const want = new THREE.Vector3(...dir).normalize().applyQuaternion(view.root.getWorldQuaternion(new THREE.Quaternion()));
  turnWorld(a, new THREE.Quaternion().setFromUnitVectors(now, want));
}

export function twist(view: Fighter, name: string, [x, y, z]: V3) {
  const bone = view.bone(name);
  if (!bone) throw new Error(`no bone ${name}`);
  view.root.updateWorldMatrix(true, true);
  const root = view.root.getWorldQuaternion(new THREE.Quaternion());
  const local = new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
  turnWorld(bone, root.clone().multiply(local).multiply(root.invert()));
}

/** The palm's frame in the world: where it is, the way the fingers run, and the way the palm faces. */
export function palm(view: Fighter, side: 'Left' | 'Right') {
  view.root.updateWorldMatrix(true, true);
  const p = (n: string) => view.bone(side + n)!.getWorldPosition(new THREE.Vector3());
  const wrist = p('Hand'), index = p('HandIndex1'), pinky = p('HandPinky1'), middle = p('HandMiddle1');
  const along = middle.clone().sub(wrist), across = index.clone().sub(pinky);
  const out = new THREE.Vector3().crossVectors(across, along).normalize().multiplyScalar(side === 'Left' ? -1 : 1);
  return { wrist, centre: wrist.clone().lerp(middle, 0.75), along: along.clone().normalize(), across: across.normalize(), out, size: along.length() };
}

/** Close the fingers about the knuckle line; the clip's own finger pose is replaced. */
export function grip(view: Fighter, side: 'Left' | 'Right', amount: number) {
  const { across, out, along } = palm(view, side);
  const sign = new THREE.Vector3().crossVectors(across, along).dot(out) > 0 ? 1 : -1;
  for (const f of FINGERS) for (const j of [1, 2, 3]) {
    const a = view.bone(`${side}Hand${f}${j}`), b = view.bone(`${side}Hand${f}${j + 1}`);
    if (!a) continue;
    if (b && j === 1) {                                        // first straighten: the finger along the hand
      const now = b.getWorldPosition(new THREE.Vector3()).sub(a.getWorldPosition(new THREE.Vector3())).normalize();
      turnWorld(a, new THREE.Quaternion().setFromUnitVectors(now, along));
    } else if (j > 1) a.quaternion.identity();
    a.updateMatrixWorld(true);
    turnWorld(a, new THREE.Quaternion().setFromAxisAngle(across, sign * amount * [1.25, 1.5, 1.0][j - 1]!));
  }
}

/** The pillow carried by one corner, so no hand or sleeve runs through it. */
function hangPillow(view: Fighter, o: NonNullable<Pose['pillow']>) {
  const bone = view.bone('Pillow')!, v = new THREE.Vector3(), box = new THREE.Box3(), { centre, out } = palm(view, o.hand);
  const local = bone.matrixWorld.clone().invert();
  view.root.traverse((n) => {
    const m = n as THREE.SkinnedMesh; if (!m.isSkinnedMesh || m.name !== 'pillow') return;
    for (let i = 0; i < m.geometry.getAttribute('position').count; i++) box.expandByPoint(m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld).applyMatrix4(local));
  });
  const size = box.getSize(new THREE.Vector3()).toArray(), thin = size.indexOf(Math.min(...size)), mid = box.getCenter(new THREE.Vector3());
  const corner = box.max.clone().sub(mid).multiplyScalar(0.86).setComponent(thin, 0), flat = new THREE.Vector3().setComponent(thin, 1);
  const root = view.root.getWorldQuaternion(new THREE.Quaternion()), frame = (down: THREE.Vector3, face: THREE.Vector3) => {
    const y = down.clone().normalize(), z = face.clone().projectOnPlane(y).normalize();
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z));
  };
  const turn = frame(new THREE.Vector3(...o.hang).applyQuaternion(root), new THREE.Vector3(...o.face).applyQuaternion(root)).multiply(frame(corner.clone().negate(), flat).invert());
  const scale = bone.getWorldScale(new THREE.Vector3()), held = centre.clone().addScaledVector(out, 0.03 * scale.x);
  const at = held.sub(corner.add(mid).multiply(scale).applyQuaternion(turn));
  bone.position.copy(bone.parent!.worldToLocal(at)); bone.quaternion.copy(bone.parent!.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(turn));
  bone.updateMatrixWorld(true);
}

/** Pose someone so their head lands where `put` says, seen through this camera. */
export async function poseFor(who: Who, p: Pose, camera?: THREE.PerspectiveCamera) {
  if (!camera) return pose(who, p);
  const lens = camera.getWorldPosition(new THREE.Vector3()), look = p.look === 'lens' ? (lens.toArray() as V3) : p.look;
  if (!p.put) return pose(who, { ...p, look });
  const [x, y, far] = p.put;
  const way = new THREE.Vector3(x * 2 - 1, 1 - y * 2, 0.5).unproject(camera).sub(lens).normalize();
  const want = lens.clone().addScaledVector(way, far);
  let at: V3 = want.clone().add(new THREE.Vector3(0, -1.6, 0)).toArray() as V3, out = await pose(who, { ...p, at, look: p.gaze ? (want.toArray().map((v, i) => v + p.gaze![i]!) as V3) : look });
  for (let i = 0; i < 2; i++) {                                  // the gaze moves the head a little, so settle it
    const head = out.view.bone('Head')!.getWorldPosition(new THREE.Vector3());
    at = new THREE.Vector3(...at).add(want.clone().sub(head)).toArray() as V3;
    out = await pose(who, { ...p, at, look: p.gaze ? (want.toArray().map((v, i) => v + p.gaze![i]!) as V3) : look });
  }
  return out;
}

export async function pose(who: Who, p: Pose): Promise<{ view: Fighter; holder: THREE.Group }> {
  const source = await load(who);
  const view = new Fighter(source, p.tint ?? 0xffffff, { inked: true });
  const info = view.clips[p.clip];
  if (!info) throw new Error(`${who} has no motion ${p.clip}`);
  const holder = new THREE.Group();
  holder.add(view.root);
  const [yaw, pitch, roll] = p.turn ?? [0, 0, 0];
  holder.position.set(...(p.at ?? [0, 0, 0]));
  view.root.rotation.set(pitch, yaw, roll, 'YXZ');
  holder.scale.setScalar(p.scale ?? 1);
  holder.updateMatrixWorld(true);
  const frame = p.t * (info.frames - 1);
  view.pose(p.clip, frame, 1, 0);
  if (p.look && p.look !== 'lens') {
    view.look(new THREE.Vector3(...p.look), 1);
    for (let i = 0; i < 40; i++) view.pose(p.clip, frame, 4, 0);       // the look eases in: let it arrive
  }
  for (let i = 0; i < 30; i++) view.physics(1 / 60);
  view.setFace(p.face ?? {});
  for (const [a, b, d] of p.aims ?? []) aim(view, a, b, d);
  for (const [b, r] of p.twist ?? []) twist(view, b, r);
  for (const side of ['Left', 'Right'] as const) if (p.palms?.[side]) {
    const { along, out } = palm(view, side);
    const want = new THREE.Vector3(...p.palms[side]!).applyQuaternion(view.root.getWorldQuaternion(new THREE.Quaternion())).projectOnPlane(along).normalize();
    turnWorld(view.bone(`${side}Hand`)!, new THREE.Quaternion().setFromUnitVectors(out.projectOnPlane(along).normalize(), want));
  }
  for (const side of ['Left', 'Right'] as const) if (p.grip?.[side] !== undefined) grip(view, side, p.grip[side]!);
  if (p.pillow) { grip(view, p.pillow.hand, 0.95); hangPillow(view, p.pillow); }
  for (const [b, s] of p.big ?? []) view.bone(b)?.scale.setScalar(s);
  holder.updateMatrixWorld(true);
  return { view, holder };
}

export interface Coat { lit: string; mid: string; dark: string; cape: string; capeDark: string; light: V3; cuff?: 'Left' | 'Right'; /** Drawn with a pen: black hairs all through it, thickest at the edges. */ pen?: boolean }
/**
 * A fur coat over someone's shoulders, open at the front, with a cape hanging from under it.
 * The posed body is measured first and the coat always lies outside it, so nothing pokes through. The light is painted in, in three tones.
 * `cuff` names an arm held out in front: it is left out of the measuring and comes through the opening.
 */
export function coat(view: Fighter, o: Coat): THREE.Group {
  view.root.updateWorldMatrix(true, true);
  const at = (n: string) => view.bone(n)!.getWorldPosition(new THREE.Vector3());
  const L = at('LeftArm'), R = at('RightArm'), C = at('Neck'), left = L.clone().sub(R), k = left.length() / 0.34; left.normalize();
  const up = new THREE.Vector3(0, 1, 0).addScaledVector(left, -left.y).normalize(), fwd = new THREE.Vector3().crossVectors(left, up);
  let a = 7; const rnd = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
  const step = THREE.MathUtils.smoothstep, TAU = Math.PI * 2;

  // how far the body reaches from the neck's axis, by turn and height
  const T = 72, H = 60, low = -1.5, high = 0.16, reach = new Float32Array(T * H), v = new THREE.Vector3();
  const elbow = o.cuff && at(`${o.cuff}ForeArm`), wrist = o.cuff && at(`${o.cuff}Hand`), tip = o.cuff && at(`${o.cuff}HandMiddle1`);
  const arm = elbow && new THREE.Line3(elbow.clone().lerp(wrist!, 0.3), tip!.clone().lerp(wrist!, -1)), near = new THREE.Vector3(), head = at('Head');
  view.root.traverse((n) => {
    const m = n as THREE.SkinnedMesh; if (!m.isSkinnedMesh || !m.visible) return;
    for (let i = 0; i < m.geometry.getAttribute('position').count; i += 2) {
      m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld);
      if (arm && arm.closestPointToPoint(v, true, near).distanceTo(v) < 0.26 * k) continue;
      if (v.distanceTo(head) < 0.17 * k) continue;                                        // hair and face
      v.sub(C); const x = v.dot(left) / k, y = v.dot(up) / k, z = v.dot(fwd) / k; if (y < low || y > high) continue;
      const j = Math.round(((y - low) / (high - low)) * (H - 1)), q = Math.round((((Math.atan2(x, z) + TAU) % TAU) / TAU) * T) % T;
      reach[j * T + q] = Math.max(reach[j * T + q]!, Math.hypot(x, z));
    }
  });
  const spread = (f: (get: (i: number, j: number) => number, i: number, j: number) => number) => {
    const old = reach.slice(), get = (i: number, j: number) => old[Math.min(H - 1, Math.max(0, j)) * T + ((i + T) % T)]!;
    for (let j = 0; j < H; j++) for (let i = 0; i < T; i++) reach[j * T + i] = f(get, i, j);
  };
  for (let n = 0; n < 2; n++) spread((g, i, j) => Math.max(g(i, j), g(i - 1, j), g(i + 1, j), g(i, j - 1), g(i, j + 1)));
  for (let n = 0; n < 4; n++) spread((g, i, j) => (2 * g(i, j) + g(i - 1, j) + g(i + 1, j) + g(i, j - 1) + g(i, j + 1)) / 6);
  const body = (turn: number, y: number) => {
    const i = (((turn % TAU) + TAU) % TAU) / TAU * T, j = THREE.MathUtils.clamp((y - low) / (high - low), 0, 1) * (H - 1), i0 = Math.floor(i), j0 = Math.min(H - 2, Math.floor(j)), f = i - i0, h = j - j0;
    const r = (x: number, yy: number) => reach[yy * T + (x % T)]!; return (r(i0, j0) * (1 - f) + r(i0 + 1, j0) * f) * (1 - h) + (r(i0, j0 + 1) * (1 - f) + r(i0 + 1, j0 + 1) * f) * h;
  };
  const place = (turn: number, r: number, y: number) => C.clone().addScaledVector(left, Math.sin(turn) * r * k).addScaledVector(fwd, Math.cos(turn) * r * k).addScaledVector(up, y * k);

  // the fur: a thick roll that thins to nothing at the front edges, the collar and the hem
  const open = 0.46, turnOf = (q: number, t: number) => { const e = open + 0.16 * t; return e + q * (TAU - e * 2); };
  const fall = (turn: number, t: number) => 0.035 - 0.05 * t - 0.31 * Math.max(0, t) ** 1.7 - 0.05 * Math.max(0, Math.cos(turn)) * t;
  const spot = (q: number, t: number, lift = 0) => {
    const turn = turnOf(q, t), y = fall(turn, t), thick = step(q, 0, 0.07) * step(1 - q, 0, 0.07) * step(t, -0.02, 0.2) * (1 - 0.45 * step(t, 0.75, 1));
    const out = o.cuff ? Math.max(0, (o.cuff === 'Right' ? -1 : 1) * Math.sin(turn)) * Math.max(0, Math.cos(turn)) * 2 : 0;
    const ease = 0.13 + 0.27 * Math.sin(Math.min(1, t) * 1.45) * (0.62 + 0.38 * Math.abs(Math.sin(turn)));
    return place(turn, Math.max(body(turn, y) + 0.014, ease * thick * (1 - 0.3 * out)) + 0.055 * thick * (1 - 0.6 * out) + lift, y);
  };
  const normal = (q: number, t: number) => { const u = spot(q + 0.012, t).sub(spot(q - 0.012, t)), w = spot(q, t + 0.02).sub(spot(q, t - 0.02)), n = u.cross(w).normalize(), out = spot(q, t).sub(C); out.addScaledVector(up, -out.dot(up)); return n.dot(out) < 0 ? n.negate() : n; };
  const sun = new THREE.Vector3(...o.light).normalize(), tones = [o.dark, o.mid, o.lit].map((c) => new THREE.Color(c)), ink = new THREE.Color('#0b0d16');
  const tone = (d: number) => tones[d > 0.42 ? 2 : d > 0.08 ? 1 : 0]!;

  const pos: number[] = [], col: number[] = [], put = (q: THREE.Vector3, c: THREE.Color) => { pos.push(q.x, q.y, q.z); col.push(c.r, c.g, c.b); };
  const grid = (U: number, V: number, f: (u: number, v: number) => THREE.Vector3, c: (u: number, v: number) => THREE.Color) => {
    for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { const z = [[i, j], [i + 1, j], [i, j + 1], [i + 1, j], [i + 1, j + 1], [i, j + 1]] as const; for (const [x, y] of z) put(f(x / U, y / V), c(x / U, y / V)); }
  };
  grid(90, 16, (u, t) => spot(u, t, -0.012), () => tones[0]!);                                 // the hide under the hair
  const clumps = 2600, way = new THREE.Vector3(), side = new THREE.Vector3();
  for (let n = 0; n < clumps; n++) {
    const edge = n % 6 === 0, t = edge && n % 12 ? 0.9 + rnd() * 0.1 : rnd() ** 0.8, q = edge && !(n % 12) ? (rnd() < 0.5 ? rnd() * 0.05 : 1 - rnd() * 0.05) : rnd();
    const nrm = normal(q, Math.min(0.97, t)), root = spot(q, t);
    way.copy(spot(q, t + 0.05)).sub(root).normalize().addScaledVector(nrm, 0.22 + 0.2 * rnd()).addScaledVector(left, (rnd() - 0.5) * 0.35).addScaledVector(up, -0.15).normalize();
    const long = (0.075 + 0.055 * rnd()) * k * (0.6 + 0.4 * step(t, 0, 0.25)), end = root.clone().addScaledVector(way, long).addScaledVector(up, -0.012 * k);
    side.crossVectors(way, nrm).normalize();
    const d = nrm.dot(sun) + (rnd() - 0.5) * 0.22 - 0.35 * (1 - step(t, 0.02, 0.16));
    for (let h = 0; h < 11; h++) {
      const off = (h / 10 - 0.5) * 2, from = root.clone().addScaledVector(side, off * 0.026 * k).addScaledVector(nrm, 0.002 * k * (h % 3)), to = end.clone().addScaledVector(side, off * 0.009 * k).addScaledVector(way, (rnd() - 0.6) * 0.03 * k);
      const mid = from.clone().lerp(to, 0.55).addScaledVector(nrm, 0.012 * k), wide = (0.0045 + rnd() * 0.002) * k;
      const black = o.pen ? h % 5 === 0 && rnd() < (edge ? 0.85 : d > 0.42 ? 0.015 : d > 0.08 ? 0.08 : 0.4) : h === 0 && rnd() < (d > 0.42 ? 0.1 : d > 0.08 ? 0.3 : 0.55), c = black ? ink : tone(d + (rnd() - 0.5) * 0.12), base = black ? ink : tone(d - 0.3), w = black ? wide * 0.55 : wide;
      const A = from.clone().addScaledVector(side, w), B = from.clone().addScaledVector(side, -w), D = mid.clone().addScaledVector(side, w), E = mid.clone().addScaledVector(side, -w);
      put(A, base); put(B, base); put(D, c); put(B, base); put(E, c); put(D, c); put(D, c); put(E, c); put(to, c);
    }
  }
  // the cape: heavy folds from under the fur to below the knee
  const cloth = new THREE.Color(o.cape), shade = new THREE.Color(o.capeDark), hang = (u: number, t: number) => {
    const e = 0.95 - 0.25 * t, turn = e + u * (TAU - e * 2), y = -0.22 - 1.2 * t, fold = Math.sin(turn * 13 + Math.sin(turn * 3) * 1.4);
    return place(turn, Math.max(body(turn, y) + 0.025, 0.27 + 0.16 * t) + (0.012 + 0.03 * t) * fold, y);
  };
  grid(150, 12, hang, (u, t) => { const f = Math.sin((0.95 - 0.25 * t + u * (TAU - (0.95 - 0.25 * t) * 2)) * 13 + Math.sin((0.95 - 0.25 * t + u * (TAU - (0.95 - 0.25 * t) * 2)) * 3) * 1.4); return f > 0.1 ? cloth : shade; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); mesh.frustumCulled = false;
  return new THREE.Group().add(mesh);
}

/** A prop file as a toon-shaded object, its middle at the origin and `size` tall. */
export async function prop(url: string, size: number, tint = 0xffffff): Promise<THREE.Group> {
  const { scene } = await loadGltf(url);
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const src = m.material as THREE.MeshStandardMaterial;
    m.material = new THREE.MeshToonMaterial({ map: src.map, color: tint, side: THREE.DoubleSide });
    m.frustumCulled = false;
  });
  const box = new THREE.Box3().setFromObject(scene), mid = box.getCenter(new THREE.Vector3()), tall = box.getSize(new THREE.Vector3()).y;
  scene.position.sub(mid);
  const inner = new THREE.Group(), out = new THREE.Group();
  inner.scale.setScalar(size / tall);
  inner.add(scene);
  out.add(inner);
  return out;
}
