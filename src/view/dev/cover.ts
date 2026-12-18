// Cover studio: renders 16:9 1080p non-AI cover compositions built from the real 3D fighters,
// new cast (Big Bad Wolf with glasses, Pinocchio, Roughneck Santa), helpers, and the 3D poisoned apple.
import './dev.css';
import * as THREE from 'three';
import { CharId } from '../../sim/moves';
import { loadRoster, Roster } from '../arena';
import { Fighter, FighterAsset, loadGltf, outlineUniforms } from '../fighter';
import { buildActor, HELPER_HEIGHT } from '../helpers';
import { illustrate } from '../illustrate';
import { AURA } from '../hud';

type CastId = 'wolf' | 'pinocchio' | 'santa';

const SCENE_IDS = [
  'viltrumite_1', 'viltrumite_2',
  'blazing_1', 'blazing_2',
  'kof02_1', 'kof02_2',
  'sf_1', 'sf_2',
] as const;
type CoverSceneId = (typeof SCENE_IDS)[number];

const params = new URLSearchParams(location.search);
document.body.innerHTML = '<div class="loading" id="loading">Staging the cover…</div>';

const roster: Roster = await loadRoster();
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setClearColor(0x000000, 0);
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.prepend(renderer.domElement);

async function loadCastAsset(name: CastId): Promise<FighterAsset> {
  const { scene, animations } = await loadGltf(`cast/${name}.glb`);
  return { scene, animations, clips: {}, name };
}

const castAssets: Record<CastId, FighterAsset> = {
  wolf: await loadCastAsset('wolf'),
  pinocchio: await loadCastAsset('pinocchio'),
  santa: await loadCastAsset('santa'),
};

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(28, 16 / 9, 0.05, 80);
const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.2);
const fillLight = new THREE.HemisphereLight(0xfff6ea, 0x3b2a44, 1.55);
const rimLight = new THREE.DirectionalLight(0xbfd6ff, 1.8);
keyLight.position.set(1.6, 2.6, 3.2);
rimLight.position.set(-2.4, 1.8, -2.0);
scene.add(fillLight, keyLight, rimLight);

const stageGroup = new THREE.Group();
scene.add(stageGroup);

// Optional solid backdrop drawn BEFORE the WebGL pass during grab() (lets KOF filter only the 3D hero, not the backdrop!)
let preBgDraw: ((g: CanvasRenderingContext2D, w: number, h: number) => void) | null = null;

// Overlay canvas for foreground graphic effects (KOF portrait strip, energy flare, sakura petals)
const overlayCanvas = document.createElement('canvas');
overlayCanvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2';
document.body.append(overlayCanvas);

const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
function aimBone(view: Fighter, boneName: string, childName: string, dir: [number, number, number]) {
  const b = view.bone(boneName), c = view.bone(childName);
  if (!b || !c) return;
  view.root.updateMatrixWorld(true);
  const bPos = b.getWorldPosition(_v1), cPos = c.getWorldPosition(_v2);
  const now = cPos.sub(bPos).normalize();
  const rootQuat = view.root.getWorldQuaternion(_q1);
  const want = new THREE.Vector3(...dir).normalize().applyQuaternion(rootQuat);
  const delta = _q2.setFromUnitVectors(now, want);
  const world = delta.multiply(b.getWorldQuaternion(new THREE.Quaternion()));
  b.quaternion.copy(b.parent!.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(world));
}

function applyAimPose(view: Fighter, aims: [string, string, [number, number, number]][], rot?: [string, [number, number, number]][]) {
  for (const [b, c, d] of aims) aimBone(view, b, c, d);
  for (const [b, [rx, ry, rz]] of rot ?? []) {
    const bone = view.bone(b);
    if (bone) bone.rotation.set(rx, ry, rz);
  }
}

function makeFighter(id: CharId, clip: string, frame: number, face: Record<string, number>, opts: { tint?: number; x?: number; y?: number; z?: number; yaw?: number; scale?: number; mirror?: boolean; paint?: string; aims?: [string, string, [number, number, number]][] } = {}) {
  const view = new Fighter(roster.assets[id], opts.tint ?? 0xffffff, { inked: true });
  view.pose(view.clips[clip] ? clip : 'idle', frame, 1, 0);
  view.setFace(face);
  const holder = new THREE.Group();
  holder.add(view.root);
  view.root.rotation.y = opts.yaw ?? 0;
  holder.position.set(opts.x ?? 0, opts.y ?? 0, opts.z ?? 0);
  const s = opts.scale ?? 1;
  holder.scale.set(opts.mirror ? -s : s, s, s);
  if (opts.aims) applyAimPose(view, opts.aims);
  if (opts.paint) view.paint(opts.paint);
  view.physics(1 / 60);
  stageGroup.add(holder);
  return { view, holder };
}

