// Cutscene mock-ups: who meets whom, and how the camera sees it. Each is a short script of actors, shots and lines.
import './dev.css';
import * as THREE from 'three';
import { CharId, ROSTER } from '../../sim/moves';
import { summon } from '../../sim/assists';
import { createGame } from '../../sim/game';
import { createRenderer, loadRoster } from '../arena';
import { page } from '../assets';
import { Face, Fighter, outlineUniforms } from '../fighter';
import { HelperViews } from '../helpers';
import { AURA } from '../hud';
import { Particles } from '../juice';
import { Overlay } from '../overlay';
import { blobShadow } from '../stage';
import { paintedStage, PaintedId } from '../stages';

type V = [number, number, number];
/** From frame `t` an actor plays this clip at this place. turn: 0 faces us, 1 faces right, -1 faces left. */
interface Cue { t: number; clip: string; from?: number; rate?: number; at?: V; to?: V; turn?: number; face?: Face }
/** A camera key: it glides from the previous key unless `cut`. */
interface Shot { t: number; eye: V; look: V; fov?: number; roll?: number; cut?: boolean }
interface Line { t: number; for: number; who?: CharId; by?: string; text: string }
interface Scene {
  title: string; stage: PaintedId; length: number;
  cast: Partial<Record<CharId, Cue[]>>;
  camera: Shot[];
  lines: Line[];
  calls?: { t: number; text: string; for: number; colour?: string }[];
  flashes?: number[];
  hunter?: number;                 // frame the Hunter rides through
  /** A comic-book name card that slams in: the fighter's name and their title. */
  plate?: { t: number; for: number; who: CharId; title: string };
  /** The camera was set for Goldilocks, whose head joint stands at 1.413 m: lift it to the first actor's own. */
  fit?: boolean;
  /** The name shouted low across the frame, clear of the face. */
  shout?: { t: number; for: number; text: string; colour: string };
}

/** The Crier calls each fighter in, then the name card, a close shot on their line, and their name shouted over
 *  a low shot of their pose. Words from docs/STORY.md. */
function entrance(who: CharId, o: {
  stage: PaintedId; title: string; crier: string; line: string; call: string; colour: string;
  walk?: boolean; hover?: number; turn?: number; face?: Face; hype?: Face;
}): Scene {
  const y = o.hover ?? 0, turn = o.turn ?? 0.3;
  const arrive: Cue[] = o.walk
    ? [{ t: 0, clip: 'walkF', at: [-3.2, y, 0], to: [0, y, 0], turn: 0.85, rate: 0.85 }, { t: 170, clip: 'intro', from: 0, rate: 0.6, at: [0, y, 0], turn, face: o.face }]
    : [{ t: 0, clip: 'intro', from: 0, rate: 0.45, at: [0, y, 0], turn, face: o.face }];
  return {
    title: `Entrance: ${ROSTER[who].name}`, stage: o.stage, length: 500,
    cast: { [who]: [
      ...arrive,
      { t: 240, clip: 'idle', turn: 0.15, face: o.face },
      { t: 360, clip: 'superIntro', from: 0, rate: 0.55, turn: 0.45, face: o.hype ?? { browsangry: 1, open: 1 } },
    ] },
    camera: [
      { t: 0, cut: true, eye: [0.4, 1.8, 9.5], look: [0, 1.1 + y, 0], fov: 30 },
      { t: 169, eye: [0.2, 1.5, 6.4], look: [0, 1.05 + y, 0] },
      { t: 170, cut: true, eye: [-1.7, 0.45 + y, 3.4], look: [0, 1.15 + y, 0], fov: 34, roll: 0.05 },
      { t: 239, eye: [-1.3, 0.55 + y, 3.0], look: [0, 1.2 + y, 0], roll: 0.03 },
      { t: 240, cut: true, eye: [0.3, 1.55 + y, 1.6], look: [0.02, 1.5 + y, 0], fov: 28 },
      { t: 359, eye: [0.25, 1.55 + y, 1.4], look: [0.02, 1.51 + y, 0] },
      { t: 360, cut: true, eye: [0.9, 0.3 + y, 2.9], look: [0, 1.1 + y, 0], fov: 42, roll: -0.1 },
      { t: 500, eye: [0.5, 0.4 + y, 3.6], look: [0, 1.05 + y, 0], roll: -0.04 },
    ],
    lines: [
      { t: 20, for: 150, by: 'The Crier', text: o.crier },
      { t: 255, for: 100, who, text: o.line },
    ],
    plate: { t: 175, for: 62, who, title: o.title },
    shout: { t: 400, for: 100, text: o.call, colour: o.colour },
    flashes: [360],
    fit: true,
  };
}

