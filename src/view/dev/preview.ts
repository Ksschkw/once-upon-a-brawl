// Unbaked choreography & voice preview: inspect restructured move clips (A/B vs current baked GLBs)
// and audition updated Snow White (British) & Red Hood (Russian) voice lines before running Blender bake.
import './dev.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CharId, ROSTER } from '../../sim/moves';
import { asset, page } from '../assets';
import { createRenderer, loadRoster } from '../arena';
import { VOICE_CLIPS, playVoiceFile, unlockAudio } from '../audio';
import { Face, Fighter } from '../fighter';

type Vec3Tuple = [number, number, number];
type Vec2Tuple = [number, number];

interface FramePose {
  hips: Vec3Tuple;
  hiprot: Vec3Tuple;
  torso: Vec3Tuple;
  head: Vec3Tuple;
  spin: Vec3Tuple;
  lh: Vec3Tuple;
  le: Vec3Tuple;
  lwrist: Vec3Tuple;
  lcurl: number;
  rh: Vec3Tuple;
  re: Vec3Tuple;
  spoon: Vec3Tuple;
  rcurl: number;
  spoonscale: number;
  lf: Vec3Tuple;
  rf: Vec3Tuple;
  lk: Vec3Tuple;
  rk: Vec3Tuple;
  lfr: Vec2Tuple;
  rfr: Vec2Tuple;
  squash: number;
  flare: number;
}

interface MoveInfo {
  name: string;
  startup: number;
  active: number;
  recovery: number;
  damage: number;
}

interface ClipEntry {
  frames: number;
  loop: boolean;
  face: [number, Record<string, number>][];
  show: number[];
  source: 'keyed' | 'mocap';
  blend?: [number, number];
  floor?: boolean;
  hover?: { lift?: number; clear?: number; bob?: number };
  travel?: [number, number];
  pillow?: string;
  move?: MoveInfo;
  mocap?: string;
  poses?: FramePose[];
}

interface ChoreoData {
  base: FramePose;
  fighters: Record<CharId, { moves: Record<string, MoveInfo>; clips: Record<string, ClipEntry> }>;
}

const AXIS_X = new THREE.Vector3(1, 0, 0);
const AXIS_Y = new THREE.Vector3(0, 1, 0);
const AXIS_Z = new THREE.Vector3(0, 0, 1);
const DEG = Math.PI / 180;
const OLD_HIPS = 0.86;

const BODY_CLEAR: [string, number][] = [
  ['LeftFoot', 0.115],
  ['RightFoot', 0.115],
  ['Hips', 0.11],
  ['Head', 0.11],
  ['Spine2', 0.12],
  ['LeftHand', 0.05],
  ['RightHand', 0.05],
  ['LeftLeg', 0.07],
  ['RightLeg', 0.07],
];

const vec = (t: Vec3Tuple) => new THREE.Vector3(t[0], t[2], t[1]);

function eulerQ(lean: number, twist: number, side: number): THREE.Quaternion {
  const qY = new THREE.Quaternion().setFromAxisAngle(AXIS_Y, twist * DEG);
  const qX = new THREE.Quaternion().setFromAxisAngle(AXIS_X, lean * DEG);
  const qZ = new THREE.Quaternion().setFromAxisAngle(AXIS_Z, side * DEG);
  return qY.multiply(qX).multiply(qZ);
}

function frameFrom(a: THREE.Vector3, b: THREE.Vector3): THREE.Quaternion {
  const x = a.clone().normalize();
  const y = b.clone().addScaledVector(x, -b.dot(x));
  if (y.lengthSq() < 1e-8) {
    const fallback = Math.abs(x.y) < 0.9 ? AXIS_Y : AXIS_X;
    y.crossVectors(x, fallback);
  }
  y.normalize();
  const z = new THREE.Vector3().crossVectors(x, y).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}

function twoBone(root: THREE.Vector3, target: THREE.Vector3, a: number, b: number, pole: THREE.Vector3) {
  const d = target.clone().sub(root);
  const len = d.length();
  const dist = Math.max(Math.abs(a - b) + 1e-3, Math.min(a + b - 1e-3, len));
  const dir = len > 1e-6 ? d.clone().divideScalar(len) : new THREE.Vector3(0, -1, 0);
  const cosA = THREE.MathUtils.clamp((a * a + dist * dist - b * b) / (2 * a * dist), -1, 1);
  const n = pole.clone().addScaledVector(dir, -pole.dot(dir));
  if (n.lengthSq() > 1e-8) n.normalize();
  else n.set(0, 0, 1);
  const joint = root
    .clone()
    .addScaledVector(dir, a * cosA)
    .addScaledVector(n, a * Math.sqrt(Math.max(0, 1 - cosA * cosA)));
  return { joint, end: root.clone().addScaledVector(dir, dist) };
}

