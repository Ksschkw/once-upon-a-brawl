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

/** Knock paint out of a finished stroke: bristle gaps along it, bites out of its edges, torn ends. */
function wear(g: G, r: ReturnType<typeof dice>, w: number, h: number, ends: number, amount = 1, gaps = amount) {
  g.save();
  g.globalCompositeOperation = 'destination-out';
  for (let k = 0; k < 14 * gaps; k++) {                   // bristles that skipped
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

/** Smooth wander: a few slow waves plus a quicker jitter, so an edge or a pressure changes along the stroke. */
function wander(r: ReturnType<typeof dice>, n: number, slow: number, quick: number) {
  const waves = [0, 1, 2].map(() => [r(1.2, 3.6), r(0, 7), r(0.4, 1)]);
  const out: number[] = [];
  let jit = 0;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    jit += (r(-1, 1) - jit) * 0.55;
    out.push(waves.reduce((sum, [f, p, a]) => sum + Math.sin(u * f * 6.283 + p) * a, 0) / 2.2 * slow + jit * quick);
  }
  return out;
}

/** A ribbon of paint whose width follows the hand's pressure: thick where it pressed, thin where it lifted. */
function ribbon(g: G, r: ReturnType<typeof dice>, x0: number, x1: number, y: number, thick: number, colour: string, alpha: number) {
  const n = 28, mid = wander(r, n, thick * 0.5, thick * 0.1), press = wander(r, n, 0.5, 0.15);
  g.globalAlpha = alpha;
  g.fillStyle = colour;
  g.beginPath();
  const at = (i: number) => x0 + ((x1 - x0) * i) / n;
  const half = (i: number) => {
    const u = i / n, taper = Math.min(1, u / 0.08, (1 - u) / 0.14);   // the brush lands, and lifts off quicker
    return (thick / 2) * Math.max(0.15, (0.8 + press[i]) * Math.max(0.2, taper));
  };
  for (let i = 0; i <= n; i++) g.lineTo(at(i), y + mid[i] - half(i));
  for (let i = n; i >= 0; i--) g.lineTo(at(i), y + mid[i] + half(i) * r(0.85, 1.1));
  g.closePath();
  g.fill();
}

/** Where the brush ran dry: the stroke breaks into separate bristle tracks, short and long. */
function dry(g: G, r: ReturnType<typeof dice>, x: number, w: number, top: number, bottom: number, colour: string, dir: 1 | -1) {
  g.strokeStyle = colour;
  g.lineCap = 'round';
  for (let k = 0; k < 16; k++) {
    g.globalAlpha = r(0.45, 1);
    g.lineWidth = r(0.8, (bottom - top) * 0.09);
    const y = r(top, bottom), len = r(w * 0.25, w);
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + dir * len * 0.5, y + r(-2, 2), x + dir * len, y + r(-3, 3));
    g.stroke();
  }
}

/** A bar of paint, laid on by hand: a body whose edges wander and whose thickness swells and thins, fat strokes
 *  that press and lift, dry-brush tails where the paint ran out, grain in the paint, then worn. */