const ENTRANCES: Scene[] = [
  entrance('goldilocks', { stage: 'cottage', title: 'The Uninvited Guest', call: 'GOLDILOCKS!', colour: '#d9a43c',
    crier: 'She came for breakfast and stayed for the fight. Mind your porridge.', line: "Morning! Who's first?",
    face: { smile: 0.6 }, hype: { smile: 1, open: 1 } }),
  entrance('snowwhite', { stage: 'hall', title: 'The Iron Fairest', call: 'SNOW WHITE!', colour: '#54397c', walk: true,
    crier: 'Poisoned, buried in glass, and back on her feet. Seven gauntlets were made for her. She wore out six.',
    line: 'Do keep this brief. I have a coffin to return.', face: { smirk: 1 }, hype: { smirk: 1, browsangry: 1 } }),
  entrance('pan', { stage: 'lagoon', title: "The Boy Who Won't Come Down", call: 'PETER PAN!', colour: '#2e8f8a', hover: 0.35,
    crier: 'He has never lost a fight he wanted to keep. He has never been on time for one either.',
    line: 'You started without me? Rude.', face: { smile: 0.8 }, hype: { smile: 1, open: 1 } }),
  entrance('redhood', { stage: 'wood', title: 'The Girl Who Left the Path', call: 'RED!', colour: '#c22a35', walk: true,
    crier: 'She walked into the woods alone. Something with big teeth walked out in pieces.', line: 'Where is he?',
    face: { browsangry: 1 }, hype: { angry: 1, open: 1 } }),
  entrance('star', { stage: 'hall', title: 'A Hundred Years Rested', call: 'SLEEPING BEAUTY!', colour: '#8f7bff',
    crier: 'She slept a century. She is fully charged.', line: '...five more minutes...',
    face: { blink: 1, smirk: 0.4 }, hype: { blink: 1, smirk: 0.8 } }),
];

