// The skies behind the supers and the cut-outs thrown into them, painted here in code with cans, a dry brush and ink,
// in place of the generated pictures that used to be loaded from public/art.
import { dice, drips, spray } from './paint';

type G = CanvasRenderingContext2D;
type R = ReturnType<typeof dice>;
const INK = '#120a10';
const TAU = Math.PI * 2;

const canvas = (w: number, h: number) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const rgba = ([r, g, b]: number[], a = 1) => `rgba(${r},${g},${b},${a})`;
const hex = (c: number[]) => '#' + c.map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('');
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => Math.round(v + (b[i]! - v) * t));

/** Specks, scratches and the grain of the board, over everything. */
function grit(g: G, w: number, h: number, r: R, strength = 1) {
  g.save();
  for (let i = 0; i < (w * h * strength) / 500; i++) {
    g.fillStyle = r() < 0.6 ? '#000' : '#fff';
    g.globalAlpha = r(0.04, 0.2);
    g.fillRect(r(0, w), r(0, h), r(1, 3.2), r(1, 3.2));
  }
  g.lineCap = 'round';
  for (let i = 0; i < (w * h * strength) / 16000; i++) {
    g.strokeStyle = r() < 0.5 ? '#000' : '#fff';
    g.globalAlpha = r(0.05, 0.2);
    g.lineWidth = r(0.6, 1.8);
    const x = r(0, w), y = r(0, h), a = r(0, TAU), l = r(10, 90);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * 0.4);
    g.stroke();
  }
  g.restore();
}

/** One pass of a dry brush: a ragged band that breaks into hairs where the paint ran out. */
function swipe(g: G, x: number, y: number, len: number, thick: number, angle: number, colour: number[], alpha: number, r: R) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.fillStyle = rgba(colour, alpha);
  g.beginPath();
  const steps = 18;
  for (let k = 0; k <= steps; k++) { const u = k / steps; g.lineTo(u * len, -thick * 0.5 * (1 - u * u * 0.8) + r(-0.1, 0.1) * thick); }
  for (let k = steps; k >= 0; k--) { const u = k / steps; g.lineTo(u * len, thick * 0.5 * (1 - u * u * 0.8) + r(-0.1, 0.1) * thick); }
  g.fill();
  g.strokeStyle = rgba(colour, alpha * 0.7);
  g.lineCap = 'round';
  for (let k = 0; k < thick / 2; k++) {
    const off = r(-0.45, 0.45) * thick, from = len * r(0.3, 0.7), to = len * r(0.85, 1.15);
    g.lineWidth = r(0.6, 2.2);
    g.beginPath();
    g.moveTo(from, off);
    g.quadraticCurveTo((from + to) / 2, off + r(-3, 3), to, off + r(-4, 4));
    g.stroke();
  }
  g.restore();
}

/** A splash of paint thrown hard at the middle: a body, spikes out from it ending in beads, and loose drops. */
function burst(g: G, cx: number, cy: number, size: number, colour: string, r: R, spikes = 34) {
  g.save();
  g.fillStyle = colour;
  g.strokeStyle = colour;
  g.lineCap = 'round';
  g.beginPath();
  const lobes = 22;
  for (let k = 0; k <= lobes; k++) {
    const a = (k / lobes) * TAU, d = size * r(0.55, 0.85);
    if (k === 0) g.moveTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.8);
    else g.quadraticCurveTo(cx + Math.cos(a - TAU / lobes / 2) * d * 1.15, cy + Math.sin(a - TAU / lobes / 2) * d * 0.9, cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.8);
  }
  g.fill();
  for (let k = 0; k < spikes; k++) {
    const a = r(0, TAU), from = size * 0.6, to = size * r(0.9, 2.1), w = size * r(0.03, 0.09);
    const x0 = cx + Math.cos(a) * from, y0 = cy + Math.sin(a) * from * 0.8, x1 = cx + Math.cos(a) * to, y1 = cy + Math.sin(a) * to * 0.8;
    g.beginPath();
    g.moveTo(x0 - Math.sin(a) * w, y0 + Math.cos(a) * w);
    g.lineTo(x1, y1);
    g.lineTo(x0 + Math.sin(a) * w, y0 - Math.cos(a) * w);
    g.fill();
    g.beginPath();
    g.arc(x1, y1, w * r(0.6, 1.3), 0, TAU);
    g.fill();
  }
  for (let k = 0; k < spikes * 2; k++) {
    const a = r(0, TAU), d = size * r(1.0, 2.6);
    g.beginPath();
    g.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.8, size * r(0.006, 0.035), 0, TAU);
    g.fill();
  }
  g.restore();
}

interface SkyLook { dark: number[]; mid: number[]; light: number[]; motif?: (g: G, w: number, h: number, r: R, look: SkyLook) => void }

