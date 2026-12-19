// Pre-rendered pictures: the menus, the book and the loading screen are drawn from these, so none of them has to wait for a
// fighter to load. Each one is a fighter posed, then printed through a finish from the cover studio (halftone, comic,
// stained glass) and matted onto nothing, so it stands on any paper. Driven by tools/pipeline/portraits.py, which saves
// them as WebP in public/art/. Nothing here ships to players: only the pictures do.
import * as THREE from 'three';
import { outlineUniforms } from '../fighter';
import { Press, Style } from './coverfx';
import { pose, Pose, Who, V3, PLAYABLE, CAST } from './coverkit';

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
document.body.append(renderer.domElement);
const press = new Press(renderer);
const ALL: Who[] = [...PLAYABLE, ...CAST];

/** What each stands doing while the line-up looks them over, and what they do when picked (as in the game's showcase). */
const IDLE: Record<Who, string> = {
  goldilocks: 'idle~fighting-idle', snowwhite: 'idle', pan: 'idle~floating', redhood: 'idle~angry', star: 'idle',
  wolf: 'idle~mutant-breathing-idle', pinocchio: 'idle~bouncing-fight-idle', santa: 'idle~boxing', jack: 'idle~bouncing-fight-idle', duckling: 'idle~mutant-breathing-idle',
};
const PICKED: Record<Who, { clip: string; hold: number }> = {
  goldilocks: { clip: 'taunt~pointing-gesture', hold: 40 }, snowwhite: { clip: 'win~salsa-dancing', hold: 44 }, pan: { clip: 'taunt~being-cocky', hold: 70 },
  redhood: { clip: 'taunt~mutant-flexing-muscles', hold: 66 }, star: { clip: 'superIntro', hold: 50 }, wolf: { clip: 'taunt~mutant-flexing-muscles', hold: 70 },
  pinocchio: { clip: 'taunt~taunt-2', hold: 44 }, santa: { clip: 'taunt~silly-dancing', hold: 60 }, jack: { clip: 'taunt~threatening', hold: 60 }, duckling: { clip: 'taunt~chicken-dance', hold: 50 },
};
/** Hanging in the air: the one instant of a jump kick, for the shadows. */
const SUSPENDED: Record<Who, { clip: string; t: number }> = {
  goldilocks: { clip: 'jL~mixamo', t: 0.45 }, snowwhite: { clip: 'jL~mixamo', t: 0.45 }, pan: { clip: 'jH~inside-crescent-kick', t: 0.42 }, redhood: { clip: 'jL~mixamo', t: 0.45 }, star: { clip: 'jL', t: 0.4 },
  wolf: { clip: 'jL~flying-kick', t: 0.4 }, pinocchio: { clip: 'jL~flying-kick', t: 0.4 }, santa: { clip: 'jL~flying-kick', t: 0.4 }, jack: { clip: 'jL~flying-kick', t: 0.4 }, duckling: { clip: 'jL~flying-kick', t: 0.4 },
};
/** The poses a book picture can be drawn in: the book picks the nearest to what the page asked for. */
const PLATES: Record<string, (who: Who) => Pose> = {
  stand: (who) => ({ clip: IDLE[who], t: 0.3, turn: [0.4, 0, 0] }),
  fight: (who) => ({ clip: who === 'snowwhite' ? 'idle~ninja-idle' : IDLE[who], t: 0.5, turn: [1.25, 0, 0], face: { angry: 1, browsangry: 1 } }),
  walk: (who) => ({ clip: ['star'].includes(who) ? 'idle' : 'walkF', t: 0.3, turn: [0.9, 0, 0] }),
  power: (who) => ({ clip: SUSPENDED[who].clip, t: SUSPENDED[who].t, turn: [0.5, 0, 0], face: { angry: 1, open: 1 } }),
};

/** How much air each needs round them in the line-up: a raised spoon wants more, a small bird wants to be closer. */
const ROOM: Record<Who, number> = { goldilocks: 1.3, snowwhite: 1.05, pan: 1.05, redhood: 1.05, star: 1.1, wolf: 0.95, pinocchio: 1.0, santa: 1.0, jack: 1.0, duckling: 0.7 };

