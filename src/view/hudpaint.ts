// The HUD's paint: health bars laid on with a dry brush over a black stroke, and win marks daubed on,
// so nothing in the fight's corners is a clean vector shape. Painted once, kept as images the CSS wears.
import { dice } from './paint';

type G = CanvasRenderingContext2D;

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/** One pass of a loaded brush along the bar, wobbling a little, thinning at the ends. */
function swipe(g: G, r: ReturnType<typeof dice>, w: number, y: number, thick: number, colour: string, alpha: number, ends: number) {
  g.globalAlpha = alpha;
  g.strokeStyle = colour;
  g.lineWidth = thick;
  g.lineCap = 'round';
  g.beginPath();
  const x0 = r(0, ends), x1 = w - r(0, ends);
  g.moveTo(x0, y + r(-thick * 0.3, thick * 0.3));
  g.bezierCurveTo(w * 0.33, y + r(-thick * 0.4, thick * 0.4), w * 0.66, y + r(-thick * 0.4, thick * 0.4), x1, y + r(-thick * 0.3, thick * 0.3));
  g.stroke();
}

/** Knock paint out of a finished stroke: bristle gaps along it, bites out of its edges, torn ends. */
function wear(g: G, r: ReturnType<typeof dice>, w: number, h: number, ends: number, amount = 1) {
  g.save();
  g.globalCompositeOperation = 'destination-out';
  for (let k = 0; k < 14 * amount; k++) {                 // bristles that skipped
    g.globalAlpha = r(0.25, 0.8);
    g.lineWidth = r(1, h * 0.05);
    g.strokeStyle = '#000';
    const y = r(h * 0.12, h * 0.88), x = r(0, w * 0.9);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + r(w * 0.04, w * 0.25), y + r(-1.5, 1.5));
    g.stroke();
  }
  g.fillStyle = '#000';
  for (let k = 0; k < 34 * amount; k++) {                 // bites out of the top and bottom edges
    g.globalAlpha = r(0.6, 1);
    const top = k % 2 === 0;
    g.beginPath();
    g.ellipse(r(0, w), top ? r(-2, h * 0.08) : h - r(-2, h * 0.08), r(w * 0.012, w * 0.05), r(1, h * 0.07), 0, 0, 7);
    g.fill();
  }
  for (const side of [0, 1]) for (let k = 0; k < 9; k++) {   // ragged, torn ends
    g.globalAlpha = 1;
    const x = side ? w - r(0, ends) : r(0, ends);
    g.beginPath();
    g.ellipse(x, r(0, h), r(3, ends * 0.6), r(2, h * 0.22), 0, 0, 7);
    g.fill();
  }
  g.restore();
}

/** A bar of paint: a solid body so it reads at a glance, dragged strokes in three tones over it, then worn. */
export function paintBar(w: number, h: number, tones: [string, string, string], seed: number, wearing = 1) {
  const c = canvas(w, h), g = c.getContext('2d')!, r = dice(seed * 131 + 7), ends = h * 0.45;
  g.fillStyle = tones[1];
  g.beginPath();
  g.moveTo(ends * 0.4, h * 0.14);
  g.lineTo(w - ends * 0.3, h * 0.1);
  g.lineTo(w - ends * 0.5, h * 0.88);
  g.lineTo(ends * 0.2, h * 0.9);
  g.closePath();
  g.fill();
  for (let k = 0; k < 12; k++) {                          // a few fat loaded strokes, not many thin lines
    const y = r(h * 0.2, h * 0.8), band = y / h;
    const tone = band < 0.38 ? (r() < 0.6 ? tones[0] : tones[1]) : band > 0.62 ? (r() < 0.7 ? tones[2] : tones[1]) : tones[1];
    swipe(g, r, w, y, r(h * 0.22, h * 0.42), tone, r(0.7, 1), ends);
  }
  swipe(g, r, w, h * 0.24, h * 0.1, tones[0], 0.9, ends * 2);     // the wet shine along the top
  swipe(g, r, w, h * 0.8, h * 0.12, tones[2], 0.8, ends * 2);     // and the heavy paint pooled underneath
  wear(g, r, w, h, ends, wearing);
  return c;
}

