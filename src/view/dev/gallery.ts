// Every model in the game, playable or not: line them all up, look at one from any side, play its clips,
// and fire off its special in a real fight.
import './dev.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CharId, ROSTER, commandOf } from '../../sim/moves';
import { Arena, createRenderer, faceCards, loadRoster } from '../arena';
import { page } from '../assets';
import { Fighter, FighterAsset, outlineUniforms } from '../fighter';
import { buildActor, curlUp, gallopPose, HELPER_HEIGHT } from '../helpers';
import { Hud } from '../hud';
import { CALLERS, MOVE_ORDER, Stunt } from './stunt';

const params = new URLSearchParams(location.search);
document.body.innerHTML = '<div class="loading" id="loading">Opening the toy chest…</div>';

const roster = await loadRoster();
const renderer = createRenderer();
const arena = new Arena(renderer, roster);
arena.fidgets = false;
const hud = new Hud();
const faces = faceCards(renderer, roster);
const stunt = new Stunt();

// ---------- the studio ----------
const studio = new THREE.Scene();
studio.background = new THREE.Color(0xd9c7a0);
studio.add(new THREE.HemisphereLight(0xfff4e4, 0x8a7080, 1.9));
const sun = new THREE.DirectionalLight(0xfff1dc, 1.5);
sun.position.set(2, 4, 5);
studio.add(sun);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), new THREE.MeshBasicMaterial({ color: 0xb89c72 }));
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.002;
studio.add(floor);
for (let x = -12; x <= 12; x += 1) {                        // a ruler on the floor: one line a metre
  const line = new THREE.Mesh(new THREE.PlaneGeometry(0.02, 4), new THREE.MeshBasicMaterial({ color: 0x8d7350 }));
  line.rotation.x = -Math.PI / 2;
  line.position.x = x;
  studio.add(line);
}
const camera = new THREE.PerspectiveCamera(30, window.innerWidth / window.innerHeight, 0.05, 80);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI * 0.55;

// ---------- models ----------
interface Entry { id: string; name: string; playable: boolean; asset: FighterAsset; view: Fighter; holder: THREE.Group; height: number; clips: string[]; clip: string; pose: (clip: string, t: number) => void; tag: HTMLElement }
const entries: Entry[] = [];
const tag = (text: string) => {
  const node = document.createElement('div');
  node.textContent = text;
  node.style.cssText = 'position:fixed;transform:translate(-50%,0);padding:0 8px;background:var(--ink);color:var(--paper);font:14px var(--f-body);pointer-events:none;white-space:nowrap;z-index:2';
  document.body.append(node);
  return node;
};

for (const id of roster.ids) {
  const asset = roster.assets[id];
  const view = new Fighter(asset);
  const holder = new THREE.Group();
  view.root.rotation.y = 0.35;
  holder.add(view.root);
  studio.add(holder);
  const clips = Object.keys(asset.clips).filter((c) => !c.includes('~')).sort();
  entries.push({
    id, name: ROSTER[id].name, playable: true, asset, view, holder, height: ROSTER[id].height / 1000, clips, clip: 'idle', tag: tag(ROSTER[id].name),
    pose(clip, t) {
      const info = view.clips[clip];
      view.pose(clip, info.loop ? t : t % (info.frames + 40));
      view.setFace(view.faceAt());
      view.physics(1 / 60);
    },
  });
}

const HELPER_NAMES: Record<string, string> = { papa: 'Papa Bear', mama: 'Mama Bear', baby: 'Baby Bear', miner: 'The Dwarf', pixie: 'The Pixie', horse: "The Hunter's horse", rider: 'The Hunter', pillow: 'The Pillow' };
for (const [id, asset] of Object.entries(roster.helpers)) {
  const actor = buildActor(asset, HELPER_HEIGHT[id as keyof typeof HELPER_HEIGHT], id as keyof typeof HELPER_HEIGHT);
  actor.holder.visible = true;
  studio.add(actor.holder);
  const own = asset.animations.map((a) => a.name);
  const extra = id === 'papa' || id === 'mama' ? ['gallop'] : id === 'baby' ? ['roll', 'gallop'] : [];
  const clips = [...extra, ...own, 'as modelled'];
  entries.push({
    id, name: HELPER_NAMES[id] ?? id, playable: false, asset, view: actor.view, holder: actor.holder, height: actor.height, clips, clip: clips[0], tag: tag(HELPER_NAMES[id] ?? id),
    pose(clip, t) {
      for (const [bone, rest] of actor.rest) bone.quaternion.copy(rest);
      actor.spin.rotation.z = 0;
      actor.spin.position.y = 0;
      actor.view.root.position.y = 0;
      if (clip === 'gallop') gallopPose(actor, t * 0.42);
      else if (clip === 'roll') {
        curlUp(actor);
        actor.view.root.position.y = -actor.height * 0.42;
        actor.spin.position.y = actor.height * 0.42;
        actor.spin.rotation.z = -t * 0.2;
      } else if (clip !== 'as modelled') actor.view.pose(clip, t);
    },
  });
}

// ---------- which view ----------
let chosen: Entry | null = null;            // null = the whole line-up
let fighting = false, speed = 1, playing = true, t = 0;
const panel = document.createElement('div');
panel.className = 'side-panel sheet';
document.body.append(panel);
const home = document.createElement('a');
home.className = 'tab home';
home.textContent = '← desk';
home.href = page('dev/');
home.style.left = '280px';
document.body.append(home);

function row(title: string) {
  const h = document.createElement('h2');
  h.textContent = title;
  const r = document.createElement('div');
  r.className = 'row';
  panel.append(h, r);
  return r;
}
function button(r: HTMLElement, label: string, on: boolean, action: () => void) {
  const b = document.createElement('button');
  b.className = `tab${on ? ' on' : ''}`;
  b.textContent = label;
  b.onclick = action;
  r.append(b);
}