interface RigMeta {
  order: string[];
  bones: Map<string, THREE.Bone>;
  parent: Map<string, string | null>;
  restHead: Map<string, THREE.Vector3>;
  restWorldQ: Map<string, THREE.Quaternion>;
  restLocalPos: Map<string, THREE.Vector3>;
  restLocalQ: Map<string, THREE.Quaternion>;
  restLocalScale: Map<string, THREE.Vector3>;
  hipsParentInvWorld: THREE.Matrix4;
  hipsParentQuat: THREE.Quaternion;
  restGrip: THREE.Quaternion;
  fingerAxes: Map<string, THREE.Vector3>;
  skirtDirs: THREE.Vector3[];
  lengths: Map<string, number>;
}

function captureRig(fighter: Fighter): RigMeta {
  fighter.root.position.set(0, 0, 0);
  fighter.root.rotation.set(0, 0, 0);
  fighter.root.scale.set(1, 1, 1);
  fighter.root.updateMatrixWorld(true);

  const bones = new Map<string, THREE.Bone>();
  const parent = new Map<string, string | null>();
  const order: string[] = [];

  const hips = fighter.bone('Hips') as THREE.Bone | undefined;
  const walk = (node: THREE.Object3D, parentBone: string | null) => {
    if ((node as THREE.Bone).isBone) {
      bones.set(node.name, node as THREE.Bone);
      parent.set(node.name, parentBone);
      order.push(node.name);
      for (const child of node.children) walk(child, node.name);
    } else {
      for (const child of node.children) walk(child, parentBone);
    }
  };
  if (hips) walk(hips, null);

  const restHead = new Map<string, THREE.Vector3>();
  const restWorldQ = new Map<string, THREE.Quaternion>();
  const restLocalPos = new Map<string, THREE.Vector3>();
  const restLocalQ = new Map<string, THREE.Quaternion>();
  const restLocalScale = new Map<string, THREE.Vector3>();
  const rotMat = new THREE.Matrix4();

  for (const name of order) {
    const b = bones.get(name)!;
    restHead.set(name, new THREE.Vector3().setFromMatrixPosition(b.matrixWorld));
    restWorldQ.set(name, new THREE.Quaternion().setFromRotationMatrix(rotMat.extractRotation(b.matrixWorld)));
    restLocalPos.set(name, b.position.clone());
    restLocalQ.set(name, b.quaternion.clone());
    restLocalScale.set(name, b.scale.clone());
  }

  const hipsParent = hips?.parent ?? fighter.root;
  const hipsParentInvWorld = hipsParent.matrixWorld.clone().invert();
  const hipsParentQuat = new THREE.Quaternion().setFromRotationMatrix(rotMat.extractRotation(hipsParent.matrixWorld));

  const lengths = new Map<string, number>();
  for (const name of order) {
    const p = parent.get(name);
    if (p) lengths.set(name, restHead.get(name)!.distanceTo(restHead.get(p)!));
  }

  const rh = restHead.get('RightHand') ?? new THREE.Vector3();
  const mid1 = restHead.get('RightHandMiddle1') ?? rh.clone().add(new THREE.Vector3(0, -0.05, 0));
  const idx1 = restHead.get('RightHandIndex1') ?? rh.clone().add(new THREE.Vector3(0, -0.04, 0.02));
  const pnk1 = restHead.get('RightHandPinky1') ?? rh.clone().add(new THREE.Vector3(0, -0.04, -0.02));
  const restGrip = frameFrom(idx1.clone().sub(pnk1), mid1.clone().sub(rh));

  const fingerAxes = new Map<string, THREE.Vector3>();
  for (const side of ['Left', 'Right'] as const) {
    const w = restHead.get(`${side}Hand`);
    const i1 = restHead.get(`${side}HandIndex1`);
    const p1 = restHead.get(`${side}HandPinky1`);
    if (!w || !i1 || !p1) continue;
    const n = new THREE.Vector3().crossVectors(i1.clone().sub(w), p1.clone().sub(w)).normalize();
    if (n.z < 0) n.negate();
    const across = p1.clone().sub(i1).normalize();
    for (const f of ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']) {
      const b1 = restHead.get(`${side}Hand${f}1`);
      const b2 = restHead.get(`${side}Hand${f}2`);
      if (!b1 || !b2) continue;
      const d = b2.clone().sub(b1).normalize();
      const toward = f === 'Thumb' ? n.clone().add(across) : n;
      fingerAxes.set(side + f, new THREE.Vector3().crossVectors(d, toward).normalize());
    }
  }

  const skirtDirs: THREE.Vector3[] = [];
  for (let c = 0; c < 16; c++) {
    const sa = restHead.get(`Skirt${c}a`);
    const sb = restHead.get(`Skirt${c}b`);
    if (!sa || !sb) break;
    const d = sb.clone().sub(restHead.get('Hips')!);
    d.y = 0;
    skirtDirs.push(d.normalize());
  }

  return {
    order,
    bones,
    parent,
    restHead,
    restWorldQ,
    restLocalPos,
    restLocalQ,
    restLocalScale,
    hipsParentInvWorld,
    hipsParentQuat,
    restGrip,
    fingerAxes,
    skirtDirs,
    lengths,
  };
}