const stars = (g: G, w: number, h: number, r: R, look: SkyLook) => {
  for (let i = 0; i < 70; i++) {
    const x = r(0, w), y = r(0, h * 0.9), s = r(2, 9);
    g.fillStyle = rgba(look.light, r(0.5, 1));
    g.beginPath();
    for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU, d = k % 2 ? s * 0.3 : s; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
    g.fill();
  }
};
const steam = (g: G, w: number, h: number, r: R, look: SkyLook) => {
  g.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const x = r(0.05, 0.95) * w, y = h * r(0.55, 1.05);
    g.strokeStyle = rgba(look.light, r(0.18, 0.35));
    g.lineWidth = r(10, 26);
    g.beginPath();
    g.moveTo(x, y);
    g.bezierCurveTo(x + r(-120, 120), y - h * 0.25, x + r(-160, 160), y - h * 0.4, x + r(-90, 90), y - h * r(0.55, 0.8));
    g.stroke();
  }
};
const bubbles = (g: G, w: number, h: number, r: R, look: SkyLook) => {
  for (let i = 0; i < 46; i++) {
    const x = r(0, w), y = r(0, h), s = r(6, 34);
    g.strokeStyle = rgba(look.light, r(0.35, 0.75));
    g.lineWidth = r(2, 5);
    g.beginPath();
    g.arc(x, y, s, 0, TAU);
    g.stroke();
    g.fillStyle = rgba(look.light, 0.6);
    g.beginPath();
    g.arc(x - s * 0.35, y - s * 0.35, s * 0.18, 0, TAU);
    g.fill();
  }
};
const shards = (g: G, w: number, h: number, r: R, look: SkyLook) => {
  for (let i = 0; i < 26; i++) {
    const x = r(0, w), y = r(0, h), l = r(30, 140), a = r(0, TAU), t = l * r(0.12, 0.25);
    g.fillStyle = rgba(look.light, r(0.25, 0.6));
    g.strokeStyle = rgba(look.dark, 0.7);
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.lineTo(x + Math.cos(a + 1.57) * t, y + Math.sin(a + 1.57) * t);
    g.lineTo(x - Math.cos(a) * l * 0.6, y - Math.sin(a) * l * 0.6);
    g.lineTo(x - Math.cos(a + 1.57) * t, y - Math.sin(a + 1.57) * t);
    g.closePath();
    g.fill();
    g.stroke();
  }
};
const thorns = (g: G, w: number, h: number, r: R, look: SkyLook) => {
  g.strokeStyle = rgba(look.dark, 0.85);
  g.fillStyle = rgba(look.dark, 0.85);
  g.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const from = r() < 0.5, y0 = r(0, h), pts: [number, number][] = [];
    let x = from ? -20 : w + 20, y = y0;
    for (let k = 0; k < 14; k++) { pts.push([x, y]); x += (from ? 1 : -1) * w * r(0.04, 0.08); y += r(-60, 60); }
    g.lineWidth = r(7, 14);
    g.beginPath();
    pts.forEach(([px, py], k) => (k ? g.lineTo(px, py) : g.moveTo(px, py)));
    g.stroke();
    for (const [px, py] of pts) {
      const a = r(0, TAU), l = r(14, 30);
      g.beginPath();
      g.moveTo(px + Math.cos(a + 1.6) * 6, py + Math.sin(a + 1.6) * 6);
      g.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l);
      g.lineTo(px + Math.cos(a - 1.6) * 6, py + Math.sin(a - 1.6) * 6);
      g.fill();
    }
  }
};
const leaves = (g: G, w: number, h: number, r: R, look: SkyLook) => {
  for (let i = 0; i < 40; i++) {
    const x = r(0, w), y = r(0, h), s = r(14, 40), a = r(0, TAU);
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.fillStyle = rgba(r() < 0.5 ? look.dark : look.light, r(0.35, 0.7));
    g.beginPath();
    g.moveTo(-s, 0);
    g.quadraticCurveTo(0, -s * 0.6, s, 0);
    g.quadraticCurveTo(0, s * 0.6, -s, 0);
    g.fill();
    g.restore();
  }
};
const swirls = (g: G, w: number, h: number, r: R, look: SkyLook) => {
  g.lineCap = 'round';
  for (let i = 0; i < 12; i++) {
    const x = r(0, w), y = r(0, h), s = r(20, 70);
    g.strokeStyle = rgba(look.light, r(0.25, 0.5));
    g.lineWidth = r(3, 8);
    g.beginPath();
    for (let k = 0; k < 60; k++) { const a = k * 0.25, d = s * (k / 60); g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
    g.stroke();
  }
  stars(g, w, h, r, look);
};
const inkblots = (g: G, w: number, h: number, r: R) => {
  for (let i = 0; i < 9; i++) burst(g, r(0, w), r(0, h), r(20, 60), INK, r, 10);
};
const rays = (g: G, w: number, h: number, r: R, look: SkyLook) => {
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 16; i++) {
    const a = r(0, TAU), spread = r(0.02, 0.06);
    g.fillStyle = rgba(look.light, r(0.06, 0.14));
    g.beginPath();
    g.moveTo(w / 2, h / 2);
    g.lineTo(w / 2 + Math.cos(a - spread) * w, h / 2 + Math.sin(a - spread) * w);
    g.lineTo(w / 2 + Math.cos(a + spread) * w, h / 2 + Math.sin(a + spread) * w);
    g.fill();
  }
  g.restore();
};