/** Blue ink on pale blue paper, as dots. */
const BLUE: Style = { finish: 'halftone', ink: '#0b2145', light: '#cde4f6', grain: 6.5, contrast: 1.35, exposure: 1.22 };
const COMIC: Style = { finish: 'comic', contrast: 1.2, saturation: 1.1, exposure: 0.95, border: 7, borderColour: '#fff7e6' };
const GLASS: Style = { finish: 'glass', ink: '#0c0a1c', grain: 34, contrast: 1.15, saturation: 1.5, exposure: 1.12, border: 8, borderColour: '#0c0a1c' };

type Frame = 'bust' | 'knees' | 'full';
interface Shot { who: Who; pose: Pose; W: number; H: number; frame: Frame; style: Style; over?: number; room?: number; blur?: number }

function lit() {
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xfff6ea, 0x3b2a44, 1.55));
  for (const [colour, power, at] of [[0xfff1dc, 2.4, [1.6, 2.8, 3]], [0xbfd6ff, 1.8, [-2.4, 1.8, -2]]] as [number, number, V3][]) {
    const d = new THREE.DirectionalLight(colour, power); d.position.set(...at); scene.add(d);
  }
  return scene;
}

/** Where to put the lens so this frame of this body fills the picture: measured on the posed bones, so every fighter lands the same. */
function lens(view: Awaited<ReturnType<typeof pose>>['view'], s: Shot, reach?: THREE.Box3) {
  const at = (n: string) => view.bone(n)!.getWorldPosition(new THREE.Vector3());
  const head = at('Head'), hips = at('Hips'), feet = Math.min(at('LeftFoot').y, at('RightFoot').y), u = Math.max(0.3, head.y - hips.y);
  const top = head.y + 0.62 * u;
  const bottom = s.frame === 'bust' ? hips.y + 0.15 * u : s.frame === 'knees' ? hips.y - (hips.y - feet) * 0.5 : feet - 0.06 * u;
  const box = new THREE.Box3();
  for (const n of ['Head', 'LeftHand', 'RightHand', 'LeftArm', 'RightArm', 'LeftFoot', 'RightFoot']) box.expandByPoint(at(n));
  if (reach) box.union(reach);
  const cx = (box.min.x + box.max.x) / 2, height = (top - bottom) * (s.room ?? 1.05), width = (box.max.x - box.min.x + 0.95 * u) * (s.room ?? 1.05);
  const aspect = s.W / s.H, tall = Math.max(height, width / aspect), cy = (top + bottom) / 2;
  const camera = new THREE.PerspectiveCamera(20, aspect, 0.05, 60);
  const d = tall / 2 / Math.tan(THREE.MathUtils.degToRad(10));
  camera.position.set(cx, cy, head.z + d); camera.lookAt(cx, cy, head.z);
  camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
  return camera;
}

/** One print, on one paper colour. */
function print(scene: THREE.Scene, camera: THREE.Camera, s: Shot, paper: string) {
  const { W, H } = s, over = s.over ?? 1.5;
  press.size(W, H, over);
  const under = document.createElement('canvas'); under.width = W * over; under.height = H * over;
  const g = under.getContext('2d')!; g.fillStyle = paper; g.fillRect(0, 0, under.width, under.height);
  press.begin(under);
  press.print(scene, camera, s.style);
  return press.end(W, H);
}

/** The picture with nothing behind it: printed on black and on white, the difference of the two is how much of each pixel is paper. */
function matte(scene: THREE.Scene, camera: THREE.Camera, s: Shot): HTMLCanvasElement {
  const dark = print(scene, camera, s, '#000000'), pale = print(scene, camera, s, '#ffffff');
  const { W, H } = s;
  const a = dark.getContext('2d')!.getImageData(0, 0, W, H), b = pale.getContext('2d')!.getImageData(0, 0, W, H);
  for (let i = 0; i < a.data.length; i += 4) {
    const gone = ((b.data[i]! - a.data[i]!) + (b.data[i + 1]! - a.data[i + 1]!) + (b.data[i + 2]! - a.data[i + 2]!)) / 3;     // 255 where there is only paper
    const alpha = Math.max(0, Math.min(1, 1 - gone / 255));
    if (alpha < 0.004) { a.data[i + 3] = 0; continue; }
    for (let k = 0; k < 3; k++) a.data[i + k] = Math.min(255, a.data[i + k]! / alpha);
    a.data[i + 3] = Math.round(alpha * 255);
  }
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  out.getContext('2d')!.putImageData(a, 0, 0);
  return out;
}