function solvePose(
  meta: RigMeta,
  p: FramePose,
  options?: { hover?: ClipEntry['hover']; floor?: boolean; frame?: number; pillowMode?: string },
) {
  const R = new Map<string, THREE.Quaternion>();
  const pos = new Map<string, THREE.Vector3>();
  const restHipsY = meta.restHead.get('Hips')?.y ?? OLD_HIPS;
  const hips = vec(p.hips);
  hips.y += (restHipsY - OLD_HIPS) * THREE.MathUtils.clamp((hips.y - 0.17) / 0.63, 0, 1);
  const spin = eulerQ(p.spin[0], p.spin[1], p.spin[2]);
  const shift = vec(p.hips).sub(new THREE.Vector3(0, OLD_HIPS, 0));

  const place = (name: string) => {
    const par = meta.parent.get(name);
    if (!par) {
      pos.set(name, hips.clone());
    } else {
      const offset = meta.restHead.get(name)!.clone().sub(meta.restHead.get(par)!);
      offset.applyQuaternion(R.get(par)!);
      pos.set(name, pos.get(par)!.clone().add(offset));
    }
  };
  const turned = (target: THREE.Vector3) => target.clone().sub(hips).applyQuaternion(spin).add(hips);

  const [lean, twist, sideDeg] = p.torso;
  const spineStep = eulerQ(lean / 3, twist / 3, sideDeg / 3);
  const oneOver = new THREE.Quaternion();
  const invParent = new THREE.Quaternion();

  for (const name of meta.order) {
    place(name);
    const par = meta.parent.get(name);
    const base = par ? R.get(par)! : new THREE.Quaternion();

    if (name === 'Hips') {
      R.set(name, spin.clone().multiply(eulerQ(p.hiprot[0], p.hiprot[1], p.hiprot[2])));
    } else if (name === 'Spine' || name === 'Spine1' || name === 'Spine2') {
      R.set(name, base.clone().multiply(spineStep));
    } else if (name === 'Neck' || name === 'Head') {
      const want = spin.clone().multiply(eulerQ(p.head[0], p.head[1], p.head[2]));
      R.set(name, base.clone().slerp(want, name === 'Neck' ? 0.45 : 0.85));
    } else if (name.endsWith('Shoulder')) {
      R.set(name, base.clone());
    } else if (
      (name.endsWith('UpLeg') || name.endsWith('Arm') || name.endsWith('Leg') || name.endsWith('ForeArm')) &&
      !name.endsWith('Hand')
    ) {
      const sd = name.startsWith('Left') ? 'Left' : 'Right';
      const k = sd === 'Left' ? 'l' : 'r';
      const arm = name.endsWith('Arm') || name.endsWith('ForeArm');
      const chain: [string, string, string] = arm
        ? [`${sd}Arm`, `${sd}ForeArm`, `${sd}Hand`]
        : [`${sd}UpLeg`, `${sd}Leg`, `${sd}Foot`];
      const target = vec(p[`${k}${arm ? 'h' : 'f'}` as keyof FramePose] as Vec3Tuple);
      if (arm) target.add(shift);
      const tWorld = turned(target);
      const pole = vec(p[`${k}${arm ? 'e' : 'k'}` as keyof FramePose] as Vec3Tuple).applyQuaternion(spin);
      const rootPos = pos.get(chain[0])!;
      const a = meta.lengths.get(chain[1]) ?? 0.28;
      const b = meta.lengths.get(chain[2]) ?? 0.26;
      const { joint, end } = twoBone(rootPos, tWorld, a, b, pole);
      const first = name === chain[0];
      const d0 = (first
        ? meta.restHead.get(chain[1])!.clone().sub(meta.restHead.get(chain[0])!)
        : meta.restHead.get(chain[2])!.clone().sub(meta.restHead.get(chain[1])!)
      )
        .applyQuaternion(base)
        .normalize();
      const wantDir = (first ? joint.clone().sub(rootPos) : end.clone().sub(joint)).normalize();
      const arc = new THREE.Quaternion().setFromUnitVectors(d0, wantDir);
      R.set(name, arc.multiply(base));
    } else if (name === 'RightHand') {
      const forearmDir = meta.restHead
        .get('RightHand')!
        .clone()
        .sub(meta.restHead.get('RightForeArm')!)
        .applyQuaternion(R.get('RightForeArm')!);
      const dir = vec(p.spoon).applyQuaternion(spin);
      const gInv = meta.restGrip.clone().invert();
      R.set(name, frameFrom(dir, forearmDir).multiply(gInv));
    } else if (name === 'LeftHand') {
      R.set(name, base.clone().multiply(eulerQ(p.lwrist[0], p.lwrist[1], p.lwrist[2])));
    } else if (name.endsWith('Foot')) {
      const [pitch, yaw] = name.startsWith('Left') ? p.lfr : p.rfr;
      const qY = new THREE.Quaternion().setFromAxisAngle(AXIS_Y, yaw * DEG);
      const qX = new THREE.Quaternion().setFromAxisAngle(AXIS_X, pitch * DEG);
      R.set(name, spin.clone().multiply(qY).multiply(qX));
    } else if (name.startsWith('Skirt')) {
      const idx = parseInt(name.slice(5, -1), 10);
      const part = name.slice(-1);
      const d = meta.skirtDirs[idx] ?? new THREE.Vector3(0, 0, 1);
      const swing = p.flare * (part === 'a' ? 0.55 : 0.35);
      const axis = new THREE.Vector3(0, -1, 0).cross(d);
      if (axis.lengthSq() > 1e-6) {
        axis.normalize();
        R.set(name, base.clone().multiply(new THREE.Quaternion().setFromAxisAngle(axis, swing * DEG)));
      } else {
        R.set(name, base.clone());
      }
    } else {
      const fingerMatch = /^(Left|Right)Hand(Thumb|Index|Middle|Ring|Pinky)(\d)$/.exec(name);
      if (fingerMatch) {
        const [, sd, finger, jStr] = fingerMatch;
        const j = parseInt(jStr, 10) - 1;
        const curl = sd === 'Left' ? p.lcurl : p.rcurl;
        const deg = finger === 'Thumb' ? [30, 45, 40][j] : [75, 95, 60][j];
        const axis = meta.fingerAxes.get(sd + finger);
        if (axis) {
          R.set(name, base.clone().multiply(new THREE.Quaternion().setFromAxisAngle(axis, deg * curl * DEG)));
        } else {
          R.set(name, base.clone());
        }
      } else {
        R.set(name, base.clone());
      }
    }
  }

  // Hover lift (Peter Pan) + floor declip
  const h = options?.hover;
  if (h && (h.lift || h.clear || h.bob)) {
    const beat = Math.sin(((options?.frame ?? 0) / 60) * 2.6);
    hips.y += (h.lift ?? 0) + (h.bob ?? 0) * beat;
  }

  const lowestY = () => {
    let low = Infinity;
    for (const [name, clear] of BODY_CLEAR) {
      const pt = pos.get(name);
      if (pt) low = Math.min(low, pt.y - clear);
    }
    return low;
  };
  if (h && (h.clear !== undefined || h.lift)) {
    const need = h.clear ?? (h.lift ?? 0) * 0.6;
    const low = lowestY();
    if (low < need) hips.y += need - low;
  } else if (options?.floor) {
    const low = lowestY();
    if (low < 0) hips.y -= low;
  }

  // Apply to Three.js bones
  for (const name of meta.order) {
    const bone = meta.bones.get(name)!;
    const par = meta.parent.get(name);
    const parentAnimQ = par ? oneOver.copy(R.get(par)!).multiply(meta.restWorldQ.get(par)!) : meta.hipsParentQuat;
    const targetWorldQ = R.get(name)!.clone().multiply(meta.restWorldQ.get(name)!);
    bone.quaternion.copy(invParent.copy(parentAnimQ).invert().multiply(targetWorldQ));
    if (name === 'Hips') {
      bone.position.copy(hips).applyMatrix4(meta.hipsParentInvWorld);
      const sq = Math.max(0.5, p.squash || 1);
      bone.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
    } else if (name === 'Weapon') {
      bone.scale.setScalar(p.spoonscale || 1);
    } else if (name === 'Pillow') {
      const mode = options?.pillowMode ?? 'hug';
      if (mode === 'thrown') bone.scale.setScalar(0.05);
      else bone.scale.setScalar(1);
    } else {
      bone.position.copy(meta.restLocalPos.get(name)!);
      bone.scale.copy(meta.restLocalScale.get(name)!);
    }
  }
}