const SKY: Record<string, SkyLook> = {
  porridge: { dark: [58, 30, 14], mid: [170, 104, 44], light: [246, 214, 150], motif: steam },
  cold: { dark: [10, 22, 58], mid: [40, 96, 176], light: [170, 214, 255], motif: shards },
  gold: { dark: [70, 40, 6], mid: [214, 150, 30], light: [255, 232, 140], motif: rays },
  poison: { dark: [10, 40, 12], mid: [60, 150, 40], light: [190, 255, 120], motif: bubbles },
  frost: { dark: [40, 74, 112], mid: [130, 182, 226], light: [236, 248, 255], motif: shards },
  night: { dark: [6, 8, 30], mid: [30, 44, 120], light: [214, 220, 255], motif: stars },
  blood: { dark: [42, 4, 8], mid: [170, 20, 28], light: [255, 110, 96] },
  forest: { dark: [10, 30, 16], mid: [46, 104, 52], light: [176, 226, 130], motif: leaves },
  dream: { dark: [34, 20, 70], mid: [124, 96, 210], light: [236, 214, 255], motif: swirls },
  thorn: { dark: [24, 8, 30], mid: [112, 40, 112], light: [230, 150, 210], motif: thorns },
  white: { dark: [96, 86, 74], mid: [206, 196, 176], light: [252, 248, 236] },
  ink: { dark: [6, 4, 8], mid: [52, 46, 56], light: [200, 192, 196], motif: inkblots },
};

/** A painted cloud: a heap of round puffs with an ink edge, a lit top and a shaded belly. */
function cloud(g: G, x: number, y: number, w: number, h: number, lit: number[], belly: number[], r: R, line = 6, alpha = 1) {
  const puffs: [number, number, number][] = [];
  const n = 5 + Math.round(r(0, 4));
  for (let i = 0; i < n; i++) {
    const q = i / (n - 1), px = x - w / 2 + q * w, rise = Math.sin(Math.PI * q) * h * r(0.45, 0.8);
    puffs.push([px + r(-0.05, 0.05) * w, y - rise * 0.6, h * r(0.32, 0.5) * (0.65 + Math.sin(Math.PI * q) * 0.55)]);
  }
  const shape = new Path2D();
  for (const [px, py, pr] of puffs) { shape.moveTo(px + pr, py); shape.arc(px, py, pr, 0, TAU); }
  shape.rect(x - w / 2, y - h * 0.05, w, h * 0.3);
  g.save();
  g.globalAlpha = alpha;
  if (line) { g.lineWidth = line * 2; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke(shape); }
  const fill = g.createLinearGradient(0, y - h, 0, y + h * 0.3);
  fill.addColorStop(0, rgba(lit));
  fill.addColorStop(0.55, rgba(mix(lit, belly, 0.45)));
  fill.addColorStop(1, rgba(belly));
  g.fillStyle = fill;
  g.fill(shape);
  g.clip(shape);
  // a brushed rim of light along the tops, and dry-brush streaks under the belly
  for (const [px, py, pr] of puffs) {
    const shine = g.createRadialGradient(px - pr * 0.25, py - pr * 0.45, pr * 0.1, px, py - pr * 0.3, pr);
    shine.addColorStop(0, rgba(mix(lit, [255, 255, 255], 0.6), 0.75));
    shine.addColorStop(1, rgba(lit, 0));
    g.fillStyle = shine;
    g.fillRect(px - pr, py - pr * 1.4, pr * 2, pr * 2);
  }
  for (let i = 0; i < 6; i++) swipe(g, x - w * 0.5 + r(0, w * 0.6), y + h * r(0.05, 0.22), w * r(0.2, 0.45), h * 0.06, r(-0.05, 0.05), belly, r(0.2, 0.4), r);
  g.restore();
}

/** A crescent moon: an ink rim and a pale face, the shadowed side bitten clean out of both. */
function crescent(g: G, x: number, y: number, size: number) {
  const layer = canvas(Math.ceil(size * 3), Math.ceil(size * 3)), l = layer.getContext('2d')!, c = size * 1.5;
  const disc = (dx: number, dy: number, rad: number, fill: string) => { l.fillStyle = fill; l.beginPath(); l.arc(c + dx, c + dy, rad, 0, TAU); l.fill(); };
  disc(0, 0, size + 5, INK);
  disc(0, 0, size - 2, rgba([255, 242, 206]));
  disc(-size * 0.25, size * 0.2, size * 0.7, rgba([238, 220, 180], 0.6));
  l.globalCompositeOperation = 'destination-out';
  disc(size * 0.48, -size * 0.2, size * 0.86, '#000');
  l.globalCompositeOperation = 'source-over';
  g.drawImage(layer, x - c, y - c);
}

