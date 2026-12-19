// Spray paint on canvas for the lettering, and the pictures the scenes are built from, painted in code (painted.ts).
import * as THREE from 'three';
import { asset } from './assets';
import { paintCut, paintSky } from './painted';

type G = CanvasRenderingContext2D;

export function dice(seed: number) {
  return (lo = 0, hi = 1) => {
    seed = (seed * 16807) % 2147483647;
    return lo + (seed / 2147483647) * (hi - lo);
  };
}

function sheet(w: number, h: number, draw: (g: G) => void) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  return c;
}

/** A burst from a can: a soft core and a mist of dots thinning outwards. */
export function spray(g: G, x: number, y: number, radius: number, colour: string, seed = 3, dots = 500) {
  const r = dice(seed * 977 + 11);
  g.save();
  const soft = g.createRadialGradient(x, y, 0, x, y, radius);
  soft.addColorStop(0, colour);
  soft.addColorStop(0.45, `${colour}aa`);
  soft.addColorStop(1, `${colour}00`);
  g.fillStyle = soft;
  g.globalAlpha = 0.85;
  g.beginPath();
  g.arc(x, y, radius, 0, 7);
  g.fill();
  g.fillStyle = colour;
  for (let i = 0; i < dots; i++) {
    const a = r(0, 7), d = radius * (0.5 + r() * r() * 1.1);
    g.globalAlpha = r(0.3, 1) * (1 - Math.min(0.9, d / (radius * 1.7)));
    g.beginPath();
    g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r(0.6, radius * 0.018 + 1), 0, 7);
    g.fill();
  }
  g.restore();
}

/** Paint running down from a line of wet spray. */
export function drips(g: G, x0: number, x1: number, y: number, colour: string, seed = 5, count = 9, length = 120) {
  const r = dice(seed * 131 + 7);
  g.save();
  g.strokeStyle = g.fillStyle = colour;
  g.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const x = r(x0, x1), len = r(0.15, 1) * length, w = r(3, 9);
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + r(-2, 2), y + len);
    g.stroke();
    g.beginPath();
    g.arc(x, y + len, w * 0.75, 0, 7);
    g.fill();
  }
  g.restore();
}

const images = new Map<string, HTMLImageElement>();
/** A picture by name: painted in code the first time it is asked for, or for a name with no painting, a file in
 *  public/art (where the author can drop in their own). */
export function art(path: string) {
  let image = images.get(path);
  if (!image) {
    images.set(path, (image = new Image()));
    const [shelf, name] = path.split('/') as [string, string];
    const painted = shelf === 'sky' ? paintSky(name) : shelf === 'cut' ? paintCut(name) : null;
    image.src = painted ? painted.toDataURL(shelf === 'sky' ? 'image/jpeg' : 'image/png', 0.92) : asset(`art/${path}.webp`);
  }
  return image;
}

/** A picture as a texture: at once if it has arrived, as soon as it does if not. */
export function textureOf(image: HTMLImageElement) {
  const texture = new THREE.Texture(image);
  texture.colorSpace = THREE.SRGBColorSpace;
  if (image.complete && image.naturalWidth) texture.needsUpdate = true;
  else image.decode().then(() => (texture.needsUpdate = true), () => {});
  return texture;
}

const SKIES = ['porridge', 'cold', 'gold', 'poison', 'frost', 'night', 'blood', 'forest', 'dream', 'thorn', 'white', 'ink', 'heavens', 'stars'] as const;
const CUTS = ['bowl', 'spoon', 'coffin', 'star', 'zzz', 'thorn', 'wolf', 'jaw_top', 'jaw_bottom', 'slash', 'blob', 'feather', 'cloud', 'heart', 'shard', 'crown', 'splat_burst', 'splat_throw', 'splat_mist', 'splat_swipe'] as const;
export type Sky = (typeof SKIES)[number];
export type CutKind = (typeof CUTS)[number];
export const sky = (kind: Sky) => art(`sky/${kind}`);
export const cut = (kind: CutKind) => art(`cut/${kind}`);

/** The dressing of the book, the HUD and the blows; each caller copes while one is still on its way. */
const EXTRAS = [...['fleuron', 'initial', 'hud_crest', 'chain', 'tape', 'swoosh', 'spark_hit', 'spark_sweet', 'spark_cold', 'guard'].map((n) => `cut/${n}`)];
export const ready = (image: HTMLImageElement) => image.complete && image.naturalWidth > 0;

/** The author's own pictures, which win over anything of ours: public/art/mine/<name>.png, .jpg or .webp. */
const MINE = ['wall', 'cover', 'emblem', 'page'] as const;
export const mine: Partial<Record<(typeof MINE)[number], HTMLImageElement>> = {};
const mineReady = () => Promise.all(MINE.map(async (name) => {
  for (const ext of ['png', 'jpg', 'webp']) {
    const image = new Image();
    image.src = asset(`art/mine/${name}.${ext}`);
    try {
      await image.decode();
      mine[name] = image;
      return;
    } catch { /* not there: try the next kind */ }
  }
}));

/** The opening's pictures in stained glass, one to a verse, and the whole cast, which faces the menu (tools/pipeline/portraits.py story, chapters). */
const VERSES = ['hall', 'treason', 'wishes', 'torn', 'last', 'brawl'] as const;
export type Verse = (typeof VERSES)[number] | 'cast';
export const storyArt = Object.fromEntries([['cast', 'chapters'], ...VERSES.map((v) => [v, `story/${v}`])]
  .map(([name, file]) => [name, Object.assign(new Image(), { src: asset(`art/${file}.webp`) })])) as Record<Verse, HTMLImageElement>;
/** Resolves once every story picture has arrived (or failed, which leaves a dark pane in its frame). */
export const storyArtReady = () => Promise.all(Object.values(storyArt).map((image) => image.decode().catch(() => {})));
/** Only what the closed book is drawn with: the author's own pictures, if there are any. */
export const bookReady = () => mineReady();

/** The stained-glass figures the chapter cards are drawn with (tools/pipeline/portraits.py): one picture per fighter and pose. */
export const PLATES = ['stand', 'fight', 'walk', 'power'] as const;
const plates = new Map<string, HTMLImageElement>();
export const plateOf = (id: string, kind: (typeof PLATES)[number]) => {
  const key = `${id}_${kind}`;
  let image = plates.get(key);
  if (!image) plates.set(key, (image = Object.assign(new Image(), { src: asset(`art/book/${key}.webp`) })));
  return image;
};
let asked: Promise<void> | null = null;
/** Ask for everything the screens and scenes draw with; resolves once it has arrived. Asked once, however often called. */
export const artReady = () => (asked ??= everything());
async function everything() {
  const mineDone = mineReady(), all: Promise<void>[] = [];
  // painted one at a time with a breath between, so the loading screen keeps moving
  for (const ask of [...SKIES.map((k) => () => sky(k)), ...CUTS.map((k) => () => cut(k)), () => art('cut/scythe'), () => art('cut/spoon_skin'), ...EXTRAS.map((n) => () => art(n))]) {
    all.push(ask().decode().catch(() => {}));
    await new Promise((done) => setTimeout(done, 0));
  }
  await Promise.all([mineDone, ...all]);
}