function interpolateFace(clip: ClipEntry, frame: number): Face {
  const keys = clip.face;
  if (!keys?.length) return {};
  let a = keys[0];
  let b = keys[keys.length - 1];
  for (let i = 0; i < keys.length; i++) {
    if (keys[i][0] <= frame) a = keys[i];
    if (keys[i][0] >= frame) {
      b = keys[i];
      break;
    }
  }
  const t = b[0] > a[0] ? THREE.MathUtils.clamp((frame - a[0]) / (b[0] - a[0]), 0, 1) : 0;
  const out: Face = {};
  for (const k of new Set([...Object.keys(a[1]), ...Object.keys(b[1])])) {
    out[k] = THREE.MathUtils.lerp(a[1][k] ?? 0, b[1][k] ?? 0, t);
  }
  return out;
}

// ---------- Bootstrapping ----------
document.body.innerHTML = '<div class="loading" id="loading">Loading unbaked choreography…</div>';

const [roster, choreoResp] = await Promise.all([loadRoster(), fetch(asset('dev/choreo-preview.json'))]);
const choreo = (await choreoResp.json()) as ChoreoData;
const renderer = createRenderer();
document.getElementById('loading')?.remove();

const studio = new THREE.Scene();
studio.background = new THREE.Color(0xe6d6b8);
studio.add(new THREE.HemisphereLight(0xfff7ea, 0x7b6778, 1.95));
const keyLight = new THREE.DirectionalLight(0xfff1dc, 1.45);
keyLight.position.set(2.4, 4.5, 4.8);
studio.add(keyLight);

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(36, 20),
  new THREE.MeshBasicMaterial({ color: 0xc2a77e }),
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.002;
studio.add(floor);