/** A twinkle: a soft glow and a thin four-pointed cross. */
function twinkle(g: G, x: number, y: number, s: number, colour: number[], alpha = 1) {
  const glow = g.createRadialGradient(x, y, 0, x, y, s * 2.2);
  glow.addColorStop(0, rgba(colour, 0.55 * alpha));
  glow.addColorStop(1, rgba(colour, 0));
  g.fillStyle = glow;
  g.fillRect(x - s * 2.2, y - s * 2.2, s * 4.4, s * 4.4);
  g.fillStyle = rgba(mix(colour, [255, 255, 255], 0.6), alpha);
  g.beginPath();
  for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU, d = k % 2 ? s * 0.16 : s * (k % 4 === 0 ? 1.4 : 0.9); g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
  g.fill();
}

/** Dust of tiny stars, thick or thin, fading where fade says. */
function starDust(g: G, w: number, top: number, bottom: number, count: number, r: R, fade = (_y: number) => 1) {
  for (let i = 0; i < count; i++) {
    const x = r(0, w), y = r(top, bottom), a = fade(y) * r(0.3, 1), s = r() < 0.92 ? r(0.6, 1.6) : r(1.6, 2.8);
    if (a <= 0.02) continue;
    g.fillStyle = `rgba(${r() < 0.2 ? '255,226,190' : r() < 0.3 ? '200,214,255' : '255,255,255'},${a})`;
    g.fillRect(x, y, s, s);
  }
}

/** The way up: rooftops and lit windows at the foot, then dusk, blue sky and clouds, then night and stars at the top.
 *  Tall, so a rising shot can pan up it as the fighters climb. */
function paintHeavens(w = 1280, h = 2560) {
  const c = canvas(w, h), g = c.getContext('2d')!, r = dice(424242);
  const sky = g.createLinearGradient(0, h, 0, 0);
  [[0, [255, 196, 128]], [0.12, [240, 150, 120]], [0.3, [130, 160, 220]], [0.5, [70, 110, 196]], [0.7, [30, 44, 120]], [0.86, [12, 14, 52]], [1, [4, 5, 22]]]
    .forEach(([at, col]) => sky.addColorStop(at as number, rgba(col as number[])));
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  // stars come out as the sky darkens
  starDust(g, w, 0, h * 0.62, 1400, r, (y) => Math.min(1, Math.max(0, (h * 0.6 - y) / (h * 0.35))));
  for (let i = 0; i < 26; i++) { const y = r(0, h * 0.4); twinkle(g, r(0, w), y, r(5, 13), [230, 236, 255], Math.min(1, (h * 0.45 - y) / (h * 0.2))); }
  // the brightest of them, to the right
  twinkle(g, w * 0.78, h * 0.08, 42, [255, 236, 170]);
  twinkle(g, w * 0.78, h * 0.08, 18, [255, 255, 255]);
  // a moon peeking over the high clouds
  crescent(g, w * 0.2, h * 0.17, 70);
  // clouds: thick and warm low down, thin and blue-grey higher up
  for (let i = 0; i < 26; i++) {
    const y = r(0.3, 0.9) * h, warm = (y / h - 0.3) / 0.6;
    const lit = mix([180, 196, 240], [255, 236, 214], warm), belly = mix([60, 70, 140], [200, 130, 130], warm);
    cloud(g, r(-0.1, 1.1) * w, y, r(220, 520), r(70, 150), lit, belly, r, 5, r(0.7, 1));
  }
  // rooftops and chimneys against the dusk, with lit windows
  g.fillStyle = INK;
  let x = -20;
  while (x < w + 20) {
    const bw = r(90, 200), top = h - r(90, 210);
    g.beginPath(); g.moveTo(x, h); g.lineTo(x, top + 30); g.lineTo(x + bw / 2, top); g.lineTo(x + bw, top + 30); g.lineTo(x + bw, h); g.fill();
    if (r() < 0.7) g.fillRect(x + bw * r(0.2, 0.7), top - r(30, 60), 18, 60);
    for (let k = 0; k < 3; k++) if (r() < 0.55) {
      g.fillStyle = rgba([255, 214, 120], r(0.6, 1));
      g.fillRect(x + bw * r(0.15, 0.75), top + r(50, 120), 14, 20);
      g.fillStyle = INK;
    }
    x += bw - 6;
  }
  grit(g, w, h, r, 0.6);
  return c;
}

