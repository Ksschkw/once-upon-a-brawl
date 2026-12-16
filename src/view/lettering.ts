// Graffiti lettering: names and shouts sprayed onto their own canvas, with an ink shadow and grit.
import { face } from './fonts';
import { dice, spray } from './paint';

export interface Lettering {
  size: number;               // cap height in canvas pixels
  colour: string;             // the can: six-digit hex
  font?: string;              // a font-family list, usually face(role)
  subFont?: string;
  sub?: string;               // small line on a strip of tape above
  widest?: number;            // shrink the letters to fit this
  stroke?: boolean;           // a roller stroke behind the words (on by default)
  /** Set in depth: the words extruded back toward a vanishing point, given as a fraction of the sheet
   *  (it may lie well outside it), like a title card standing in the scene. */
  depth?: { vp: [number, number]; steps?: number; length?: number };
}

const INK = '#120a10', PAPER = '#fbf3df';

/** Off in the UI lab's check of the bare typefaces: the words alone, no spray, roller, grit or drips. */
let graffiti = true;
export const setGraffiti = (on: boolean) => void (graffiti = on);
export const graffitiOn = () => graffiti;

const canvas = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w);
  c.height = Math.ceil(h);
  return c;
};

/** A ragged stroke of paint from x0 to x1, thick in the middle and dry at the ends. */
function roller(g: CanvasRenderingContext2D, x0: number, x1: number, y: number, half: number, colour: string, seed: number) {
  const r = dice(seed * 311 + 5), step = half * 0.42;
  g.fillStyle = colour;
  g.beginPath();
  g.moveTo(x0 - r(0, half * 0.6), y - half * 0.5);
  for (let x = x0; x <= x1; x += step) g.lineTo(x, y - half + r(-half * 0.2, half * 0.12));
  g.lineTo(x1 + r(half * 0.4, half * 1.2), y - half * 0.35);
  for (let x = x1; x >= x0; x -= step) g.lineTo(x, y + half + r(-half * 0.12, half * 0.24));
  g.lineTo(x0 - r(half * 0.3, half), y + half * 0.4);
  g.fill();
  g.strokeStyle = colour;                                       // bristle tails
  g.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const right = i % 2 === 0, from = right ? x1 : x0, to = from + (right ? 1 : -1) * r(half * 0.5, half * 2), at = y + r(-half, half);
    g.lineWidth = r(1, half * 0.09 + 1);
    g.beginPath();
    g.moveTo(from, at);
    g.lineTo(to, at + r(-half * 0.2, half * 0.2));
    g.stroke();
  }
}

