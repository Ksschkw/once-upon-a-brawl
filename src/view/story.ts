// Story scenes: the short inked scene before two fighters' first fight, telling why they are about to brawl.
// Each is about eleven seconds, cut like a film: an establishing wide, a single on each of them over the other's
// shoulder (the camera never crosses the line between them), a held close-up as one of them makes up their mind,
// and the two-shot as they square up. Every shot holds at least two seconds; cuts land on a movement.
import * as THREE from 'three';
import { CharId } from '../sim/moves';
import { Face, Fighter, FighterAsset } from './fighter';
import { blobShadow } from './stage';
import { paintedStage, PaintedId } from './stages';
import { builtSet } from './sets';
import type { Scenery } from './sets/kit';

type V = [number, number, number];
/** From frame `t` an actor plays this clip. at/to: where they stand (to: walking there over the cue). turn: 1 faces
 *  the other one, 0 faces us. gaze: who they look at, by default the other one. */
export interface Cue { t: number; clip: string; from?: number; rate?: number; at?: number; to?: number; turn?: number; face?: Face; gaze?: 'other' | 'camera' | 'none' }
/** A shot from frame `t`: est (the place, both of them small), single (one of them, over the other's shoulder),
 *  close (one face, held), two (both, low, squaring up). The camera finds the actor itself and pushes in slowly. */
export interface Shot { t: number; kind: 'est' | 'single' | 'close' | 'two'; who?: 0 | 1 }
export interface Line { t: number; for: number; who?: 0 | 1; text: string }
export interface Story {
  title: string; stage: PaintedId; night?: boolean;
  /** The pair, left to right as written; played mirrored when the fight has them the other way round. */
  pair: [CharId, CharId];
  length: number;
  cast: [Cue[], Cue[]];
  camera: Shot[];
  lines: Line[];
  calls?: { t: number; for: number; text: string }[];
  flashes?: number[];
}

const SURE: Face = { smirk: 1, angry: 0.3 }, CROSS: Face = { angry: 0.8, browsangry: 1 }, SLEEPY: Face = { closed: 0.6, smile: 0.3 };
const L = -1.55;   // where each stands at the end, as the fight starts them

