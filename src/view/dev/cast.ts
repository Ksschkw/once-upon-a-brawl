// Cast animation viewer: the new characters on Mixamo's skeleton, every downloaded motion one click away.
// Files come from tools/pipeline/cast_build.sh: public/cast/<name>-mixamo.glb and .json (clip list).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadGltf } from '../fighter';
import { asset } from '../assets';

const WHO = ['wolf', 'pinocchio', 'santa', 'jack', 'duckling'] as const;
type Who = (typeof WHO)[number];
/** Each one's own idle, chosen by the user: the Wolf keeps his arms down, hunched and breathing. */
const IDLE: Partial<Record<Who, string>> = { wolf: 'idle~mutant-breathing-idle' };
interface ClipMeta { frames: number; loop: boolean; source?: string }

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const panel = el('panel'), scrub = el<HTMLInputElement>('scrub'), nameEl = el('name'), infoEl = el('info');
const loopBox = el<HTMLInputElement>('loop'), pauseBox = el<HTMLInputElement>('pause'), speedBar = el<HTMLInputElement>('speed'), gridBox = el<HTMLInputElement>('grid');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
const room = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.background = new THREE.Color(0x3a4256);
scene.add(new THREE.HemisphereLight(0xfff6ea, 0x3b2a44, 1.6));
const key = new THREE.DirectionalLight(0xfff1dc, 2.4);
key.position.set(2, 4, 3);
scene.add(key);
const floor = new THREE.GridHelper(8, 16, 0x8a93aa, 0x566077);
scene.add(floor);
const camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.05, 100);
camera.position.set(0, 1.5, 5.2);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1, 0);
controls.update();

let who: Who | null = null;
let model: THREE.Object3D | null = null;
let mixer: THREE.AnimationMixer | null = null;
let action: THREE.AnimationAction | null = null;
let clips = new Map<string, THREE.AnimationClip>();
let meta: Record<string, ClipMeta> = {};
let names: string[] = [];
let current = '';
const buttons = new Map<string, HTMLButtonElement>();
const cache = new Map<Who, { scene: THREE.Group; animations: THREE.AnimationClip[]; meta: Record<string, ClipMeta> }>();

async function load(name: Who) {
  const hit = cache.get(name);
  if (hit) return hit;
  const [{ scene: s, animations }, m] = await Promise.all([
    loadGltf(`cast/${name}-mixamo.glb`),
    fetch(asset(`cast/${name}-mixamo.json`)).then((r) => r.json() as Promise<Record<string, ClipMeta>>),
  ]);
  s.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.frustumCulled = false;
    const mat = mesh.material as THREE.MeshStandardMaterial;
    if (/glasses/i.test(mesh.name) || /glasses/i.test(mesh.parent?.name ?? '')) {
      // polished wire and glass: they need something to reflect, or metal reads as flat grey
      mat.envMap = room; mat.envMapIntensity = 1.6; mat.metalness = 0.85; mat.roughness = 0.12;
      return;
    }
    mat.roughness = 0.9; mat.metalness = 0;
  });
  const got = { scene: s, animations, meta: m };
  cache.set(name, got);
  return got;
}

function frame() {
  const box = new THREE.Box3().setFromObject(model!);
  const h = Math.max(1, box.max.y - box.min.y);
  controls.target.set(0, box.min.y + h * 0.5, 0);
  camera.position.set(h * 0.6, box.min.y + h * 0.7, h * 2.6);
  controls.update();
}