export function lettering(text: string, o: Lettering): HTMLCanvasElement {
  const family = o.font ?? face('shout'), seed = [...text].reduce((n, c) => n + c.charCodeAt(0), 7);
  const r = dice(seed * 97 + 3);
  const measure = canvas(1, 1).getContext('2d')!;
  let size = o.size;
  measure.font = `${size}px ${family}`;
  let wide = measure.measureText(text).width;
  if (o.widest && wide > o.widest) {
    size *= o.widest / wide;
    measure.font = `${size}px ${family}`;
    wide = measure.measureText(text).width;
  }
  const deep = o.depth && graffiti ? size * (o.depth.length ?? 0.16) * 7 : 0;    // room for the letters' sides
  const pad = size * 0.95 + deep, top = (o.sub ? size * 0.95 : size * 0.45) + deep;
  const sheet = canvas(wide + pad * 2, top + size * 2 + deep);
  const g = sheet.getContext('2d')!;
  const cx = sheet.width / 2, cy = top + size * 0.62;
  if (!graffiti) {
    g.font = `${size}px ${family}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = o.colour;
    g.fillText(text, cx, cy);
    if (o.sub) {
      g.font = `${size * 0.34}px ${o.subFont ?? face('hud')}`;
      g.fillStyle = PAPER;
      g.fillText(o.sub, cx, top - size * 0.2);
    }
    return sheet;
  }

  g.save();                                                     // overspray behind: ink below, colour above
  for (let x = pad; x <= wide + pad; x += size * 0.75) {
    spray(g, x + r(-size * 0.2, size * 0.2), cy + size * 0.12 + r(-size * 0.1, size * 0.1), size * 0.62, INK, seed + Math.round(x), 130);
  }
  spray(g, pad + r(0, wide * 0.3), cy - size * 0.25, size * 0.7, o.colour, seed + 1, 220);
  spray(g, pad + wide * r(0.65, 1), cy + size * 0.1, size * 0.6, o.colour, seed + 2, 200);
  g.restore();
  if (o.stroke ?? true) {
    g.save();
    g.translate(cx, cy + size * 0.12);
    g.rotate(-0.025);
    roller(g, -wide / 2 - size * 0.12, wide / 2 + size * 0.12, size * 0.04, size * 0.5, INK, seed);
    roller(g, -wide / 2, wide / 2, size * 0.3, size * 0.14, o.colour, seed + 4);
    g.restore();
  }

  const letters = canvas(sheet.width, sheet.height), l = letters.getContext('2d')!;
  l.font = `${size}px ${family}`;
  l.textAlign = 'center';
  l.textBaseline = 'middle';
  l.lineJoin = 'round';
  l.fillStyle = PAPER;
  l.fillText(text, cx, cy);
  l.globalCompositeOperation = 'source-atop';                   // colour misted up from below, then grit
  const fade = l.createLinearGradient(0, cy - size * 0.5, 0, cy + size * 0.55);
  fade.addColorStop(0.35, `${o.colour}00`);
  fade.addColorStop(1, `${o.colour}e6`);
  l.fillStyle = fade;
  l.fillRect(0, 0, sheet.width, sheet.height);
  for (let i = 0; i < wide * size * 0.004; i++) {
    l.fillStyle = r() < 0.55 ? o.colour : INK;
    l.globalAlpha = r(0.15, 0.55);
    const d = r(1, size * 0.022 + 1);
    l.fillRect(pad + r(-size * 0.1, wide + size * 0.1), cy + r(-size * 0.55, size * 0.55), d, d);
  }

  if (o.depth && graffiti) {
    // one-point perspective: the letters' outline copied back toward the vanishing point in thin slices, each a
    // little smaller and darker, so the words read as solid blocks running away into the picture
    const length = o.depth.length ?? 0.16, steps = Math.max(12, Math.round(size * length * 1.4));
    const vx = cx + (o.depth.vp[0] - 0.5) * (wide + size * 1.9), vy = cy + (o.depth.vp[1] - 0.5) * size * 2;
    const rgb = [1, 3, 5].map((i) => parseInt(o.colour.slice(i, i + 2), 16) || 0);
    g.save();
    g.font = `${size}px ${family}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    for (let k = steps; k >= 1; k--) {
      const t = k / steps, scale = 1 - length * t, dark = k === steps ? 0 : 0.16 + 0.34 * (1 - t);
      g.save();
      g.translate(vx, vy);
      g.scale(scale, scale);
      g.translate(-vx, -vy);
      g.fillStyle = g.strokeStyle = k === steps ? INK : `rgb(${rgb.map((c) => Math.round(c * dark + 14 * (1 - dark))).join(',')})`;
      g.lineWidth = size * (k === steps ? 0.24 : 0.17);
      g.strokeText(text, cx, cy);
      g.fillText(text, cx, cy);
      g.restore();
    }
    g.restore();
  }

  g.save();                                                     // the letters, on a hard ink shadow and outline
  g.font = `${size}px ${family}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.strokeStyle = g.fillStyle = INK;
  g.lineWidth = size * 0.17;
  g.strokeText(text, cx + size * 0.07, cy + size * 0.09);
  g.strokeText(text, cx, cy);
  g.strokeStyle = o.colour;
  g.lineWidth = size * 0.035;
  g.strokeText(text, cx - size * 0.04, cy - size * 0.035);
  g.restore();
  g.drawImage(letters, 0, 0);

  if (o.sub) {
    const small = size * 0.34;
    g.save();
    g.font = `${small}px ${o.subFont ?? face('hud')}`;
    const w = g.measureText(o.sub).width + small * 1.4;
    g.translate(pad + w / 2 - size * 0.2, top - small * 0.55);
    g.rotate(-0.045);
    g.fillStyle = PAPER;
    g.beginPath();
    g.moveTo(-w / 2, -small * 0.72);
    for (let x = -w / 2; x <= w / 2; x += small) g.lineTo(x, -small * 0.72 + r(-small * 0.08, small * 0.08));
    g.lineTo(w / 2 + r(0, small * 0.3), small * 0.72);
    for (let x = w / 2; x >= -w / 2; x -= small) g.lineTo(x, small * 0.72 + r(-small * 0.1, small * 0.1));
    g.fill();
    g.fillStyle = INK;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(o.sub, 0, small * 0.06);
    g.restore();
  }
  return sheet;
}