/** A field of stars: a dark, deep sky, the milky band across it, a crescent moon and the twinkles. */
function paintStarfield(w = 1280, h = 720) {
  const c = canvas(w, h), g = c.getContext('2d')!, r = dice(777);
  const sky = g.createRadialGradient(w * 0.5, h * 0.55, h * 0.1, w * 0.5, h * 0.5, w * 0.8);
  sky.addColorStop(0, rgba([34, 40, 110])); sky.addColorStop(0.5, rgba([14, 16, 56])); sky.addColorStop(1, rgba([3, 3, 16]));
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  // the milky band, brushed across at a slant
  g.save();
  g.translate(w / 2, h / 2); g.rotate(-0.42); g.translate(-w / 2, -h / 2);
  for (let i = 0; i < 70; i++) {
    const x = r(-0.2, 1.2) * w, y = h * 0.5 + r(-0.11, 0.11) * h, s = r(40, 140);
    const glow = g.createRadialGradient(x, y, 0, x, y, s);
    glow.addColorStop(0, `rgba(${r() < 0.5 ? '190,170,255' : '170,200,255'},${r(0.05, 0.14)})`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = glow; g.fillRect(x - s, y - s, s * 2, s * 2);
  }
  starDust(g, w * 1.4, h * 0.38, h * 0.62, 1600, r);
  for (let i = 0; i < 12; i++) swipe(g, r(-0.2, 1) * w, h * 0.5 + r(-0.06, 0.06) * h, r(0.2, 0.5) * w, h * 0.012, r(-0.03, 0.03), [8, 8, 30], r(0.2, 0.45), r);
  g.restore();
  starDust(g, w, 0, h, 900, r);
  for (let i = 0; i < 30; i++) twinkle(g, r(0, w), r(0, h), r(4, 12), r() < 0.3 ? [255, 226, 170] : [214, 224, 255]);
  // a crescent moon, in ink and paint
  const mx = w * 0.82, my = h * 0.2;
  const glow = g.createRadialGradient(mx, my, 40, mx, my, 160);
  glow.addColorStop(0, 'rgba(255,240,200,0.35)'); glow.addColorStop(1, 'rgba(255,240,200,0)');
  g.fillStyle = glow; g.fillRect(mx - 160, my - 160, 320, 320);
  crescent(g, mx, my, 62);
  // a few thin clouds low down, dark against the stars
  for (let i = 0; i < 5; i++) cloud(g, r(0, 1) * w, h * r(0.86, 1.02), r(260, 460), r(50, 90), [60, 66, 130], [16, 16, 46], r, 0, r(0.6, 0.9));
  grit(g, w, h, r, 0.5);
  const dusk = g.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, w * 0.72);
  dusk.addColorStop(0, 'rgba(0,0,0,0)'); dusk.addColorStop(1, 'rgba(0,0,0,0.5)');
  g.fillStyle = dusk; g.fillRect(0, 0, w, h);
  return c;
}

/** A splash sky behind a super: focus lines out from the middle, a thrown splash of paint, swipes, drips and grit. */
export function paintSky(kind: string, w = 1280, h = 720) {
  if (kind === 'heavens') return paintHeavens();
  if (kind === 'stars') return paintStarfield(w, h);
  const look = SKY[kind];
  if (!look) return null;
  const c = canvas(w, h), g = c.getContext('2d')!;
  const r = dice([...kind].reduce((s, ch) => s * 31 + ch.charCodeAt(0), 7) % 99991 + 1);
  const cx = w * 0.5, cy = h * 0.48;
  const ground = g.createRadialGradient(cx, cy, h * 0.05, cx, cy, w * 0.62);
  ground.addColorStop(0, rgba(look.light));
  ground.addColorStop(0.35, rgba(look.mid));
  ground.addColorStop(1, rgba(look.dark));
  g.fillStyle = ground;
  g.fillRect(0, 0, w, h);
  // a board that has been painted over and over: damp blotches and buffed patches under it all
  for (let i = 0; i < 40; i++) {
    const x = r(0, w), y = r(0, h), size = r(0.08, 0.3) * h, tone = r() < 0.65 ? look.dark : look.light;
    const damp = g.createRadialGradient(x, y, size * 0.15, x, y, size);
    damp.addColorStop(0, rgba(tone, r(0.15, 0.4)));
    damp.addColorStop(1, rgba(tone, 0));
    g.fillStyle = damp;
    g.fillRect(x - size, y - size, size * 2, size * 2);
  }
  // focus lines, brushed in dark and light wedges
  for (let i = 0; i < 160; i++) {
    const a = r(0, TAU), spread = r(0.002, 0.012), from = h * r(0.25, 0.5);
    g.fillStyle = rgba(r() < 0.6 ? look.dark : look.light, r(0.12, 0.4));
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * from, cy + Math.sin(a) * from);
    g.lineTo(cx + Math.cos(a - spread) * w, cy + Math.sin(a - spread) * w);
    g.lineTo(cx + Math.cos(a + spread) * w, cy + Math.sin(a + spread) * w);
    g.fill();
  }
  // dry-brush swipes across, dark and light
  for (let i = 0; i < 9; i++) swipe(g, r(-0.2, 0.8) * w, r(0, 1) * h, r(0.3, 0.7) * w, r(0.04, 0.12) * h, r(-0.5, 0.5), r() < 0.6 ? look.dark : look.light, r(0.18, 0.4), r);
  look.motif?.(g, w, h, r, look);
  // the splash: an ink shadow, the paint, a lighter wet top
  burst(g, cx + h * 0.012, cy + h * 0.02, h * 0.26, rgba(look.dark, 0.85), dice(Math.round(r() * 1e6) + 1), 40);
  const seed = Math.round(r() * 1e6) + 1;
  burst(g, cx, cy, h * 0.25, rgba(mix(look.mid, look.light, 0.45)), dice(seed), 40);
  burst(g, cx - h * 0.01, cy - h * 0.012, h * 0.17, rgba(look.light, 0.75), dice(seed + 17), 18);
  for (let i = 0; i < 14; i++) spray(g, cx + r(-0.4, 0.4) * h, cy + r(-0.3, 0.3) * h, r(10, 34), hex(look.light), Math.round(r() * 1000) + 1, 60);
  drips(g, cx - h * 0.3, cx + h * 0.3, cy + h * 0.12, rgba(mix(look.mid, look.light, 0.4)), Math.round(r() * 1000) + 1, 12, h * 0.35);
  drips(g, 0, w, -6, rgba(look.dark, 0.7), Math.round(r() * 1000) + 1, 18, h * 0.22);
  grit(g, w, h, r, 1);
  const dusk = g.createRadialGradient(cx, cy, h * 0.3, cx, cy, w * 0.7);
  dusk.addColorStop(0, 'rgba(0,0,0,0)');
  dusk.addColorStop(1, 'rgba(0,0,0,0.55)');
  g.fillStyle = dusk;
  g.fillRect(0, 0, w, h);
  return c;
}

