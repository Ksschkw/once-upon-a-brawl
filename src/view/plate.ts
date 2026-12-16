// A fighter's name plate for the health bar: a torn scrap of black ink with a stroke of the fighter's own paint
// dragged across it, and the name stamped over the top in paper-white capitals with a hard ink shadow. Drawn on a
// canvas so it wears the same grit as the hit splashes; the same name always tears the same way.
import { face } from './fonts';
import { distress, seeded } from './ink';

const INK = '#120a10', PAPER = '#fbf3df';

/** The plate as a canvas `height` pixels tall, as wide as the name needs. */
export function namePlate(name: string, aura: string, height = 120): HTMLCanvasElement {
  const text = name.toUpperCase();
  let seed = 7;
  for (const ch of text) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const rand = seeded(seed), r = (a: number, b: number) => a + rand() * (b - a);
  const cap = height * 0.5, font = `${cap}px ${face('hud')}`;
  const measure = document.createElement('canvas').getContext('2d')!;
  measure.font = font;
  const wide = measure.measureText(text).width;
  const pad = height * 0.42, w = Math.ceil(wide + pad * 2.4), h = height;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;

  // the scrap: a slanted strip of ink, its long edges torn
  const top = h * 0.1, bottom = h * 0.96, lean = h * 0.34;
  g.fillStyle = INK;
  g.beginPath();
  g.moveTo(lean, top);
  for (let x = lean; x < w - 4; x += r(5, 11)) g.lineTo(x, top + r(-2, 4) * (h / 120));
  g.lineTo(w - 2, top + r(0, 4));
  g.lineTo(w - lean - r(0, 6), bottom);
  for (let x = w - lean; x > 2; x -= r(5, 11)) g.lineTo(x, bottom + r(-4, 2) * (h / 120));
  g.lineTo(2, bottom - r(0, 4));
  g.closePath();
  g.fill();

  // the fighter's paint, one broad dragged stroke filling the scrap, its ink showing round it as a torn edge, and
  // dry bristle tails out past both ends
  const mid = h * 0.54, half = h * 0.3, x0 = lean * 0.75, x1 = w - lean * 0.85;
  g.fillStyle = aura;
  g.beginPath();
  g.moveTo(x0, mid - half * 0.4);
  for (let x = x0; x <= x1; x += half * 0.5) g.lineTo(x, mid - half + r(-half * 0.25, half * 0.15));
  g.lineTo(x1 + r(half * 0.3, half), mid - half * 0.2);
  for (let x = x1; x >= x0; x -= half * 0.5) g.lineTo(x, mid + half + r(-half * 0.15, half * 0.3));
  g.closePath();
  g.fill();
  g.strokeStyle = aura;
  g.lineCap = 'round';
  for (let i = 0; i < 14; i++) {
    const right = i % 2 === 0, from = right ? x1 : x0, at = mid + r(-half, half);
    g.lineWidth = r(1, h * 0.03);
    g.beginPath();
    g.moveTo(from, at);
    g.lineTo(from + (right ? 1 : -1) * r(half, half * 3.4), at + r(-half * 0.3, half * 0.3));
    g.stroke();
  }
  distress(g, rand, 0.9);

  // the name: hard ink shadow, then paper letters with a heavy ink edge, tipped a touch uphill
  g.save();
  g.translate(pad * 1.15, h * 0.75);
  g.rotate(-0.035);
  g.font = font;
  g.textBaseline = 'alphabetic';
  g.lineJoin = 'round';
  const drop = h * 0.045;
  g.fillStyle = INK;
  g.strokeStyle = INK;
  g.lineWidth = h * 0.09;
  g.strokeText(text, drop, drop);
  g.fillText(text, drop, drop);
  g.strokeText(text, 0, 0);
  g.fillStyle = PAPER;
  g.fillText(text, 0, 0);
  g.restore();
  // the letters wear too, but less than the paint
  distress(g, seeded(seed + 1), 0.35);
  return c;
}