const SCENES: Scene[] = [
  ...ENTRANCES,
  {
    title: 'The Porridge Incident', stage: 'cottage', length: 660,
    cast: {
      goldilocks: [
        { t: 0, clip: 'intro', from: 0, rate: 0.35, at: [-0.9, 0, 0], turn: 0.25, face: { closed: 1, smile: 0.4 } },
        { t: 250, clip: 'idle', turn: 0.8, face: { frown: 1 } },
        { t: 430, clip: 'superIntro', from: 0, rate: 0.4, face: { browsangry: 1 } },
        { t: 540, clip: 'superIntro', from: 46, rate: 0.5, turn: 0.85, face: { browsangry: 1, angry: 1 } },
      ],
      snowwhite: [
        { t: 0, clip: 'walkF', at: [5.5, 0, 0], turn: -0.8 },
        { t: 180, clip: 'walkF', at: [4.2, 0, 0], to: [1.0, 0, 0], turn: -0.85, rate: 0.9, face: { smirk: 1 } },
        { t: 330, clip: 'intro', from: 96, rate: 0.1, at: [1.0, 0, 0], turn: -0.6, face: { smirk: 1 } },
        { t: 540, clip: 'superIntro', from: 16, rate: 0.3, turn: -0.85, face: { angry: 1 } },
      ],
    },
    camera: [
      { t: 0, cut: true, eye: [0.6, 1.9, 8.5], look: [0, 1.0, 0], fov: 32 },
      { t: 110, eye: [-0.3, 1.3, 5.2], look: [-0.7, 1.0, 0] },
      { t: 111, cut: true, eye: [-0.45, 1.3, 1.7], look: [-0.9, 1.18, 0], fov: 30 },
      { t: 179, eye: [-0.55, 1.32, 1.5], look: [-0.9, 1.2, 0] },
      { t: 180, cut: true, eye: [-2.6, 0.5, 2.6], look: [1.8, 1.1, 0], fov: 34 },
      { t: 329, eye: [-2.2, 0.55, 2.8], look: [0.8, 1.15, 0] },
      { t: 330, cut: true, eye: [0.35, 0.6, 2.4], look: [1.0, 1.35, 0], fov: 32, roll: 0.09 },
      { t: 429, eye: [0.5, 0.8, 2.1], look: [1.0, 1.45, 0], roll: 0.05 },
      { t: 430, cut: true, eye: [-0.55, 1.32, 1.15], look: [-0.9, 1.3, 0], fov: 28, roll: -0.1 },
      { t: 539, eye: [-0.62, 1.34, 0.95], look: [-0.9, 1.32, 0], roll: -0.04 },
      { t: 540, cut: true, eye: [0, 0.9, 4.2], look: [0, 0.95, 0], fov: 32 },
      { t: 660, eye: [0, 1.1, 5.6], look: [0, 0.95, 0] },
    ],
    lines: [
      { t: 20, for: 90, text: 'There were three bowls on the table. One of them was already empty.' },
      { t: 118, for: 62, who: 'goldilocks', text: 'Too hot. Too cold. Mmm…' },
      { t: 240, for: 90, who: 'snowwhite', text: 'That one was mine, darling.' },
      { t: 345, for: 80, who: 'snowwhite', text: 'Seven little men cooked it. I supervised.' },
      { t: 450, for: 85, who: 'goldilocks', text: 'Then you should have supervised the door.' },
    ],
    calls: [{ t: 575, for: 80, text: 'BRAWL!' }],
    flashes: [180, 540],
  },
  {
    title: 'Mirror, Mirror', stage: 'hall', length: 640,
    cast: {
      snowwhite: [
        { t: 0, clip: 'win', from: 0, rate: 0.6, at: [-0.2, 0, -0.6], turn: 1.0, face: { smirk: 1 } },
        { t: 190, clip: 'win', from: 58, rate: 0.45, face: { kiss: 1, blink: 1 } },
        { t: 330, clip: 'idle', turn: -0.2, face: { wide: 1 } },
        { t: 430, clip: 'intro', from: 58, rate: 0.3, turn: 0.75, face: { angry: 1 } },
      ],
      redhood: [
        { t: 0, clip: 'idle', at: [6, 0, 0.3], turn: -0.8 },
        { t: 230, clip: 'walkF', at: [3.6, 0, 0.3], to: [1.35, 0, 0.3], turn: -0.85, rate: 0.8 },
        { t: 340, clip: 'intro', from: 14, rate: 0.55, at: [1.35, 0, 0.3], turn: -0.5 },
        { t: 520, clip: 'intro', from: 56, rate: 0.7, turn: -0.75, face: { angry: 1 } },
      ],
    },
    camera: [
      { t: 0, cut: true, eye: [-2.4, 1.2, 3.4], look: [0, 1.3, -1], fov: 34 },
      { t: 189, eye: [-0.9, 1.35, 3.0], look: [-0.1, 1.25, -0.8] },
      { t: 190, cut: true, eye: [0.75, 1.5, 0.9], look: [-0.2, 1.42, -0.6], fov: 30 },
      { t: 299, eye: [0.62, 1.5, 0.75], look: [-0.2, 1.44, -0.6] },
      { t: 300, cut: true, eye: [-1.5, 1.75, 1.0], look: [1.6, 1.0, 0.3], fov: 36 },
      { t: 339, eye: [-1.35, 1.7, 1.1], look: [1.4, 1.1, 0.3] },
      { t: 340, cut: true, eye: [0.5, 0.55, 2.7], look: [1.35, 1.35, 0.3], fov: 32, roll: -0.08 },
      { t: 429, eye: [0.75, 0.7, 2.4], look: [1.35, 1.42, 0.3], roll: -0.03 },
      { t: 430, cut: true, eye: [0.1, 1.45, 1.6], look: [-0.2, 1.4, -0.6], fov: 30 },
      { t: 519, eye: [0.0, 1.45, 1.3], look: [-0.2, 1.42, -0.6] },
      { t: 520, cut: true, eye: [0.55, 0.8, 4.6], look: [0.55, 1.0, 0], fov: 32 },
      { t: 640, eye: [0.55, 1.15, 5.8], look: [0.55, 0.95, 0] },
    ],
    lines: [
      { t: 30, for: 140, who: 'snowwhite', text: 'Mirror, mirror, on the wall… take your time. We both know.' },
      { t: 205, for: 100, who: 'snowwhite', text: 'Oh, stop it. No, go on.' },
      { t: 345, for: 80, who: 'redhood', text: 'It said my name. I heard it from the corridor.' },
      { t: 440, for: 75, who: 'snowwhite', text: 'It is a very old mirror. It gets confused.' },
    ],
    calls: [{ t: 560, for: 75, text: 'FIGHT!', colour: '#54397c' }],
    flashes: [300, 520],
  },
  {
    title: 'The Boy Who Would Not Come Down', stage: 'lagoon', length: 620,
    cast: {
      pan: [
        { t: 0, clip: 'idle', at: [1.2, 7, -0.5], turn: -0.5 },
        { t: 150, clip: 'intro', from: 0, rate: 0.75, at: [0.9, 0, 0], turn: -0.6 },
        { t: 300, clip: 'idle', turn: -0.8 },
        { t: 420, clip: 'win', from: 104, rate: 0.5, turn: -0.7 },
        { t: 520, clip: 'superIntro', from: 14, rate: 0.55, turn: -0.85 },
      ],
      goldilocks: [
        { t: 0, clip: 'walkF', at: [-4.5, 0, 0], to: [-1.0, 0, 0], turn: 0.85 },
        { t: 110, clip: 'idle', at: [-1.0, 0, 0], turn: 0.7, face: { closed: 1 } },
        { t: 420, clip: 'idle', turn: 0.8, face: { frown: 1 } },
        { t: 520, clip: 'superIntro', from: 14, rate: 0.5, face: { browsangry: 1 } },
      ],
    },
    camera: [
      { t: 0, cut: true, eye: [-2.2, 1.6, 6.5], look: [-1.5, 1.2, 0], fov: 34 },
      { t: 149, eye: [-1.6, 0.6, 4.4], look: [-0.4, 2.4, 0] },
      { t: 150, cut: true, eye: [-0.4, 0.35, 3.2], look: [0.9, 2.3, 0], fov: 40, roll: 0.12 },
      { t: 229, eye: [0.2, 0.5, 3.0], look: [0.9, 1.5, 0], roll: 0.03 },
      { t: 300, eye: [0.35, 1.3, 1.9], look: [0.9, 1.45, 0], fov: 30, roll: -0.04 },
      { t: 419, eye: [0.5, 1.35, 1.7], look: [0.9, 1.45, 0] },
      { t: 420, cut: true, eye: [-2.0, 1.55, 1.9], look: [0.3, 1.2, 0], fov: 32 },
      { t: 519, eye: [-1.8, 1.55, 2.2], look: [0.1, 1.2, 0] },
      { t: 520, cut: true, eye: [0, 0.8, 4.4], look: [0, 1.15, 0], fov: 33 },
      { t: 620, eye: [0, 1.2, 6], look: [0, 1.0, 0] },
    ],
    lines: [
      { t: 20, for: 110, text: 'Nobody had told Goldilocks that the jetty was taken.' },
      { t: 235, for: 70, who: 'pan', text: 'Second star to the right. You are standing in my spot.' },
      { t: 320, for: 90, who: 'goldilocks', text: 'I tried three spots. This one is just right.' },
      { t: 430, for: 85, who: 'pan', text: 'Wake me when you have finished losing.' },
    ],
    calls: [{ t: 550, for: 65, text: 'BRAWL!', colour: '#2e8f8a' }],
    flashes: [150, 520],
  },
  {
    title: 'Red Moon', stage: 'wood', length: 640,
    cast: {
      redhood: [
        { t: 0, clip: 'walkF', at: [-4.6, 0, 0], to: [-0.6, 0, 0], turn: 0.8, rate: 0.8 },
        { t: 230, clip: 'idle', at: [-0.6, 0, 0], turn: 0.35 },
        { t: 300, clip: 'superIntro', from: 0, rate: 0.35, face: { angry: 1 } },
        { t: 450, clip: 'superIntro', from: 50, rate: 0.6, turn: 0.85, face: { angry: 1, open: 1 } },
        { t: 540, clip: 'idle', turn: 0.85 },
      ],
      snowwhite: [
        { t: 0, clip: 'idle', at: [3.4, 0, 0], turn: -0.85, face: { smirk: 1 } },
        { t: 480, clip: 'airHit', from: 8, rate: 0.55, at: [3.4, 0.4, 0], to: [5.6, 0.9, 0], face: { hurt: 1, open: 1 } },
        { t: 575, clip: 'down', from: 0, rate: 0.6, at: [5.6, 0, 0] },
      ],
    },
    camera: [
      { t: 0, cut: true, eye: [-1.6, 0.35, 3.4], look: [-3.4, 1.0, 0], fov: 36 },
      { t: 229, eye: [1.0, 0.7, 3.6], look: [-0.8, 1.15, 0] },
      { t: 230, cut: true, eye: [-0.1, 1.45, 1.25], look: [-0.6, 1.4, 0], fov: 30 },
      { t: 299, eye: [-0.2, 1.45, 1.05], look: [-0.6, 1.42, 0] },
      { t: 300, cut: true, eye: [0.9, 0.3, 2.8], look: [-0.7, 1.5, -0.3], fov: 40, roll: -0.12 },
      { t: 449, eye: [0.4, 0.5, 2.5], look: [-0.6, 1.5, -0.3], roll: -0.05 },
      { t: 450, cut: true, eye: [0.8, 1.6, 9], look: [0.8, 1.25, 0], fov: 34 },
      { t: 640, eye: [1.6, 1.7, 9.6], look: [1.4, 1.2, 0] },
    ],
    lines: [
      { t: 30, for: 130, text: 'They say the wood is safe if you stay on the path.' },
      { t: 165, for: 60, who: 'snowwhite', text: 'You are very far from your grandmother.' },
      { t: 238, for: 60, who: 'redhood', text: 'I brought a friend.' },
    ],
    calls: [{ t: 440, for: 70, text: 'THE HUNTER!' }],
    flashes: [300, 482],
    hunter: 430,
  },
];