for (let x = -6; x <= 6; x += 0.5) {
  const thick = Math.abs(x % 1) < 0.01 ? 0.024 : 0.008;
  const line = new THREE.Mesh(
    new THREE.PlaneGeometry(thick, 3.6),
    new THREE.MeshBasicMaterial({ color: Math.abs(x) < 0.01 ? 0x9b1c31 : 0x8d7350 }),
  );
  line.rotation.x = -Math.PI / 2;
  line.position.x = x;
  studio.add(line);
}

const camera = new THREE.PerspectiveCamera(32, window.innerWidth / window.innerHeight, 0.05, 80);
camera.position.set(0, 1.05, 6.2);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.target.set(0, 0.72, 0);
controls.maxPolarAngle = Math.PI * 0.54;

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h);
  renderer.domElement.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:0';
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
resize();
window.addEventListener('resize', resize);

const unbakedFighters = {} as Record<CharId, { view: Fighter; meta: RigMeta }>;
const bakedFighters = {} as Record<CharId, Fighter>;

for (const id of roster.ids) {
  const a = roster.assets[id];
  const unbaked = new Fighter(a);
  const meta = captureRig(unbaked);
  unbaked.root.visible = false;
  studio.add(unbaked.root);
  unbakedFighters[id] = { view: unbaked, meta };

  const baked = new Fighter(a, 0xd8d0e4);
  baked.root.visible = false;
  studio.add(baked.root);
  bakedFighters[id] = baked;
}

// ---------- State ----------
type ViewMode = 'unbaked' | 'split' | 'baked';
let who: CharId = 'snowwhite';
let clipName = '5H';
let viewMode: ViewMode = 'split';
let faceRight = true;
let showDummy = true;
let paused = false;
let loop = true;
let speed = 1;
let frame = 0;

// ---------- UI Chrome ----------
let panelsHidden = false;

const panel = document.createElement('div');
panel.className = 'side-panel sheet';
panel.style.cssText = 'width:245px;top:10px;bottom:54px;left:10px';

const rightPanel = document.createElement('div');
rightPanel.className = 'side-panel sheet';
rightPanel.style.cssText =
  'position:fixed;left:auto;right:10px;top:10px;bottom:10px;width:255px;overflow-y:auto;padding:8px 12px 14px;z-index:7;line-height:1.35';

const transport = document.createElement('div');
transport.className = 'sheet transport-bar';
transport.style.cssText =
  'position:fixed;left:268px;right:278px;bottom:10px;padding:6px 12px;z-index:7;display:flex;flex-direction:column;gap:5px';
document.head.insertAdjacentHTML(
  'beforeend',
  '<style>.transport-bar .tab{font-size:14px;padding:2px 10px 3px;background:var(--paper2)}.transport-bar .tab:hover{background:var(--gold)}.transport-bar .tab.on{background:var(--blood)}</style>',
);

const home = document.createElement('a');
home.className = 'tab home';
home.textContent = '← desk';
home.href = page('dev/');
home.style.cssText = 'left:10px;bottom:10px';