/** Paint a shape the way a sign-writer would: a fat ink outline, a flat coat, a can's shadow and shine, hatching and drips. */
function coat(g: G, shape: Path2D, base: number[], r: R, o: { line?: number; shade?: [number, number]; shine?: [number, number]; drip?: [number, number, number]; hatch?: boolean; ink?: string } = {}) {
  const line = o.line ?? 16;
  g.save();
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.strokeStyle = o.ink ?? INK;
  g.lineWidth = line;
  g.stroke(shape);
  g.fillStyle = rgba(base);
  g.fill(shape);
  g.save();
  g.clip(shape);
  const [sx, sy] = o.shade ?? [360, 380], [hx, hy] = o.shine ?? [180, 160];
  spray(g, sx, sy, 230, hex(mix(base, [0, 0, 0], 0.55)), Math.round(r() * 999) + 1, 700);
  spray(g, hx, hy, 120, hex(mix(base, [255, 255, 255], 0.6)), Math.round(r() * 999) + 1, 400);
  if (o.hatch !== false) {
    g.strokeStyle = INK;
    g.globalAlpha = 0.45;
    g.lineWidth = 2.5;
    for (let i = 0; i < 26; i++) {
      const x = sx + r(-150, 90), y = sy + r(-150, 90);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 34, y - 34);
      g.stroke();
    }
  }
  g.restore();
  if (o.drip) drips(g, o.drip[0], o.drip[1], o.drip[2], rgba(base), Math.round(r() * 999) + 1, 4, 70);
  g.lineWidth = line * 0.4;
  g.strokeStyle = o.ink ?? INK;
  g.stroke(shape);
  g.restore();
}

const path = (draw: (p: Path2D) => void) => { const p = new Path2D(); draw(p); return p; };