function layout() {
  let x = 0;
  const gap = 0.45;
  const widths = entries.map((e) => (e.id === 'horse' ? 2.2 : e.id === 'papa' || e.id === 'mama' ? 1.7 : Math.max(0.9, e.height * 0.7)));
  const total = widths.reduce((a, b) => a + b + gap, -gap);
  entries.forEach((e, i) => {
    const alone = chosen === e;
    e.holder.visible = chosen ? alone : true;
    e.holder.position.x = chosen ? 0 : -total / 2 + x + widths[i] / 2;
    x += widths[i] + gap;
  });
  // the panel covers the left of the picture: the models stand in what is left of it
  const covered = panel.getBoundingClientRect().right, w = window.innerWidth, tall = window.innerHeight;
  camera.setViewOffset(w, tall, -covered / 2, 0, w, tall);
  if (chosen) {
    const h = chosen.height;
    camera.position.set(h * 0.9, h * 0.7, h * 2.4 + 1);
    controls.target.set(0, h * 0.52, 0);
  } else {
    const half = Math.tan(THREE.MathUtils.degToRad(15)) * camera.aspect;
    camera.position.set(0.8, 2.6, (total / 2 + 0.6) / (half * (1 - covered / w)));
    controls.target.set(0.8 * 0.2, 0.9, 0);
  }
}

function select(e: Entry | null) {
  chosen = e;
  fighting = false;
  t = 0;
  arena.overlay.say('');
  arena.overlay.clear();
  arena.overlay.cinema(false);
  arena.overlay.speed(0);
  layout();
  draw_panel();
}

function special(char: CharId, id: string) {
  fighting = true;
  arena.setStage('training');
  stunt.start(arena, char, id);
  hud.setup(arena.picks, faces);
  draw_panel();
}

let lastSpecial: [CharId, string] | null = null;
function draw_panel() {
  panel.innerHTML = '<h1>The toy chest</h1>';
  const all = row('Models');
  button(all, 'Everyone', chosen === null, () => select(null));
  for (const e of entries.filter((x) => x.playable)) button(all, e.name, chosen === e, () => select(e));
  const help = row('Helpers (not playable)');
  for (const e of entries.filter((x) => !x.playable)) button(help, e.name, chosen === e, () => select(e));
  if (!chosen) return;
  const specials: [CharId, string][] = chosen.playable
    ? MOVE_ORDER.filter((id) => ROSTER[chosen!.id as CharId].moves[id]).map((id) => [chosen!.id as CharId, id])
    : CALLERS[chosen.id] ?? [];
  if (specials.length) {
    const r = row(chosen.playable ? 'Moves, in a fight' : 'Play its special');
    for (const [char, id] of specials) {
      const move = ROSTER[char].moves[id];
      button(r, chosen.playable ? move.name : `▶ ${move.name} (${ROSTER[char].name})`, fighting && lastSpecial?.[0] === char && lastSpecial?.[1] === id, () => { lastSpecial = [char, id]; special(char, id); });
      r.lastElementChild!.setAttribute('title', commandOf(char, id));
    }
  }
  const clips = row('Animations');
  for (const c of chosen.clips) button(clips, c, !fighting && chosen.clip === c, () => { chosen!.clip = c; fighting = false; t = 0; arena.overlay.cinema(false); arena.overlay.clear(); draw_panel(); });
  const play = row('Playback');
  button(play, playing ? 'Pause' : 'Play', false, () => { playing = !playing; draw_panel(); });
  for (const s of [1, 0.5, 0.2]) button(play, `${s}×`, speed === s, () => { speed = s; draw_panel(); });
  if (chosen.playable) {
    const link = row('Elsewhere');
    button(link, 'Scrub frames in the animation room', false, () => (location.href = `${page('dev/animations.html')}?char=${chosen!.id}`));
  }
}

window.addEventListener('resize', () => { camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); layout(); });
select(entries.find((e) => e.id === params.get('model')) ?? null);
if (params.get('clip') && chosen) { (chosen as Entry).clip = params.get('clip')!; draw_panel(); }
document.getElementById('loading')!.remove();

const at = new THREE.Vector3();
let owed = 0, last = performance.now();
renderer.setAnimationLoop((now) => {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  owed += dt * 60 * (playing ? speed * (fighting ? arena.pace : 1) : 0);
  hud.show(fighting);
  for (let n = 0; owed >= 1 && n < 5; n++, owed--) {
    if (fighting) {
      arena.tick(stunt.next(), 0);
      hud.tick(arena.game);
      if (stunt.done && lastSpecial) special(...lastSpecial);
    } else {
      t++;
      for (const e of entries) if (e.holder.visible) e.pose(chosen ? e.clip : e.playable ? 'idle' : e.clips[0], t);
    }
  }
  if (fighting) {
    entries.forEach((e) => (e.tag.hidden = true));
    outlineUniforms.uAspect.value = arena.camera.aspect;
    return arena.draw();
  }
  controls.update();
  outlineUniforms.uAspect.value = camera.aspect;
  renderer.render(studio, camera);
  for (const e of entries) {
    e.tag.hidden = !e.holder.visible || !!chosen;
    at.set(e.holder.position.x, -0.12, 0.3).project(camera);
    e.tag.style.left = `${(at.x + 1) * 50}%`;
    e.tag.style.top = `${(1 - at.y) * 50}%`;
  }
});

(window as unknown as Record<string, unknown>).gallery = { select: (id: string) => select(entries.find((e) => e.id === id) ?? null), special, entries };