export const STORIES: Story[] = [
  {
    title: 'Footprints', stage: 'wood', pair: ['goldilocks', 'redhood'], length: 690,
    cast: [
      [
        { t: 0, clip: 'idle~bored', at: L, turn: 0.35, face: { smile: 0.3 }, gaze: 'none' },
        { t: 150, clip: 'idle~bored', from: 60, turn: 0.55, face: { smirk: 0.6 } },
        { t: 420, clip: 'superIntro', from: 36, rate: 0.45, turn: 0.8, face: SURE },
        { t: 540, clip: 'idle', turn: 0.9, face: SURE },
      ],
      [
        { t: 0, clip: 'walkF', at: 4.6, to: 1.7, turn: 0.9, face: { frown: 0.6 }, gaze: 'none' },
        { t: 150, clip: 'idle~angry', at: 1.7, turn: 0.9, face: CROSS },
        { t: 528, clip: 'superIntro', from: 30, rate: 0.6, at: 1.7, to: -L, turn: 0.95, face: CROSS },
        { t: 610, clip: 'idle', turn: 0.9, face: CROSS },
      ],
    ],
    camera: [
      { t: 0, kind: 'est' },
      { t: 150, kind: 'single', who: 0 },
      { t: 300, kind: 'single', who: 1 },
      { t: 420, kind: 'close', who: 0 },
      { t: 540, kind: 'two' },
    ],
    lines: [
      { t: 14, for: 132, text: 'Red had tracked the wolf for three days. This morning, smaller boots were walking on top of its prints.' },
      { t: 162, for: 128, who: 0, text: 'Too dry. Who bakes muffins like these for a grandmother?' },
      { t: 310, for: 104, who: 1, text: 'I do. And that basket was hers.' },
      { t: 430, for: 104, who: 0, text: 'Then she should keep it off the path.' },
    ],
    calls: [{ t: 600, for: 80, text: 'BRAWL!' }],
    flashes: [540],
  },
  {
    title: 'Fairest Asleep', stage: 'hall', pair: ['snowwhite', 'star'], length: 690,
    cast: [
      [
        { t: 0, clip: 'walkF~female-tough-walk', at: -4.4, to: L, turn: 0.9, face: { smirk: 0.5 }, gaze: 'none' },
        { t: 150, clip: 'taunt~angry-point', from: 10, rate: 0.5, at: L, turn: 0.9, face: CROSS },
        { t: 420, clip: 'idle', turn: 0.9, face: { smirk: 1 } },
        { t: 528, clip: 'superIntro', from: 16, rate: 0.6, turn: 0.95, face: CROSS },
        { t: 610, clip: 'idle', turn: 0.9, face: CROSS },
      ],
      [
        { t: 0, clip: 'idle~drunk-idle-variation', at: 1.6, turn: 0.3, face: SLEEPY, gaze: 'none' },
        { t: 300, clip: 'idle~drunk-idle-variation', from: 50, turn: 0.6, face: { closed: 0.4, smile: 0.5 } },
        { t: 540, clip: 'idle', at: 1.6, turn: 0.9, face: { smirk: 0.6 } },
      ],
    ],
    camera: [
      { t: 0, kind: 'est' },
      { t: 150, kind: 'single', who: 0 },
      { t: 300, kind: 'single', who: 1 },
      { t: 420, kind: 'close', who: 0 },
      { t: 540, kind: 'two' },
    ],
    lines: [
      { t: 14, for: 132, text: 'For the first time in years, the mirror said a different name. It said she was asleep in the Queen\'s own hall.' },
      { t: 162, for: 128, who: 0, text: 'You? The fairest? You\'re drooling on my throne.' },
      { t: 310, for: 104, who: 1, text: 'Mirror says what it sees. Go away.' },
      { t: 430, for: 104, who: 0, text: 'Let\'s see how fair you look awake.' },
    ],
    calls: [{ t: 600, for: 80, text: 'BRAWL!' }],
    flashes: [540],
  },
  {
    title: 'Finders Keepers', stage: 'lagoon', pair: ['pan', 'goldilocks'], length: 690,
    cast: [
      [
        { t: 0, clip: 'walkF~treading-water', at: -4.2, to: L, turn: 0.9, face: { smile: 0.6 }, gaze: 'none' },
        { t: 150, clip: 'taunt~cocky-head-turn', rate: 0.5, at: L, turn: 0.85, face: { frown: 0.7 } },
        { t: 420, clip: 'idle~male-dynamic-pose', rate: 0.6, turn: 0.9, face: { smirk: 1 } },
        { t: 528, clip: 'superIntro', from: 20, rate: 0.6, turn: 0.95, face: SURE },
        { t: 610, clip: 'idle', turn: 0.9, face: SURE },
      ],
      [
        { t: 0, clip: 'win~sleeping-idle', at: 1.6, turn: 0.2, face: { closed: 1, smile: 0.4 }, gaze: 'none' },
        { t: 300, clip: 'idle~bored', at: 1.6, turn: 0.7, face: { smirk: 0.7 } },
        { t: 540, clip: 'idle', turn: 0.9, face: SURE },
      ],
    ],
    camera: [
      { t: 0, kind: 'est' },
      { t: 150, kind: 'single', who: 0 },
      { t: 300, kind: 'single', who: 1 },
      { t: 420, kind: 'close', who: 0 },
      { t: 540, kind: 'two' },
    ],
    lines: [
      { t: 14, for: 132, text: 'Peter came home to the lagoon and found that somebody had been sleeping in his hammock.' },
      { t: 162, for: 128, who: 0, text: 'Hey! Nobody sleeps in my hideout without asking.' },
      { t: 310, for: 104, who: 1, text: 'Too high. Then too wet. This one was just right.' },
      { t: 430, for: 104, who: 0, text: 'Finders keepers works both ways, you know.' },
    ],
    calls: [{ t: 600, for: 80, text: 'BRAWL!' }],
    flashes: [540],
  },
  {
    title: 'One Bite', stage: 'wood', pair: ['redhood', 'snowwhite'], length: 690,
    cast: [
      [
        { t: 0, clip: 'walkF~unarmed-walk-forward', at: -4.4, to: L, turn: 0.9, gaze: 'none' },
        { t: 150, clip: 'idle~neck-stretching', rate: 0.6, at: L, turn: 0.8, face: { frown: 0.5 } },
        { t: 420, clip: 'idle~angry', turn: 0.9, face: CROSS },
        { t: 528, clip: 'superIntro', from: 30, rate: 0.6, turn: 0.95, face: CROSS },
        { t: 610, clip: 'idle', turn: 0.9, face: CROSS },
      ],
      [
        { t: 0, clip: 'idle~idle', at: 1.6, turn: 0.4, face: { smile: 0.8 }, gaze: 'none' },
        { t: 150, clip: 'idle~idle', from: 40, turn: 0.75, face: { smile: 0.8 } },
        { t: 300, clip: 'taunt~pointing-gesture', rate: 0.5, turn: 0.85, face: { smirk: 1 } },
        { t: 540, clip: 'idle', turn: 0.9, face: SURE },
      ],
    ],
    camera: [
      { t: 0, kind: 'est' },
      { t: 150, kind: 'single', who: 1 },
      { t: 300, kind: 'single', who: 0 },
      { t: 420, kind: 'close', who: 1 },
      { t: 540, kind: 'two' },
    ],
    lines: [
      { t: 14, for: 132, text: 'Grandmother had one rule about the wood: never take food from a stranger who smiles too much.' },
      { t: 162, for: 128, who: 1, text: 'You look hungry, little hood. Just one bite.' },
      { t: 310, for: 104, who: 0, text: 'The last one who smiled like that had very big teeth.' },
      { t: 430, for: 104, who: 1, text: 'Oh, sweetie. I\'m much worse than a wolf.' },
    ],
    calls: [{ t: 600, for: 80, text: 'BRAWL!' }],
    flashes: [540],
  },
  {
    title: 'Five More Minutes', stage: 'hall', night: true, pair: ['pan', 'star'], length: 690,
    cast: [
      [
        { t: 0, clip: 'idle~floating', at: -2.6, to: L, turn: 0.6, face: { smile: 1 }, gaze: 'none' },
        { t: 150, clip: 'taunt~being-cocky', rate: 0.55, at: L, turn: 0.85, face: { smile: 1 } },
        { t: 420, clip: 'idle~male-dynamic-pose-2', rate: 0.6, turn: 0.9, face: { smirk: 1 } },
        { t: 540, clip: 'idle', turn: 0.9, face: SURE },
      ],
      [
        { t: 0, clip: 'idle~drunk-idle-variation', at: 1.6, turn: 0.25, face: { closed: 1 }, gaze: 'none' },
        { t: 150, clip: 'idle~drunk-idle-variation', from: 40, turn: 0.45, face: SLEEPY },
        { t: 300, clip: 'idle', turn: 0.8, face: { closed: 0.35, angry: 0.5 } },
        { t: 528, clip: 'superIntro', from: 10, rate: 0.6, turn: 0.95, face: { angry: 0.7, closed: 0.2 } },
        { t: 610, clip: 'idle', turn: 0.9, face: { angry: 0.6 } },
      ],
    ],
    camera: [
      { t: 0, kind: 'est' },
      { t: 150, kind: 'single', who: 0 },
      { t: 300, kind: 'single', who: 1 },
      { t: 420, kind: 'close', who: 1 },
      { t: 540, kind: 'two' },
    ],
    lines: [
      { t: 14, for: 132, text: 'Midnight in the Queen\'s hall. Everyone was asleep, until somebody started crowing at the window.' },
      { t: 162, for: 128, who: 0, text: 'Wake up! Come to Neverland. Nobody there ever has to sleep!' },
      { t: 310, for: 104, who: 1, text: 'That is the worst thing anyone has ever said to me.' },
      { t: 430, for: 104, who: 1, text: 'Five more minutes. Then you\'re done.' },
    ],
    calls: [{ t: 600, for: 80, text: 'BRAWL!' }],
    flashes: [540],
  },
];