document.body.innerHTML = '<div class="loading" id="loading">Lighting the candles…</div>';
const roster = await loadRoster();
const renderer = createRenderer();
const overlay = new Overlay();
const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 80);
const caption = document.createElement('div');
caption.style.cssText = "position:fixed;left:50%;bottom:15vh;transform:translateX(-50%);max-width:74vw;text-align:center;z-index:4;font:3.2vh var(--f-quote);color:var(--ink);background:var(--paper);padding:.5vh 2.4vw .8vh;border:3px solid var(--ink);box-shadow:6px 6px 0 #0008";
caption.hidden = true;
document.body.append(caption);
// the name card: a slab of ink with the name in paper-white and the title under it, slammed in on a slant
const plate = document.createElement('div');
plate.style.cssText = 'position:fixed;left:6vw;top:18vh;z-index:5;transform:rotate(-4deg);padding:1.4vh 2.6vw 1.8vh;background:var(--ink);box-shadow:1.2vh 1.2vh 0 #0007;border-left:1.6vh solid var(--blood)';
plate.hidden = true;
document.body.append(plate);
let plateShown = '';
const shout = document.createElement('div');
shout.style.cssText = 'position:fixed;left:0;right:0;bottom:19vh;z-index:5;text-align:center;font:15vh/1 var(--f-hud);color:var(--paper);-webkit-text-stroke:1.2vh var(--ink);paint-order:stroke fill;transform:rotate(-3deg)';
shout.hidden = true;
document.body.append(shout);
let shoutShown = '';