function makeCast(id: CastId, opts: { tint?: number; x?: number; y?: number; z?: number; yaw?: number; scale?: number; aims?: [string, string, [number, number, number]][]; rot?: [string, [number, number, number]][]; paint?: string } = {}) {
  const view = new Fighter(castAssets[id], opts.tint ?? 0xffffff, { inked: true });
  // ?black=wolf,santa: those ones as flat black silhouettes, for the locked places in the menus
  if ((params.get('black') ?? '').split(',').includes(id)) {
    const solid = new THREE.MeshBasicMaterial({ color: 0x0a070d });
    view.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = solid; });
  }
  const holder = new THREE.Group();
  holder.add(view.root);
  view.root.rotation.y = opts.yaw ?? 0;
  holder.position.set(opts.x ?? 0, opts.y ?? 0, opts.z ?? 0);
  const s = opts.scale ?? 1;
  holder.scale.set(s, s, s);
  if (opts.aims || opts.rot) applyAimPose(view, opts.aims ?? [], opts.rot);
  if (opts.paint) view.paint(opts.paint);
  stageGroup.add(holder);
  return { view, holder };
}

function makeHelper(kind: 'papa' | 'mama' | 'miner' | 'pixie' | 'rider' | 'horse' | 'apple', opts: { x?: number; y?: number; z?: number; yaw?: number; scale?: number; clip?: string; frame?: number; rotX?: number; rotZ?: number; aims?: [string, string, [number, number, number]][] } = {}) {
  const actor = buildActor(roster.helpers[kind], HELPER_HEIGHT[kind], kind);
  actor.holder.visible = true;
  if (opts.clip) actor.view.pose(opts.clip, opts.frame ?? 0);
  actor.view.root.rotation.y = opts.yaw ?? 0;
  actor.holder.position.set(opts.x ?? 0, opts.y ?? 0, opts.z ?? 0);
  actor.spin.rotation.set(opts.rotX ?? 0, 0, opts.rotZ ?? 0);
  const s = opts.scale ?? 1;
  actor.holder.scale.set(s, s, s);
  if (opts.aims) applyAimPose(actor.view, opts.aims);
  stageGroup.add(actor.holder);
  return actor;
}