/** The win marks: an empty ring brushed in ink, and a won one daubed in blood with a gold lick across it. */
export function paintMark(won: boolean, seed: number) {
  const s = 96, c = canvas(s, s), g = c.getContext('2d')!, r = dice(seed * 53 + (won ? 9 : 2));
  g.lineCap = 'round';
  if (won) {
    g.fillStyle = '#c8202f';
    for (let k = 0; k < 7; k++) {                          // a dab of paint, pressed down and twisted
      g.globalAlpha = r(0.75, 1);
      g.beginPath();
      g.ellipse(s / 2 + r(-6, 6), s / 2 + r(-6, 6), r(22, 34), r(18, 30), r(0, 3), 0, 7);
      g.fill();
    }
    for (let k = 0; k < 6; k++) {                          // flecks thrown off it
      g.globalAlpha = 1;
      const a = r(0, 7), d = r(32, 44);
      g.beginPath();
      g.arc(s / 2 + Math.cos(a) * d, s / 2 + Math.sin(a) * d, r(2, 5), 0, 7);
      g.fill();
    }
    g.strokeStyle = '#ffc94a';
    for (let k = 0; k < 3; k++) swipeArc(g, r, s, 0.5, -0.9, 1.0, 5 - k);
  } else {
    g.strokeStyle = '#f4ead2';
    for (let k = 0; k < 3; k++) swipeArc(g, r, s, 1, 0, 6.0, 9 - k * 2);
    g.strokeStyle = '#170a0c';
    for (let k = 0; k < 3; k++) swipeArc(g, r, s, 1, 0.3, 5.9, 5 - k);
  }
  wear(g, r, s, s, 6, 0.25);
  return c;
}

function swipeArc(g: G, r: ReturnType<typeof dice>, s: number, size: number, from: number, sweep: number, width: number) {
  g.globalAlpha = r(0.7, 1);
  g.lineWidth = width + r(0, 3);
  g.beginPath();
  const rx = s * 0.3 * size + r(-2, 2), ry = s * 0.28 * size + r(-2, 2);
  if (size < 1) {                                          // a lick of gold across the dab
    g.moveTo(s * 0.26, s * 0.58 + r(-3, 3));
    g.quadraticCurveTo(s * 0.5, s * 0.4 + r(-4, 4), s * 0.76, s * 0.34 + r(-3, 3));
  } else g.ellipse(s / 2 + r(-2, 2), s / 2 + r(-2, 2), rx, ry, r(-0.3, 0.3), from + r(-0.2, 0.2), from + sweep);
  g.stroke();
}

/** The black stroke the health sits in, laid over a rougher cream one so it reads on a dark stage. */
export function lifeTrack() {
  const c = canvas(600, 72), g = c.getContext('2d')!;
  g.drawImage(paintBar(600, 72, ['#fbf3df', '#efe2c0', '#cdb98c'], 2, 0.8), 0, 0);
  g.drawImage(paintBar(586, 58, ['#2a1418', '#170a0c', '#0b0507'], 3, 0.5), 8, 6);
  return c;
}

let painted: Record<string, string> | undefined;

/** The images, as CSS urls, painted the first time a HUD is made. */
export function hudPaint() {
  if (painted) return painted;
  const u = (c: HTMLCanvasElement) => `url(${c.toDataURL()})`;
  return (painted = {
    '--life-track': u(lifeTrack()),
    '--life-gold': u(paintBar(560, 52, ['#fff1c4', '#f2b53a', '#c9761c'], 5)),
    '--life-blood': u(paintBar(560, 52, ['#ff6a5a', '#c8202f', '#7a0f1a'], 8)),
    '--life-low': u(paintBar(560, 52, ['#ffd9c8', '#f2702e', '#b23a16'], 11)),
    '--life-edge': u(paintBar(560, 12, ['#fbf3df', '#f4ead2', '#d8c8a0'], 14, 0.4)),
    '--win-empty': u(paintMark(false, 1)),
    '--win-won': u(paintMark(true, 4)),
  });
}

/** A ragged edge where the health ends, so it stops like a brush lifted off, not a ruler. */
export function lifeClip(left: number) {
  if (left >= 99.5) return 'inset(0 0 0 100%)';
  const at = (k: number) => left + [0.6, -0.4, 0.9, -0.2, 0.5, -0.6, 0.3][k]!;
  return `polygon(${at(0)}% 0, 100% 0, 100% 100%, ${at(6)}% 100%, ${at(5)}% 84%, ${at(4)}% 68%, ${at(3)}% 50%, ${at(2)}% 34%, ${at(1)}% 16%)`;
}