/** The scene for this fight, if the two have one: `mirror` when the fight has them the other way round. */
export function storyFor(a: CharId, b: CharId): { story: Story; mirror: boolean } | null {
  for (const story of STORIES) {
    if (story.pair[0] === a && story.pair[1] === b) return { story, mirror: false };
    if (story.pair[0] === b && story.pair[1] === a) return { story, mirror: true };
  }
  return null;
}

const smooth = (t: number) => t * t * (3 - 2 * t);
const KIND = { est: 0, single: 1, close: 2, two: 3 };

/** One story, staged: the painted set, the two actors and the camera, posed for any frame. */
export class StoryScene {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(30, 16 / 9, 0.05, 80);
  readonly actors: { id: CharId; view: Fighter; holder: THREE.Group; shadow: THREE.Mesh; cues: Cue[] }[];
  private look = new THREE.Vector3();
  private framed = -1;
  private hold = { lookY: 0 };
  time = 0;
  private set: Scenery | null;

  constructor(readonly story: Story, assets: Partial<Record<CharId, FighterAsset>>, readonly mirror = false) {
    // the same set the fight will use (built or painted, as the Stage look says); it moves back to the arena after
    this.set = builtSet(story.stage);
    const { group, sky } = this.set ?? paintedStage(story.stage);
    this.scene.background = sky;
    this.scene.fog = this.set?.fog ?? null;
    this.scene.add(group);
    this.actors = story.pair.map((id, i) => {
      const view = new Fighter(assets[id]!, 0xffffff, { inked: true });
      const holder = new THREE.Group(), shadow = blobShadow();
      holder.add(view.root);
      this.scene.add(holder, shadow);
      return { id, view, holder, shadow, cues: story.cast[i] };
    });
  }