const CUT: Record<string, { w?: number; h?: number; draw: (g: G, r: R, w: number, h: number) => void }> = {
  apple: {
    draw: (g, r) => {
      coat(g, path((p) => { p.moveTo(256, 140); p.bezierCurveTo(330, 90, 440, 120, 440, 250); p.bezierCurveTo(440, 380, 350, 450, 300, 440); p.bezierCurveTo(280, 436, 270, 430, 256, 436); p.bezierCurveTo(242, 430, 232, 436, 212, 440); p.bezierCurveTo(162, 450, 72, 380, 72, 250); p.bezierCurveTo(72, 120, 182, 90, 256, 140); }), [200, 22, 30], r, { drip: [140, 380, 420] });
      coat(g, path((p) => { p.moveTo(250, 150); p.quadraticCurveTo(240, 100, 270, 60); p.lineTo(282, 68); p.quadraticCurveTo(258, 104, 266, 150); p.closePath(); }), [86, 54, 30], r, { line: 10, hatch: false });
      coat(g, path((p) => { p.moveTo(276, 90); p.quadraticCurveTo(330, 50, 380, 76); p.quadraticCurveTo(330, 120, 276, 90); }), [70, 150, 46], r, { line: 10, hatch: false });
      // poison running over the top
      coat(g, path((p) => { p.moveTo(120, 190); p.bezierCurveTo(180, 130, 330, 130, 392, 190); for (let x = 392; x >= 120; x -= 34) { p.lineTo(x, 214 + r(0, 60)); p.lineTo(x - 17, 205); } p.closePath(); }), [140, 230, 60], r, { line: 8, hatch: false, drip: [140, 380, 250] });
    },
  },
  bowl: {
    draw: (g, r) => {
      coat(g, path((p) => { p.ellipse(256, 280, 176, 44, 0, 0, TAU); }), [226, 196, 140], r, { line: 12, hatch: false, shade: [256, 300], shine: [220, 270] });
      for (let i = 0; i < 60; i++) { g.fillStyle = rgba([250, 232, 190], 0.8); g.beginPath(); g.arc(256 + r(-150, 150), 280 + r(-30, 30), r(3, 8), 0, TAU); g.fill(); }
      coat(g, path((p) => { p.moveTo(76, 284); p.bezierCurveTo(90, 430, 422, 430, 436, 284); p.bezierCurveTo(380, 320, 132, 320, 76, 284); }), [150, 88, 44], r, { shade: [380, 400], shine: [180, 340], drip: [150, 360, 400] });
      g.strokeStyle = rgba([250, 246, 236], 0.8);
      g.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const x = 200 + i * 56;
        g.lineWidth = 12;
        g.beginPath();
        g.moveTo(x, 240);
        g.bezierCurveTo(x - 40, 190, x + 40, 150, x + r(-20, 20), 90);
        g.stroke();
      }
    },
  },
  coffin: {
    draw: (g, r) => {
      const frame = path((p) => { p.moveTo(200, 40); p.lineTo(312, 40); p.lineTo(372, 140); p.lineTo(330, 472); p.lineTo(182, 472); p.lineTo(140, 140); p.closePath(); });
      coat(g, frame, [196, 150, 52], r, { shade: [330, 420], shine: [200, 100] });
      const glass = path((p) => { p.moveTo(212, 74); p.lineTo(300, 74); p.lineTo(340, 144); p.lineTo(304, 440); p.lineTo(208, 440); p.lineTo(172, 144); p.closePath(); });
      coat(g, glass, [176, 196, 214], r, { line: 10, hatch: false, shade: [300, 400], shine: [220, 160] });
      g.save();
      g.clip(glass);
      g.strokeStyle = 'rgba(255,255,255,0.8)';
      g.lineWidth = 16;
      for (const o of [0, 60]) { g.beginPath(); g.moveTo(170 + o, 260); g.lineTo(300 + o, 100); g.stroke(); }
      g.restore();
    },
  },
  crown: {
    // sprayed in white, tinted to any colour where it is stamped
    draw: (g, r) => {
      g.save();
      g.strokeStyle = '#fff';
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.lineWidth = 30;
      g.beginPath();
      g.moveTo(110, 330); g.lineTo(90, 150); g.lineTo(180, 240); g.lineTo(256, 110); g.lineTo(332, 240); g.lineTo(422, 150); g.lineTo(402, 330);
      g.moveTo(120, 360); g.quadraticCurveTo(256, 330, 396, 360);
      g.stroke();
      for (const [x, y] of [[90, 150], [256, 110], [422, 150]]) spray(g, x, y - 26, 22, '#ffffff', Math.round(r() * 99) + 1, 120);
      drips(g, 130, 390, 360, '#ffffff', Math.round(r() * 99) + 1, 6, 90);
      g.restore();
    },
  },
  feather: {
    draw: (g, r) => {
      const vane = path((p) => { p.moveTo(110, 430); p.bezierCurveTo(120, 280, 260, 90, 420, 60); p.bezierCurveTo(400, 200, 300, 380, 140, 420); p.closePath(); });
      coat(g, vane, [236, 236, 240], r, { shade: [300, 330], shine: [330, 120] });
      g.save();
      g.clip(vane);
      g.strokeStyle = 'rgba(40,40,60,0.55)';
      g.lineWidth = 3;
      for (let t = 0.1; t < 0.95; t += 0.045) {
        const x = 110 + (420 - 110) * t, y = 430 - (430 - 60) * t;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - 80 + r(-10, 10), y - 50); g.moveTo(x, y); g.lineTo(x + 50, y + 70 + r(-10, 10)); g.stroke();
      }
      g.restore();
      g.strokeStyle = INK; g.lineCap = 'round'; g.lineWidth = 14;
      g.beginPath(); g.moveTo(80, 470); g.bezierCurveTo(130, 330, 250, 150, 420, 60); g.stroke();
      g.strokeStyle = '#f2eee6'; g.lineWidth = 6; g.stroke();
    },
  },
  heart: {
    draw: (g, r) => {
      coat(g, path((p) => { p.moveTo(256, 450); p.bezierCurveTo(120, 360, 50, 260, 70, 170); p.bezierCurveTo(90, 80, 220, 70, 256, 160); p.bezierCurveTo(292, 70, 422, 80, 442, 170); p.bezierCurveTo(462, 260, 392, 360, 256, 450); }), [218, 26, 40], r, { drip: [150, 360, 380] });
    },
  },
  scythe: {
    w: 1024, h: 578,
    draw: (g, r) => {
      const handle = path((p) => { p.moveTo(30, 300); for (let x = 30; x <= 820; x += 40) p.lineTo(x, 292 + Math.round(r(-8, 8))); p.lineTo(820, 316); for (let x = 820; x >= 30; x -= 40) p.lineTo(x, 316 + Math.round(r(-8, 8))); p.closePath(); });
      coat(g, handle, [40, 30, 30], r, { line: 12, shade: [400, 330], shine: [300, 296], hatch: false });
      const blade = path((p) => { p.moveTo(800, 290); p.bezierCurveTo(900, 220, 950, 110, 880, 20); p.bezierCurveTo(1010, 120, 990, 300, 860, 470); p.bezierCurveTo(900, 380, 880, 320, 800, 320); p.closePath(); });
      coat(g, blade, [180, 186, 196], r, { shade: [960, 300], shine: [880, 120], drip: [880, 940, 380] });
      g.save(); g.clip(blade); g.fillStyle = 'rgba(190,20,30,0.85)'; g.beginPath(); g.ellipse(900, 400, 90, 140, 0.4, 0, TAU); g.fill(); g.restore();
    },
  },
  shard: {
    draw: (g, r) => {
      const ice = path((p) => { p.moveTo(256, 20); p.lineTo(310, 160); p.lineTo(292, 300); p.lineTo(320, 380); p.lineTo(256, 496); p.lineTo(200, 360); p.lineTo(222, 250); p.lineTo(196, 150); p.closePath(); });
      coat(g, ice, [170, 220, 246], r, { line: 12, shade: [300, 340], shine: [230, 140], hatch: false });
      g.save(); g.clip(ice); g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(256, 20); g.lineTo(250, 260); g.lineTo(256, 496); g.moveTo(196, 150); g.lineTo(250, 260); g.lineTo(320, 380); g.stroke(); g.restore();
    },
  },
  spoon: {
    draw: (g, r) => {
      const spoon = path((p) => { p.ellipse(256, 130, 70, 100, 0, 0, TAU); p.moveTo(240, 220); p.lineTo(232, 490); p.quadraticCurveTo(256, 506, 280, 490); p.lineTo(272, 220); p.closePath(); });
      coat(g, spoon, [150, 96, 52], r, { shade: [300, 300], shine: [230, 100] });
      coat(g, path((p) => p.ellipse(256, 136, 46, 72, 0, 0, TAU)), [110, 66, 34], r, { line: 6, hatch: false, shade: [230, 110], shine: [280, 170] });
    },
  },
  spoon_skin: {
    // the wood the spoon in Goldilocks' hand is carved from: any part of it lands on grain
    w: 192, h: 768,
    draw: (g, r, w, h) => {
      g.fillStyle = rgba([146, 94, 50]);
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 70; i++) {
        const x = r(0, w), tone = r() < 0.6 ? [96, 58, 28] : [190, 134, 80];
        g.strokeStyle = rgba(tone, r(0.25, 0.6));
        g.lineWidth = r(1, 4);
        g.beginPath();
        g.moveTo(x, 0);
        for (let y = 0; y <= h; y += 32) g.lineTo(x + Math.sin(y * 0.01 + i) * r(2, 8), y);
        g.stroke();
      }
      for (let i = 0; i < 4; i++) {
        const x = r(20, w - 20), y = r(40, h - 40);
        g.strokeStyle = rgba([80, 46, 22], 0.6);
        g.lineWidth = 2;
        for (let k = 1; k < 5; k++) { g.beginPath(); g.ellipse(x, y, k * 4, k * 10, 0, 0, TAU); g.stroke(); }
      }
      grit(g, w, h, r, 0.6);
    },
  },
  star: {
    draw: (g, r) => {
      coat(g, path((p) => { for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k / 10) * TAU, d = k % 2 ? 100 : 230; p.lineTo(256 + Math.cos(a) * d, 270 + Math.sin(a) * d); } p.closePath(); }), [246, 190, 40], r, { drip: [200, 320, 440] });
    },
  },
  cloud: {
    draw: (g, r) => {
      cloud(g, 256, 330, 420, 200, [250, 246, 255], [150, 160, 210], r, 7);
    },
  },
  zzz: {
    draw: (g, r) => {
      for (const [x, y, s] of [[110, 380, 0.7], [240, 280, 0.85], [370, 150, 1]] as const) {
        coat(g, path((p) => { const q = 90 * s; p.moveTo(x - q, y - q); p.lineTo(x + q, y - q); p.lineTo(x + q, y - q * 0.55); p.lineTo(x - q * 0.25, y + q * 0.55); p.lineTo(x + q, y + q * 0.55); p.lineTo(x + q, y + q); p.lineTo(x - q, y + q); p.lineTo(x - q, y + q * 0.55); p.lineTo(x + q * 0.25, y - q * 0.55); p.lineTo(x - q, y - q * 0.55); p.closePath(); }), [150, 116, 220], r, { line: 14, shade: [x + 60, y + 60], shine: [x - 40, y - 40] });
      }
    },
  },
};

/** A cut-out thrown into a super, or a texture one of the props wears. Null for a kind with no painting. */
export function paintCut(kind: string) {
  const look = CUT[kind];
  if (!look) return null;
  const w = look.w ?? 512, h = look.h ?? 512, c = canvas(w, h), g = c.getContext('2d')!;
  look.draw(g, dice([...kind].reduce((s, ch) => s * 31 + ch.charCodeAt(0), 11) % 99991 + 1), w, h);
  return c;
}
