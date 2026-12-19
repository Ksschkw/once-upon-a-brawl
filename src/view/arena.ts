// The fight as seen: runs the sim one frame at a time and dresses its state up. Shared by the game, the
// training room and the move viewer; menus, clocks and rounds belong to whoever owns the arena.
import * as THREE from 'three';
import type { HeadOnScreen } from './game/place';
import { APPLE_ARM, createGame, Fighter as SimFighter, Game, GameEvent, hitbox, hurtbox, MAX_HP, moveOf, STAGE_HALF, step, SUPER_FREEZE, world } from '../sim/game';
import { Box, CharId, ROSTER } from '../sim/moves';
import { hushVoices, playAnnouncer, playDeathAudio, playVoice, sayLine, speaking } from './audio';
import { LINES, type Line } from './lines';
import { Director } from './cinema';
import { Flourishes } from './flourish';
import { comboBlow, comboDepth, comboFace, comboFrame, comboName, comboPose, comboStart, namedBlow, namedLunge, namedPose, namedSpin, shortBlow, shortPose, type ComboView } from './combos';
import { Effects, sound } from './effects';
import { Fighter, FighterAsset, hover, loadFighterAsset, outlineUniforms } from './fighter';
import { CAST_IDS, CAST_KO, isCast, loadCastAsset } from './cast';
import { HelperViews, Ride, buildActor, HELPER_HEIGHT, loadHelpers } from './helpers';
import { AURA } from './hud';
import { illustrate, type Portrait } from './illustrate';
import { Ghosts, Particles, Trail } from './juice';
import { look } from './looks';
import { fonts, Overlay, type Title } from './overlay';
import { blobShadow, trainingStage } from './stage';
import { paintedStage, StageId } from './stages';
import { Ballroom } from './ball/hall';
import { band } from './ball/band';
import { stopMusic } from './audio';
import { cut, textureOf } from './paint';
import { builtSet } from './sets';
import { QueensHall } from './sets/queenshall';
import type { Scenery } from './sets/kit';

/** Nearly beaten, out of 1000. */
const LOW_HP = 300;
/** Frames of the finale: when the face shot starts, and when the walk starts. */
export const FINALE_FACE = 45, FINALE_WALK = 90;
/** A lost match opens before all that on the one who lost, lying there, while DEFEAT is called (frames before 0). */
export const FINALE_LOSER = 60;
/** They step off at full speed for half a second, then time runs down under them... */
export const FINALE_SLOW = FINALE_WALK + 35;
/** ...until the walk away stops dead: time has run out and the last picture holds, as a printed panel. */
export const FINALE_STILL = FINALE_SLOW + 25;
export const HIPS = 0.95, FACING_ANGLE = THREE.MathUtils.degToRad(72);
export const hexOf = (colour: string) => new THREE.Color(colour).getHex();

export interface Roster {
  assets: Record<CharId, FighterAsset>;
  helpers: Awaited<ReturnType<typeof loadHelpers>>;
  ids: CharId[];
}

/** Every fighter there is, in the order the select screens lay them out. */
export const ALL_IDS: CharId[] = ['goldilocks', 'snowwhite', 'pan', 'redhood', 'star', ...CAST_IDS];
const FILES: Record<string, string> = { goldilocks: 'goldilocks-mixamo', snowwhite: 'snowwhite-mixamo', pan: 'pan-mixamo', redhood: 'redhood-mixamo', star: 'star-mixamo' };

/** The props and the lettering the fights are painted with, and no fighter yet: they are loaded as they are chosen (loadFighters). */
export async function startRoster(step: (note: string) => void = () => {}): Promise<Roster> {
  const [helpers] = await Promise.all([loadHelpers().then((h) => { step('Gathering the props…'); return h; }), fonts()]);
  return { assets: {} as Roster['assets'], helpers, ids: ALL_IDS };
}

/** Brings these fighters in from disk (the ones already here are left alone). A fighter still in the workshop is simply not added. */
export async function loadFighters(roster: Pick<Roster, 'assets'>, ids: readonly CharId[], step: (note: string) => void = () => {}, goldilocks?: string) {
  await Promise.all(ids.filter((id) => !roster.assets[id]).map(async (id) => {
    const asset = await (isCast(id) ? loadCastAsset(id as never) : loadFighterAsset(id === 'goldilocks' && goldilocks ? goldilocks : FILES[id]!)).catch((e) => { console.warn(id, e); return null; });
    if (asset) roster.assets[id] = asset;
    step(`Waking ${ROSTER[id].name}…`);
  }));
}

/** Everything the fight needs from disk, all of the cast at once (the dev rooms). */
export async function loadRoster(goldilocks = 'goldilocks-mixamo', step: (note: string) => void = () => {}): Promise<Roster> {
  const roster = await startRoster(step);
  await loadFighters(roster, ALL_IDS, step, goldilocks);
  return { ...roster, ids: ALL_IDS.filter((id) => roster.assets[id]) };
}

/** Flips in the air. Only the picture turns: the arc, the timing and the boxes are the sim's, untouched.
 *  Backward: the light-footed ones, every time. Forward: anyone but Pan (who simply flies), on some jumps.
 *  The turn runs on the jump's own clock (frames gone over frames it will last, worked out from the height and the
 *  speed now, so it is the same either side of the top): slow off the ground, quick through the top as they tuck,
 *  slow again to open out, and upright a little before the feet touch. */
const FLIPPERS = new Set<CharId>(['pan', 'redhood', 'goldilocks', 'pinocchio', 'jack', 'duckling']);
const RISE_G = 13, FALL_G = 18;                       // the sim's pull going up and coming down, per frame
function flip(p: Game['f'][number], now: number) {
  if (p.state !== 'air' || p.y <= 0) return 0;
  const going = Math.sign(p.vx * p.facing);
  if (going === 0) return 0;
  if (going < 0 && !FLIPPERS.has(p.char)) return 0;
  if (going > 0) {
    if (p.char === 'pan') return 0;
    const took = now - p.frame;                         // the frame they left the ground: the same for the whole jump
    if (((took * 2654435761) >>> 0) % 100 >= 40) return 0;     // two jumps in five
  }
  const left = p.vy > 0
    ? p.vy / RISE_G + Math.sqrt((p.y + (p.vy * p.vy) / (2 * RISE_G)) / (FALL_G / 2))
    : (p.vy + Math.sqrt(p.vy * p.vy + 2 * FALL_G * p.y)) / FALL_G;
  const t = Math.min(1, p.frame / Math.max(1, (p.frame + left) * 0.9));
  const tuck = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;      // ease in and out: the tuck is the fast middle
  const turn = 0.35 * t + 0.65 * tuck;                                           // with an even turn under it, so it never stalls
  return Math.PI * 2 * turn * (going < 0 ? 1 : -1);    // the holder is mirrored for facing, so the sign is back or front either way
}

/** Default portrait framing and expression for character select cards and HUD health bars. */
export const CARD: Record<CharId, Partial<Portrait>> = {
  goldilocks: { clip: 'idle~fighting-idle', frame: 20, turn: 0.22, high: 0.08, face: { smile: 1 } },
  snowwhite: { clip: 'idle', frame: 0, turn: 0.26, high: 0.06, face: { smirk: 1 } },
  pan: { clip: 'taunt~being-cocky', frame: 30, turn: 0.2, high: 0.06, face: { smirk: 1 } },
  redhood: { clip: 'idle~angry', frame: 24, turn: 0.3, high: 0.1, face: { smirk: 1 } },
  star: { clip: 'idle', frame: 0, turn: 0.2, high: 0.08, face: { blink: 1, smile: 1 } },
  wolf: { clip: 'idle~mutant-breathing-idle', frame: 30, turn: 0.35, high: 0.04, crop: 'bust', room: 1.0, face: {} },
  pinocchio: { clip: 'idle~bouncing-fight-idle', frame: 20, turn: 0.3, high: 0.06, face: {} },
  santa: { clip: 'taunt~taunt-1', frame: 40, turn: 0.25, high: 0.06, face: {} },
  jack: { clip: 'idle~bouncing-fight-idle', frame: 20, turn: 0.3, high: 0.06, face: {} },
  duckling: { clip: 'idle~mutant-breathing-idle', frame: 30, turn: 0.3, high: 0.06, room: 1.5, face: {} },
};

/** Small head shots for the health bars. */
export function faceCards(renderer: THREE.WebGLRenderer, roster: Roster, ids: readonly CharId[] = roster.ids) {
  return Object.fromEntries(ids.filter((id) => roster.assets[id]).map((id) => [id, illustrate(renderer, roster.assets[id], {
    width: 192, height: 208, crop: 'face', colour: AURA[id], ...CARD[id],
  }).toDataURL()])) as Record<CharId, string>;
}

export function createRenderer() {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);     // at full size from the first frame, not a corner of the page
  document.body.prepend(renderer.domElement);
  return renderer;
}

/** The frame of each super wind-up that faces us best. */
const PORTRAIT: Partial<Record<CharId, number>> = { goldilocks: 62, redhood: 62, star: 60, pan: 70, snowwhite: 0, wolf: 30, pinocchio: 30, santa: 30, jack: 30, duckling: 30 };   // frames where the face is clear of arms and props

// ---------- sizes that swell a little past life: [bones, peak size], never more than SWELL_CAP ----------
const SWELL_CAP = 1.2;
const BIG: Record<string, [string[], number]> = {
  'snowwhite:5H': [['RightHand'], 1.35], 'snowwhite:236S': [['RightHand'], 1.6], 'snowwhite:6S': [['RightHand'], 1.3],
  'snowwhite:2H': [['RightHand'], 1.4], 'snowwhite:2S': [['RightHand', 'LeftHand'], 1.35], 'snowwhite:5S': [['RightHand', 'LeftHand'], 1.2],
  'snowwhite:super': [['RightHand', 'LeftHand'], 1.6], 'snowwhite:jH': [['RightHand', 'LeftHand'], 1.3], 'snowwhite:5L': [['LeftHand'], 1.25],
  'snowwhite:jD': [['RightFoot'], 1.35], 'pan:5H': [['LeftFoot'], 1.45], 'pan:jD': [['RightFoot'], 1.5], 'pan:2H': [['LeftFoot'], 1.35],
  'pan:22H': [['LeftFoot', 'RightFoot'], 1.6], 'pan:super': [['LeftFoot', 'RightFoot', 'LeftHand', 'RightHand'], 1.4],
  'redhood:5H': [['RightHand'], 1.45], 'redhood:5S': [['RightForeArm', 'RightHand'], 1.25], 'redhood:2H': [['RightLeg'], 1.25],
  'redhood:2S': [['RightHand'], 1.6], 'redhood:236S': [['LeftHand', 'RightHand'], 1.4], 'redhood:63214S': [['LeftHand', 'RightHand'], 1.35],
  'redhood:22S': [['LeftHand', 'RightHand'], 1.55], 'redhood:22H': [['RightFoot'], 1.5], 'redhood:jD': [['LeftFoot', 'RightFoot'], 1.4],
  'goldilocks:5L': [['LeftHand'], 1.35], 'goldilocks:jL': [['LeftFoot'], 1.35],
};

/** How far a nose grows on a move (metres past the face): Pinocchio lies, and it shows. */
const NOSE: Record<string, number> = { 'pinocchio:5S': 0.62, 'pinocchio:236S': 1.15, 'pinocchio:5H': 0.3 };

