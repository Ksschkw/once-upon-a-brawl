// The select screen's picture: the whole cast standing together in one watercolour, taken apart into a layer each
// (tools/pipeline/portraits.py cast), so the one being chosen can be lifted out of the crowd.
import type { CharId } from '../../sim/moves';
import { asset } from '../assets';
import boxes from './cast_boxes.json';

type Box = [number, number, number, number];
/** Back to front, each with its place as fractions of the 16:9 picture. */
const LAYERS = boxes as { id: CharId; box: Box }[];
export const CAST_SHAPE = 16 / 9;
/** The tops of their heads in the same fractions: where the pointers hang, and the order left and right step through. */
const HEADS: Record<CharId, [number, number]> = {
  pan: [0.05, 0.34], wolf: [0.165, 0.03], redhood: [0.232, 0.35], santa: [0.352, 0], goldilocks: [0.395, 0.24],
  pinocchio: [0.528, 0], snowwhite: [0.66, 0.1], jack: [0.812, 0], star: [0.94, 0.36], duckling: [0.955, 0.03],
};
const ORDER = (Object.keys(HEADS) as CharId[]).sort((a, b) => HEADS[a][0] - HEADS[b][0]);
const BACK: CharId[] = ['wolf', 'santa', 'pinocchio', 'jack', 'duckling'], FRONT: CharId[] = ['pan', 'redhood', 'goldilocks', 'snowwhite', 'star'];

/** Where a pointer hangs: beside the head instead, for the two whose heads run off the top of the picture. */
export const pointAt = (id: CharId): [number, number] => id === 'pinocchio' ? [0.607, 0.01] : id === 'jack' ? [0.884, 0.01] : HEADS[id];
export const headOf = (id: CharId) => HEADS[id];
export const boxOf = (id: CharId) => LAYERS.find((l) => l.id === id)!.box;
export const depthOf = (id: CharId) => LAYERS.findIndex((l) => l.id === id);
/** Whoever stands next to this one, left (-1) or right (1). */
export const beside = (id: CharId, step: number) => ORDER[(ORDER.indexOf(id) + step + ORDER.length) % ORDER.length]!;
/** Whoever stands behind (up) or in front (down), or the same one if there is nobody. */
export const across = (id: CharId, up: boolean) => {
  const [from, to] = up ? [FRONT, BACK] : [BACK, FRONT], at = from.indexOf(id);
  return at < 0 ? id : to[at]!;
};

const layers = new Map<CharId, HTMLImageElement>();
const layer = (id: CharId) => {
  let image = layers.get(id);
  if (!image) layers.set(id, (image = Object.assign(new Image(), { src: asset(`art/cast/${id}.webp`), draggable: false, alt: '' })));
  return image;
};
/** Asks for every layer ahead of time; resolves once the picture can be shown whole. */
export const castReady = () => Promise.all(LAYERS.map((l) => layer(l.id).decode().catch(() => {})));
export const castImage = (id: CharId) => Object.assign(layer(id).cloneNode() as HTMLImageElement, { draggable: false });

/** Each layer's outline, small, so the mouse picks the fighter it is really over and not a corner of their box. */
const masks = new Map<CharId, { w: number; h: number; alpha: Uint8ClampedArray }>();
function covers(id: CharId, u: number, v: number) {
  if (u < 0 || v < 0 || u >= 1 || v >= 1) return false;
  let m = masks.get(id);
  if (!m) {
    const image = layer(id);
    if (!image.complete || !image.naturalWidth) return false;
    const w = Math.ceil(image.naturalWidth / 8), h = Math.ceil(image.naturalHeight / 8);
    const g = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true })!;
    g.drawImage(image, 0, 0, w, h);
    masks.set(id, (m = { w, h, alpha: g.getImageData(0, 0, w, h).data }));
  }
  return m.alpha[(Math.floor(v * m.h) * m.w + Math.floor(u * m.w)) * 4 + 3]! > 90;
}
/** The fighter at this point of the picture (fractions of it), nearest first. */
export function castAt(x: number, y: number): CharId | null {
  for (let i = LAYERS.length - 1; i >= 0; i--) {
    const { id, box: [bx, by, bw, bh] } = LAYERS[i]!;
    if (covers(id, (x - bx) / bw, (y - by) / bh)) return id;
  }
  return null;
}