function play(clip: string) {
  if (!mixer) return;
  const c = clips.get(clip);
  if (!c) return;
  action?.stop();
  action = mixer.clipAction(c);
  action.reset().setLoop(loopBox.checked ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
  action.clampWhenFinished = true;
  action.play();
  current = clip;
  buttons.forEach((b, k) => b.classList.toggle('on', k === clip));
  buttons.get(clip)?.scrollIntoView({ block: 'nearest' });
  const frames = meta[clip]?.frames ?? Math.round(c.duration * 30);
  scrub.max = String(Math.max(1, frames - 1));
  nameEl.textContent = clip.replace('~', '  ·  ');
  location.hash = `${who}/${clip}`;
}

function build(name: Who, data: { scene: THREE.Group; animations: THREE.AnimationClip[]; meta: Record<string, ClipMeta> }) {
  if (model) scene.remove(model);
  who = name;
  model = data.scene;
  scene.add(model);
  mixer = new THREE.AnimationMixer(model);
  clips = new Map(data.animations.map((a) => [a.name, a]));
  meta = data.meta;
  names = [...clips.keys()];

  panel.innerHTML = '<h1>Cast animations</h1>';
  const tabs = document.createElement('div');
  tabs.className = 'row';
  for (const w of WHO) {
    const b = document.createElement('button');
    b.textContent = w;
    b.className = 'who' + (w === name ? ' on' : '');
    b.onclick = () => void pick(w);
    tabs.append(b);
  }
  panel.append(tabs);

  buttons.clear();
  // the short name of each move group first, then its variations
  const groups = new Map<string, string[]>();
  for (const n of names) {
    const g = n.split('~')[0];
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g)!.push(n);
  }
  for (const [g, list] of groups) {
    const h = document.createElement('h2');
    h.textContent = `${g}  (${list.filter((n) => n.includes('~')).length})`;
    panel.append(h);
    const row = document.createElement('div');
    row.className = 'row';
    for (const n of list) {
      if (!n.includes('~')) continue;                     // the plain alias repeats the first variation
      const b = document.createElement('button');
      b.textContent = n.split('~')[1];
      b.title = n;
      b.onclick = () => play(n);
      buttons.set(n, b);
      row.append(b);
    }
    panel.append(row);
  }
  frame();
}

async function pick(name: Who, clip?: string) {
  el('loading').style.display = 'grid';
  try {
    build(name, await load(name));
    const first = (IDLE[name] && clips.has(IDLE[name]!) ? IDLE[name] : undefined) ?? names.find((n) => n.includes('~') && n.startsWith('idle')) ?? names.find((n) => n.includes('~')) ?? names[0];
    play(clip && clips.has(clip) ? clip : first);
  } catch (e) {
    panel.innerHTML = `<h1>${name}</h1><p>No file yet: <code>public/cast/${name}-mixamo.glb</code>. Run <code>sh tools/pipeline/cast_build.sh ${name}</code>.</p><div class="row">${WHO.map((w) => `<button class="who" onclick="location.hash='${w}';location.reload()">${w}</button>`).join('')}</div>`;
    console.warn(e);
  }
  el('loading').style.display = 'none';
}

function step(by: number) {
  const list = [...buttons.keys()];
  if (!list.length) return;
  play(list[(list.indexOf(current) + by + list.length) % list.length]);
}

window.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowRight') step(1);
  else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') step(-1);
  else if (e.key === ' ') { pauseBox.checked = !pauseBox.checked; e.preventDefault(); }
});
loopBox.onchange = () => current && play(current);
gridBox.onchange = () => { floor.visible = gridBox.checked; };
scrub.oninput = () => {
  pauseBox.checked = true;
  if (action) action.time = Math.min(Number(scrub.value) / 30, action.getClip().duration);
};
window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
});

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = clock.getDelta();
  if (mixer && action) {
    action.paused = pauseBox.checked;
    mixer.timeScale = Number(speedBar.value);
    mixer.update(dt);
    const f = Math.round(action.time * 30);
    if (!pauseBox.checked) scrub.value = String(f);
    infoEl.textContent = `frame ${f} / ${scrub.max}  ·  ${(action.getClip().duration).toFixed(2)} s`;
  }
  controls.update();
  renderer.render(scene, camera);
});

const [h0, h1] = location.hash.slice(1).split('/');
await pick((WHO as readonly string[]).includes(h0) ? (h0 as Who) : 'wolf', h1 ? decodeURIComponent(h1) : undefined);
(window as unknown as Record<string, unknown>).castViewer = { pick, play, names: () => names, camera, controls, scene };