export function paintBar(w: number, h: number, tones: [string, string, string], seed: number, wearing = 1) {
  const c = canvas(w, h), g = c.getContext('2d')!, r = dice(seed * 131 + 7), ends = h * 0.45;
  const n = 48, top = wander(r, n, h * 0.15, h * 0.05), bottom = wander(r, n, h * 0.15, h * 0.06);
  const along = (i: number) => ends * 0.3 + ((w - ends * 0.7) * i) / n;
  // the body: a ragged band, fatter in some places than others
  g.fillStyle = tones[1];
  g.beginPath();
  for (let i = 0; i <= n; i++) g.lineTo(along(i), h * 0.2 + top[i]);
  for (let i = n; i >= 0; i--) g.lineTo(along(i), h * 0.82 + bottom[i]);
  g.closePath();
  g.fill();
  // loaded strokes laid along it, each starting and stopping in its own place
  for (let k = 0; k < 9; k++) {
    const y = r(h * 0.22, h * 0.8), band = y / h;
    const tone = band < 0.38 ? (r() < 0.6 ? tones[0] : tones[1]) : band > 0.62 ? (r() < 0.7 ? tones[2] : tones[1]) : r() < 0.3 ? tones[2] : tones[1];
    const x0 = r(-ends, w * 0.3), x1 = Math.min(w + ends, x0 + r(w * 0.45, w * 1.1));
    ribbon(g, r, x0, x1, y, r(h * 0.18, h * 0.45), tone, r(0.75, 1));
  }
  ribbon(g, r, r(0, w * 0.1), w - r(0, w * 0.15), h * 0.26, h * 0.1, tones[0], 0.85);   // the wet shine along the top
  ribbon(g, r, r(0, w * 0.2), w - r(0, w * 0.1), h * 0.8, h * 0.13, tones[2], 0.8);     // and the heavy paint pooled underneath
  // short dabs where the brush went back over it
  for (let k = 0; k < 7; k++) {
    const x = r(0, w), y = r(h * 0.25, h * 0.75);
    ribbon(g, r, x, x + r(w * 0.04, w * 0.14), y, r(h * 0.12, h * 0.3), [tones[0], tones[2], tones[1]][k % 3], r(0.5, 0.9));
  }
  // the brush running dry at both ends, into bristle tracks
  dry(g, r, ends * 0.6, w * 0.05, h * 0.2, h * 0.85, tones[1], -1);
  dry(g, r, w - ends * 0.8, w * 0.09, h * 0.18, h * 0.84, tones[1], 1);
  // grain: specks of light and dark caught in the paint
  for (let k = 0; k < w * 0.5; k++) {
    g.globalAlpha = r(0.15, 0.45);
    g.fillStyle = r() < 0.5 ? tones[0] : tones[2];
    g.fillRect(r(0, w), r(h * 0.2, h * 0.82), r(1, 3), r(1, 2));
  }
  g.globalAlpha = 1;
  wear(g, r, w, h, ends, wearing);
  return c;
}