let scene: THREE.Scene, script: Scene, particles: Particles, helpers: HelperViews;
let actors: { id: CharId; view: Fighter; holder: THREE.Group; shadow: THREE.Mesh; cues: Cue[] }[] = [];
let time = 0, playing = true, lift = 0;

function load(s: Scene) {
  script = s;
  scene = new THREE.Scene();
  const { group, sky } = paintedStage(s.stage);
  scene.background = sky;
  particles = new Particles();
  helpers = new HelperViews(roster.helpers, (x, n, spread) => particles.dust(x, n, spread));
  scene.add(group, particles.group, helpers.group);
  actors = (Object.entries(s.cast) as [CharId, Cue[]][]).filter(([id]) => roster.assets[id]).map(([id, cues]) => {
    const view = new Fighter(roster.assets[id]);
    const holder = new THREE.Group(), shadow = blobShadow();
    holder.add(view.root);
    scene.add(holder, shadow);
    return { id, view, holder, shadow, cues };
  });
  lift = 0;
  if (s.fit && actors[0]) {                         // stand them in their idle and see where the head is
    actors[0].view.pose('idle', 0, 1, 0);
    actors[0].holder.updateWorldMatrix(true, true);
    const head = actors[0].view.bone('Head');
    if (head) lift = head.getWorldPosition(new THREE.Vector3()).y - (s.cast[actors[0].id]![0].at?.[1] ?? 0) - 1.413;
  }
  overlay.say('');
  seek(0);
  draw_panel();
}

