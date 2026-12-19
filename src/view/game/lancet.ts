// A pointed church window in stained glass with one fighter in it: the picture on every chapter card of the Storybook.
import type { CharId } from '../../sim/moves';
import { seeded } from '../ink';
import { plateOf, ready } from '../paint';
import { asset } from '../assets';

const crownArt = Object.assign(new Image(), { src: asset('art/crown.webp') });
const W = 720, H = 1120, LEAD = '#120a14';
type G = CanvasRenderingContext2D;

/** A colour pushed toward white (k above 0) or black (below 0). */
function toward(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16), to = k > 0 ? 255 : 0, a = Math.abs(k);
  return `rgb(${[n >> 16, (n >> 8) & 255, n & 255].map((c) => Math.round(c + (to - c) * a)).join(',')})`;
}
function arch(g: G, inset: number) {
  const l = inset, r = W - inset, b = H - inset, spring = H * 0.36;
  g.beginPath();
  g.moveTo(l, b);
  g.lineTo(l, spring);
  g.quadraticCurveTo(l + 14, H * 0.13, W / 2, inset);
  g.quadraticCurveTo(r - 14, H * 0.13, r, spring);
  g.lineTo(r, b);
  g.closePath();
}

/** Fills in as soon as the fighter's plate has arrived. `crowned` hangs the crown over them, for the last page. */
export function lancet(id: CharId, aura: string, seed: number, options: { pose?: 'stand' | 'fight'; flip?: boolean; crowned?: boolean } = {}) {
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d')!;
  const n = parseInt(aura.slice(1), 16), golden = n >> 16 > 190 && ((n >> 8) & 255) > 140 && (n & 255) < 170;
  const accent = golden ? '#3f7fd8' : '#ffc93a';                           // the second glass has to stand apart from the first
  const plate = plateOf(id, options.pose ?? 'fight');
  let since = 0;                                                             // when the figure began to appear
  const FADE = 900;
  const paint = () => {
    const r = seeded(seed * 613 + 5), cx = W / 2, cy = H * 0.4;
    const shown = plate.complete && plate.naturalWidth > 0;
    if (shown && !since) since = performance.now();
    const fade = shown ? Math.min(1, (performance.now() - since) / FADE) : 0;
    if (shown && fade < 1) requestAnimationFrame(paint);                     // the figure comes up out of the glass
    g.clearRect(0, 0, W, H);
    g.save();
    arch(g, 14);
    g.clip();
    // rays of glass round the head, cut across by rings, each pane its own shade and every edge leaded
    const rays = 18, rings = [0, 150, 300, 470, 680, 1000];
    const turn = r() * 0.3;
    for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < rays; i++) {
      const a0 = turn + (i / rays) * Math.PI * 2, a1 = turn + ((i + 1) / rays) * Math.PI * 2, j = k % 2 ? 0.5 * ((Math.PI * 2) / rays) : 0;
      g.beginPath();
      g.arc(cx, cy, rings[k]!, a0 + j, a1 + j);
      g.arc(cx, cy, rings[k + 1]!, a1 + j, a0 + j, true);
      g.closePath();
      const warm = (i + k) % 3 === 0;
      g.fillStyle = warm ? toward(accent, r() * 0.4 - 0.1) : toward(aura, 0.5 - k * 0.16 + (r() - 0.5) * 0.3);
      g.fill();
      g.lineWidth = 6;
      g.strokeStyle = LEAD;
      g.stroke();
    }
    g.fillStyle = toward(aura, -0.55);                                      // the sill they stand on
    g.fillRect(0, H * 0.86, W, H);
    g.lineWidth = 9;
    for (let x = 0; x <= W; x += W / 5) { g.beginPath(); g.moveTo(x + (r() - 0.5) * 50, H * 0.86); g.lineTo(x + (r() - 0.5) * 60, H); g.stroke(); }
    g.beginPath(); g.moveTo(0, H * 0.86); g.lineTo(W, H * 0.86); g.stroke();
    if (plate.complete && plate.naturalWidth) {
      const found = bounds(plate), k = Math.min((H * 0.66) / found.h, (W * 0.9) / found.w);
      g.save();
      g.globalAlpha = fade * fade * (3 - 2 * fade);
      g.translate(cx, H * 0.93);
      if (options.flip) g.scale(-1, 1);
      g.drawImage(plate, found.x, found.y, found.w, found.h, (-found.w * k) / 2, -found.h * k, found.w * k, found.h * k);
      g.restore();
    }
    if (options.crowned) crown(g, cx, H * 0.2);
    // daylight through it, stronger at the top
    const light = g.createRadialGradient(cx, cy * 0.8, 40, cx, cy, H * 0.75);
    light.addColorStop(0, 'rgba(255,250,220,.28)');
    light.addColorStop(0.5, 'rgba(255,240,200,0)');
    light.addColorStop(1, 'rgba(20,0,30,.45)');
    g.fillStyle = light;
    g.fillRect(0, 0, W, H);
    g.restore();
    for (const [inset, width, colour] of [[13, 26, LEAD], [13, 9, '#c8963a'], [30, 5, LEAD]] as const) {
      arch(g, inset);
      g.lineWidth = width;
      g.strokeStyle = colour;
      g.lineJoin = 'round';
      g.stroke();
    }
  };
  paint();
  if (!ready(plate)) plate.decode().then(paint, () => {});
  if (options.crowned && !ready(crownArt)) crownArt.decode().then(paint, () => {});
  return c;
}

function crown(g: G, x: number, y: number) {
  if (ready(crownArt)) g.drawImage(crownArt, x - 150, y - 150, 300, 300);
}

const found = new Map<string, { x: number; y: number; w: number; h: number }>();
/** The part of a plate with somebody on it. */
function bounds(image: HTMLImageElement) {
  const known = found.get(image.src);
  if (known) return known;
  const w = image.naturalWidth, h = image.naturalHeight;
  const g = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true })!;
  g.drawImage(image, 0, 0);
  const px = g.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (px[(y * w + x) * 4 + 3]! > 60) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const box = x1 > x0 ? { x: x0, y: y0, w: x1 - x0 + 2, h: y1 - y0 + 2 } : { x: 0, y: 0, w, h };
  found.set(image.src, box);
  return box;
}