const toggleUi = document.createElement('button');
toggleUi.className = 'tab';
toggleUi.textContent = 'Hide Panels';
toggleUi.style.cssText = 'position:fixed;left:268px;top:10px;z-index:8;font-size:13px;padding:3px 10px';
toggleUi.onclick = () => {
  panelsHidden = !panelsHidden;
  panel.hidden = panelsHidden;
  rightPanel.hidden = panelsHidden;
  transport.style.left = panelsHidden ? '120px' : '268px';
  transport.style.right = panelsHidden ? '20px' : '278px';
  toggleUi.style.left = panelsHidden ? '10px' : '268px';
  toggleUi.textContent = panelsHidden ? 'Show Panels' : 'Hide Panels';
  toggleUi.blur();
};

const splitLegend = document.createElement('div');
splitLegend.style.cssText =
  'position:fixed;top:12px;left:50%;transform:translateX(-50%);display:flex;gap:14px;z-index:6;pointer-events:none';
const makeTag = (text: string, bg: string) => {
  const s = document.createElement('span');
  s.textContent = text;
  s.style.cssText = `padding:3px 12px;background:${bg};color:var(--paper);border:2px solid var(--ink);font:700 13px var(--f-hud);letter-spacing:.04em`;
  return s;
};
const leftTag = makeTag('NEW · Restructured Unbaked', '#9b1c31');
const rightTag = makeTag('OLD · Current Baked GLB', '#54397c');
splitLegend.append(leftTag, rightTag);

document.body.append(panel, rightPanel, transport, home, toggleUi, splitLegend);

function groupTitle(root: HTMLElement, label: string) {
  const h = document.createElement('h2');
  h.textContent = label;
  const r = document.createElement('div');
  r.className = 'row';
  root.append(h, r);
  return r;
}

function addBtn(parent: HTMLElement, label: string, on: boolean, onclick: () => void, accent?: string) {
  const b = document.createElement('button');
  b.className = `tab${on ? ' on' : ''}`;
  b.textContent = label;
  if (accent && !on) b.style.borderColor = accent;
  b.onclick = () => {
    onclick();
    b.blur();
    renderUI();
  };
  parent.append(b);
  return b;
}

function categorizeClips(char: CharId) {
  const entries = Object.keys(choreo.fighters[char].clips);
  const normals = entries.filter((k) => /^([25][LH]|j.|runH|throw|idle|walk.|run|crouch|block|crouchBlock|prejump|jump|fall|land|backdash)$/.test(k));
  const specials = entries.filter((k) => /S$|22H|super/.test(k));
  const reactions = entries.filter((k) => !normals.includes(k) && !specials.includes(k));
  return [
    ['Normals & Base', normals],
    ['Specials & Supers', specials],
    ['Reactions & Performances', reactions],
  ] as [string, string[]][];
}

function selectClip(next: string) {
  clipName = next;
  frame = 0;
}

function renderLeftPanel() {
  const scroll = panel.scrollTop;
  panel.innerHTML = '<h1 style="font-size:21px;line-height:1.15;margin:8px 0 4px">Choreography Preview</h1><div style="font-size:12px;color:var(--teal);margin-bottom:4px">Unbaked Python DSL vs Current GLB</div>';

  const fightersRow = groupTitle(panel, 'Fighter');
  for (const id of roster.ids) {
    addBtn(fightersRow, ROSTER[id].name, id === who, () => {
      who = id;
      if (!choreo.fighters[who].clips[clipName]) clipName = '5H';
      frame = 0;
    });
  }

  const modeRow = groupTitle(panel, 'Compare Mode');
  addBtn(modeRow, 'New Only', viewMode === 'unbaked', () => (viewMode = 'unbaked'));
  addBtn(modeRow, 'Side-by-Side', viewMode === 'split', () => (viewMode = 'split'));
  addBtn(modeRow, 'Old GLB Only', viewMode === 'baked', () => (viewMode = 'baked'));
  addBtn(modeRow, faceRight ? 'Facing Right' : 'Front 3/4', false, () => (faceRight = !faceRight));
  addBtn(modeRow, showDummy ? 'Dummy On' : 'Dummy Off', showDummy, () => (showDummy = !showDummy));

  for (const [title, list] of categorizeClips(who)) {
    const r = groupTitle(panel, title);
    for (const id of list) {
      const entry = choreo.fighters[who].clips[id];
      const badge = entry.source === 'keyed' ? ' ★' : '';
      const label = entry.move ? `${id} · ${entry.move.name}${badge}` : `${id}${badge}`;
      addBtn(r, label, id === clipName, () => selectClip(id));
    }
  }
  panel.scrollTop = scroll;
}