const smooth = (t: number) => t * t * (3 - 2 * t);
const lerp3 = (a: V, b: V, t: number) => new THREE.Vector3(...a).lerp(new THREE.Vector3(...b), t);

/** Pose everything for one frame of the script. */
function seek(t: number) {
  time = t;
  for (const actor of actors) {
    let i = 0;
    while (i + 1 < actor.cues.length && actor.cues[i + 1].t <= t) i++;
    const cue = actor.cues[i], next = actor.cues[i + 1];
    let at: V = [0, 0, 0], turn = 0;
    for (const c of actor.cues.slice(0, i + 1)) {
      if (c.at) at = c.to && c !== cue ? c.to : c.at;
      if (c.turn !== undefined) turn = c.turn;
    }
    const span = (next?.t ?? script.length) - cue.t;
    const here = cue.at && cue.to ? lerp3(cue.at, cue.to, Math.min(1, (t - cue.t) / span)) : new THREE.Vector3(...at);
    actor.view.pose(cue.clip, (cue.from ?? 0) + (t - cue.t) * (cue.rate ?? 1), 1, t - cue.t < 2 ? 0 : 8);
    actor.view.setFace({ ...actor.view.faceAt(), ...cue.face });
    actor.holder.position.copy(here);
    actor.view.root.rotation.y = turn * THREE.MathUtils.degToRad(82);
    actor.shadow.position.set(here.x, 0.004, here.z);
    actor.holder.updateWorldMatrix(true, true);
    actor.view.physics(1 / 60);
  }
  // the camera
  let k = 0;
  while (k + 1 < script.camera.length && script.camera[k + 1].t <= t) k++;
  const a = script.camera[k], b = script.camera[k + 1];
  const u = b && !b.cut ? smooth(THREE.MathUtils.clamp((t - a.t) / (b.t - a.t), 0, 1)) : 0;
  const to = b && !b.cut ? b : a;
  camera.fov = THREE.MathUtils.lerp(a.fov ?? 30, to.fov ?? a.fov ?? 30, u);
  camera.position.copy(lerp3(a.eye, to.eye, u)).setY(camera.position.y + lift);
  camera.lookAt(lerp3(a.look, to.look, u).setY(lerp3(a.look, to.look, u).y + lift));
  camera.rotateZ(THREE.MathUtils.lerp(a.roll ?? 0, to.roll ?? 0, u));
  camera.updateProjectionMatrix();

  const line = script.lines.find((l) => t >= l.t && t < l.t + l.for);
  caption.hidden = !line;
  if (line) {
    const shown = line.text.slice(0, Math.ceil((t - line.t) * 1.2));
    caption.innerHTML = line.who
      ? `<span style="display:block;font:normal 2.4vh var(--f-book);color:${AURA[line.who]};-webkit-text-stroke:3px var(--ink);paint-order:stroke fill">${ROSTER[line.who].name}</span>${shown}`
      : line.by ? `<span style="display:block;font:normal 2.2vh var(--f-book);color:var(--blood);letter-spacing:.08em">${line.by}</span>${shown}` : shown;
  }
  const card = script.plate && t >= script.plate.t && t < script.plate.t + script.plate.for ? script.plate : undefined;
  plate.hidden = !card;
  const key = card ? `${script.title}` : '';
  if (card && key !== plateShown) {
    plate.style.borderLeftColor = AURA[card.who];
    plate.innerHTML = `<div style="font:9vh/1 var(--f-hud);color:var(--paper);letter-spacing:.02em">${ROSTER[card.who].name}</div>`
      + `<div style="font:3.4vh var(--f-book);color:${AURA[card.who]};margin-top:.6vh">${card.title}</div>`;
    plate.animate([{ transform: 'translateX(-60vw) rotate(-4deg)' }, { transform: 'translateX(1.5vw) rotate(-4deg)', offset: 0.8 }, { transform: 'translateX(0) rotate(-4deg)' }],
      { duration: 380, easing: 'cubic-bezier(.2,.8,.25,1)' });
  }
  plateShown = key;
  const yell = script.shout && t >= script.shout.t && t < script.shout.t + script.shout.for ? script.shout : undefined;
  shout.hidden = !yell;
  if (yell && yell.text !== shoutShown) {
    shout.textContent = yell.text;
    shout.style.textShadow = `1.4vh 1.4vh 0 ${yell.colour}`;
    shout.animate([{ transform: 'rotate(-3deg) scale(2.4)', opacity: 0 }, { transform: 'rotate(-3deg) scale(.94)', opacity: 1, offset: 0.7 }, { transform: 'rotate(-3deg) scale(1)' }],
      { duration: 320, easing: 'cubic-bezier(.3,1.4,.5,1)' });
  }
  shoutShown = yell ? yell.text : '';
  const call = script.calls?.find((c) => t >= c.t && t < c.t + c.for);
  overlay.say(call?.text ?? '', call?.colour);
}

