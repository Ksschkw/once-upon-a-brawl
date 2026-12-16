// Animation room: play every clip and expression, step through frames, look from any angle.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { ROSTER } from '../sim/moves';
import { asset as file } from './assets';
import { Face, Fighter, loadFighterAsset, outlineUniforms } from './fighter';
import { blobShadow, buildStage } from './stage';

const GROUPS: [string, [string, string][]][] = [
  ['Moving', [['idle', 'Idle'], ['walkF', 'Walk'], ['walkB', 'Walk back'], ['run', 'Run'], ['backdash', 'Backdash'],
    ['crouch', 'Crouch'], ['prejump', 'Jump start'], ['jump', 'In the air'], ['land', 'Land']]],
  ['Light and heavy', [['5L', 'Jab (L)'], ['2L', 'Low poke (↓L)'], ['5H', 'Spoon swing (H)'], ['2H', 'Launcher (↓H)'],
    ['jL', 'Air boot (air L)'], ['jH', 'Air slam (air H)'], ['throw', 'Throw (L+H)']]],
  ['Special moves', [['5S', 'Spoon poke (S)'], ['6S', 'Porridge lunge (→S)'], ['4S', 'Too cold (←S)'], ['2S', 'Spoon flip (↓S)'],
    ['236S', 'Just right swing'], ['super', 'Porridge storm']]],
  ['Getting hit', [['block', 'Block'], ['crouchBlock', 'Low block'], ['hit', 'Hit'], ['hitHeavy', 'Big hit'],
    ['airHit', 'Juggled'], ['down', 'Knockdown'], ['getup', 'Get up'], ['ko', 'KO']]],
  ['Performances', [['intro', 'Entrance'], ['superIntro', 'Super performance'], ['fall', 'Falling'], ['taunt', 'Taunt'], ['win', 'Victory']]],
];
const ALL = GROUPS.flatMap(([, list]) => list);
// Snow White fills the same slots with her own moves (see docs/design/03-roster.md).
const SNOW: Record<string, string> = {
  '5L': 'Gauntlet jab (L)', '5H': 'Gauntlet punch (H)', jL: 'Air kick (air L)', jH: 'Air slam (air H)',
  '5S': 'Neutral (S)', '6S': 'Gauntlet Charge (→S)', '4S': 'Mirror Guard (←S)', '2S': 'Sky Clap (↓S)',
  '236S': 'Iron Palm', super: 'Poisoned Apple', win: 'Win pose',
};

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
buildStage(scene);
const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 60);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI * 0.55;
controls.minDistance = 0.35;
controls.maxDistance = 12;

const shadow = blobShadow();
scene.add(shadow);

const state = { clip: 'idle', frame: 0, speed: 1, playing: true, tour: false, face: 'auto', follow: 'none', outline: true, toon: true };
const panel = document.getElementById('panel')!;
const scrub = document.getElementById('scrub') as HTMLInputElement;
const buttons = new Map<string, HTMLButtonElement>();

function group(title: string) {
  const h = document.createElement('h2');
  h.textContent = title;
  const row = document.createElement('div');
  row.className = 'row';
  panel.append(h, row);
  return row;
}
function button(row: HTMLElement, key: string, label: string, action: () => void) {
  const b = document.createElement('button');
  b.textContent = label;
  b.onclick = () => { action(); mark(); };
  buttons.set(key, b);
  row.append(b);
}
function mark() {
  for (const [key, b] of buttons) {
    const [kind, value] = key.split(':');
    const on =
      kind === 'clip' ? value === state.clip :
      kind === 'speed' ? Number(value) === state.speed :
      kind === 'face' ? value === state.face :
      kind === 'who' ? value === who :
      kind === 'view' ? value === state.follow :
      value === 'play' ? state.playing : value === 'tour' ? state.tour : value === 'outline' ? state.outline : value === 'compare' ? comparing : state.toon;
    b.classList.toggle('on', on);
  }
}