// ---------- sim state -> animation ----------
/** Knockouts keyed by us play through from the moment of the blow: [last frame in the air, frame to land on]. */
const KO: Record<CharId, [number, number]> = { goldilocks: [32, 40], snowwhite: [32, 42], pan: [40, 50], redhood: [34, 42], star: [34, 37], wolf: [30, 42], pinocchio: [30, 42], santa: [30, 42], jack: [30, 42], duckling: [30, 42] };
/** Knockouts whose own clip sits back into a chair that is not there: they tumble as usual and, once down, play
 *  their knockdown fall from where it tips over and stay lying on the floor. [frame to take it up at, frame to rest on] */
const KO_DOWN: Partial<Record<CharId, [number, number]>> = { star: [24, 44], goldilocks: [8, 34] };
/** Who nods off where they lie: a knockout, and her winning nap. */
const DREAMER = new Set<CharId>(['star']);
const STAND_IN: Record<string, string> = { ultra: 'super', jD: 'jH', runH: 'jH', jS: '6S', j236S: '236S', '22H': 'taunt', '22S': 'taunt', '63214S': 'taunt' };
export const INTRO = 150, INTRO_CLIP = 110;

/** Left standing a while, each of them fidgets in their own way: [clip, how much of it to play]. */
const QUIRK: Record<CharId, [string, number][]> = {
  goldilocks: [['idle~bored', 250]],                 // sways, sighs, checks the time
  snowwhite: [['taunt~yawn', 210]],                  // can't be bothered
  redhood: [['idle~neck-stretching', 192]],          // cracks her neck
  pan: [['taunt~being-cocky', 158]],                 // hands on hips, chin up
  star: [['idle~drunk-idle-variation', 238]],        // wobbles
  wolf: [['idle~mutant-idle', 320], ['taunt~mutant-roaring', 326]],                      // sniffs the air, then a roar at nothing
  pinocchio: [['taunt~robot-hip-hop-dance', 300], ['idle~zombie-idle', 220]],           // the clockwork runs on, then the strings sag
  santa: [['taunt~silly-dancing', 232], ['taunt~can-can', 222], ['taunt~chicken-dance', 288], ['taunt~hokey-pokey', 400], ['taunt~macarena-dance', 400], ['taunt~ymca-dance', 272]],   // whatever he feels like
  jack: [['taunt~pick-fruit', 374], ['idle~idle-1', 220]],                              // picks a bean off the air
  duckling: [['idle~nervously-look-around', 378], ['taunt~shaking-it-off', 352]],       // checks nobody is looking, shakes out his feathers
};
const QUIET = 270, QUIRK_GAP = 420;                // first fidget after 4.5 s still, then every 7 s or so

/** Wins that would leave them sitting or leaning on a chair that is not there get one that stands on its own. */
const WIN_CLIP: Partial<Record<CharId, string>> = { snowwhite: 'win~victory-idle' };
/** Wins played as a little routine, one clip after another: [clip, first frame, frames to play]. Snow White is above a
 *  fist pump: she blows the camera a kiss, smirks, then turns to it and stands like a portrait sitter, chin up. */
const WIN_ROUTINE: Partial<Record<CharId, [string, number, number][]>> = {
  snowwhite: [['super~blow-a-kiss', 0, 78], ['win~catwalk-idle-twist-r', 40, 999]],
};
/** Where a win routine is, this many frames in: [clip, frame], or null when there is none or its clips are missing. */
function routine(char: CharId, t: number, clips: Fighter['clips']): [string, number] | null {
  const steps = WIN_ROUTINE[char];
  if (!steps || steps.some(([c]) => !clips[c])) return null;
  for (const [clip, from, length] of steps) {
    if (t < length) return [clip, from + t];
    t -= length;
  }
  const [clip, from, length] = steps[steps.length - 1];
  return [clip, from + length];
}

/** Later rounds open on a quick taunt instead of the full walk-on. */
const ENCORE: Partial<Record<CharId, string>> = { goldilocks: 'taunt~stomping', snowwhite: 'taunt~angry-point', pan: 'taunt~cocky-head-turn', redhood: 'taunt~insult', wolf: 'taunt~roar', pinocchio: 'taunt~taunt-2', santa: 'taunt~silly-dancing-2', jack: 'taunt~threatening', duckling: 'taunt~shake-fist' };
/** How they celebrate the whole match, before they walk off. */
const CHAMPION: Partial<Record<CharId, string>> = { goldilocks: 'win~cheering', snowwhite: 'win~victory-idle', pan: 'win~rallying', redhood: 'win~cheering', wolf: 'win~roar', pinocchio: 'win~cheering', santa: 'win~silly-dancing', jack: 'win~watering', duckling: 'win~flexing-muscles' };
/** Wins that are one of several, chosen by when the match ended: Santa never wins the same silly way twice running. */
const WIN_PICKS: Partial<Record<CharId, string[]>> = {
  santa: ['win~silly-dancing', 'win~can-can', 'win~chicken-dance', 'win~gangnam-style', 'win~macarena-dance', 'win~hokey-pokey', 'win~ymca-dance', 'win~dancing-twerk', 'win~silly-dancing-2', 'win~booty-hip-hop-dance'],
  pinocchio: ['win~cheering', 'win~hip-hop-dancing', 'win~drinking'],
  jack: ['win~watering', 'win~pick-fruit-ground', 'win~fist-pump'],
  duckling: ['win~flexing-muscles', 'win~chicken-dance', 'win~super-excited', 'win~victory'],
};

/** How fast each walk and run plays against its own clip, so the planted foot keeps pace with the ground going by
 *  instead of skating: the fighter's speed over the speed the clip's standing foot slides back, measured from the
 *  clips. Peter Pan barely touches down, so his play as they are. */
const STRIDE: Partial<Record<CharId, { walkF: number; walkB: number; run: number }>> = {
  goldilocks: { walkF: 1.27, walkB: 0.86, run: 0.77 },
  snowwhite: { walkF: 0.9, walkB: 0.9, run: 1 },
  redhood: { walkF: 0.91, walkB: 0.92, run: 0.85 },
  star: { walkF: 0.88, walkB: 0.88, run: 0.85 },
};

const tipsy = new WeakMap<SimFighter, boolean>();
/** One knockout in three, Pinocchio staggers about drunk before he topples. Decided once per knockout, from when it started. */
function tipsyKo(p: SimFighter, g: Game, clips: Fighter['clips']): boolean {
  if (p.char !== 'pinocchio' || !clips['walkF~drunk-walk'] || p.hp > 0) { tipsy.delete(p); return false; }
  if (p.state !== 'airHit' && p.state !== 'ko') return tipsy.get(p) ?? false;
  if (!tipsy.has(p)) tipsy.set(p, (g.frame - p.frame) % 3 === 0);
  return tipsy.get(p)!;
}

/** Which clip, at which frame, eased in over how many frames. */
export function animationFor(p: SimFighter, g: Game, winner: boolean, clips: Fighter['clips'], intro = 0, encore = false): [string, number, number] {
  const keyed = !!clips.airHit && !!clips.superIntro;         // performances made for this fighter (the old rig has none)
  const ko = (isCast(p.char) && CAST_KO[p.char]) || KO[p.char];
  const down = KO_DOWN[p.char];
  if (keyed && down && p.state === 'ko') return ['down', Math.min(down[0] + p.frame, down[1]), 5];
  const tipsy = tipsyKo(p, g, clips);
  if (tipsy && p.state === 'airHit') return ['walkF~drunk-walk', p.frame * 1.2, 6];                  // blown back, still trying to walk it off
  if (tipsy && p.state === 'ko') return ['ko', ko[0] * 0.35 + p.frame, 8];                          // ...and then the legs go
  if (keyed && !down && p.hp <= 0 && p.state === 'airHit') return ['ko', Math.min(p.frame, ko[0]), 3];
  if (keyed && p.state === 'ko') return ['ko', ko[1] + p.frame, 4];
  if (winner && g.over > 50 && p.y === 0 && p.state !== 'attack') {
    const step = routine(p.char, g.over - 50, clips);
    if (step) return [step[0], step[1], 14];
    const picks = WIN_PICKS[p.char]?.filter((c) => clips[c]);
    const won = picks?.length ? picks[((g.frame - g.over) >>> 0) % picks.length] : WIN_CLIP[p.char];
    return [won && clips[won] ? won : 'win', g.over - 50, 12];
  }
  const opener = encore && clips[ENCORE[p.char] ?? ''] ? ENCORE[p.char]! : 'intro';
  if (intro > INTRO - INTRO_CLIP && clips[opener]) return [opener, INTRO - intro, encore ? 8 : 0];
  if (g.hitstop > 0 && p.state === 'attack' && moveOf(p)?.isSuper && p.frame <= 1 && clips.superIntro) return ['superIntro', SUPER_FREEZE - g.hitstop, 4];
  switch (p.state) {
    case 'attack': {
      // guarded: the arm follows through, then they come back to their stance instead of acting out the rest
      const stopped = p.guardedAt ? moveOf(p) : null;
      if (stopped && (stopped.rehit || stopped.cinema) && p.frame > p.guardedAt + 7) return ['idle', g.frame, 12];
    }
      if (p.move === 'combo') return comboPose(p.char, p.frame, (c) => !!clips[c]);
      if (p.move === 'ex') {
        const ex = moveOf(p)!, short = shortPose(p.char, p.frame, p.struck > 0, ex.startup + (ex.trigger ?? 0), (c) => !!clips[c], g.frame);
        if (short) return short;
      }
      { const named = namedPose(p.char, p.move, p.frame, (c) => !!clips[c]); if (named) return named; }
      { const kick = KICK[`${p.char}:${p.move}`]; if (kick && clips[kick]) return [kick, windup(p), p.move === '2L' || p.move === 'jL' ? 2 : 4]; }
      return [clips[p.move] ? p.move : STAND_IN[p.move] ?? 'taunt', windup(p), p.move === '5L' || p.move === '2L' || p.move === 'jL' ? 2 : 4];
    case 'hit': return [p.heavy ? 'hitHeavy' : 'hit', (p.frame * (p.heavy ? 34 : 30)) / Math.max(p.stun, 1), 2];
    case 'block': return [p.crouching ? 'crouchBlock' : 'block', p.frame, 3];
    case 'air': return p.vy < -35 && clips.fall ? ['fall', p.frame, 5] : ['jump', p.frame, 3];
    case 'land': return ['land', p.frame * 2.5, 3];
    case 'idle': return ['idle', g.frame, 6];
    case 'walkF': case 'walkB': case 'run': return [p.state, p.frame * (STRIDE[p.char]?.[p.state] ?? 1), 5];
    case 'crouch': return ['crouch', p.frame, 4];
    // the fall is read off how fast the body rises or drops, so every launch height plays the whole performance
    case 'airHit': return keyed ? ['airHit', p.frame <= 6 ? p.frame : THREE.MathUtils.clamp(28 - p.vy * 0.12, 8, 50), 2] : ['hitHeavy', 10 + Math.min(p.frame * 0.3, 8), 3];
    case 'down': return keyed ? ['down', p.frame, 3] : ['down', 24 + Math.min(p.frame, 10), 0];
    case 'ko': return ['ko', 42 + Math.min(p.frame, 18), 0];
    case 'getup': return ['getup', p.frame, keyed ? 4 : 6];
    default: return [p.state, p.frame, 4];                      // backdash, prejump
  }
}