function renderRightPanel() {
  const clip = choreo.fighters[who].clips[clipName];
  const maxF = Math.max(1, clip.frames);
  const f = Math.round(frame);
  const phase = !clip.move
    ? 'Performance / Utility'
    : f < clip.move.startup
      ? `Startup (Windup ${f}/${clip.move.startup})`
      : f <= clip.move.startup + clip.move.active
        ? `ACTIVE HITBOX (${f - clip.move.startup}/${clip.move.active})`
        : `Recovery (${f - clip.move.startup - clip.move.active}/${clip.move.recovery})`;

  rightPanel.innerHTML = `
    <h2 style="margin-top:4px">${ROSTER[who].name} · ${clipName}</h2>
    <div style="font-size:13px;margin-bottom:6px">
      <strong>Source:</strong> ${clip.source === 'keyed' ? '<span style="color:var(--blood)">Restructured Keyed (Unbaked JSON)</span>' : `Base Mocap (${clip.mocap ?? 'GLB'})`}<br>
      <strong>Frames:</strong> ${f} / ${maxF} (${(maxF / 60).toFixed(2)}s @ 60fps)<br>
      <strong>Phase:</strong> <span id="phase-readout">${phase}</span>
      ${clip.move ? `<br><strong>Move:</strong> ${clip.move.name} · ${clip.move.startup}f / ${clip.move.active}f / ${clip.move.recovery}f · ${clip.move.damage} dmg` : ''}
      ${clip.hover ? `<br><strong>Hover:</strong> lift ${clip.hover.lift ?? 0}m · clear ${clip.hover.clear ?? 0}m` : ''}
      ${clip.pillow ? `<br><strong>Pillow:</strong> ${clip.pillow}` : ''}
    </div>
    <div id="voice-dock"></div>
  `;

  const dock = rightPanel.querySelector('#voice-dock') as HTMLElement;
  const auditionGroups: [string, CharId][] = [
    ['Snow White (Posh British ★)', 'snowwhite'],
    ['Red Hood (Deep Russian ★)', 'redhood'],
  ];
  if (who !== 'snowwhite' && who !== 'redhood') {
    auditionGroups.push([`${ROSTER[who].name} Voices`, who]);
  }
  for (const [heading, charKey] of auditionGroups) {
    const r = groupTitle(dock, heading);
    const clips = VOICE_CLIPS.filter((c) => c.char === charKey);
    for (const c of clips) {
      const b = document.createElement('button');
      b.className = 'tab';
      b.textContent = c.slot;
      b.onclick = () => {
        unlockAudio();
        playVoiceFile(c.path, charKey);
        b.blur();
      };
      r.append(b);
    }
  }
}

let sliderEl: HTMLInputElement | null = null;
let frameSpan: HTMLElement | null = null;

function renderTransport() {
  const clip = choreo.fighters[who].clips[clipName];
  const maxF = Math.max(1, clip.frames);
  transport.innerHTML = '';

  const top = document.createElement('div');
  top.className = 'row';
  top.style.alignItems = 'center';
  addBtn(top, paused ? 'Play' : 'Pause', paused, () => (paused = !paused));
  addBtn(top, '-1f', false, () => {
    paused = true;
    frame = Math.max(0, Math.round(frame) - 1);
  });
  addBtn(top, '+1f', false, () => {
    paused = true;
    frame = Math.min(maxF, Math.round(frame) + 1);
  });
  addBtn(top, 'Restart', false, () => {
    frame = 0;
    paused = false;
  });
  addBtn(top, 'Loop', loop, () => (loop = !loop));
  for (const s of [1, 0.5, 0.25, 0.1]) {
    addBtn(top, `${s}×`, speed === s, () => (speed = s));
  }

  frameSpan = document.createElement('span');
  frameSpan.style.cssText = 'margin-left:auto;font:700 13px ui-monospace,monospace';
  frameSpan.textContent = `f ${Math.round(frame)} / ${maxF}`;
  top.append(frameSpan);

  const slider = document.createElement('input');
  slider.type = 'range';
  slider.min = '0';
  slider.max = String(maxF);
  slider.step = '1';
  slider.value = String(Math.round(frame));
  slider.style.width = '100%';
  slider.oninput = () => {
    paused = true;
    frame = Number(slider.value);
  };
  sliderEl = slider;

  // Beat timeline bar: startup / active / recovery
  const bar = document.createElement('div');
  bar.style.cssText = 'display:flex;height:8px;width:100%;border:1px solid var(--ink);overflow:hidden;border-radius:2px';
  if (clip.move) {
    const { startup, active, recovery } = clip.move;
    const sum = Math.max(1, startup + active + recovery);
    const seg = (w: number, color: string, label: string) => {
      const d = document.createElement('div');
      d.title = label;
      d.style.cssText = `width:${(w / sum) * 100}%;background:${color}`;
      return d;
    };
    bar.append(
      seg(startup, '#d98824', `Startup ${startup}f`),
      seg(active, '#c22a35', `Active ${active}f`),
      seg(recovery, '#2e8f8a', `Recovery ${recovery}f`),
    );
  } else {
    const d = document.createElement('div');
    d.style.cssText = 'width:100%;background:#54397c';
    bar.append(d);
  }

  // Clickable show keyframes
  const showRow = document.createElement('div');
  showRow.className = 'row';
  for (const sf of clip.show) {
    addBtn(showRow, `@f${sf}`, false, () => {
      paused = true;
      frame = Math.min(maxF, sf);
    });
  }

  transport.append(top, bar, slider, showRow);
}