async function shoot(s: Shot): Promise<HTMLCanvasElement> {
  const { view, holder } = await pose(s.who, s.pose);
  const scene = lit(); scene.add(holder);
  outlineUniforms.uAspect.value = s.W / s.H;
  return matte(scene, lens(view, s), s);
}

/** Every pixel that is anything becomes one dark colour: the shape alone, with a thin pale rim so overlapping shapes still read apart. */
function shadow(picture: HTMLCanvasElement, fill = '#0a070d', rim = ''): HTMLCanvasElement {
  const flat = (colour: string) => {
    const c = document.createElement('canvas'); c.width = picture.width; c.height = picture.height;
    const g = c.getContext('2d')!;
    g.drawImage(picture, 0, 0);
    g.globalCompositeOperation = 'source-in'; g.fillStyle = colour; g.fillRect(0, 0, c.width, c.height);
    return c;
  };
  const out = document.createElement('canvas'); out.width = picture.width; out.height = picture.height;
  const g = out.getContext('2d')!;
  if (rim) {
    const pale = flat(rim), r = Math.max(2, picture.width / 150);
    for (let i = 0; i < 12; i++) g.drawImage(pale, Math.cos((i / 12) * Math.PI * 2) * r, Math.sin((i / 12) * Math.PI * 2) * r);
  }
  g.drawImage(flat(fill), 0, 0);
  return out;
}

const webp = (c: HTMLCanvasElement, quality = 0.86) => c.toDataURL('image/webp', quality);

// ---- the pictures ----

/** The line-up: busts shoulder to shoulder in blue dots, and the same shape in black for whoever is still locked. */
async function line(who: Who) {
  const colour = await shoot({ who, pose: { clip: IDLE[who], t: 0.3, turn: [0.3, 0, 0], face: { smile: 0.4 } }, W: 400, H: 520, frame: 'knees', style: BLUE, room: ROOM[who] });
  return { colour: webp(colour), dark: webp(shadow(colour)) };
}

/** The shadows: hanging in the air, black, and the same pose in colour for the wipe. */
async function shadows(who: Who) {
  const s = SUSPENDED[who];
  const colour = await shoot({ who, pose: { clip: s.clip, t: s.t, turn: [0.45, 0, 0], face: { angry: 1, open: 1 } }, W: 420, H: 640, frame: 'full', style: COMIC, room: 1.12 });
  return { colour: webp(colour), dark: webp(shadow(colour, '#0a070d', '#e3c9a0')) };
}

/** Picking them: eight frames of their motion side by side, springs and all, in the line-up's own look. */
async function strip(who: Who, frames = 8) {
  const { clip, hold } = PICKED[who];
  const first = await pose(who, { clip, t: 0, turn: [0.3, 0, 0], face: { smile: 0.6 } });
  const { view, holder } = first;
  const scene = lit(); scene.add(holder);
  const W = 400, H = 520, shot: Shot = { who, pose: { clip, t: 0 }, W, H, frame: 'knees', style: BLUE, room: who === 'duckling' ? 1.3 : 1.18 };
  outlineUniforms.uAspect.value = W / H;
  // the whole motion is measured first, so the one fixed lens keeps every frame's reach in the picture
  const reach = new THREE.Box3(), info0 = view.clips[clip]!, stop = Math.min(hold, info0.frames - 1);
  for (let f = 0; f <= stop; f++) {
    view.pose(clip, f, 1, 0); holder.updateMatrixWorld(true);
    for (const n of ['Head', 'LeftHand', 'RightHand', 'LeftFoot', 'RightFoot']) reach.expandByPoint(view.bone(n)!.getWorldPosition(new THREE.Vector3()));
  }
  view.pose(clip, 0, 1, 0); holder.updateMatrixWorld(true);
  const camera = lens(view, shot, reach);
  const out = document.createElement('canvas'); out.width = W * frames; out.height = H;
  const g = out.getContext('2d')!;
  const info = view.clips[clip]!, last = Math.min(hold, info.frames - 1);
  const marks = Array.from({ length: frames }, (_, i) => Math.round((i / (frames - 1)) * last));
  let next = 0;
  for (let f = 0; f <= last; f++) {                       // every frame is stepped, so the loose parts swing as they would on the screen
    view.pose(clip, f, 1, 0);
    view.physics(1 / 60);
    if (f !== marks[next]) continue;
    holder.updateMatrixWorld(true);
    g.drawImage(matte(scene, camera, shot), next * W, 0);
    next++;
  }
  return { strip: webp(out, 0.82), frames, w: W, h: H };
}