/** Kicks: the clip each fighter's low and air kicks play. Their own keyed pokes and swings stay for the moves that hold a
 *  weapon; a kick is a kick, with the blow on the foot (the hit spark finds the nearest limb tip). */
const KICK: Record<string, string> = {
  'goldilocks:2L': '2L~mixamo', 'goldilocks:jL': 'jL~mixamo',
  'snowwhite:2L': '2L~mixamo', 'snowwhite:jL': 'jL~mixamo',
  'redhood:2L': '2L~mixamo', 'redhood:jL': 'jL~mixamo',
  'pan:2L': '2L~mma-kick', 'pan:jL': 'jL~mixamo', 'pan:5H': '5H~spin-flip-kick',
};

/** Moves whose wind-up is drawn out in the sim: the frame of their clip the blow lands on. The clip's draw-back is played
 *  slower to fill the longer startup, then the follow-through at its own pace. */
const WINDUP: Record<string, { clipHit: number; clipEnd: number }> = { 'snowwhite:5L': { clipHit: 6, clipEnd: 17 } };
function windup(p: SimFighter): number {
  const w = WINDUP[`${p.char}:${p.move}`], move = moveOf(p);
  if (!w || !move) return p.frame;
  const total = move.startup + move.active + move.recovery;
  return p.frame <= move.startup ? (p.frame * w.clipHit) / move.startup : w.clipHit + ((p.frame - move.startup) * (w.clipEnd - w.clipHit)) / Math.max(1, total - move.startup);
}

export function phase(p: SimFighter): string {
  const move = moveOf(p);
  if (move) {
    const [from, to] = move.counter ?? [0, -1];
    if (move.counter && p.frame >= from && p.frame <= to) return 'guard';
    return p.frame <= move.startup ? 'startup' : p.frame <= move.startup + move.active ? 'active' : 'recovery';
  }
  if (p.state === 'hit' || p.state === 'block') return p.state;
  return p.state === 'airHit' || p.state === 'down' || p.state === 'getup' || p.state === 'ko' ? 'down' : 'idle';
}
export const within = (frame: number, w?: [number, number]) => !!w && frame >= w[0] && frame <= w[1];

interface Side { char: CharId; view: Fighter; holder: THREE.Group; tumble: THREE.Group; ghosts: Ghosts; trail: Trail; flash: number; flashColour: number; tilt: number; spin: number; lean: number; still: number; quirks: number; float: number; sunk: number; from: THREE.Vector3; to: THREE.Vector3; shown: THREE.Vector3 }

/** What can touch the floor first in a fall, and how far the flesh reaches past the joint. */
const TOUCH: [string, number][] = [['Hips', 0.13], ['Spine2', 0.13], ['Head', 0.14], ['LeftHand', 0.05], ['RightHand', 0.05], ['LeftForeArm', 0.05], ['RightForeArm', 0.05], ['LeftLeg', 0.07], ['RightLeg', 0.07], ['LeftFoot', 0.07], ['RightFoot', 0.07]];
const touching = new THREE.Vector3();

export class Arena {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(30, 1, 0.1, 80);
  readonly overlay = new Overlay();
  game!: Game;
  sides: Side[] = [];
  /** The move viewers switch this off, so a fighter holding still for study stays still. */
  fidgets = true;
  boxes = false;
  /** Frames of the walk-on left before the fight starts; inputs are ignored meanwhile. */
  intro = 0;
  /** How many of the two have said their opening line. */
  spoken = 0;
  /** Whether this opening has the two lines, and how long it has waited on them. */
  talk = false;
  /** What each of them says in it: the same words the balloons show. */
  openers: [Line, Line] | null = null;
  private cornered = [false, false];   // has said their nearly-beaten line this round
  /** Set by the game while a speech balloon still has words to show: the count holds before BRAWL for it too. */
  chatting = false;
  held = 0;
  private chattedAt = 0;      // the sim frame the announcer last chimed in on his own
  /** Set for the second round on: they open on a taunt rather than the full walk-on. */
  encore = false;
  koTime = 0;
  /** Squash and stretch, and hands or feet swelling on big moves; off (F8 in the game) to judge the plain animation. */
  static stretchy = true;
  koFlash = false;         // the knockout came off a special or a super: colour and slow motion, not black and white
  /** The last word of a match: the winner is shot from a few angles, then walks off in slow motion. */
  finale: { who: number; t: number } | null = null;
  /** Whether the latest sim frame has been drawn: draws between sim frames slide the fighters between them. */
  private drawn = false;
  private lastDraw = 0;
  picks: [CharId, CharId] = ['goldilocks', 'snowwhite'];
  /** Pictures for the super cut-in, made as needed. */
  private art = new Map<CharId, HTMLCanvasElement>();