function canvasBg(draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1920; c.height = 1080;
  draw(c.getContext('2d')!, 1920, 1080);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function clearOverlay() {
  overlayCanvas.width = window.innerWidth;
  overlayCanvas.height = window.innerHeight;
  overlayCanvas.getContext('2d')!.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
}

let portraitCache: Record<CharId, HTMLCanvasElement> | null = null;
function getPortraits() {
  if (portraitCache) return portraitCache;
  const ids: CharId[] = ['goldilocks', 'snowwhite', 'pan', 'redhood', 'star'];
  portraitCache = Object.fromEntries(ids.map((id) => [id, illustrate(renderer, roster.assets[id], {
    width: 240, height: 280, crop: 'face', style: 'poster', colour: AURA[id], face: { angry: 1 },
  })])) as Record<CharId, HTMLCanvasElement>;
  return portraitCache;
}

function buildViltrumite(variant: 1 | 2) {
  scene.background = canvasBg((g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, variant === 1 ? '#1e2c3a' : '#131d28');
    gr.addColorStop(0.55, variant === 1 ? '#344b60' : '#24374a');
    gr.addColorStop(1, '#0e141c');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(0,0,0,0.22)';
    for (let y = 0; y < h; y += 16) for (let x = (y % 32 === 0 ? 0 : 8); x < w; x += 16) {
      if (y < 240 || y > h - 180) { g.beginPath(); g.arc(x, y, 3.2, 0, 7); g.fill(); }
    }
  });
  fillLight.intensity = variant === 1 ? 1.2 : 1.05;
  keyLight.intensity = variant === 1 ? 2.1 : 2.5;
  keyLight.position.set(variant === 1 ? 0.6 : -1.1, 3.2, 2.5);
  rimLight.color.set(variant === 1 ? 0x8bb8e8 : 0x9dff4a);
  rimLight.intensity = 2.3;

  // Front & center: Snow White raising her right iron gauntlet holding the 3D Poisoned Apple Skull
  makeFighter('snowwhite', 'idle', 0, { smirk: 0.5, browsangry: 0.9 }, {
    x: 0, y: 0, z: 0.65, yaw: 0.08, scale: 1.04,
    aims: [
      ['RightArm', 'RightForeArm', [-0.25, -0.45, 0.75]],
      ['RightForeArm', 'RightHand', [0.05, 0.55, 0.75]],
    ],
  });
  makeHelper('apple', { x: -0.17, y: 1.36, z: 1.06, yaw: -0.25, scale: variant === 1 ? 0.85 : 0.95 });

  // Tightly packed fierce crowd glaring behind Snow White
  makeCast('wolf', {
    x: -0.68, y: 0.02, z: -0.18, yaw: 0.14, scale: 1.04,
    aims: [['LeftArm', 'LeftForeArm', [0.25, -0.85, 0.25]], ['RightArm', 'RightForeArm', [-0.25, -0.85, 0.25]]],
  });
  makeCast('santa', {
    x: 0.70, y: 0.08, z: -0.20, yaw: -0.14, scale: 1.02,
    aims: [['LeftArm', 'LeftForeArm', [0.22, -0.85, 0.25]], ['RightArm', 'RightForeArm', [-0.22, -0.85, 0.25]]],
  });
  makeCast('pinocchio', {
    x: 0.02, y: 0.28, z: -0.55, yaw: 0.02, scale: 1.06,
    aims: [['LeftArm', 'LeftForeArm', [0.2, -0.85, 0.2]], ['RightArm', 'RightForeArm', [-0.2, -0.85, 0.2]]],
  });
  makeFighter('redhood', 'idle~angry', 18, { angry: 1, browsangry: 1 }, { x: -1.16, y: 0.10, z: -0.1, yaw: 0.2, scale: 1.02 });
  makeFighter('goldilocks', 'idle~bored', 10, { angry: 0.8, browsangry: 1 }, { x: 1.18, y: 0.10, z: -0.1, yaw: -0.18, scale: 1.02 });
  makeFighter('pan', 'taunt~being-cocky', 55, { browsangry: 0.9, frown: 0.7 }, { x: -0.96, y: 0.36, z: -0.68, yaw: 0.12, scale: 1.02 });
  makeFighter('star', 'idle', 10, { blink: 1, smirk: 0.5 }, { x: 0.98, y: 0.36, z: -0.68, yaw: -0.12, scale: 1.02 });
  makeHelper('miner', { x: -1.52, y: 0.28, z: -0.45, yaw: 0.22, scale: 1.12 });
  makeHelper('papa', { x: 1.54, y: 0.10, z: -0.78, yaw: -0.22, scale: 0.94 });

  if (variant === 1) {
    camera.fov = 25;
    camera.position.set(0, 1.48, 3.65);
    camera.lookAt(0, 1.38, 0);
  } else {
    camera.fov = 27;
    camera.position.set(-0.22, 1.24, 3.95);
    camera.lookAt(0.02, 1.44, 0.05);
  }
  camera.updateProjectionMatrix();

  const ctx = overlayCanvas.getContext('2d')!;
  const w = overlayCanvas.width, h = overlayCanvas.height;
  if (variant === 2) {
    const gr = ctx.createRadialGradient(w * 0.45, h * 0.62, 30, w * 0.45, h * 0.62, h * 0.5);
    gr.addColorStop(0, 'rgba(157, 255, 74, 0.22)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, w, h);
  }
}

function buildBlazing(variant: 1 | 2) {
  scene.background = canvasBg((g, w, h) => {
    const gr = g.createRadialGradient(w * 0.5, h * 0.5, 40, w * 0.5, h * 0.5, w * 0.68);
    gr.addColorStop(0, variant === 1 ? '#5b1e68' : '#7a192a');
    gr.addColorStop(0.45, variant === 1 ? '#1e1035' : '#260b24');
    gr.addColorStop(1, '#07050c');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    g.save();
    g.translate(w * 0.5, h * 0.48);
    for (let i = 0; i < 36; i++) {
      g.rotate((Math.PI * 2) / 36);
      g.fillStyle = i % 2 ? 'rgba(255,210,100,0.13)' : 'rgba(110,220,255,0.10)';
      g.beginPath(); g.moveTo(0, 0); g.lineTo(-18, -h); g.lineTo(18, -h); g.closePath(); g.fill();
    }
    g.restore();
    g.fillStyle = 'rgba(245,235,215,0.88)';
    g.beginPath(); g.arc(w * 0.80, h * 0.17, 62, 0, 7); g.fill();
  });
  fillLight.intensity = 1.4;
  keyLight.intensity = 2.4;
  rimLight.color.set(variant === 1 ? 0xff4b6e : 0x57e2ff);
  rimLight.intensity = 2.6;

  // Apex: giant Big Bad Wolf (with glasses!) towering clearly in upper-center
  makeCast('wolf', {
    x: 0.0, y: 0.52, z: -1.75, yaw: 0.08, scale: 1.38,
    aims: [['LeftArm', 'LeftForeArm', [0.5, -0.5, 0.4]], ['RightArm', 'RightForeArm', [-0.5, -0.5, 0.4]]],
  });
  // Mid-tier left & right pyramid (arms in guard/brawl punches without stretching Santa's tank!)
  makeCast('pinocchio', {
    x: -1.42, y: 0.34, z: -0.75, yaw: 0.42, scale: 1.02,
    aims: [['RightArm', 'RightForeArm', [-0.35, -0.2, 0.85]], ['LeftArm', 'LeftForeArm', [0.35, -0.5, 0.45]]],
  });
  makeCast('santa', {
    x: 1.42, y: 0.30, z: -0.75, yaw: -0.42, scale: 1.02,
    aims: [
      ['LeftArm', 'LeftForeArm', [0.35, -0.4, 0.5]], ['LeftForeArm', 'LeftHand', [-0.15, 0.6, 0.75]],
      ['RightArm', 'RightForeArm', [-0.35, -0.4, 0.5]], ['RightForeArm', 'RightHand', [0.15, 0.6, 0.75]],
    ],
  });
  makeFighter('snowwhite', '236S', 12, { smirk: 1, browsangry: 1 }, { x: 0.82, y: 0.42, z: -0.35, yaw: -0.45, scale: 1.0 });
  makeHelper('apple', { x: 0.56, y: 1.44, z: 0.15, yaw: -0.3, scale: 0.82 });
  makeFighter('goldilocks', '5H', 8, { smile: 1, angry: 0.5 }, { x: -0.84, y: 0.18, z: -0.15, yaw: 0.52, scale: 1.0 });
  makeFighter('pan', 'jH', 10, { smile: 1 }, { x: -0.92, y: 1.25, z: -0.4, yaw: 0.48, scale: 0.9 });
  makeFighter('star', 'superIntro', 48, { blink: 1, smile: 1 }, { x: 1.08, y: 0.02, z: 0.25, yaw: -0.42, scale: 0.96 });
  makeHelper('papa', {
    x: -1.78, y: 0.02, z: -0.35, yaw: 0.45, scale: 0.92,
    aims: [
      ['mixamorigLeftArm', 'mixamorigLeftForeArm', [0.35, -0.45, 0.45]],
      ['mixamorigLeftForeArm', 'mixamorigLeftHand', [-0.1, 0.4, 0.8]],
      ['mixamorigRightArm', 'mixamorigRightForeArm', [-0.35, -0.35, 0.55]],
      ['mixamorigRightForeArm', 'mixamorigRightHand', [0.1, 0.4, 0.8]],
    ],
  });

  // Centerpiece foreground hero: Red Riding Hood lunging into punch (face & Wolf cleanly separated!)
  makeFighter('redhood', '236S', 11, { angry: 1, open: 1 }, { x: 0.04, y: -0.25, z: 0.95, yaw: -0.32, scale: 1.08 });

  camera.fov = variant === 1 ? 32 : 35;
  if (variant === 1) {
    camera.position.set(0, 1.56, 4.9);
    camera.lookAt(0, 1.42, -0.2);
  } else {
    camera.position.set(-0.38, 1.38, 4.6);
    camera.lookAt(0, 1.45, -0.2);
    camera.rotateZ(-0.045);
  }
  camera.updateProjectionMatrix();

  const ctx = overlayCanvas.getContext('2d')!;
  const w = overlayCanvas.width, h = overlayCanvas.height;
  const cx = w * 0.5, cy = h * 0.52;
  const flare = ctx.createRadialGradient(cx, cy, 4, cx, cy, 240);
  flare.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  flare.addColorStop(0.25, 'rgba(110, 235, 255, 0.5)');
  flare.addColorStop(1, 'rgba(110, 235, 255, 0)');
  ctx.fillStyle = flare;
  ctx.beginPath(); ctx.arc(cx, cy, 240, 0, 7); ctx.fill();
}

function buildKof02(variant: 1 | 2) {
  const bgHex = variant === 1 ? '#ef0048' : '#e60064';
  scene.background = null;
  preBgDraw = (g, w, h) => {
    g.fillStyle = bgHex;
    g.fillRect(0, 0, w, h);
  };
  fillLight.intensity = 1.6;
  keyLight.intensity = 2.6;
  keyLight.position.set(1.2, 2.2, 3.0);
  rimLight.color.set(0xffffff);
  rimLight.intensity = 2.4;

  const heroColor = 0xe2e2e2;
  if (variant === 1) {
    makeFighter('redhood', '236S', 11, { angry: 1, open: 1 }, { tint: heroColor, x: 0.25, y: -0.18, z: 0.35, yaw: -0.68, scale: 1.18 });
    camera.fov = 27;
    camera.position.set(-0.18, 1.38, 3.35);
    camera.lookAt(0.12, 1.28, 0.15);
  } else {
    makeFighter('snowwhite', '5H', 12, { smirk: 1, angry: 1 }, { tint: heroColor, x: 0.2, y: -0.16, z: 0.45, yaw: -0.58, scale: 1.18 });
    makeHelper('apple', { x: -0.45, y: 1.38, z: 0.95, yaw: 0.25, scale: 1.02 });
    camera.fov = 26;
    camera.position.set(-0.22, 1.35, 3.2);
    camera.lookAt(0.05, 1.28, 0.2);
  }
  camera.updateProjectionMatrix();
  renderer.domElement.style.filter = 'grayscale(1) contrast(1.45) brightness(0.98)';

  const ctx = overlayCanvas.getContext('2d')!;
  const w = overlayCanvas.width, h = overlayCanvas.height;
  ctx.save();
  ctx.translate(w * 0.52, h * 0.78);
  ctx.rotate(-0.14);
  ctx.fillStyle = '#0c080b';
  ctx.fillRect(-520, -76, 980, 152);
  const portraits = getPortraits();
  const order: CharId[] = ['goldilocks', 'snowwhite', 'pan', 'redhood', 'star'];
  order.forEach((id, i) => {
    const px = -470 + i * 165;
    ctx.drawImage(portraits[id], px, -62, 138, 124);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.strokeRect(px, -62, 138, 124);
  });
  ctx.restore();
}

function buildStreetFighter(variant: 1 | 2) {
  scene.background = canvasBg((g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, variant === 1 ? '#dff1ff' : '#ffe9db');
    gr.addColorStop(0.55, '#ffffff');
    gr.addColorStop(1, variant === 1 ? '#ffe6cf' : '#cdeaff');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(70,175,235,0.16)';
    g.beginPath(); g.ellipse(w * 0.55, h * 0.45, 580, 320, -0.35, 0, 7); g.fill();
  });
  fillLight.intensity = 1.9;
  keyLight.intensity = 2.0;
  rimLight.color.set(0xffe0b2);
  rimLight.intensity = 1.8;

  makeCast('wolf', {
    x: -0.92, y: 0.42, z: -1.15, yaw: 0.38, scale: 1.08,
    aims: [['LeftArm', 'LeftForeArm', [0.5, -0.3, 0.6]], ['RightArm', 'RightForeArm', [-0.4, -0.4, 0.6]]],
  });
  makeFighter('pan', 'jH', 12, { smile: 1, angry: 0.5 }, { x: 0.32, y: 1.05, z: -0.35, yaw: -0.45, scale: 1.0 });
  makeCast('santa', {
    x: -1.32, y: 0.0, z: -0.3, yaw: 0.52, scale: 0.98,
    aims: [
      ['LeftArm', 'LeftForeArm', [0.35, -0.4, 0.5]], ['LeftForeArm', 'LeftHand', [-0.1, 0.5, 0.8]],
      ['RightArm', 'RightForeArm', [-0.35, -0.4, 0.5]], ['RightForeArm', 'RightHand', [0.1, 0.5, 0.8]],
    ],
  });
  makeCast('pinocchio', {
    x: 1.30, y: 0.08, z: -0.4, yaw: -0.52, scale: 1.0,
    aims: [['RightArm', 'RightForeArm', [-0.45, -0.1, 0.85]], ['LeftArm', 'LeftForeArm', [0.35, -0.5, 0.45]]],
  });
  makeFighter('snowwhite', '236S', 14, { angry: 1 }, { x: -0.68, y: -0.05, z: 0.25, yaw: 0.52, scale: 1.02 });
  makeFighter('star', 'superIntro', 46, { blink: 1, smile: 1 }, { x: 0.85, y: 0.16, z: -0.05, yaw: -0.52, scale: 0.98 });
  makeFighter(variant === 1 ? 'goldilocks' : 'redhood', variant === 1 ? '5H' : '236S', 12, { angry: 1, open: 1 }, { x: 0.14, y: -0.18, z: 0.92, yaw: -0.38, scale: 1.12 });
  makeHelper('apple', { x: -0.25, y: 1.38, z: 0.65, yaw: 0.4, scale: 0.72 });

  if (variant === 1) {
    camera.fov = 33;
    camera.position.set(0.12, 1.44, 4.75);
    camera.lookAt(0, 1.38, -0.15);
  } else {
    camera.fov = 34;
    camera.position.set(-0.35, 1.15, 4.35);
    camera.lookAt(0.02, 1.44, -0.15);
    camera.rotateZ(0.07);
  }
  camera.updateProjectionMatrix();

  const ctx = overlayCanvas.getContext('2d')!;
  const w = overlayCanvas.width, h = overlayCanvas.height;
  for (let i = 0; i < 28; i++) {
    const px = ((i * 293) % w), py = ((i * 179) % h), ang = (i * 0.7) % Math.PI;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(ang);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,175,195,0.85)' : 'rgba(255,215,225,0.75)';
    ctx.strokeStyle = 'rgba(40,15,20,0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, 16, 7, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
}

