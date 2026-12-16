// The vandal's kit: walls, splats, scrawls and tape, painted onto canvases for the screens, the book and the HUD.
import { graffitiOn } from './lettering';
import { face } from './fonts';
import { art, cut, dice, drips, mine, ready } from './paint';

type G = CanvasRenderingContext2D;
const INK = '#120a10', PAPER = '#f4ead2';
const SPLATS = ['blob', 'splat_burst', 'splat_throw', 'splat_mist', 'splat_swipe'] as const;
export const CANS = ['#e8323c', '#ffb524', '#49c6f2', '#4fe06a', '#8f7bff', '#ff6fb5'];

const canvas = (w: number, h: number) => Object.assign(document.createElement('canvas'), { width: w, height: h });

/** A white-paint picture from tools/art, sprayed in any colour. */
function stamp(g: G, image: HTMLImageElement, colour: string, x: number, y: number, size: number, angle = 0) {
  if (!image.complete || !image.naturalWidth) return;
  const c = canvas(image.naturalWidth, image.naturalHeight), t = c.getContext('2d')!;
  t.drawImage(image, 0, 0);
  t.globalCompositeOperation = 'source-in';
  t.fillStyle = colour;
  t.fillRect(0, 0, c.width, c.height);
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.drawImage(c, -size / 2, -size / 2, size, size);
  g.restore();
}

/** A burst of paint thrown at a surface. */
export function splat(g: G, x: number, y: number, radius: number, colour: string, seed = 1) {
  // whichever splatters have arrived, dealt out by seed; a swipe or a drip keeps its own way up
  const ready = SPLATS.filter((k) => cut(k).complete && cut(k).naturalWidth);
  if (!ready.length) return;
  const kind = ready[Math.abs(Math.round(seed)) % ready.length];
  stamp(g, cut(kind), colour, x, y, radius * 3.4, kind === 'blob' || kind === 'splat_throw' ? seed * 1.7 : ((seed % 5) - 2) * 0.07);
}