  readonly effects = new Effects(this.scene);
  private particles = new Particles();
  private helpers: HelperViews;
  private director: Director;
  private titling: Title | null = null;                    // the super being performed, for its name card
  private dim = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), new THREE.MeshBasicMaterial({ color: 0x0a0514, transparent: true, opacity: 0, depthWrite: false, fog: false }));
  private backdrop?: THREE.Group;
  private shadows = [blobShadow(), blobShadow()];
  private shields = [this.effects.shield(), this.effects.shield()];
  private punch = 0; private kick = 0; private roll = 0;
  /** The camera's jolt: knocked along the blow (the way the victim flies, a little down), sprung back with a wobble. */
  private jolt = { x: 0, y: 0, vx: 0, vy: 0 };
  private hitDim = 0; private hitSpeed = 0; private dashLines = 0;
  private superWho = 0; private superOn = false;
  private shot?: ReturnType<Director['tick']>;          // set while a super scene is playing
  private eye = new THREE.Vector3(0, 1.05, 6); private target = new THREE.Vector3(0, 0.76, 0);
  private cameraX = 0; private cameraZ = 6;
  private apples: { group: THREE.Group; prop: THREE.Group; glow: THREE.SpriteMaterial }[] = [];
  private flourishes = new Flourishes();
  private boxPool: { line: THREE.LineSegments; fill: THREE.Mesh }[] = [];
  private boxGroup = new THREE.Group();

  constructor(readonly renderer: THREE.WebGLRenderer, readonly roster: Roster) {
    this.helpers = new HelperViews(roster.helpers, (x, n, spread) => this.particles.dust(x, n, spread));
    this.director = new Director(this.scene, roster.helpers, this.helpers, {
      hit: (x, y, big, dir) => {
        this.effects.hit(big ? 'super' : 'heavy', x, y, dir, this.picks[this.game.cinema?.who ?? 0]);
        this.particles.streaks(x, y, dir, 0xffc56a, big ? 16 : 8, big ? 1.4 : 0.8);
        sound(big ? 'heavy' : 'hit', this.picks[this.game.cinema?.who ?? 0]);
      },
      word: (text, x, y, colour) => {                      // tagged on the glass, so a close-up cannot blow it up
        const at = new THREE.Vector3(x, y, 0.4).project(this.camera);
        this.overlay.tag(text, (at.x + 1) / 2, (1 - at.y) / 2, colour);
      },
      card: (text, colour) => this.overlay.card(text, colour),
      title: () => this.overlay.title(this.titling),
      titleOff: () => this.overlay.title(null),
      flash: (colour, strength) => this.overlay.screenFlash(colour, strength),
      shake: (amount) => (this.effects.shake = Math.max(this.effects.shake, amount)),
      ring: (x, y, colour, size) => this.particles.ring(x, y, hexOf(colour), size, y < 0.2),
      burst: (x, y, colour, count) => this.particles.streaks(x, y, 1, hexOf(colour), count, 2),
      dust: (x, count) => this.particles.dust(x, count, 0.9),
      sound: (kind) => sound(kind, this.picks[this.game.cinema?.who ?? 0]),
      speed: (opacity) => this.overlay.speed(opacity),
    }, FACING_ANGLE, HIPS);
    this.dim.position.z = -0.9;
    this.dim.renderOrder = -1;
    this.scene.add(this.flourishes.group, this.particles.group, this.helpers.group, this.dim, this.boxGroup, ...this.shadows);
    const resize = () => {
      renderer.setSize(window.innerWidth, window.innerHeight);
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      outlineUniforms.uAspect.value = this.camera.aspect;
    };
    window.addEventListener('resize', resize);
    resize();
    this.setStage('training');
  }

  /** The ballroom, built the first time someone goes dancing. */
  ballroom: Ballroom | null = null;
  stage: StageId | 'training' = 'training';

  /** The built set on show, if the stage has one. */
  private set: Scenery | null = null;

  setStage(id: StageId | 'training') {
    if (this.backdrop) this.scene.remove(this.backdrop);
    this.set = null;
    if (this.stage === 'ball' && id !== 'ball') band.end();
    this.stage = id;
    if (id === 'ball') {
      this.ballroom ??= new Ballroom();
      this.ballroom.reset();
      this.backdrop = this.ballroom.group;
      this.scene.background = this.ballroom.sky;
      this.scene.fog = null;
      stopMusic(0.8);
      band.begin();
    } else if (id === 'training') {
      this.backdrop = trainingStage();
      this.scene.background = new THREE.Color(0x2b3346);
      this.scene.fog = new THREE.Fog(0x2b3346, 12, 30);
    } else if ((this.set = builtSet(id))) {
      this.backdrop = this.set.group;
      this.scene.background = this.set.sky;
      this.scene.fog = this.set.fog ?? null;
    } else {
      const { group, sky } = paintedStage(id);
      this.backdrop = group;
      this.scene.background = sky;
      this.scene.fog = null;
    }
    this.scene.add(this.backdrop);
  }

  /** The announcer is the Magic Mirror: it only speaks in the Queen's Hall, and its face wakes in the glass to do it. */
  private announce(context?: string, cooldownMs = 12000) {
    if (this.stage !== 'hall' || !(this.set instanceof QueensHall)) return false;
    if (!playAnnouncer(context, cooldownMs)) return false;
    this.set.speak(3.4);
    return true;
  }

  private dress(i: number, char: CharId) {
    const old = this.sides[i];
    if (old) this.scene.remove(old.holder, old.ghosts.group, old.trail.mesh);
    const asset = this.roster.assets[char];
    const view = new Fighter(asset, 0xffffff, { second: i === 1 && this.sides[0]?.char === char });      // a mirror match: the second one wears their other colours
    view.root.rotation.y = FACING_ANGLE;
    view.root.position.y = -HIPS;
    const tumble = new THREE.Group();                                       // turns her about the hips when launched
    tumble.position.y = HIPS;
    tumble.add(view.root);
    const holder = new THREE.Group();                                       // facing left is the mirror image, as in 2D fighters
    holder.add(tumble);
    holder.visible = false;                                                 // until their first posed frame: not both at the origin in the bind pose
    const side: Side = { char, view, holder, tumble, ghosts: new Ghosts(asset), trail: new Trail(), flash: 0, flashColour: 0xffffff, tilt: 0, spin: 0, lean: 0, still: 0, quirks: 0, float: 0, sunk: 0, from: new THREE.Vector3(), to: new THREE.Vector3(), shown: new THREE.Vector3(NaN, NaN, NaN) };
    this.scene.add(holder, side.ghosts.group, side.trail.mesh);
    this.sides[i] = side;
  }

  /** A fresh fight. */
  /** A press while the first is still talking: they are cut off, and the other one answers. */
  answer() {
    if (!this.talk || this.spoken !== 1 || this.intro <= 6) return false;
    hushVoices();
    this.spoken = 2;
    this.open(1);
    return true;
  }
  /** The player pressed through the opening: the lines stop and the count goes straight to BRAWL. */
  skipIntro() {
    if (this.intro <= 36) return false;
    this.talk = false;
    this.chatting = false;
    this.spoken = 2;
    this.intro = 36;
    hushVoices();
    return true;
  }

  /** Back to plain colour and full speed: no knockout slow-motion, no finale, no printed still. Leaving a match at any
   *  point (quit, menu, rematch) calls this, so nothing of the last picture's grading stays on the next screen. */
  clearLook() {
    this.koTime = 0;
    this.koFlash = false;
    this.finale = null;
    this.stilled = false;
    this.renderer.domElement.style.filter = this.graded = '';
    document.body.classList.remove('still-frame');
    this.overlay.cinema(false);
    this.overlay.speed(0);
  }

  /** Where a fighter's mouth is on screen, in pixels, for a speech balloon to point at. */
  mouthOnScreen(side: 0 | 1): [number, number] | null {
    const head = this.sides[side]?.view.bone('Head')?.getWorldPosition(new THREE.Vector3());
    if (!head) return null;
    const p = head.add(new THREE.Vector3(0, 0.08, 0.1)).project(this.camera);
    if (p.z > 1) return null;
    return [(p.x * 0.5 + 0.5) * window.innerWidth, (-p.y * 0.5 + 0.5) * window.innerHeight];
  }

  /** A fighter's head on screen, in pixels: its middle, its size and which way they face, for a balloon to keep clear of. */
  headOnScreen(side: 0 | 1): HeadOnScreen | null {
    const bone = this.sides[side]?.view.bone('Head')?.getWorldPosition(new THREE.Vector3());
    if (!bone) return null;
    const W = window.innerWidth, H = window.innerHeight;
    const px = (v: THREE.Vector3): [number, number, number] => { const p = v.project(this.camera); return [(p.x * 0.5 + 0.5) * W, (-p.y * 0.5 + 0.5) * H, p.z]; };
    const mid = bone.clone().add(new THREE.Vector3(0, 0.1, 0));
    const [x, y, z] = px(mid.clone());
    if (z > 1) return null;
    const top = px(mid.clone().add(new THREE.Vector3(0, 0.14, 0)));
    const ahead = px(mid.clone().add(new THREE.Vector3((this.game?.f[side]?.facing ?? (side ? -1 : 1)) * 0.3, 0, 0)));
    return { x, y, r: Math.hypot(top[0] - x, top[1] - y), dir: ahead[0] >= x ? 1 : -1 };
  }

  setup(picks: [CharId, CharId], training: boolean, intro = 0, talk = false) {
    this.picks = picks;
    this.drawn = false;
    this.dress(0, picks[0]);
    this.dress(1, picks[1]);
    this.game = createGame(training, picks[0], picks[1]);
    this.intro = intro;
    this.spoken = 0;
    this.talk = talk;
    this.held = 0;
    this.chattedAt = 0;
    this.cornered = [false, false];
    this.clearLook();
    this.flourishes.hide();
    this.stopScene();
    this.superOn = false;
    this.punch = this.kick = this.roll = this.hitDim = this.hitSpeed = this.dashLines = 0;
    for (const side of this.sides) side.lean = 0;
    for (const zs of this.dreams) for (const d of zs) { d.age = 999; d.z.visible = false; }
    this.jolt = { x: 0, y: 0, vx: 0, vy: 0 };
    this.overlay.clear();
    this.cameraZ = 6;
    this.cameraX = 0;
  }

  private card(id: CharId) {
    let art = this.art.get(id);
    if (!art) this.art.set(id, (art = illustrate(this.renderer, this.roster.assets[id], { width: 520, height: 360, crop: 'face', colour: AURA[id], clip: 'superIntro', frame: PORTRAIT[id] ?? 40, face: id === 'goldilocks' ? { smirk: 1, angry: 0.3 } : { angry: 1, open: 1 } })));
    return art;
  }

  // ---------- events -> juice ----------
  /**
   * Where a blow really lands: the end of the attacker's fist, foot or weapon that is nearest the victim's body (the
   * swinging one first), stopped at the front of the body, instead of a point between the two fighters.
   */
  private contact(striker: Side, victim: Side, dir: number, x: number, y: number): [number, number] {
    const hips = victim.view.bone('Hips')?.getWorldPosition(new THREE.Vector3());
    const head = victim.view.bone('Head')?.getWorldPosition(new THREE.Vector3());
    if (!hips || !head) return [x, y];
    const ends: THREE.Vector3[] = [];
    const swing = striker.trail.tip();
    for (const [a, b] of [['LeftForeArm', 'LeftHand'], ['RightForeArm', 'RightHand'], ['LeftLeg', 'LeftFoot'], ['RightLeg', 'RightFoot']]) {
      const from = striker.view.bone(a!)?.getWorldPosition(new THREE.Vector3()), to = striker.view.bone(b!)?.getWorldPosition(new THREE.Vector3());
      if (from && to) ends.push(to.clone().addScaledVector(to.clone().sub(from).normalize(), 0.08));
    }
    const weapon = striker.view.weaponEnds();
    if (weapon) ends.push(weapon[1]);
    // how far an end is from the body: across to its middle line, and above the head or below the hips
    const away = (p: THREE.Vector3) => Math.abs(p.x - hips.x) + Math.max(0, p.y - head.y - 0.15) + Math.max(0, hips.y - 0.75 - p.y);
    let best = swing && away(swing) < 0.9 ? swing : null;
    for (const p of ends) if (!best || away(p) < away(best) - 0.12) best = p;
    if (!best || away(best) > 1.1) return [x, y];
    const front = hips.x - dir * 0.14;                                  // no deeper than the front of the body
    const cx = dir > 0 ? Math.min(best.x, front) : Math.max(best.x, front);
    return [cx, Math.min(head.y + 0.1, Math.max(0.15, best.y))];
  }

  private feel(e: GameEvent) {
    const { effects, particles, overlay, game } = this;
    const victim = this.sides[e.who], dir = game.f[1 - e.who].facing;
    const struckBy = e.type === 'hit' || e.type === 'sweet' || e.type === 'ko' || e.type === 'block';
    const [x, y] = struckBy && this.sides[1 - e.who] ? this.contact(this.sides[1 - e.who]!, victim, dir, e.x / 1000, e.y / 1000) : [e.x / 1000, e.y / 1000];
    const light = (colour: number, frames: number) => { victim.flash = frames; victim.flashColour = colour; };
    const hurt = (size: number) => {
      this.punch = Math.max(this.punch, size);
      this.kick += dir * size * 0.95;
      const up = e.type !== 'block' && game.f[e.who].vy > 0 ? 0.55 : -0.3;     // a launcher throws the view up with it
      this.jolt.vx += dir * size * 0.9;
      this.jolt.vy += up * size * 0.9;
    };
    switch (e.type) {
      case 'bounce':
        particles.dust(x, 16, 0.9);
        particles.ring(x, 0, 0xffe2b0, 1.3, true);
        effects.shake = Math.max(effects.shake, 0.06);
        this.punch = Math.max(this.punch, 0.05);
        sound('heavy');
        return;
      case 'block':
        effects.block(x + dir * -0.05, y, e.heavy, dir);
        effects.word('GUARD', x, y + 0.62, '#57c7ff', 1.15);
        particles.ring(x, y, 0x8fe0ff, 0.6);
        light(0x2f8cff, 16);
        hurt(0.02);
        sound('block', game.f[1 - e.who].char);
        return;
      case 'armor':
        effects.hit('light', x, y, dir, game.f[1 - e.who].char);
        effects.burst(x, y, 0xff9a2a, 1.0);
        particles.ring(x, y, 0xff9a2a, 0.8);
        effects.word('ARMOUR!', x, y + 0.55, '#ffb347');
        light(0xff8a1f, 14);
        hurt(0.04);
        sound('heavy', game.f[1 - e.who].char);
        return;
      case 'counter':
        effects.word('MIRRORED!', x, y + 0.7, '#8ff0ff');
        effects.burst(x, y, 0x8ff0ff, 1.4);
        particles.ring(x, y, 0x8ff0ff, 1.5);
        overlay.screenFlash('#bff4ff', 0.7);
        sound('super', game.f[e.who].char);
        playVoice(game.f[e.who].char, LINES[game.f[e.who].char].some((l) => l.when === 'mirror') ? 'mirror' : 'comedy', 1200);
        return;
      case 'super': {
        this.superWho = e.who;
        this.superOn = true;
        const p = game.f[e.who];
        this.titling = { id: p.char, name: ROSTER[p.char].name, move: p.move === 'ultra' ? ROSTER[p.char].ultraName : ROSTER[p.char].superName, aura: AURA[p.char], art: this.card(p.char), right: e.who === 1 };
        overlay.title(this.titling);
        overlay.screenFlash('#ffffff', 0.85);
        sound('super', p.char);
        playVoice(p.char, p.move === 'ultra' ? 'ultra' : 'super', 300);
        return;
      }
      case 'cinema': {
        const c = game.cinema!, a = game.f[c.who];
        for (const side of this.sides) { side.tilt = side.tumble.rotation.z = 0; side.trail.sample(side.view, null); side.ghosts.show(null); side.ghosts.group.visible = side.trail.mesh.visible = false; side.view.flash(0, 0); side.view.bulge([], 1); }
        for (const guard of this.shields) guard.visible = false;
        this.superOn = false;
        this.overlay.clear();
        this.overlay.screenFlash('#ffffff', 1);
        this.director.start(c, a.x / 1000, a.facing, this.backdrop);
        document.body.classList.add('scene');
        sound('super', a.char);
        return;
      }
      case 'maxBreak': {                                  // knocked out of MAX: the glow cracks off them in shards
        const colour = hexOf(AURA[game.f[e.who].char]);
        const rand = (a: number, b: number) => a + Math.random() * (b - a);
        for (let k = 0; k < 12; k++) effects.fling('shard', x + rand(-0.25, 0.25), y + rand(-0.4, 0.4), { size: rand(0.08, 0.16), vx: rand(-0.035, 0.035), vy: rand(0.0, 0.04), spin: rand(-0.3, 0.3), gravity: 0.0018, life: 30, add: true }, colour);
        particles.ring(x, y, colour, 1.0);
        return;
      }
      case 'max': {
        const colour = AURA[game.f[e.who].char];
        effects.word('MAX!', x, 2.1, colour);
        particles.ring(x, 0.9, hexOf(colour), 1.6);
        overlay.screenFlash(colour, 0.45);
        this.punch = 0.07;
        sound('super', game.f[e.who].char);
        return;
      }
      case 'ex': {                                      // a short ultimate: a quick white flash and a ring in their colour, no title
        const p = game.f[e.who], aura = hexOf(AURA[p.char]);
        overlay.screenFlash('#ffffff', 0.5);
        particles.ring(p.x / 1000, 0, aura, 1.6, true);
        particles.ring(p.x / 1000, 1.1, aura, 1.0);
        sound('super', p.char);
        return;
      }
      case 'combo': {                                   // light, heavy, special: the fighter's own finisher
        const p = game.f[e.who];
        overlay.special(e.who, comboName(p.char), AURA[p.char], p.char);
        playVoice(p.char, 'special', 1800, p.move);
        comboStart(p.char, p.x / 1000, 1.1, this.comboView);
        return;
      }
      case 'trap':
        particles.dust(x, 5, 0.25);
        sound('swing');
        return;
      default: break;
    }
    const big = e.heavy || e.type !== 'hit' || e.tag === 'COUNTER';
    const striker = game.f[1 - e.who], classic = look('hits') === 'classic';
    const power = e.type === 'ko' ? 'ko' : e.type === 'sweet' || e.tag === 'COUNTER' || moveOf(striker)?.isSuper ? 'super' : big ? 'heavy' : 'light';
    effects.hit(power, x, y, dir, striker.char, this.sides[1 - e.who]?.trail.heading());
    particles.streaks(x, y, dir, e.type === 'sweet' ? 0xfff2a0 : 0xffc56a, big ? 18 : 4, big ? 1.5 : 0.5);
    if (big) {
      const tint = e.type === 'sweet' ? 0xfff2a0 : e.tag === 'COUNTER' ? 0xff4438 : 0xff9e3a;
      if (classic) {                                   // the newer styles paint their own bursts
        particles.rays(x, y, dir, tint, e.type === 'ko' ? 28 : 20, e.type === 'ko' ? 2.5 : 2.1);
        particles.bolt(x, y, tint, e.type === 'sweet' ? 1.45 : 1.05);
      }
      this.hitDim = Math.max(this.hitDim, e.type === 'ko' ? 16 : e.type === 'sweet' || e.tag === 'COUNTER' ? 14 : 11);
      this.hitSpeed = Math.max(this.hitSpeed, e.type === 'ko' ? 16 : e.type === 'sweet' || e.tag === 'COUNTER' ? 14 : 10);
      this.roll = -dir * 0.032;
    }
    light(0xffffff, big ? 8 : 4);
    hurt(big ? 0.135 : 0.038);
    const flurry = moveOf(striker);
    if (striker.move === '22L' || striker.move === 'LLLH') namedBlow(striker.char, striker.move, Math.max(0, striker.struck - 1), !flurry?.rehit || (!!flurry.finale && striker.frame >= flurry.finale.at), x, y, dir, this.comboView);
    if (striker.move === 'ex' && flurry) {
      if (striker.struck === 1) {                      // the trigger landed: the name goes up and the rest plays out
        overlay.special(1 - e.who, flurry.name.toUpperCase(), AURA[striker.char], striker.char);
        playVoice(striker.char, 'special', 900, striker.move);
      }
      shortBlow(striker.char, striker.struck - 1, !!flurry.finale && striker.frame >= flurry.finale.at, x, y, dir, this.comboView);
    }
    if (striker.move === 'combo' && flurry) comboBlow(striker.char, striker.struck - 1, !!flurry.finale && striker.frame >= flurry.finale.at, x, y, dir, this.comboView);
    if (e.tag === 'COUNTER') {
      effects.word('COUNTER!', x, y + 0.55, '#ff5a4a');
      particles.bolt(x, y, 0xff4438, 1.5);
      overlay.screenFlash('#ff3b2f', 0.38);
      this.punch = Math.max(this.punch, 0.16);
      this.kick += dir * 0.08;
      this.roll = -dir * 0.075;
      playVoice(game.f[1 - e.who].char, 'comedy', 3000);
      this.announce('counter', 4000);
    } else if (e.tag === 'PUNISH') {
      effects.word('PUNISH!', x, y + 0.55, '#c9a2ff');
      playVoice(game.f[1 - e.who].char, 'comedy', 3500);
    }
    if (e.type === 'sweet') {
      effects.word('JUST RIGHT!', x, y + 0.75);
      particles.bolt(x, y, 0xffd83a, 1.65);
      this.punch = Math.max(this.punch, 0.17);
      this.roll = -dir * 0.055;
      this.announce('sweet', 4000);
      playVoice(game.f[e.who].char, 'comedy', 6000);
    }
    if (e.type === 'ko') {
      this.koTime = 100;
      const finisher = moveOf(striker);
      this.koFlash = !!game.cinema || !!finisher?.special || !!finisher?.isSuper;
      overlay.screenFlash('#ffffff', 1);
      if (classic) effects.burst(x, y, 0xffffff, 2.2);
      particles.bolt(x, y, 0xffffff, classic ? 2.3 : 1.6);
      particles.streaks(x, y, dir, 0xffffff, 30, 2.4);
      this.punch = Math.max(this.punch, 0.2);
      this.roll = -dir * 0.08;
      sound('big', striker.char);
      playDeathAudio(game.f[e.who].char);
      window.setTimeout(() => this.announce('ko', 4000), 550);
    } else if (big) {
      playVoice(game.f[e.who].char, 'hurt', 2500);
    }
    sound(big ? 'heavy' : 'hit', striker.char);
  }

  private swell(side: Side, p: SimFighter) {
    const move = moveOf(p);
    if (p.char === 'pinocchio') {
      // the nose pays out through the wind-up, stays out while the blow is live, and draws back in the recovery
      const reach = move ? NOSE[`pinocchio:${p.move}`] ?? 0 : 0;
      const out = move ? move.startup + move.active + 3 : 0;
      const t = !move ? 0 : p.frame <= move.startup ? Math.max(0, 1 - (move.startup - p.frame) / 9) ** 1.5 : p.frame <= out ? 1 : Math.max(0, 1 - (p.frame - out) / 12);
      side.view.nose(reach * t);
    }
    // never while the camera is close (a super's scene, a cinema): a foot filling the frame is not a blow, it is a bug
    const big = move && !move.isSuper && !this.game.cinema && !this.director.running && BIG[`${p.char}:${p.move}`];
    if (!move || !big || !Arena.stretchy) return side.view.bulge([], 1);
    const out = move.startup + move.active + 3;
    const t = p.frame <= move.startup ? Math.max(0, 1 - (move.startup - p.frame) / 6) : p.frame <= out ? 1 : Math.max(0, 1 - (p.frame - out) / 8);
    side.view.bulge(big[0], 1 + (Math.min(big[1], p.char === 'snowwhite' && p.move === '5L' ? 1.25 : SWELL_CAP) - 1) * t);
  }

  /** One of them says their opening line. */
  private open(side: 0 | 1) { if (this.openers) sayLine(this.picks[side], this.openers[side]); }

  /** Advance one frame. */
  tick(mine: number, theirs: number) {
    for (const s of this.sides) {                       // undo the in-between drawn last time, and remember where this frame starts
      if (s.holder.position.equals(s.shown)) s.holder.position.copy(s.to);
      s.from.copy(s.holder.position);
    }
    this.drawn = false;
    if (this.intro > 0) {
      // the opening lines (first round only), one at a time: the second waits until the first has finished,
      // and the count holds just before BRAWL until both have had their say
      if (this.talk && this.intro === 120) { this.open(0); this.spoken = 1; }
      else if (this.talk && this.spoken === 1 && this.intro <= 100 && !this.chatting && !speaking(this.picks[0])) {
        if (this.picks[1] === this.picks[0]) setTimeout(() => this.open(1), 250);   // a mirror match shares one voice
        else this.open(1);
        this.spoken = 2;
      }
      const talking = this.talk && (this.spoken < 2 || speaking(this.picks[0]) || speaking(this.picks[1]) || this.chatting);
      if (this.intro === 36 && talking && this.held < 1100) this.held++;   // after the entrance, in their stance
      else this.intro--;
      mine = theirs = 0;
    }
    const g = this.game;
    const before = g.f.map((p) => ({ state: p.state, move: p.state === 'attack' ? p.move : '', frame: p.frame }));
    const frozen = g.hitstop > 0;
    step(g, [mine, theirs]);
    if (this.director.running) {
      if (g.cinema) return this.perform();
      this.stopScene();
    }
    if (this.superOn && g.hitstop === 0) {
      this.superOn = false;
      this.overlay.title(null);
    }
    const rides: Ride[] = g.f.flatMap((p, owner) => (moveOf(p)?.ride ? [{ owner, frame: p.frame, x: p.x, facing: p.facing }] : []));
    const carried = this.helpers.update(g, rides);
    for (const e of g.events) this.feel(e);
    // down to the last quarter and still standing: they say so, once a round
    if (this.intro === 0 && !g.cinema && !g.over && !g.training) g.f.forEach((p, i) => {
      if (!this.cornered[i] && p.hp > 0 && p.hp < LOW_HP && p.state !== 'attack') this.cornered[i] = playVoice(p.char, 'low', 1500);
    });
    // the announcer has something to say about every ten seconds of fighting, never over the opening lines or a super
    if (this.intro === 0 && !g.cinema && !g.over && !g.training && g.frame - this.chattedAt >= 600) {
      const low = Math.min(g.f[0].hp, g.f[1].hp) < LOW_HP;
      if (this.announce(low ? 'low' : undefined, 8000)) this.chattedAt = g.frame;
    }
    if (g.cinema && this.director.running) return this.perform();

    g.f.forEach((p, i) => {
      const side = this.sides[i], was = before[i], x = p.x / 1000, particles = this.particles;
      if (p.state === 'attack' && (was.move !== p.move || p.frame < was.frame)) {
        sound('swing', p.char);
        const fresh = moveOf(p);
        if (fresh?.special && !fresh.isSuper) {
          this.overlay.special(i, fresh.name, AURA[p.char], p.char);
          playVoice(p.char, 'special', 1800, p.move);      // a callout that names its move is said on that move alone, as it starts
        } else if (fresh && !fresh.isSuper && (p.move === '5H' || p.move === '2H' || p.move === 'jH' || p.move === 'jD' || p.move === 'runH')) {
          // the effort lines are whole shouts ("Break!"), so they come now and then, not on every heavy
          if (Math.random() < 0.35) playVoice(p.char, 'grunt', 9000);
        }
      }
      if (p.state !== was.state) {
        if (p.state === 'land') particles.dust(x, 6);
        if (p.state === 'run' || p.state === 'backdash') {           // a dash kicks off hard: a burst at the heel and a rush of lines
          particles.dust(x - p.facing * 0.25, 11, 0.55);
          this.dashLines = Math.max(this.dashLines, 9);
        }
        if (p.state === 'air' && was.state === 'prejump') particles.dust(x, 5, 0.3);
        if (p.state === 'down' || p.state === 'ko') particles.dust(x, 10, 0.7);
      }
      if (!frozen && p.state === 'run' && p.frame > 2 && p.frame % 5 === 0) particles.dust(x - p.facing * 0.3, 2, 0.25);   // heels kick up dust
      if (!frozen && p.state === 'backdash' && p.frame === 14) particles.dust(x, 4, 0.3);                                 // and it lands
      let [clip, frame, blend] = animationFor(p, g, p.hp > 0 && g.over > 0, side.view.clips, this.intro, this.encore);
      const move = moveOf(p);
      const struck = p.state === 'hit' || p.state === 'airHit';
      const performing = clip === 'superIntro' || clip === 'intro' || (this.intro > 0 && clip === ENCORE[p.char]);
      const other = g.f[1 - i];
      // a fighter left standing well apart fidgets; any input cuts it off, because the state changes first
      const lively = this.fidgets && look('fidgets') === 'on';
      side.still = lively && p.state === 'idle' && !g.over && !this.intro && Math.abs(other.x - p.x) > 1700 ? side.still + 1 : 0;
      const quirks = QUIRK[p.char].filter(([c]) => side.view.clips[c]);
      const [quirk, length] = quirks.length ? quirks[side.quirks % quirks.length] : ['', 0];
      let fidget = false;
      if (quirk && side.still > QUIET) {
        const t = side.still - QUIET;
        if (t < length) [clip, frame, blend, fidget] = [quirk, t, 16, true];
        else {
          blend = 18;                                              // settle back
          side.still = QUIET - QUIRK_GAP;
          side.quirks++;
        }
      }
      const leaving = this.finale?.who === i && this.finale.t >= FINALE_WALK ? this.finale.t - FINALE_WALK : -1;
      const stride = Math.round(2.2 / (ROSTER[p.char].walkF / 1000));       // as far as two metres or so takes at their own walk
      const cheer = CHAMPION[p.char];
      const sitter = this.finale?.who === i && leaving < 0 ? routine(p.char, Math.max(0, this.finale.t + 10), side.view.clips) : null;
      if (sitter) [clip, frame, blend] = [sitter[0], sitter[1], 14];
      else if (this.finale?.who === i && leaving < 0 && cheer && side.view.clips[cheer]) [clip, frame, blend] = [cheer, Math.max(0, this.finale.t + 10), 12];
      if (leaving >= 0) [clip, frame, blend] = leaving < stride && side.view.clips.walkF ? ['walkF', leaving, 14] : ['idle', g.frame, 18];
      const heavyRecoil = p.state === 'attack' && (other.state === 'hit' || other.state === 'airHit') && other.heavy;
      const jitter = g.hitstop > 0 ? (struck ? (g.hitstop % 2 ? 0.055 : -0.055) : heavyRecoil ? (g.hitstop % 2 ? 0.02 : -0.02) : 0) : 0;
      // eyes on the rival: fully while squaring up, a little through an ordinary blow, not at all in a special,
      // a spin, a fall or the end
      const calm = p.state === 'idle' || p.state === 'walkF' || p.state === 'walkB' || p.state === 'crouch' || p.state === 'block'
        || p.state === 'run' || p.state === 'land' || p.state === 'prejump';
      const watch = performing || fidget || g.over > 0 || p.hp <= 0 ? 0 : this.intro > 0 ? 0.6 : calm ? 0.85 : move && !move.special && !move.isSuper ? 0.3 : 0;
      // the winner meets the camera's eye, unless she has gone to sleep
      const posing = this.finale?.who === i && this.finale.t < FINALE_WALK && !(DREAMER.has(p.char) && clip === 'win');
      side.view.look(posing ? this.camera.position.clone() : this.sides[1 - i].view.bone('Head')?.getWorldPosition(new THREE.Vector3()) ?? null, posing ? 0.75 : watch);
      side.view.pose(clip, frame, frozen && !performing ? 0 : 1, blend);
      side.holder.visible = true;
      this.swell(side, p);
      const face = side.view.faceAt();
      const mood = lively && !struck && !move && p.hp > 0 && !fidget && (p.state === 'idle' || p.state === 'walkF' || p.state === 'walkB' || p.state === 'crouch');
      if (mood && (other.state === 'down' || other.state === 'ko')) face.smirk = Math.max(face.smirk ?? 0, 0.8);   // pleased with that
      else if (mood && p.hp < MAX_HP / 4) face.angry = Math.max(face.angry ?? 0, 0.55);                              // on the ropes: set jaw
      if (struck) face.hurt = 1;                                         // whatever the clip says, a blow shows
      else if (p.state === 'block') face.angry = Math.max(face.angry ?? 0, 1);
      else if (move && !side.view.clips[clip]?.face.length && p.frame > move.startup - 3 && p.frame <= move.startup + move.active + 4) face.angry = face.open = 1;
      if (move && p.move === 'combo' && !struck) comboFace(p, face);
      const beat = (g.frame + i * 71) % 197;                             // a blink every three seconds or so, out of step
      if (beat < 9 && p.hp > 0 && !struck) face.blink = Math.max(face.blink ?? 0, 1 - Math.abs(beat - 4) / 5);
      side.view.setFace(face);
      if ((p.state === 'down' || p.state === 'ko') && Math.abs(p.vx) > 8 && g.frame % 4 === 0) particles.dust(x, 2, 0.2);       // skid
      // old rigs only: head goes away from the blow and the hips drop toward the floor
      side.tilt = p.state === 'airHit' && clip === 'hitHeavy' ? side.tilt + (1.45 - side.tilt) * (frozen ? 0 : 0.09) : 0;
      // a flier bobs on the air while squaring up, and comes down to business for a blow or a fall
      side.float += ((calm || this.intro > 0 ? 1 : 0) - side.float) * (frozen ? 0 : 0.08);
      const [lift, sway] = hover(p.char, g.frame + i * 37);
      // a flip cut short (a blow in the air, a hit) never snaps back: it finishes the turn quickly instead
      const turning = flip(p, g.frame);
      if (turning !== 0) side.spin = turning;
      else if (side.spin !== 0) {
        const whole = Math.PI * 2, goal = Math.sign(side.spin) * Math.ceil(Math.abs(side.spin) / whole - 1e-3) * whole;   // on round, the way it was turning
        side.spin += Math.sign(goal - side.spin) * Math.min(Math.abs(goal - side.spin), frozen ? 0 : 0.32);
        if (Math.abs(goal - side.spin) < 1e-3) side.spin = 0;
      }
      // a dash throws the body into it: hard forward through the burst, easing to a run's lean; a backdash rocks back
      // and hops, then settles. The sim is untouched, this is only how it looks
      const burst = p.state === 'run' ? (p.frame < 13 ? 0.3 - p.frame * 0.008 : 0.17) : 0;
      const back = p.state === 'backdash' ? Math.sin(Math.min(1, p.frame / 16) * Math.PI) : 0;
      side.lean += (-burst + back * 0.26 - side.lean) * (frozen ? 0 : p.state === 'run' && p.frame < 3 ? 0.55 : 0.2);
      side.tumble.rotation.z = side.tilt + sway * side.float + side.spin + side.lean;
      side.tumble.position.y = HIPS - 0.8 * (side.tilt / 1.45) * Math.max(0, 1 - p.y / 1200) + lift * side.float + back * 0.13;
      // a victory walk really travels
      const travel = fidget ? null : side.view.clips[clip]?.travel;
      const along = travel ? Math.min(1, side.view.frame / side.view.clips[clip].frames) * 0.85 : 0;
      const [left, ahead] = travel ?? [0, 0];
      const room = Math.max(0, Math.abs(g.f[1 - i].x - p.x) / 1000 - 0.95);       // she stops short of whoever is on the floor
      side.view.root.position.set(Math.min(room, (left * Math.cos(FACING_ANGLE) + ahead * Math.sin(FACING_ANGLE)) * along), -HIPS,
        (ahead * Math.cos(FACING_ANGLE) - left * Math.sin(FACING_ANGLE)) * along);
      if (leaving >= 0) {                     // turns their back on it all and walks into the scenery
        const turn = Math.min(1, leaving / 22), gone = Math.min(leaving, stride) * ROSTER[p.char].walkF / 1000;
        side.view.root.rotation.y = FACING_ANGLE + (Math.PI - FACING_ANGLE) * turn * turn * (3 - 2 * turn);
        side.view.root.position.set(0, -HIPS, -gone);
      } else side.view.root.rotation.y = FACING_ANGLE + (p.state === 'attack' ? namedSpin(p.char, p.move, p.frame) : 0);
      // hair and chest are simulated unmirrored, then the holder is flipped back
      side.holder.scale.x = 1;
      side.holder.position.set(x * p.facing, p.y / 1000 + carried[i], 0);
      side.view.physics(frozen && !performing ? 0 : 1 / 60);
      side.holder.scale.x = p.facing;
      // weight: the body gives a little on take-off and on landing, and stretches through the first frames of a jump
      const squash = !Arena.stretchy ? 0 : p.state === 'prejump' ? 0.05 + p.frame * 0.012 : p.state === 'land' ? 0.09 * Math.max(0, 1 - p.frame / 4)
        : p.state === 'air' && p.vy > 0 && p.frame < 6 ? -0.05 * (1 - p.frame / 6)
        : (p.state === 'run' || p.state === 'backdash') && p.frame < 6 ? 0.08 * (1 - p.frame / 6) : 0;     // pulled long along the dash
      side.holder.scale.set(p.facing * (1 + squash * 0.45), 1 - squash, 1 + squash * 0.45);
      side.holder.position.set(x + jitter + (p.state === 'attack' ? namedLunge(p.char, p.move, p.frame) * p.facing : 0), p.y / 1000 + carried[i], p.state === 'attack' ? 0.03 + (p.move === 'combo' ? comboDepth(p.char, p.frame) : 0) : 0);
      const guard = this.shields[i];                               // stays up for as long as the block does
      guard.visible = p.state === 'block';
      if (guard.visible) {
        guard.position.set(x + p.facing * 0.34, p.crouching ? 0.6 : 1.05, 0.35);
        const fresh = Math.max(0, 1 - p.frame / 10);
        guard.scale.set(0.55 + fresh * 0.15, (p.crouching ? 0.75 : 1.15) + fresh * 0.15, 1);
        guard.material.opacity = 0.2 + fresh * 0.35;
      }
      side.holder.updateWorldMatrix(true, true);
      this.settle(side, p, frozen);
      this.dream(i, DREAMER.has(p.char) && p.hp <= 0 ? p.state === 'ko' && p.frame > 4 : DREAMER.has(p.char) && clip === 'win', side, frozen);
      const stands = side.view.root.getWorldPosition(new THREE.Vector3());       // a victory walk leaves the sim's spot
      this.shadows[i].position.set(travel ? stands.x : x, 0.004 + i * 0.001, travel ? stands.z : 0);
      this.shadows[i].scale.setScalar(Math.max(0.55, 1 - p.y / 3500));

      if (side.flash > 0) side.flash--;
      // a super's opening blow is the trigger: until it lands or misses, they burn bright in their own colour,
      // so it never looks like an ordinary attack, and only if it connects does the rest play out
      const trigger = !!move?.isSuper && p.state === 'attack' && !p.moveHit && p.frame <= move.startup + move.active;
      const power = trigger ? 0.3 + 0.1 * Math.sin(g.frame / 1.6) : p.maxTimer > 0 ? 0.18 + 0.1 * Math.sin(g.frame / 4) : 0;
      side.view.flash(side.flash ? side.flashColour : hexOf(AURA[p.char]), side.flash ? Math.min(0.45, side.flash / 16) : power);

      if (frozen) return;
      if (trigger && move) {
        const aura = hexOf(AURA[p.char]);
        if (p.frame === 1) this.particles.ring(x, 0, aura, 1.4, true);
        const tip = side.trail.tip();
        if (p.frame % 2 === 0) this.particles.streaks(tip ? tip.x : x + p.facing * 0.5, tip ? tip.y : p.y / 1000 + 1.1, p.facing, aura, 2, 0.6);
        if (p.frame % 6 === 0) this.particles.streaks(x, p.y / 1000 + 0.2, -p.facing, aura, 3, 0.4);
      } else if (move?.isSuper && p.state === 'attack' && !p.moveHit && p.frame === move.startup + move.active + 1) {
        this.particles.dust(x + p.facing * 0.4, 6, 0.4);              // missed: the light gutters out
        this.particles.ring(x, p.y / 1000 + 1, 0x8a8a8a, 0.6);
      }
      // the swing is followed, so the paint stroke of a hit lies along it, but no ribbon is drawn behind it: in the
      // striker's colour it smeared across their own body
      const swinging = !!move && !move.counter && !move.trap && !move.throwMove && p.frame >= move.startup - 4 && p.frame <= move.startup + move.active + 3;
      side.trail.sample(side.view, swinging ? 0xffffff : null, false);
      if (move && p.move === 'combo') comboFrame(p.char, p.frame, side.trail.tip(), this.comboView);
      side.ghosts.record({ clip, frame: side.view.frame, x, y: p.y / 1000, facing: p.facing });
      const dashing = p.state === 'run' || p.state === 'backdash';
      side.ghosts.show(p.maxTimer > 0 || move?.isSuper || move?.dive || (move?.drive && p.vx !== 0) || dashing ? hexOf(AURA[p.char]) : null);
    });

    this.flourishes.update(g, this.sides);
    this.drawApples();
    this.effects.update();
    this.particles.update();
    this.punch *= 0.86;
    this.kick *= 0.82;
    this.roll *= 0.88;
    const j = this.jolt;                                // a stiff, quickly damped spring: one hard knock, one small rebound
    j.vx += -j.x * 0.38 - j.vx * 0.32;
    j.vy += -j.y * 0.38 - j.vy * 0.32;
    j.x += j.vx;
    j.y += j.vy;
    if (this.hitDim > 0) this.hitDim--;
    if (this.hitSpeed > 0) this.hitSpeed--;
    if (this.dashLines > 0) this.dashLines--;
    if (this.koTime > 0) this.koTime--;
    if (this.finale) this.finale.t++;
  }

  /** One frame of a super scene: the director places everyone, and only the effects run on. */
  private perform() {
    const g = this.game;
    for (const shadow of this.shadows) shadow.visible = false;
    for (const { group } of this.apples) group.visible = false;
    for (const zs of this.dreams) for (const d of zs) d.z.visible = false;
    this.helpers.update({ ...g, assists: [] }, []);
    this.flourishes.hide();
    this.shot = this.director.tick(g.cinema!, this.sides);
    this.effects.update();
    this.particles.update();
  }

  private stopScene() {
    if (!this.director.running) return;
    this.director.end(this.sides, this.backdrop);
    this.shot = undefined;
    document.body.classList.remove('scene');
    this.overlay.clear();
    for (const shadow of this.shadows) shadow.visible = true;
    this.cameraZ = 6;
    this.sides.forEach((s) => {
      s.tilt = 0;
      s.ghosts.group.visible = s.trail.mesh.visible = true;
    });
  }

  private dreams: { z: THREE.Sprite; age: number }[][] = [[], []];
  /** What the combo finishers paint with. */
  private get comboView(): ComboView {
    return { effects: this.effects, particles: this.particles, flash: (c, k) => this.overlay.screenFlash(c, k), punch: (k) => { this.punch = Math.max(this.punch, k); } };
  }
  /** A tumbling body is curled round its middle, well above the spot the sim counts as its feet. So that the thud, the dust
   *  and the bounce happen as it really meets the floor, it is let down over the last of the fall until its lowest part touches. */
  private settle(side: Side, p: SimFighter, frozen: boolean) {
    const hop = p.char === 'duckling' && p.state === 'down';              // wings: that one really does leave the floor
    const want = hop ? 0 : p.state === 'down' || p.state === 'ko' ? 1 : p.state === 'airHit' && (p.vy <= 0 || p.bounced) ? THREE.MathUtils.smoothstep(1100 - p.y, 0, 1000) : 0;
    side.sunk = want >= side.sunk ? want : side.sunk + (want - side.sunk) * (frozen ? 0 : 0.2);
    if (side.sunk < 0.01) return;
    let low = Infinity;
    for (const [name, flesh] of TOUCH) { const b = side.view.bone(name); if (b) low = Math.min(low, b.getWorldPosition(touching).y - flesh); }
    const gap = low - Math.max(0, p.y) / 1000;
    if (gap <= 0 || gap > 3) return;
    side.holder.position.y -= gap * side.sunk;
    side.holder.updateWorldMatrix(true, true);
  }

  /** Little painted Zs drift up off a sleeper's head, one every second or so. */
  private dream(i: number, asleep: boolean, side: Side, frozen: boolean) {
    const zs = this.dreams[i];
    if (asleep && !frozen) {
      const head = side.view.bone('Head')?.getWorldPosition(new THREE.Vector3());
      const due = !zs.some((d) => d.age < 52);
      if (head && due) {
        let d = zs.find((d) => d.age >= 130);
        if (!d && zs.length < 3) {
          const z = new THREE.Sprite(new THREE.SpriteMaterial({ map: textureOf(cut('zzz')), transparent: true, depthWrite: false }));
          z.renderOrder = 6;
          this.scene.add(z);
          zs.push((d = { z, age: 999 }));
        }
        if (d) {
          d.age = 0;
          d.z.position.set(head.x + 0.12, head.y + 0.2, head.z + 0.15);
        }
      }
    }
    for (const d of zs) {
      if (!frozen && d.age < 999) d.age++;
      const k = d.age / 130;
      d.z.visible = k < 1;
      if (k >= 1) continue;
      if (!frozen) d.z.position.add(new THREE.Vector3(0.004 + Math.sin(d.age / 9) * 0.003, 0.009, 0));
      d.z.scale.setScalar(0.14 + k * 0.22);
      d.z.material.opacity = Math.min(1, d.age / 12) * (1 - k * k);
      d.z.material.rotation = Math.sin(d.age / 14) * 0.25;
    }
  }

  private drawApples() {
    const g = this.game;
    while (this.apples.length < g.apples.length) {
      const group = new THREE.Group();
      const actor = buildActor(this.roster.helpers.apple, HELPER_HEIGHT.apple, 'apple');
      actor.holder.visible = true;
      actor.view.root.rotation.y = 0.25;
      const glowTex = textureOf(cut('blob'));
      const glow = new THREE.SpriteMaterial({ map: glowTex, color: 0x8dff4a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
      const halo = new THREE.Sprite(glow);
      halo.scale.setScalar(0.5);
      halo.position.y = 0.16;
      group.add(halo, actor.holder);
      this.scene.add(group);
      this.apples.push({ group, prop: actor.holder, glow });
    }
    this.apples.forEach(({ group, prop, glow }, i) => {
      const apple = g.apples[i];
      group.visible = !!apple;
      if (!apple) return;
      const live = apple.age > APPLE_ARM;
      group.position.set(apple.x / 1000, live ? 0.04 + 0.03 * Math.sin(apple.age / 8) : 0, 0.1);
      prop.rotation.y = live ? apple.age * 0.04 : 0;
      glow.opacity = live ? 0.28 + 0.16 * Math.sin(apple.age / 6) : 0;       // glows once it is live
    });
  }

  private drawBoxes() {
    const g = this.game, pool = this.boxPool;
    let n = 0;
    const show = (p: SimFighter, b: Box | null, colour: number) => {
      if (!b) return;
      let box = pool[n];
      if (!box) {
        const face = new THREE.PlaneGeometry(1, 1);
        const line = new THREE.LineSegments(new THREE.EdgesGeometry(face), new THREE.LineBasicMaterial({ depthTest: false }));
        const fill = new THREE.Mesh(face, new THREE.MeshBasicMaterial({ depthTest: false, transparent: true, opacity: 0.16 }));
        line.renderOrder = 20;
        fill.renderOrder = 19;
        this.boxGroup.add(line, fill);
        pool.push((box = { line, fill }));
      }
      n++;
      const w = world(p, b);
      for (const part of [box.line, box.fill]) {
        part.visible = true;
        (part.material as THREE.MeshBasicMaterial).color.setHex(colour);
        part.position.set((w.x + w.w / 2) / 1000, (w.y + w.h / 2) / 1000, 0.3);
        part.scale.set(w.w / 1000, w.h / 1000, 1);
      }
    };
    if (this.boxes) {
      for (const p of g.f) {
        const armoured = within(p.frame, moveOf(p)?.armor);
        show(p, hurtbox(p), phase(p) === 'guard' ? 0xff7ad9 : armoured ? 0xff9a2a : 0x3dff7a);
        const move = moveOf(p);
        const live = !!move && !move.counter && !move.trap && p.frame > move.startup && p.frame <= move.startup + move.active;
        show(p, hitbox(p) ?? (live ? move.box : null), 0xff3d3d);
      }
    }
    for (let i = n; i < pool.length; i++) pool[i].line.visible = pool[i].fill.visible = false;
  }

  /** Where the camera wants to be, given what is happening. */
  private direct(): { eye: THREE.Vector3; target: THREE.Vector3; snap: number; roll: number } {
    const g = this.game, [a, b] = g.f, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    if (this.superOn && g.hitstop > 0) {                       // the performance: on the face, out to the waist, then back
      const p = g.f[this.superWho], x = p.x / 1000, y = p.y / 1000, f = p.facing, t = SUPER_FREEZE - g.hitstop;
      // the camera holds their head wherever the flourish takes it, and never drops below chest height
      const head = this.sides[this.superWho].view.bone('Head')?.getWorldPosition(new THREE.Vector3()) ?? V(x, 1.45 + y, 0);
      if (t < 24) return { eye: V(head.x + f * (0.85 - t * 0.008), head.y + 0.08, 2.1 - t * 0.01), target: V(head.x + f * 0.02, head.y - 0.07, 0), snap: t < 2 ? 1 : 0.4, roll: -f * 0.05 };
      if (t < 50) return { eye: V(head.x + f * (1.7 - (t - 24) * 0.018), head.y - 0.12, 3.1), target: V(head.x, head.y - 0.3, 0), snap: t < 26 ? 1 : 0.35, roll: f * 0.06 };
      return { eye: V(x + f * 0.9, 1.2 + y, 4.3), target: V(x + f * 0.45, 1.05 + y, 0), snap: 0.35, roll: 0 };
    }
    const spread = Math.abs(a.x - b.x) / 1000;
    const half = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * this.camera.aspect;
    // someone in the air: the camera eases back a touch to keep them in, never past the widest framing the stages are
    // built for (9), and the sideways clamp below is worked out from the pulled-back distance, so no edge shows
    const airborne = Math.max(a.y, b.y) / 1000;
    let wantZ = Math.min(9, THREE.MathUtils.clamp((spread / 2 + 0.95) / half, 5.4, 9) + Math.min(0.45, airborne * 0.28));
    const rider = g.assists.some((s) => s.kind === 'hunter');
    if (rider) wantZ = Math.max(wantZ, 7);                   // make room for a man on a horse
    const limit = Math.max(0, STAGE_HALF / 1000 + 0.6 - half * wantZ);
    const wantX = THREE.MathUtils.clamp((a.x + b.x) / 2000, -limit, limit);
    this.cameraX += (wantX - this.cameraX) * this.ease(0.18);
    this.cameraZ += (wantZ - this.cameraZ) * this.ease(0.14);
    const lift = Math.max(a.y, b.y) / 1000, high = rider ? 0.3 : 0;
    if (this.finale) return this.farewell();
    const champion = g.over > 60 ? g.f.findIndex((p) => p.hp > 0) : -1;
    if (champion >= 0) {                   // push in on the winner and drift round them
      const dozing = this.sleeper(champion, g.over - 60);
      if (dozing) return dozing;
      const at = this.sides[champion].view.root.getWorldPosition(new THREE.Vector3()), f = g.f[champion].facing;
      const sway = Math.sin((g.over - 60) / 90);
      return { eye: V(at.x + f * (0.5 + sway * 0.7), 1.0, 4.3), target: V(at.x, 0.98, at.z), snap: 0.05, roll: 0 };
    }
    if (this.koTime > 30) return { eye: V((a.x + b.x) / 2000, 1.15 + lift * 0.4, Math.max(4, this.cameraZ * 0.74) + lift * 0.7), target: V((a.x + b.x) / 2000, 0.85 + lift * 0.45, 0), snap: 0.55, roll: 0 };
    return { eye: V(this.cameraX, 1.05 + high + lift * 0.25, this.cameraZ * (1 - this.punch)), target: V(this.cameraX, 0.76 + high + lift * 0.3, 0), snap: rider ? 0.16 : 0.55, roll: 0 };
  }

  /** The finale's shots: a hero's low angle, the face in slow motion, then the long look as they walk away. */
  private farewell() {
    const { who, t } = this.finale!, g = this.game, f = g.f[who].facing, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    const view = this.sides[who].view, at = view.root.getWorldPosition(new THREE.Vector3());
    const head = view.bone('Head')?.getWorldPosition(new THREE.Vector3()) ?? V(at.x, at.y + 1.5, at.z);
    const cut = t === -FINALE_LOSER || t === 0 || t === FINALE_FACE || t === FINALE_WALK;
    if (t < 0) {                              // the one who lost, on the floor, seen from low beside them, drifting in
      const lost = this.sides[1 - who].view.bone('Hips')?.getWorldPosition(new THREE.Vector3()) ?? V(g.f[1 - who].x / 1000, 0.3, 0);
      const k = (t + FINALE_LOSER) / FINALE_LOSER, side = -f;
      return { eye: V(lost.x + side * (1.5 - k * 0.35), 0.75 - k * 0.15, 1.9 - k * 0.3), target: V(lost.x, Math.max(0.15, lost.y - 0.05), lost.z), snap: cut ? 1 : 0.06, roll: side * 0.05 };
    }
    const dozing = t < FINALE_WALK ? this.sleeper(who, t, cut) : null;
    if (dozing) return dozing;              // a winner who lies down to sleep is seen from the side her face is on
    if (t < FINALE_FACE) {                    // from the floor, looking up, circling slowly
      const k = t / FINALE_FACE;
      return { eye: V(at.x + f * (1.6 - k * 0.5), 0.32, 2.3 + k * 0.4), target: V(head.x, head.y - 0.25, head.z), snap: cut ? 1 : 0.06, roll: -f * 0.07 };
    }
    if (t < FINALE_WALK) {                    // the face, close, as time slows
      const k = (t - FINALE_FACE) / (FINALE_WALK - FINALE_FACE);
      return { eye: V(head.x + f * (0.42 - k * 0.12), head.y + 0.02, head.z + 1.05 - k * 0.2), target: V(head.x, head.y - 0.03, head.z), snap: cut ? 1 : 0.08, roll: f * 0.03 };
    }
    // low and wide behind whoever is left on the floor, holding on the back walking off
    const other = g.f[1 - who], k = Math.min(1, (t - FINALE_WALK) / 150);
    const from = other.x / 1000 + f * 0.4;
    return { eye: V(from + f * (0.3 + k * 0.5), 0.55 + k * 0.35, 3.6 + k * 0.6), target: V(at.x * 0.85 + from * 0.15, 0.9, at.z * 0.8), snap: cut ? 1 : t >= FINALE_STILL ? 0 : 0.04, roll: 0 };
  }

  /** A winner asleep on the floor: from the floor or from behind, all the camera saw was the back of a head of hair,
   *  a shell with a cut edge. So it stands off on the side her face is turned to, a little above, and drifts slowly. */
  private sleeper(who: number, t: number, cut = false) {
    const view = this.sides[who].view, bone = view.bone('Head');
    if (!DREAMER.has(this.game.f[who].char) || !bone) return null;
    const head = bone.getWorldPosition(new THREE.Vector3());
    if (head.y > 0.75) return null;
    // she sleeps face down in the pillow, so the side of her head (an ear's way) is the one to see her by
    const turn = bone.getWorldQuaternion(new THREE.Quaternion());
    const face = new THREE.Vector3(0, 0, 1).applyQuaternion(turn);
    const look = Math.abs(face.y) > 0.6 ? new THREE.Vector3(1, 0, 0).applyQuaternion(turn) : face;
    look.y = 0;
    if (look.lengthSq() < 1e-4) look.set(0, 0, 1);
    look.normalize();
    if (look.z < 0) look.negate();          // whichever side is out toward us, never from behind the stage
    look.z = Math.max(look.z, 0.35);
    look.normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.sin(t / 140) * 0.15);
    const hips = view.bone('Hips')?.getWorldPosition(new THREE.Vector3()) ?? head;
    const target = head.clone().lerp(hips, 0.3);
    const eye = target.clone().addScaledVector(look, 1.7);
    eye.y = target.y + 0.65;
    return { eye, target, snap: cut ? 1 : 0.05, roll: 0 };
  }

  /** A per-frame easing rate (tuned at 60 draws a second) for however long this draw took. */
  private ease(rate: number) { return rate >= 1 ? 1 : 1 - Math.pow(1 - rate, this.drawStep * 60); }
  private drawStep = 1 / 60;

  /** Draws the fight; `between` is how far the clock is past the latest sim frame, 0..1, so movement reads smooth on any screen. */
  draw(between = 1) {
    const now = performance.now();
    this.drawStep = THREE.MathUtils.clamp((now - (this.lastDraw || now - 16.7)) / 1000, 1 / 240, 1 / 20);
    this.lastDraw = now;
    // the stage keeps the fight's time: slowed with the slow motion, and stopped dead with the finale's last panel
    const stageStep = this.drawStep * (this.finale || this.koTime > 30 ? this.pace : 1);
    if (this.stage === 'ball') this.ballroom?.tick(stageStep);
    this.set?.tick(stageStep);
    if (!this.drawn) for (const s of this.sides) s.to.copy(s.holder.position);
    this.drawn = true;
    const smooth = !this.shot && !this.director.running;
    for (const s of this.sides) {
      if (smooth && s.from.distanceTo(s.to) < 0.5) s.holder.position.lerpVectors(s.from, s.to, THREE.MathUtils.clamp(between, 0, 1));
      else s.holder.position.copy(s.to);
      s.shown.copy(s.holder.position);
    }
    const { camera, overlay } = this, scene = this.shot;
    const fov = scene?.fov ?? 30;
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    const shot = scene ? { eye: scene.eye, target: scene.target, snap: 1, roll: scene.roll } : this.direct();
    this.eye.lerp(shot.eye, this.ease(shot.snap));
    this.target.lerp(shot.target, this.ease(shot.snap));
    // shake is smooth noise (a few sines out of step), not a fresh random jump every draw, so it rattles without strobing
    const shake = this.effects.shake, t = now / 1000;
    const sx = Math.sin(t * 83) * 0.55 + Math.sin(t * 131 + 1.7) * 0.3 + Math.sin(t * 197 + 4.1) * 0.15;
    const sy = Math.sin(t * 97 + 2.3) * 0.55 + Math.sin(t * 149 + 0.4) * 0.3 + Math.sin(t * 211 + 3.3) * 0.15;
    // the rattle is small; most of a hit's shake is the jolt along the blow
    camera.position.set(this.eye.x + this.kick + this.jolt.x + sx * shake * 0.35, this.eye.y + this.jolt.y + sy * shake * 0.3, this.eye.z);
    camera.lookAt(this.target.x + this.kick, this.target.y, this.target.z);
    camera.rotateZ(this.roll + shot.roll + Math.sin(t * 61 + 0.9) * shake * 0.12);

    const performing = this.superOn && this.game.hitstop > 0;
    const hitDark = this.hitDim > 0 ? Math.min(0.62, (this.hitDim / 12) * 0.58) : 0;
    const dark = scene ? 0 : performing ? 0.72 : Math.max(this.koTime > 0 ? 0.55 : 0, hitDark);
    this.dim.material.opacity += (dark - this.dim.material.opacity) * (scene ? 1 : hitDark > this.dim.material.opacity ? 0.65 : 0.25);
    const hitSpd = this.hitSpeed > 0 ? Math.min(0.45, (this.hitSpeed / 12) * 0.42) : 0;
    const dashSpd = this.dashLines > 0 ? (this.dashLines / 9) * 0.22 : 0;
    if (!scene) overlay.speed(Math.max(performing ? 0.45 : this.koTime > 60 ? 0.3 : 0, hitSpd, dashSpd));
    overlay.cinema(performing || this.koTime > 0 || !!scene || !!this.finale);
    this.drawBoxes();
    this.grade(now);
    this.renderer.render(this.scene, camera);
  }

  /**
   * The knockout's colour, laid on the whole picture by the browser (a CSS filter on the canvas, so it costs the
   * frame nothing): a plain knockout goes to hard black and white; one finished with a special or a super goes
   * the other way, rich over-bright colour that drifts slowly through warm and cool, in deeper slow motion. No
   * beat, no strobing: it sways once every five seconds or so, well clear of anything that flickers.
   */
  private graded = '';
  private grade(now: number) {
    const k = this.koTime > 0 ? Math.min(1, this.koTime / 20) : 0;       // fades back to colour over the last frames
    let filter = '';
    if (k > 0 && !this.koFlash) filter = `grayscale(${k.toFixed(2)}) contrast(${(1 + 0.35 * k).toFixed(2)}) brightness(${(1 + 0.06 * k).toFixed(2)})`;
    else if (k > 0) {
      const sway = Math.sin((now / 1000) * 1.2);
      filter = `saturate(${(1 + 1.1 * k).toFixed(2)}) hue-rotate(${Math.round(sway * 28 * k)}deg) contrast(${(1 + 0.15 * k).toFixed(2)}) brightness(${(1 + 0.1 * k).toFixed(2)})`;
    }
    // the walk away stopped dead: a printed panel, in ink and paper, or in rich colour if a special finished it
    const still = !!this.finale && this.finale.t >= FINALE_STILL;
    if (still) filter = this.koFlash ? 'saturate(1.6) contrast(1.4) brightness(1.06)' : 'grayscale(1) contrast(1.75) brightness(1.08)';
    if (still !== this.stilled) document.body.classList.toggle('still-frame', (this.stilled = still));
    if (filter !== this.graded) this.renderer.domElement.style.filter = this.graded = filter;
  }
  private stilled = false;

  /** How fast the sim should be run: the finish plays in slow motion. */
  get pace() {
    if (this.finale) {
      const t = this.finale.t;
      if (t < FINALE_FACE) return 0.8;
      if (t < FINALE_WALK) return 0.28;
      if (t >= FINALE_STILL) return 0;                                   // stopped: the panel holds
      if (t < FINALE_SLOW) return 1;                                     // they step off at their own pace
      const k = (t - FINALE_SLOW) / (FINALE_STILL - FINALE_SLOW);        // then time runs down under them
      return 0.05 + 0.95 * (1 - k) * (1 - k);
    }
    return this.koTime > 30 ? (this.koFlash ? 0.18 : 0.3) : 1;
  }
}