function select(clip: string) {
  state.clip = clip;
  state.frame = 0;
  clock = 0;
  state.playing = true;
}

function view(name: string, fighter?: Fighter) {
  state.follow = name === 'face' || name === 'hand' ? name : 'none';
  const set = (p: [number, number, number], t: [number, number, number]) => {
    camera.position.set(...p);
    controls.target.set(...t);
  };
  if (name === 'game') set([0, 1.1, 5.2], [0, 0.82, 0]);
  if (name === 'front') set([4.2, 1.25, 1.4], [0, 0.95, 0]);
  if (name === 'back') set([-3.6, 1.4, -2.6], [0, 0.95, 0]);
  if (name === 'face' || name === 'hand') {
    const bone = fighter?.bone(name === 'face' ? 'Head' : 'RightHand');
    const p = bone ? bone.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(0, 1.4, 0);
    if (name === 'face') p.y += 0.07;
    controls.target.copy(p);
    camera.position.copy(p).add(new THREE.Vector3(name === 'face' ? 0.75 : 0.35, 0.03, name === 'face' ? 0.55 : 0.65));
  }
}

const asked = new URLSearchParams(location.search).get('char');
const who = asked === 'snowwhite' || asked === 'pan' || asked === 'redhood' || asked === 'star' ? asked : 'goldilocks';
const NAMES = { goldilocks: 'Goldilocks', snowwhite: 'Snow White', pan: 'Peter Pan', redhood: 'Red Riding Hood', star: 'Sleeping Beauty' };
const asset = await loadFighterAsset(who === 'goldilocks' ? who : `${who}-mixamo`);
const fighter = new Fighter(asset);
fighter.root.rotation.y = THREE.MathUtils.degToRad(72);      // facing right, turned a little to the camera
scene.add(fighter.root);

// A second build of the same fighter rigged by Mixamo, for side-by-side comparison. Shown only if it exists.
const rival = who !== 'goldilocks' ? null : await fetch(file('fighters/goldilocks-mixamo.json'))
  .then((r) => (r.headers.get('content-type')?.includes('json') ? loadFighterAsset('goldilocks-mixamo') : null))
  .catch(() => null);
const other = rival ? new Fighter(rival) : null;
const otherShadow = blobShadow();
const tags = ['My rig', 'Mixamo rig'].map((text) => {
  const tag = document.createElement('div');
  tag.textContent = text;
  tag.style.cssText = 'position:fixed;transform:translate(-50%,0);padding:4px 10px;border-radius:6px;background:#171c29ee;color:#f0b847;font-weight:600;pointer-events:none';
  tag.hidden = true;
  document.body.append(tag);
  return tag;
});
if (other) {
  other.root.rotation.y = fighter.root.rotation.y;
  scene.add(other.root, otherShadow);
}
let comparing = false;
function compare(on: boolean) {
  comparing = on && !!other;
  fighter.root.position.x = comparing ? -0.8 : 0;
  if (other) {
    other.root.position.x = 0.8;
    other.root.visible = otherShadow.visible = comparing;
  }
  tags.forEach((t) => (t.hidden = !comparing));
}
compare(false);
document.getElementById('loading')!.remove();

const whoRow = group('Fighter');
for (const [key, label] of Object.entries(NAMES)) {
  button(whoRow, `who:${key}`, label, () => { location.search = `?char=${key}`; });
}
document.querySelector('aside h1, aside h3, aside strong')?.replaceChildren(NAMES[who]);
const playRow = group('Playback');
button(playRow, 't:play', 'Play / pause', () => (state.playing = !state.playing));
button(playRow, 't:tour', 'Play all', () => { state.tour = !state.tour; if (state.tour) select(ALL[0][0]); });
for (const s of [1, 0.5, 0.2]) button(playRow, `speed:${s}`, `${s}×`, () => (state.speed = s));