/** Two colours mixed, as a brush picks up a little of the paint beside it. */
function mix(a: string, b: string, t: number) {
  const n = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const [x, y] = [n(a), n(b)];
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',')})`;
}

/** One stroke of a loaded flat brush: a bundle of bristle tracks side by side, each with its own pressure, its
 *  own start and stop, and some running dry, laid along a gently bending line at its own slant. */
function bristles(g: G, r: ReturnType<typeof dice>, x0: number, y0: number, len: number, width: number, slant: number, colour: string, load: number) {
  const n = Math.max(4, Math.round(width / 3.2)), bend = r(-0.12, 0.12) * len, dx = Math.cos(slant), dy = Math.sin(slant);
  const nx = -dy, ny = dx;
  g.strokeStyle = colour;
  g.lineCap = 'round';
  for (let k = 0; k < n; k++) {
    const off = (k / (n - 1) - 0.5) * width + r(-0.6, 0.6);
    const from = r(0, 0.18) * len, to = len * (1 - r(0, 0.35) * (Math.abs(off) / width * 2 + 0.3));   // the outer hairs give out first
    if (r() > load + 0.25) continue;                                                                   // a hair that carried no paint
    g.globalAlpha = r(0.35, 1) * load;
    g.lineWidth = r(2, 4.8);
    const at = (u: number) => [x0 + dx * u + nx * (off + bend * Math.sin((u / len) * Math.PI)), y0 + dy * u + ny * (off + bend * Math.sin((u / len) * Math.PI))];
    // a hair skips where the paint ran thin: drawn in pieces
    let u = from;
    while (u < to) {
      const piece = r(len * 0.12, len * 0.6), end = Math.min(to, u + piece);
      const [ax, ay] = at(u), [bx, by] = at(end), [mx, my] = at((u + end) / 2);
      g.beginPath();
      g.moveTo(ax, ay);
      g.quadraticCurveTo(mx + r(-0.6, 0.6), my + r(-0.6, 0.6), bx, by);
      g.stroke();
      u = end + (r() < load ? r(0, len * 0.02) : r(len * 0.03, len * 0.12));
    }
  }
}

/** The health itself, painted by hand and never twice the same along it: a ragged body, then many short loaded
 *  strokes at their own slants and lengths, lighter and darker in patches, with dry-brush gaps, hairs and bites,
 *  so no streak runs the whole way or repeats. */
export function paintFill(w: number, h: number, tones: [string, string, string], seed: number, wearing = 1) {
  const c = canvas(w, h), g = c.getContext('2d')!, r = dice(seed * 977 + 31), ends = h * 0.4;
  const n = 64, top = wander(r, n, h * 0.2, h * 0.07), bottom = wander(r, n, h * 0.2, h * 0.08);
  const along = (i: number) => ends * 0.2 + ((w - ends * 0.5) * i) / n;
  g.fillStyle = tones[1];                                 // the first coat, its edges wandering
  g.beginPath();
  for (let i = 0; i <= n; i++) g.lineTo(along(i), h * 0.16 + top[i]);
  for (let i = n; i >= 0; i--) g.lineTo(along(i), h * 0.86 + bottom[i]);
  g.closePath();
  g.fill();
  g.save();
  g.clip();                                               // the patches stay inside the first coat
  // patches where the coat went on thicker or thinner, so the colour drifts along the bar
  for (let k = 0; k < 9; k++) {
    const x = r(0, w), rw = r(w * 0.06, w * 0.18), y = r(h * 0.3, h * 0.7);
    const grad = g.createRadialGradient(x, y, 0, x, y, rw);
    const tone = k % 2 ? tones[0] : tones[2];
    grad.addColorStop(0, tone);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = r(0.2, 0.45);
    g.fillStyle = grad;
    g.save();
    g.scale(1, 0.5);
    g.fillRect(x - rw, (y - rw * 0.5) * 2, rw * 2, rw * 2);
    g.restore();
  }
  g.restore();
  // the strokes: walked along the bar so they cover it unevenly, each its own length, slant, width and load
  let x = -ends * 0.5;
  while (x < w) {
    const len = r(w * 0.05, w * 0.22), width = r(h * 0.18, h * 0.42), y = r(h * 0.2, h * 0.8);
    const steep = r() < 0.18;                                                    // now and then the brush cuts across
    const slant = (steep ? r(-0.7, 0.7) : r(-0.16, 0.16)) + (r() < 0.5 ? 0 : Math.PI);   // and from either side
    const band = y / h, pick = r();
    const tone = band < 0.4 ? (pick < 0.55 ? tones[0] : tones[1]) : band > 0.6 ? (pick < 0.6 ? tones[2] : tones[1]) : pick < 0.25 ? tones[0] : pick < 0.5 ? tones[2] : tones[1];
    const colour = mix(tone, tones[(tones.indexOf(tone) + 1) % 3], r(0, 0.35));
    const sx = slant > 1.5 ? x + len : x;
    bristles(g, r, sx, y - Math.sin(slant) * len * 0.5 * (slant > 1.5 ? -1 : 1), steep ? len * 0.5 : len, width, slant, colour, r(0.45, 1));
    x += r(w * 0.012, w * 0.05);
  }
  // hairs flicked past the edges, top and bottom, where the brush lifted
  for (let k = 0; k < 26; k++) {
    const x0 = r(0, w), y0 = k % 2 ? h * 0.18 + top[Math.round((x0 / w) * n)] : h * 0.84 + bottom[Math.round((x0 / w) * n)];
    bristles(g, r, x0, y0, r(w * 0.02, w * 0.08), r(2, h * 0.08), r(-0.25, 0.25), tones[k % 2 ? 0 : 2], r(0.3, 0.8));
  }
  // grain and spatter caught in the paint
  for (let k = 0; k < w * 0.4; k++) {
    g.globalAlpha = r(0.15, 0.5);
    g.fillStyle = r() < 0.5 ? tones[0] : tones[2];
    g.beginPath();
    g.ellipse(r(0, w), r(h * 0.18, h * 0.84), r(0.6, 2.2), r(0.5, 1.4), r(0, 3), 0, 7);
    g.fill();
  }
  g.globalAlpha = 1;
  wear(g, r, w, h, ends, wearing * 1.3, 0);
  // dry gaps: a few places where the brush skipped, short broken scuffs at a slant, not a pattern
  g.save();
  g.globalCompositeOperation = 'destination-out';
  for (let k = 0; k < 6; k++) {
    const gx = r(w * 0.05, w * 0.95), gl = r(w * 0.02, w * 0.06), gy = r(h * 0.25, h * 0.75), tilt = r(-0.35, 0.35);
    for (let j = 0; j < 5; j++) {
      g.globalAlpha = r(0.25, 0.6);
      g.lineWidth = r(1.5, 3.5);
      g.beginPath();
      const yy = gy + r(-h * 0.14, h * 0.14), x0 = gx + r(-gl * 0.3, gl * 0.3), l = gl * r(0.4, 1);
      g.moveTo(x0, yy);
      g.lineTo(x0 + Math.cos(tilt) * l, yy + Math.sin(tilt) * l);
      g.stroke();
    }
  }
  g.restore();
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

const gauges = new Map<string, Record<string, string>>();
/** The paint that fills a fighter's gauge, mixed from their own colour: wet as it rises, hotter once a bar is full, white-hot in MAX. */
export function plotPaint(aura: string): Record<string, string> {
  let done = gauges.get(aura);
  if (done) return done;
  const to = (k: number) => '#' + [1, 3, 5].map((i) => { const v = parseInt(aura.slice(i, i + 2), 16); return Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)).toString(16).padStart(2, '0'); }).join('');
  const u = (tones: [string, string, string], seed: number) => `url(${paintFill(300, 64, tones, seed, 0.8).toDataURL()})`;
  gauges.set(aura, (done = { '--plot-wet': u([to(0.15), to(-0.25), to(-0.55)], 21), '--plot-full': u([to(0.75), to(0.08), to(-0.3)], 24), '--plot-max': u(['#ffffff', '#fff1c4', to(0.2)], 27) }));
  return done;
}

let painted: Record<string, string> | undefined;

/** The images, as CSS urls, painted the first time a HUD is made. */
export function hudPaint() {
  if (painted) return painted;
  const u = (c: HTMLCanvasElement) => `url(${c.toDataURL()})`;
  return (painted = {
    '--life-track': u(lifeTrack()),
    '--life-gold': u(paintFill(1000, 90, ['#fff1c4', '#f2b53a', '#c9761c'], 5)),
    '--life-blood': u(paintFill(1000, 90, ['#ff6a5a', '#c8202f', '#7a0f1a'], 8)),
    '--life-low': u(paintFill(1000, 90, ['#ffd9c8', '#f2702e', '#b23a16'], 11)),
    '--life-edge': u(paintBar(560, 12, ['#fbf3df', '#f4ead2', '#d8c8a0'], 14, 0.4)),
    '--win-empty': u(paintMark(false, 1)),
    '--win-won': u(paintMark(true, 4)),
  });
}

/** A ragged edge where the health ends, so it stops like a brush lifted off, not a ruler. */
export function lifeClip(left: number) {
  if (left >= 99.5) return 'inset(0 0 0 100%)';
  // the torn edge of a brush stroke: a slow wander, a few bites of different depth, the odd bristle standing proud, and
  // rows spaced unevenly, so it never reads as a repeating zigzag; it shifts a little as the health falls
  const seed = Math.floor(left / 3);
  const rand = (k: number) => { const x = Math.sin((k + 1) * 12.9898 + seed * 78.233) * 43758.5453; return x - Math.floor(x); };
  const rows: [number, number][] = [];
  let y = 0, k = 0;
  const lean = (rand(99) - 0.5) * 1.6;                    // the stroke ends at a slant, not square
  while (y < 100) {
    const t = y / 100;
    const wander = Math.sin(t * 5.1 + rand(98) * 6) * 0.7 + Math.sin(t * 11.3 + rand(97) * 6) * 0.35;
    let dx = wander + lean * (t - 0.5) + (rand(k) - 0.5) * 0.6;
    const r = rand(k + 50);
    if (r > 0.86) dx += 0.9 + rand(k + 100) * 1.4;         // a bristle reaching out
    else if (r < 0.14) dx -= 0.8 + rand(k + 150) * 1.2;    // a bite where the paint ran dry
    rows.push([y, dx]);
    y += 2 + rand(k + 200) * 7;
    k++;
  }
  rows.push([100, (rand(k) - 0.5) * 0.8 + lean * 0.5]);
  const at = (dx: number) => (left + dx).toFixed(2);
  return `polygon(${at(rows[0]![1])}% 0, 100% 0, 100% 100%, ${rows.slice(1).reverse().map(([yy, dx]) => `${at(dx)}% ${yy.toFixed(1)}%`).join(', ')})`;
}