function renderUI() {
  renderLeftPanel();
  renderRightPanel();
  renderTransport();
}

renderUI();

// ---------- Render Loop ----------
let last = performance.now();
const dummyId: () => CharId = () => (who === 'goldilocks' ? 'snowwhite' : 'goldilocks');

function updateScene(now: number) {
  requestAnimationFrame(updateScene);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  const clip = choreo.fighters[who].clips[clipName];
  const maxF = Math.max(1, clip.frames);
  if (!paused) {
    frame += dt * 60 * speed;
    if (frame > maxF) frame = loop ? frame % (maxF + 1) : maxF;
  }
  const f = THREE.MathUtils.clamp(Math.round(frame), 0, maxF);
  if (sliderEl && !paused) sliderEl.value = String(f);
  if (frameSpan) frameSpan.textContent = `f ${f} / ${maxF}`;
  const phaseEl = document.getElementById('phase-readout');
  if (phaseEl && clip.move) {
    phaseEl.textContent =
      f < clip.move.startup
        ? `Startup (Windup ${f}/${clip.move.startup})`
        : f <= clip.move.startup + clip.move.active
          ? `ACTIVE HITBOX (${f - clip.move.startup}/${clip.move.active})`
          : `Recovery (${f - clip.move.startup - clip.move.active}/${clip.move.recovery})`;
  }

  // Hide all fighters first
  for (const id of roster.ids) {
    unbakedFighters[id].view.root.visible = false;
    bakedFighters[id].root.visible = false;
  }

  const facingYaw = faceRight ? Math.PI * 0.42 : 0.28;
  const activeUnbaked = unbakedFighters[who];
  const activeBaked = bakedFighters[who];

  const poseUnbaked = (x: number) => {
    if (clip.source === 'keyed' && clip.poses?.length) {
      activeUnbaked.view.root.visible = true;
      activeUnbaked.view.root.position.set(x, 0, 0);
      activeUnbaked.view.root.rotation.set(0, facingYaw, 0);
      const p = clip.poses[Math.min(f, clip.poses.length - 1)];
      solvePose(activeUnbaked.meta, p, {
        hover: clip.hover,
        floor: clip.floor,
        frame: f,
        pillowMode: clip.pillow,
      });
      activeUnbaked.view.setFace(interpolateFace(clip, f));
    } else if (activeBaked.clips[clipName]) {
      activeBaked.root.visible = true;
      activeBaked.root.position.set(x, 0, 0);
      activeBaked.root.rotation.set(0, facingYaw, 0);
      activeBaked.pose(clipName, f);
      activeBaked.setFace(activeBaked.faceAt(clipName, f));
      activeBaked.physics(dt);
    }
  };

  const poseBaked = (x: number) => {
    if (!activeBaked.clips[clipName]) return;
    activeBaked.root.visible = true;
    activeBaked.root.position.set(x, 0, 0);
    activeBaked.root.rotation.set(0, facingYaw, 0);
    activeBaked.pose(clipName, f);
    activeBaked.setFace(activeBaked.faceAt(clipName, f));
    activeBaked.physics(dt);
  };

  leftTag.style.display = viewMode === 'baked' ? 'none' : 'inline-block';
  leftTag.textContent = clip.source === 'keyed' ? 'NEW · Restructured Unbaked' : 'Base Mocap (from GLB)';
  rightTag.style.display = viewMode === 'unbaked' ? 'none' : 'inline-block';

  const placeDummy = () => {
    if (!showDummy) return;
    const dum = bakedFighters[dummyId()];
    dum.root.visible = true;
    dum.root.position.set(0.85, 0, 0);
    dum.root.rotation.set(0, -facingYaw, 0);
    dum.pose('idle', Math.floor((now / 1000) * 60));
  };

  if (viewMode === 'unbaked') {
    poseUnbaked(showDummy ? -0.45 : 0);
    placeDummy();
  } else if (viewMode === 'split') {
    if (clip.source === 'keyed') {
      poseUnbaked(-0.72);
      poseBaked(0.52);
    } else {
      poseBaked(0);
    }
  } else {
    poseBaked(showDummy ? -0.45 : 0);
    placeDummy();
  }

  controls.update();
  renderer.render(studio, camera);
}

requestAnimationFrame(updateScene);