function show(id: CoverSceneId) {
  stageGroup.clear();
  clearOverlay();
  preBgDraw = null;
  renderer.domElement.style.filter = '';
  camera.rotation.set(0, 0, 0);
  if (id === 'viltrumite_1') buildViltrumite(1);
  else if (id === 'viltrumite_2') buildViltrumite(2);
  else if (id === 'blazing_1') buildBlazing(1);
  else if (id === 'blazing_2') buildBlazing(2);
  else if (id === 'kof02_1') buildKof02(1);
  else if (id === 'kof02_2') buildKof02(2);
  else if (id === 'sf_1') buildStreetFighter(1);
  else if (id === 'sf_2') buildStreetFighter(2);

  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  outlineUniforms.uAspect.value = camera.aspect;
  renderer.render(scene, camera);
}

function grab(): string {
  const w = renderer.domElement.width, h = renderer.domElement.height;
  const out = document.createElement('canvas');
  out.width = w; out.height = h;
  const g = out.getContext('2d')!;
  if (preBgDraw) preBgDraw(g, w, h);
  g.filter = renderer.domElement.style.filter || 'none';
  g.drawImage(renderer.domElement, 0, 0, w, h);
  g.filter = 'none';
  g.drawImage(overlayCanvas, 0, 0, w, h);
  return out.toDataURL('image/png');
}