/** The face-off: waist up, large, in colour with a white sticker edge. */
/** Who squares up on the versus screen in something other than what they do when picked. */
const SQUARED: Partial<Record<Who, Partial<Pose>>> = { redhood: { clip: 'idle~bouncing-fight-idle', t: 0.3, turn: [0.6, 0, 0] } };
async function versus(who: Who) {
  const colour = await shoot({ who, pose: { clip: PICKED[who].clip, t: Math.min(1, 40 / (PICKED[who].hold + 1)), turn: [0.35, 0, 0], ...SQUARED[who], face: { angry: 1, browsangry: 1 } }, W: 760, H: 900, frame: 'bust', style: COMIC, room: 1.08 });
  return { colour: webp(colour, 0.84) };
}

/** A figure for the book's pages in stained glass. */
async function plate(who: Who, kind: string) {
  const make = PLATES[kind]!;
  const colour = await shoot({ who, pose: make(who), W: 420, H: 750, frame: 'full', style: GLASS, room: ROOM[who] + 0.08 });
  return { colour: webp(colour, 0.84) };
}

/** A small blue halftone of the whole cast, to sit in index.html before anything else has arrived. */
async function loading(width = 192, height = 108) {
  const out = document.createElement('canvas'); out.width = width; out.height = height;
  const g = out.getContext('2d')!;
  g.fillStyle = '#cde4f6'; g.fillRect(0, 0, width, height);
  const picked: Who[] = ['goldilocks', 'snowwhite', 'pan', 'redhood', 'star'];
  const slice = width / (picked.length + 1);
  for (const [i, who] of picked.entries()) {
    const one = await shoot({ who, pose: { clip: IDLE[who], t: 0.3, turn: [0.3, 0, 0] }, W: 160, H: 200, frame: 'knees', style: { ...BLUE, grain: 3.2 }, over: 1, room: 1.1 });
    const h = height * 0.95, w = (h * one.width) / one.height;
    g.drawImage(one, slice * (i + 0.9) - w / 2, height - h, w, h);
  }
  return out.toDataURL('image/webp', 0.5);
}

(window as unknown as Record<string, unknown>).portraits = {
  ids: ALL, line, shadows, strip, versus, plate, loading, kinds: Object.keys(PLATES),
  /** Whole cast in one picture at a given size, for a contact sheet to look at. */
  async sheet(kind: 'line' | 'shadows' | 'versus' | 'plate:stand' | 'plate:fight' | 'plate:power' | 'plate:walk', cell = 220) {
    const out = document.createElement('canvas'); out.width = cell * ALL.length; out.height = cell * 1.6;
    const g = out.getContext('2d')!; g.fillStyle = '#8a8f99'; g.fillRect(0, 0, out.width, out.height);
    for (const [i, who] of ALL.entries()) {
      const r = kind === 'line' ? await line(who) : kind === 'shadows' ? await shadows(who) : kind === 'versus' ? await versus(who) : await plate(who, kind.split(':')[1]!);
      const img = new Image(); img.src = 'colour' in r ? r.colour : ''; await img.decode();
      const w = cell, h = (cell * img.height) / img.width;
      g.drawImage(img, i * cell, out.height - Math.min(h, out.height), w, Math.min(h, out.height));
    }
    return out.toDataURL('image/jpeg', 0.85);
  },
};