  /** Which way is the other side, for actor `i`: left actor faces +x. */
  private side(i: number) { return (i === 0 ? 1 : -1) * (this.mirror ? -1 : 1); }

  /** One frame on: actors, then the camera. Call once per frame, in order, so hair and cloth swing. */
  step(t = this.time + 1) {
    this.time = t;
    this.set?.tick(1 / 60);
    const head = (i: number) => this.actors[i].view.bone('Head')?.getWorldPosition(new THREE.Vector3()) ?? this.actors[i].holder.position.clone().setY(1.35);
    this.actors.forEach((actor, i) => {
      let k = 0;
      while (k + 1 < actor.cues.length && actor.cues[k + 1].t <= t) k++;
      const cue = actor.cues[k], next = actor.cues[k + 1];
      let at = 0, turn = 0.8;
      for (const c of actor.cues.slice(0, k + 1)) {
        if (c.at !== undefined) at = c.to !== undefined && c !== cue ? c.to : c.at;
        if (c.turn !== undefined) turn = c.turn;
      }
      const span = (next?.t ?? this.story.length) - cue.t;
      const x = cue.at !== undefined && cue.to !== undefined ? THREE.MathUtils.lerp(cue.at, cue.to, smooth(Math.min(1, (t - cue.t) / span))) : at;
      const s = this.side(i);
      actor.holder.position.set(x * (this.mirror ? -1 : 1), 0, 0);
      actor.view.root.rotation.y = s * turn * THREE.MathUtils.degToRad(82);
      const gaze = cue.gaze ?? 'other';
      actor.view.look(gaze === 'other' ? head(1 - i) : gaze === 'camera' ? this.camera.position.clone() : null, 0.85);
      actor.view.pose(cue.clip in actor.view.clips ? cue.clip : cue.clip.split('~')[0], (cue.from ?? 0) + (t - cue.t) * (cue.rate ?? 1), 1, t - cue.t < 2 ? 0 : 10);
      actor.view.setFace({ ...actor.view.faceAt(), ...cue.face });
      actor.shadow.position.set(actor.holder.position.x, 0.004, 0);
      actor.holder.updateWorldMatrix(true, true);
      actor.view.physics(1 / 60);
    });
    this.frame(t, head);
  }