/** One frame forward, with the things that only happen in motion. */
function advance() {
  if (time >= script.length) return;
  seek(time + 1);
  if (script.flashes?.includes(time)) overlay.screenFlash('#ffffff', 0.85);
  if (script.hunter !== undefined && time >= script.hunter) {
    const g = createGame(true, 'redhood', 'snowwhite');
    const rider = summon(0, 'hunter', { x: 1000, facing: 1 }, { x: 3400 });
    rider.age = time - script.hunter;
    rider.x += rider.age * 110;
    g.assists = rider.age < 110 ? [rider] : [];
    helpers.update(g, []);
  } else helpers.update(createGame(), []);
  particles.update();
}

// ---------- controls ----------
const panel = document.createElement('div');
panel.className = 'bar-menu';
panel.style.bottom = '1.6vh';
document.body.append(panel);
const scrub = document.createElement('input');
scrub.type = 'range';
scrub.style.cssText = 'position:fixed;left:25vw;width:50vw;bottom:11vh;z-index:8;accent-color:#c22a35';
document.body.append(scrub);
scrub.oninput = () => { playing = false; seek(Number(scrub.value)); draw_panel(); };

function draw_panel() {
  panel.innerHTML = '';
  const add = (label: string, on: boolean, action: () => void) => {
    const b = document.createElement('button');
    b.className = `tab${on ? ' on' : ''}`;
    b.textContent = label;
    b.onclick = () => { action(); b.blur(); };
    panel.append(b);
  };
  for (const s of SCENES) add(s.title, s === script, () => { playing = true; load(s); });
  add(playing ? 'Pause' : 'Play', false, () => { playing = !playing; if (playing && time >= script.length) load(script); draw_panel(); });
  add('From the top', false, () => { playing = true; load(script); });
  add('← desk', false, () => (location.href = page('dev/')));
  scrub.max = String(script.length);
}

const resize = () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  outlineUniforms.uAspect.value = camera.aspect;
};
window.addEventListener('resize', resize);
resize();
overlay.cinema(true);
const asked = Number(new URLSearchParams(location.search).get('scene') ?? 0);
load(SCENES[asked] ?? SCENES[0]);
document.getElementById('loading')!.remove();

let owed = 0, last = performance.now();
renderer.setAnimationLoop((now) => {
  owed += Math.min((now - last) / 1000, 0.1) * 60 * (playing ? 1 : 0);
  last = now;
  for (let n = 0; owed >= 1 && n < 5; n++, owed--) advance();
  scrub.value = String(time);
  renderer.render(scene, camera);
});

(window as unknown as Record<string, unknown>).cutscene = {
  load: (i: number) => load(SCENES[i]),
  get lift() { return lift; },
  at(t: number) { playing = false; seek(0); while (time < t) advance(); renderer.render(scene, camera); },
};