const viewRow = group('Camera (drag to orbit)');
for (const [key, label] of [['game', 'Game'], ['front', 'Front'], ['back', 'Behind'], ['face', 'Face'], ['hand', 'Hand']]) {
  button(viewRow, `view:${key}`, label, () => view(key, fighter));
}

const faceRow = group('Face');
for (const name of ['auto', 'open', ...fighter.faceNames().filter((n) => n !== 'browsangry')]) {
  button(faceRow, `face:${name}`, name, () => (state.face = name));
}

const restyle = () => [fighter, other].forEach((f) => f?.setStyle(state.outline, state.toon));
const lookRow = group('Look');
button(lookRow, 't:outline', 'Ink outline', () => { state.outline = !state.outline; restyle(); });
button(lookRow, 't:toon', 'Toon shading', () => { state.toon = !state.toon; restyle(); });

if (other) button(group('Compare rigs'), 't:compare', 'Mine vs Mixamo', () => compare(!comparing));

// Mixamo offers several motions per slot. Extra takes are clips named "slot~motion"; picks are remembered here.
const mixed = other ?? (who === 'goldilocks' ? null : fighter);
const picksKey = `mixamo-picks-${who}`;
const picks: Record<string, string> = JSON.parse(localStorage.getItem(picksKey) ?? '{}');
let clock = 0;                                              // unwrapped time, for takes that loop at another length
const takeFor = (slot: string) => (mixed?.clips[picks[slot]] ? picks[slot] : slot);
const takeName = (clip: string) => mixed!.clips[clip].source?.split('__')[1] ?? clip;
const bar = document.createElement('div');
bar.style.cssText = 'position:fixed;top:10px;left:260px;right:12px;display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:center';
if (mixed) document.body.append(bar);
let shownTakes = '';
function takes() {
  const key = `${state.clip}|${takeFor(state.clip)}`;
  if (!mixed || key === shownTakes) return;
  shownTakes = key;
  const slot = state.clip;
  const make = (label: string, on: boolean, action: () => void) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.classList.toggle('on', on);
    b.onclick = action;
    return b;
  };
  const title = document.createElement('b');
  title.textContent = 'Mixamo takes:';
  const options = Object.keys(mixed.clips).filter((c) => c === slot || c.startsWith(`${slot}~`));
  bar.replaceChildren(title, ...options.map((c) => make(takeName(c), c === takeFor(slot), () => {
    picks[slot] = c;
    localStorage.setItem(picksKey, JSON.stringify(picks));
    state.frame = 0;
    clock = 0;
    compare(true);
    mark();
  })), make('Copy my picks', false, () => navigator.clipboard.writeText(
    Object.entries(picks).map(([s, c]) => `${s}: ${takeName(takeFor(s)) || c}`).join(', '))));
}

for (const [title, list] of GROUPS) {
  const row = group(title);
  for (const [clip, label] of list) button(row, `clip:${clip}`, (who === 'snowwhite' && SNOW[clip]) || label, () => { select(clip); state.tour = false; });
}
if (who === 'snowwhite') {                                  // moves only she has
  const row = group('Grapples and traps');
  for (const [clip, label] of [['63214S', 'Seven Crush (command grab)'], ['22S', 'Drop the apple']]) {
    ALL.push([clip, label]);
    button(row, `clip:${clip}`, label, () => { select(clip); state.tour = false; });
  }
}