  /** The camera: on a cut it sizes the shot up from where the actors are now, then pushes in slowly through it. */
  private frame(t: number, head: (i: number) => THREE.Vector3) {
    const shots = this.story.camera;
    let k = 0;
    while (k + 1 < shots.length && shots[k + 1].t <= t) k++;
    const shot = shots[k], end = shots[k + 1]?.t ?? this.story.length, u = smooth(Math.min(1, (t - shot.t) / Math.max(1, end - shot.t)));
    const who = shot.who ?? 0, me = head(who), other = head(1 - who), dir = Math.sign(other.x - me.x) || 1;
    const mid = (head(0).x + head(1).x) / 2;
    const cut = this.framed !== k;
    if (cut) {                                 // a cut: size this shot up once, so it doesn't swim with an idle
      this.framed = k;
      this.hold.lookY = me.y;
    }
    const y = this.hold.lookY;
    let eye: THREE.Vector3, look: THREE.Vector3, fov: number, roll = 0;
    switch (KIND[shot.kind]) {
      case 0:   // the place: high and wide, drifting in
        eye = new THREE.Vector3(mid * 0.3, 1.9 - 0.15 * u, 10.2 - 1.4 * u);
        look = new THREE.Vector3(mid * 0.4, 1.05, 0);
        fov = 34;
        break;
      case 1:   // over the other one's shoulder, at their eye height
        eye = new THREE.Vector3(other.x + dir * 0.35, y + 0.06, 3.0 - 0.45 * u);
        look = new THREE.Vector3(me.x + dir * 0.12, y - 0.12, 0);
        fov = 27;
        break;
      case 2:   // one face, close, from just their side of the middle; a slight tilt as they make up their mind
        eye = new THREE.Vector3(me.x + dir * 0.85, y + 0.02, 1.55 - 0.25 * u);
        look = new THREE.Vector3(me.x + dir * 0.06, y + 0.01, 0);
        fov = 24;
        roll = -dir * (0.03 + 0.03 * u);
        break;
      default:  // both of them, from low, the camera easing back to let them have the room
        eye = new THREE.Vector3(mid, 0.78 + 0.22 * u, 5.0 + 1.5 * u);
        look = new THREE.Vector3(mid, 1.08, 0);
        fov = 32;
    }
    if (cut) this.look.copy(look);
    else this.look.lerp(look, 0.12);
    this.camera.fov = fov;
    this.camera.position.copy(eye);
    this.camera.lookAt(this.look);
    this.camera.rotateZ(roll);
    this.camera.updateProjectionMatrix();
  }

  line(t = this.time) {
    const line = this.story.lines.find((l) => t >= l.t && t < l.t + l.for);
    return line ? { who: line.who === undefined ? undefined : this.actors[line.who].id, text: line.text.slice(0, Math.ceil((t - line.t) * 1.2)) } : null;
  }

  call(t = this.time) { return this.story.calls?.find((c) => t >= c.t && t < c.t + c.for)?.text ?? ''; }
  get done() { return this.time >= this.story.length; }
}
