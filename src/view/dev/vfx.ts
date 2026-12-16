// VFX lab: preview hit sparks, blocks, bursts, and every ripped Unity WebP sprite on a live 3D stage.
import './dev.css';
import * as THREE from 'three';
import { page } from '../assets';
import { Effects, sound } from '../effects';
import { fonts } from '../overlay';
import { lookPicker } from '../looks';
import { ROSTER } from '../../sim/moves';

const VFX_SPRITES = [
  'impact_v4', 'impact_v5', 'impact_v6', 'impact_01', 'impact_05',
  'slash_1', 'slash_3', 'slash_5',
  'ring_impact', 'ring_fp',
  'flare',
  'smoke_impact', 'smoke_ground',
] as const;

await fonts();

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.domElement.style.cssText = 'position:fixed;inset:0';
document.body.append(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#1d1424');
const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 40);
camera.position.set(0, 1.35, 5.2);
camera.lookAt(0, 1.15, 0);

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(14, 6),
  new THREE.MeshBasicMaterial({ color: '#2b1e34' }),
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

const grid = new THREE.GridHelper(12, 12, 0x5c3d6e, 0x382644);
scene.add(grid);

const effects = new Effects(scene);

let dir = 1;
let slowMo = false;

function spawnSolo(name: string) {
  effects.playNamed(name, 0, 1.25, 1.35);
}

const panel = document.createElement('aside');
panel.className = 'sheet side-panel';
panel.style.width = '290px';
panel.innerHTML = `
  <h1>VFX Lab</h1>
  <p style="font-size:13px;margin:4px 0 10px;opacity:.8">Click any effect or click the stage to trigger a hit.</p>
  <div id="looks"></div>
  <h2>Striker</h2>
  <div class="row" id="strikers"></div>
  <h2>Combat Presets</h2>
  <div class="row" id="presets"></div>
  <h2>Options</h2>
  <div class="row" id="opts"></div>
  <h2>Individual WebP Sprites (${VFX_SPRITES.length})</h2>
  <div class="row" id="sprites"></div>
`;
document.body.append(panel);

const back = document.createElement('a');
back.className = 'tab home';
back.href = page('dev/');
back.textContent = 'Back to desk';
document.body.append(back);

let striker = 'goldilocks';
const looksHost = panel.querySelector('#looks')!;
looksHost.append(lookPicker('hits'), lookPicker('splash'));
const strikersHost = panel.querySelector('#strikers')!;
const drawStrikers = () => strikersHost.replaceChildren(...Object.keys(ROSTER).map((id) => {
  const b = document.createElement('button');
  b.className = 'tab' + (id === striker ? ' on' : '');
  b.textContent = ROSTER[id as keyof typeof ROSTER].name;
  b.onclick = () => { striker = id; drawStrikers(); };
  return b;
}));
drawStrikers();

const PRESETS: [string, () => void][] = [
  ['Jab', () => { effects.hit('light', 0, 1.25, dir, striker); sound('hit'); }],
  ['Heavy', () => { effects.hit('heavy', 0, 1.25, dir, striker); sound('heavy'); }],
  ['Super / counter', () => { effects.hit('super', 0, 1.25, dir, striker); sound('big'); }],
  ['K.O.', () => { effects.hit('ko', 0, 1.25, dir, striker); effects.word('K.O.!', 0, 1.95, '#ff4d3a'); sound('big'); }],
  ['Light Hit', () => { effects.spark('hit', 0, 1.25, false, dir); sound('hit'); }],
  ['Heavy Hit', () => { effects.spark('hit', 0, 1.25, true, dir); sound('heavy'); }],
  ['Sweet Spot', () => { effects.spark('sweet', 0, 1.25, true, dir); sound('big'); }],
  ['Block / Guard', () => { effects.block(0.2 * dir, 1.25, false, dir); sound('block'); }],
  ['Heavy Block', () => { effects.block(0.2 * dir, 1.25, true, dir); sound('block'); }],
  ['Armor Burst', () => { effects.spark('hit', 0, 1.25, false, dir); effects.burst(0, 1.25, 0xff9a2a, 1.0); sound('heavy'); }],
  ['Counter Burst', () => { effects.burst(0, 1.25, 0x8ff0ff, 1.4); effects.word('MIRRORED!', 0, 1.85, '#8ff0ff'); sound('super'); }],
  ['K.O. Burst', () => { effects.spark('hit', 0, 1.25, true, dir); effects.burst(0, 1.25, 0xffffff, 2.2); effects.word('K.O.!', 0, 1.95, '#ff4d3a'); sound('big'); }],
];

const presetsHost = panel.querySelector('#presets')!;
for (const [label, fn] of PRESETS) {
  const b = document.createElement('button');
  b.className = 'tab';
  b.textContent = label;
  b.addEventListener('click', fn);
  presetsHost.append(b);
}

const optsHost = panel.querySelector('#opts')!;
const flipBtn = document.createElement('button');
flipBtn.className = 'tab';
flipBtn.textContent = 'Dir: Right →';
flipBtn.addEventListener('click', () => {
  dir = -dir;
  flipBtn.textContent = dir > 0 ? 'Dir: Right →' : 'Dir: ← Left';
});
const slowBtn = document.createElement('button');
slowBtn.className = 'tab';
slowBtn.textContent = 'Slow-Mo: Off';
slowBtn.addEventListener('click', () => {
  slowMo = !slowMo;
  slowBtn.classList.toggle('on', slowMo);
  slowBtn.textContent = slowMo ? 'Slow-Mo: On (0.3x)' : 'Slow-Mo: Off';
});
optsHost.append(flipBtn, slowBtn);

const spritesHost = panel.querySelector('#sprites')!;
for (const name of VFX_SPRITES) {
  const b = document.createElement('button');
  b.className = 'tab';
  b.textContent = name;
  b.addEventListener('click', () => spawnSolo(name));
  spritesHost.append(b);
}

renderer.domElement.addEventListener('pointerdown', (e) => {
  const nx = (e.clientX / innerWidth) * 2 - 1;
  const ny = -(e.clientY / innerHeight) * 2 + 1;
  effects.hit(e.button === 2 || e.shiftKey ? 'heavy' : 'light', nx * 1.9, 1.25 + ny * 1.1, dir, striker);
  sound(e.shiftKey ? 'heavy' : 'hit');
});
renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

let owed = 0;
let last = performance.now();
(window as unknown as Record<string, unknown>).lab = { effects, set: (id: string) => (striker = id), dir: (d: number) => (dir = d), freeze: (on: boolean) => (frozen = on) };
let frozen = false;
renderer.setAnimationLoop((now) => {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  owed += frozen ? 0 : dt * 60 * (slowMo ? 0.3 : 1);
  while (owed >= 1) {
    owed -= 1;
    effects.update();
  }
  camera.position.x = (Math.random() - 0.5) * effects.shake;
  camera.position.y = 1.35 + (Math.random() - 0.5) * effects.shake;
  renderer.render(scene, camera);
});