// Pose lab: one fighter, one clip, one frame on grey, so the best poses can be chosen for a cover by eye.
function clipsOf() {
  const out: Record<string, [string, number][]> = {};
  for (const id of ['goldilocks', 'snowwhite', 'pan', 'redhood', 'star'] as CharId[]) {
    out[id] = Object.entries(roster.assets[id].clips).map(([k, v]) => [k, v.frames]);
  }
  return out;
}

function lab(id: CharId, clip: string, frame: number, yaw = 0.45, fov = 32) {
  stageGroup.clear();
  clearOverlay();
  preBgDraw = null;
  renderer.domElement.style.filter = '';
  camera.rotation.set(0, 0, 0);
  scene.background = new THREE.Color(0x8a8f99);
  fillLight.intensity = 1.5; keyLight.intensity = 2.2; rimLight.intensity = 1.6;
  makeFighter(id, clip, frame, { angry: 1, open: 1 }, { yaw });
  camera.fov = fov;
  camera.position.set(0, 1.15, 5.4);
  camera.lookAt(0, 1.0, 0);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  outlineUniforms.uAspect.value = camera.aspect;
  renderer.render(scene, camera);
}

const initial = (params.get('scene') as CoverSceneId) || 'viltrumite_1';
show(SCENE_IDS.includes(initial) ? initial : 'viltrumite_1');
document.getElementById('loading')!.remove();

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  show((params.get('scene') as CoverSceneId) || 'viltrumite_1');
});

(window as unknown as Record<string, unknown>).cover = { show, grab, ids: SCENE_IDS, lab, clipsOf };