/** Words written with a can: a mist round them and a dark underside. */
export function scrawl(g: G, text: string, x: number, y: number, size: number, colour: string, angle = -0.08, font = face('wall'), seed = 3) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.font = `${size}px ${font}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  if (!graffitiOn()) {                                          // the UI lab's bare check of the typeface
    g.fillStyle = colour;
    g.fillText(text, 0, 0);
    g.restore();
    return;
  }
  g.save();
  g.shadowColor = colour;
  g.shadowBlur = size * 0.28;
  g.fillStyle = colour;
  g.globalAlpha = 0.45;
  g.fillText(text, 0, 0);
  g.restore();
  g.lineWidth = size * 0.1;
  g.strokeStyle = INK;
  g.strokeText(text, size * 0.035, size * 0.05);
  g.fillStyle = colour;
  g.fillText(text, 0, 0);
  g.restore();                                                 // no drips: Gunroar wants no paint running off any words
}

export function crown(g: G, x: number, y: number, size: number, colour: string, angle = -0.12) {
  // an ink copy behind, so it reads on any wall
  stamp(g, cut('crown'), INK, x + size * 0.05, y + size * 0.07, size * 1.5, angle);
  stamp(g, cut('crown'), colour, x, y, size * 1.5, angle);
}

/** A crossing out, two quick strokes. */
export function cross(g: G, x: number, y: number, size: number, colour: string) {
  g.save();
  g.lineCap = 'round';
  g.strokeStyle = colour;
  g.lineWidth = size * 0.14;
  for (const [a, b, c, d] of [[-0.5, -0.45, 0.48, 0.5], [0.52, -0.5, -0.46, 0.46]]) {
    g.beginPath();
    g.moveTo(x + a * size, y + b * size);
    g.lineTo(x + c * size, y + d * size);
    g.stroke();
  }
  g.restore();
}

export function tape(g: G, x: number, y: number, w: number, h: number, angle: number, colour = '#e8dcae') {
  const r = dice((x + y * 7) | 1);
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  const strip = art('cut/tape');
  if (ready(strip)) {
    g.globalAlpha = 0.9;
    g.drawImage(strip, -w / 2, -h / 2, w, h);
    g.restore();
    return;
  }
  g.fillStyle = colour;
  g.globalAlpha = 0.85;
  g.beginPath();
  g.moveTo(-w / 2, -h / 2);
  g.lineTo(w / 2, -h / 2);
  for (let k = 1; k <= 4; k++) g.lineTo(w / 2 + r(-h * 0.2, h * 0.2), -h / 2 + (h * k) / 4);
  g.lineTo(-w / 2, h / 2);
  for (let k = 3; k >= 0; k--) g.lineTo(-w / 2 + r(-h * 0.2, h * 0.2), -h / 2 + (h * k) / 4);
  g.fill();
  g.restore();
}

/** Scratches, speckle and scuffs over a picture: the wear on everything. */
export function scuff(g: G, w: number, h: number, seed = 4, strength = 1) {
  const r = dice(seed * 71 + 9);
  g.save();
  for (let i = 0; i < (w * h * strength) / 700; i++) {
    g.fillStyle = r() < 0.65 ? '#000000' : '#ffffff';
    g.globalAlpha = r(0.05, 0.22);
    g.fillRect(r(0, w), r(0, h), r(1, 3), r(1, 3));
  }
  g.lineCap = 'round';
  for (let i = 0; i < (w * h * strength) / 22000; i++) {
    g.strokeStyle = r() < 0.5 ? '#000000' : '#ffffff';
    g.globalAlpha = r(0.07, 0.25);
    g.lineWidth = r(0.6, 1.8);
    const x = r(0, w), y = r(0, h);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + r(-70, 70), y + r(-24, 24));
    g.stroke();
  }
  g.restore();
}

/** The wall itself, painted here rather than loaded: old brick under damp plaster, buffed-over tags,
 *  and dry-brush swipes of dark red left from somebody's last go at it. */
export function bricks(g: G, w: number, h: number, seed = 5) {
  const r = dice(seed * 977 + 31);
  g.save();
  g.fillStyle = '#1a121c';
  g.fillRect(0, 0, w, h);
  // the brick under it all, faint and uneven
  const bh = h / 15, bw = bh * 2.3;
  for (let row = 0, y = 0; y < h; row++, y += bh) {
    for (let x = row % 2 ? -bw / 2 : 0; x < w; x += bw) {
      const shade = r(-1, 1);
      g.fillStyle = shade > 0 ? `rgba(70,40,52,${0.18 + shade * 0.22})` : `rgba(0,0,0,${0.1 - shade * 0.2})`;
      g.fillRect(x + 2, y + 2, bw - 4 + r(-2, 2), bh - 4 + r(-2, 2));
    }
  }
  // damp plaster over most of it, broken off in patches
  for (let i = 0; i < 26; i++) {
    const x = r(0, w), y = r(0, h), size = r(0.12, 0.42) * h;
    const damp = g.createRadialGradient(x, y, size * 0.2, x, y, size);
    const tone = r() < 0.6 ? '38,26,40' : r() < 0.5 ? '12,8,14' : '58,32,40';
    damp.addColorStop(0, `rgba(${tone},${r(0.35, 0.7)})`);
    damp.addColorStop(1, `rgba(${tone},0)`);
    g.fillStyle = damp;
    g.fillRect(x - size, y - size, size * 2, size * 2);
  }
  // squares of buffing paint where the council painted over the last lot, never quite matching
  for (let i = 0; i < 7; i++) {
    g.fillStyle = r() < 0.5 ? 'rgba(46,30,44,0.55)' : 'rgba(30,20,30,0.6)';
    const x = r(-0.1, 0.9) * w, y = r(-0.1, 0.8) * h, ww = r(0.12, 0.35) * w, hh = r(0.15, 0.4) * h;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 1; k <= 6; k++) g.lineTo(x + (ww * k) / 6, y + r(-6, 6));
    for (let k = 1; k <= 6; k++) g.lineTo(x + ww + r(-6, 6), y + (hh * k) / 6);
    for (let k = 5; k >= 0; k--) g.lineTo(x + (ww * k) / 6, y + hh + r(-6, 6));
    g.fill();
  }
  // swipes of a dry, wide brush: hundreds of bristle hairs, thick where it was loaded, breaking up at the tail
  const paint = canvas(w, h), wall = g;
  for (let i = 0; i < 5; i++) {
    const g = paint.getContext('2d')!;          // each swipe on its own sheet, so scraping it never scrapes the wall
    g.clearRect(0, 0, w, h);
    const red = i < 3, x0 = r(-0.2, 0.7) * w, y0 = r(0.05, 0.95) * h, len = r(0.35, 0.8) * w, tilt = r(-0.35, 0.35), thick = r(0.05, 0.13) * h;
    g.save();
    g.translate(x0, y0);
    g.rotate(tilt);
    // the body of the stroke: a ragged band, thinning to a tail where the brush ran dry
    const ink = red ? `rgba(${Math.round(r(96, 140))},${Math.round(r(16, 28))},${Math.round(r(28, 40))},` : 'rgba(6,3,8,';
    g.fillStyle = `${ink}${r(0.35, 0.55)})`;
    g.beginPath();
    const steps = 24;
    for (let k = 0; k <= steps; k++) {
      const u = k / steps, half = thick * 0.5 * (1 - u * u * 0.85);
      g.lineTo(u * len, -half + r(-0.12, 0.12) * thick);
    }
    for (let k = steps; k >= 0; k--) {
      const u = k / steps, half = thick * 0.5 * (1 - u * u * 0.85);
      g.lineTo(u * len, half + r(-0.12, 0.12) * thick);
    }
    g.fill();
    // bristle gaps scraped through it, more toward the tail
    g.globalCompositeOperation = 'destination-out';
    for (let k = 0; k < 60; k++) {
      const off = r(-0.5, 0.5) * thick, from = len * r(0.05, 0.6);
      g.strokeStyle = `rgba(0,0,0,${r(0.3, 0.9)})`;
      g.lineWidth = r(0.6, 2.4);
      g.beginPath();
      g.moveTo(from, off);
      g.lineTo(from + len * r(0.2, 0.6), off + r(-2, 2));
      g.stroke();
    }
    g.globalCompositeOperation = 'source-over';
    // loose hairs past the end of the paint
    for (let k = 0; k < 50; k++) {
      const off = r(-0.4, 0.4) * thick, reach = len * r(0.8, 1.12), bend = r(-1, 1) * thick * 0.2;
      g.strokeStyle = `${ink}${r(0.15, 0.4)})`;
      g.lineWidth = r(0.7, 2.2);
      g.beginPath();
      g.moveTo(len * r(0.4, 0.7), off);
      g.bezierCurveTo(reach * 0.8, off + bend, reach * 0.9, off - bend, reach, off + bend * 1.5);
      g.stroke();
    }
    g.restore();
    wall.drawImage(paint, 0, 0);
  }
  drips(g, 0, w, -10, 'rgba(10,6,12,0.55)', seed + 3, 22, h * 0.32);
  drips(g, w * 0.1, w * 0.9, h * r(0.3, 0.6), 'rgba(110,22,34,0.35)', seed + 9, 7, h * 0.2);
  g.restore();
}

export interface Wall { width?: number; height?: number; seed?: number; clouds?: [number, number, number, string][]; words?: [string, number, number, number, string, number?][] }

const walls = new Map<string, HTMLCanvasElement>();
/** A night-time brick wall somebody has been at with cans. Positions are fractions of its size. */
export function wall(o: Wall = {}): HTMLCanvasElement {
  const key = JSON.stringify(o);
  let c = walls.get(key);
  if (c) return c;
  const w = o.width ?? 1600, h = o.height ?? 900, seed = o.seed ?? 5;
  walls.set(key, (c = canvas(w, h)));
  const g = c.getContext('2d')!;
  const brick = mine.wall, fit = brick ? Math.max(w / brick.naturalWidth, h / brick.naturalHeight) : 1;
  if (brick?.naturalWidth) g.drawImage(brick, (w - brick.naturalWidth * fit) / 2, (h - brick.naturalHeight * fit) / 2, brick.naturalWidth * fit, brick.naturalHeight * fit);
  else bricks(g, w, h, seed);
  o.clouds?.forEach(([x, y, size, colour], i) => {
    g.globalAlpha = 0.6;
    stamp(g, cut('blob'), colour, x * w, y * h, size * h * 2.4, seed + i * 2.1);
    g.globalAlpha = 1;
  });
  o.words?.forEach(([text, x, y, size, colour, angle], i) => scrawl(g, text, x * w, y * h, size * h, colour, angle ?? -0.08, face(i % 2 ? 'scrawl' : 'wall'), seed + i));
  scuff(g, w, h, seed, 0.4);
  const dusk = g.createRadialGradient(w / 2, h * 0.45, h * 0.25, w / 2, h / 2, w * 0.68);
  dusk.addColorStop(0, 'rgba(0,0,0,0)');
  dusk.addColorStop(1, 'rgba(0,0,0,0.66)');
  g.fillStyle = dusk;
  g.fillRect(0, 0, w, h);
  return c;
}

const urls = new Map<HTMLCanvasElement, string>();
/** A canvas as a CSS background. */
export function url(c: HTMLCanvasElement) {
  let u = urls.get(c);
  if (!u) urls.set(c, (u = `url(${c.toDataURL('image/png')})`));
  return u;
}

/** Give a page the wear and the paint its stylesheet asks for, as custom properties on the root. */
export function weather() {
  const worn = canvas(256, 64), g = worn.getContext('2d')!;
  scuff(g, 256, 64, 11, 2.4);
  const blob = canvas(256, 256), b = blob.getContext('2d')!;
  splat(b, 128, 112, 62, INK, 8);
  const stroke = canvas(360, 90), s = stroke.getContext('2d')!;
  const r = dice(23);
  s.fillStyle = INK;
  s.beginPath();
  s.moveTo(4, 40);
  for (let x = 16; x <= 340; x += 18) s.lineTo(x, 14 + r(-9, 7));
  s.lineTo(358, 36);
  for (let x = 340; x >= 16; x -= 18) s.lineTo(x, 70 + r(-7, 11));
  s.fill();
  // no drips under the words it sits behind
  const root = document.documentElement.style;
  root.setProperty('--worn', url(worn));
  root.setProperty('--splat', url(blob));
  root.setProperty('--stroke', url(stroke));
  root.setProperty('--paper-ink', PAPER);
}