scrub.oninput = () => { state.playing = false; state.frame = Number(scrub.value); mark(); };
window.addEventListener('keydown', (e) => {
  if (e.key === ' ') { e.preventDefault(); state.playing = !state.playing; }
  if (e.key === '.' || e.key === ',') { state.playing = false; state.frame = Math.round(state.frame) + (e.key === '.' ? 1 : -1); }
  mark();
});

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.setViewOffset(w, h, -116, 0, w, h);          // keep her centred beside the panel
  camera.updateProjectionMatrix();
  outlineUniforms.uAspect.value = w / h;
}
window.addEventListener('resize', resize);
resize();
view('game');
const query = new URLSearchParams(location.search);          // ?clip=5H&frame=12&view=face&face=angry
if (query.has('clip')) state.clip = query.get('clip')!;
if (query.has('frame')) { state.frame = Number(query.get('frame')); state.playing = false; }
if (query.has('face')) state.face = query.get('face')!;
if (query.has('compare')) compare(true);
if (query.has('view')) { fighter.pose(state.clip, state.frame); fighter.root.updateMatrixWorld(true); view(query.get('view')!, fighter); }
mark();

let shownPhases = '';
function footer(frame: number) {
  const info = fighter.clips[state.clip];
  const move = ROSTER[who].moves[state.clip];
  const label = (who === 'snowwhite' && SNOW[state.clip]) || (ALL.find(([c]) => c === state.clip)?.[1] ?? state.clip);
  document.getElementById('name')!.textContent = label;
  let phase = '';
  if (move) phase = frame <= move.startup ? 'startup' : frame <= move.startup + move.active ? 'ACTIVE: can hit' : 'recovery';
  document.getElementById('info')!.textContent = `frame ${Math.round(frame)} / ${info.frames}${phase ? ' · ' + phase : ''}`;
  scrub.max = String(info.frames);
  scrub.value = String(Math.round(frame));
  if (shownPhases !== state.clip) {
    shownPhases = state.clip;
    const parts = move ? [[move.startup, '#5b7bd5'], [move.active, '#e2493b'], [move.recovery, '#7a8199']] : [];
    document.getElementById('phases')!.innerHTML = parts.map(([n, c]) => `<i style="flex:${n};background:${c}"></i>`).join('');
  }
}

let last = performance.now();
let held = 0;
const tmp = new THREE.Vector3();
renderer.setAnimationLoop((now) => {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  const info = fighter.clips[state.clip];
  const take = comparing || mixed === fighter ? mixed!.clips[takeFor(state.clip)] : undefined;
  const span = Math.max(info.frames, take && !take.loop ? take.frames : 0);
  takes();
  if (state.playing) {
    state.frame += dt * 60 * state.speed;
    clock += dt * 60 * state.speed;
    if (info.loop) {
      held += state.frame >= info.frames ? 1 : 0;
      state.frame %= info.frames;
    } else if (state.frame > span + 24) {             // hold the last pose a moment, then again
      state.frame = 0;
      held = 2;
    }
    if (state.tour && held >= 2) {
      held = 0;
      select(ALL[(ALL.findIndex(([c]) => c === state.clip) + 1) % ALL.length][0]);
      mark();
    }
    if (!state.tour) held = 0;
  }
  for (const [f, s] of [[fighter, shadow], [comparing ? other : null, otherShadow]] as const) {
    if (!f) continue;
    const clip = f === mixed ? takeFor(state.clip) : state.clip;
    f.pose(clip, f === mixed && state.playing && f.clips[clip]?.loop ? clock : state.frame);
    f.physics(dt * (state.playing ? state.speed : 1));
    f.setFace(state.face === 'auto' ? f.faceAt() : state.face === 'open' ? {} : ({ [state.face]: 1 } as Face));
    f.bone('Hips')?.getWorldPosition(tmp);
    s.position.set(tmp.x, 0.002, tmp.z);
  }
  if (comparing) {
    [fighter, other!].forEach((f, i) => {
      tmp.set(f.root.position.x, 1.98, 0).project(camera);
      tags[i].style.left = `${(tmp.x + 1) * 50}%`;
      tags[i].style.top = `${(1 - tmp.y) * 50}%`;
    });
  }
  footer(Math.min(state.frame, info.frames));
  controls.update();
  renderer.render(scene, camera);
});

// for automated checks
(window as unknown as Record<string, unknown>).viewer = { state, fighter, select, view: (n: string) => view(n, fighter), mark };
