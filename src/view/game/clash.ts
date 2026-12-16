// The "clash" look for the select and versus screens: two angled team panels, names on brush bands, a torn seam
// down the middle and sparks thrown off it. Everything here is drawn in code: SVG brush bands, CSS halftone and
// speed lines, and a canvas of sparks.
import './clash.css';
import { distress, INK, seeded } from '../ink';

/** A dry-brush band in one colour, as a CSS url(): ragged top and bottom, a fat start and a frayed tail. */
export function brushBand(colour: string, seed = 1, dark = '#120a10') {
  const r = seeded(seed), W = 1000, H = 160, top: string[] = [], bottom: string[] = [];
  for (let x = 0; x <= W; x += 20) {
    const t = x / W, fray = t > 0.82 ? (t - 0.82) * 260 : 0;
    const swell = 1 - 0.25 * t;
    top.push(`${x},${(18 + (r() - 0.5) * 10 + fray * r() + (1 - swell) * 40).toFixed(1)}`);
    bottom.unshift(`${x},${(H - 14 + (r() - 0.5) * 10 - fray * r() - (1 - swell) * 30).toFixed(1)}`);
  }
  const head = `M0,${H / 2} C-6,20 4,14 20,16`;
  const streaks = Array.from({ length: 9 }, () => {
    const y = 30 + r() * (H - 60), x0 = 200 + r() * 500;
    return `<path d="M${x0},${y.toFixed(1)} L${(x0 + 120 + r() * 300).toFixed(0)},${(y + (r() - 0.5) * 6).toFixed(1)}" stroke="${dark}" stroke-opacity="${(0.08 + r() * 0.14).toFixed(2)}" stroke-width="${(2 + r() * 5).toFixed(1)}" stroke-linecap="round"/>`;
  }).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-10 0 ${W + 20} ${H}" preserveAspectRatio="none">`
    + `<path d="${head} L${top.join(' L')} L${bottom.join(' L')} Z" fill="${dark}" transform="translate(7,9)"/>`
    + `<path d="${head} L${top.join(' L')} L${bottom.join(' L')} Z" fill="${colour}"/>${streaks}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
}

/** A shade of a hex colour: below 1 darker, above 1 toward white. */
function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16), ch = [n >> 16, (n >> 8) & 255, n & 255];
  return `rgb(${ch.map((c) => Math.round(k < 1 ? c * k : c + (255 - c) * (k - 1))).join(',')})`;
}

const bands = new Map<string, string>();
/**
 * A dry-brush swipe of paint, as a CSS url(): dozens of bristle lines dragged left to right, fat and wet where the
 * brush landed, splitting into separate hairs and running dry at the tail, flecks thrown off the end, and worn
 * through in patches. A darker swipe under it keeps white letters readable.
 */
export function gritBand(colour: string, seed = 1) {
  const key = colour + seed;
  let made = bands.get(key);
  if (made) return `url(${made})`;
  const r = seeded(seed * 7919 + 3), W = 1100, H = 190;
  const [c, g] = canvas(W, H);
  g.lineCap = 'round';
  const swipe = (dx: number, dy: number, tone: string, alpha: number) => {
    const hairs = 90;
    for (let i = 0; i < hairs; i++) {
      const lane = (i + r()) / hairs, y0 = 22 + lane * (H - 50) + dy;
      const start = 8 + r() * 50 * (0.3 + Math.abs(lane - 0.5) * 2) + dx;
      const reach = W * (0.62 + 0.35 * r() * (1 - Math.abs(lane - 0.5) * 1.2)) + dx;
      const wave = (r() - 0.5) * 10;
      g.strokeStyle = tone;
      g.globalAlpha = alpha * (0.55 + r() * 0.45);
      g.lineWidth = 2.5 + r() * 6;
      g.beginPath();
      g.moveTo(start, y0);
      g.bezierCurveTo(start + (reach - start) * 0.35, y0 + wave, start + (reach - start) * 0.7, y0 - wave * 0.6, reach, y0 + wave * 0.8 - lane * 6);
      g.stroke();
    }
    g.globalAlpha = alpha;
    g.fillStyle = tone;                                      // the brush landing: a wet blob at the start
    g.beginPath();
    g.ellipse(46 + dx, H / 2 + dy, 44, H * 0.42, 0, 0, 7);
    g.fill();
  };
  swipe(9, 10, '#0d0710', 0.85);
  swipe(0, 0, colour, 1);
  swipe(0, -2, shade(colour, 1.18), 0.35);                    // a lighter wet sheen along the top hairs
  g.globalAlpha = 1;
  for (let i = 0; i < 70; i++) {                              // flecks off the tail
    const x = W * (0.55 + r() * 0.45), y = H * (0.1 + r() * 0.8), rad = 0.8 + r() * r() * 6;
    g.fillStyle = r() < 0.2 ? '#0d0710' : colour;
    g.beginPath();
    g.arc(x, y, rad, 0, 7);
    g.fill();
  }
  distress(g, r, 0.8);
  bands.set(key, (made = c.toDataURL()));
  return `url(${made})`;
}

const splats = new Map<string, string>();
/** A thrown splat of paint for the roster cursor: a ragged wet body, bristle spikes, a spray of drops, worn and pitted. */
export function gritSplat(colour: string, seed = 1) {
  const key = colour + seed;
  let made = splats.get(key);
  if (made) return `url(${made})`;
  const r = seeded(seed * 104729 + 17), S = 320, m = S / 2;
  const [c, g] = canvas(S, S);
  const body = (tone: string, dx: number, dy: number, grow: number) => {
    g.fillStyle = tone;
    g.beginPath();
    const n = 60, k = [r() * 6, r() * 6, r() * 6];
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const rad = (88 + 20 * Math.sin(a * 3 + k[0]) + 12 * Math.sin(a * 7 + k[1]) + 8 * Math.sin(a * 13 + k[2])) * grow;
      g.lineTo(m + dx + Math.cos(a) * rad, m + dy + Math.sin(a) * rad * 0.82);
    }
    g.fill();
  };
  body('#0d0710', 6, 8, 1);
  body(colour, 0, 0, 1);
  g.lineCap = 'round';
  for (let i = 0; i < 34; i++) {                              // spikes flung out from the body
    const a = r() * Math.PI * 2, from = 70 + r() * 20, to = from + 30 + r() * r() * 80;
    g.strokeStyle = colour;
    g.lineWidth = 3 + r() * 9;
    g.beginPath();
    g.moveTo(m + Math.cos(a) * from, m + Math.sin(a) * from * 0.82);
    g.lineTo(m + Math.cos(a) * to, m + Math.sin(a) * to * 0.82);
    g.stroke();
  }
  for (let i = 0; i < 90; i++) {                              // drops
    const a = r() * Math.PI * 2, d = 95 + r() * 60, rad = 1 + r() * r() * 7;
    g.fillStyle = colour;
    g.beginPath();
    g.arc(m + Math.cos(a) * d, m + Math.sin(a) * d * 0.82, rad, 0, 7);
    g.fill();
  }
  distress(g, r, 1, r() * Math.PI);
  splats.set(key, (made = c.toDataURL()));
  return `url(${made})`;
}

/** The K.O. ink ring as a picture, for the roster cursor: white paint tinted on a canvas. */
const rings = new Map<string, string>();
export function ringSplat(colour: string, variant = 0) {
  const key = colour + variant;
  let made = rings.get(key);
  if (!made) {
    const source = INK.ring()[variant % INK.ring().length].image as HTMLCanvasElement;
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d')!;
    g.drawImage(source, 0, 0, 256, 256);
    g.globalCompositeOperation = 'multiply';                 // the white paint takes the colour; the black edge stays
    g.fillStyle = colour;
    g.fillRect(0, 0, 256, 256);
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(source, 0, 0, 256, 256);
    rings.set(key, (made = c.toDataURL()));
  }
  return `url(${made})`;
}

interface Spark { x: number; y: number; vx: number; vy: number; life: number; age: number; width: number; colour: string }

/** Throws a burst of streak sparks from a point (fractions of the host's size) along a canvas laid over the host. */
export function sparks(host: HTMLElement, at: [number, number], colours: string[], count = 70, spread = Math.PI * 2, heading = 0) {
  const canvas = document.createElement('canvas');
  canvas.className = 'clash-sparks';
  const dpr = Math.min(devicePixelRatio, 1.5);
  canvas.width = host.clientWidth * dpr;
  canvas.height = host.clientHeight * dpr;
  host.append(canvas);
  const g = canvas.getContext('2d')!;
  const cx = at[0] * canvas.width, cy = at[1] * canvas.height, scale = canvas.height / 900;
  const list: Spark[] = Array.from({ length: count }, (_, i) => {
    const a = heading + (Math.random() - 0.5) * spread, v = (14 + Math.random() ** 2 * 46) * scale;
    return { x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 22 + Math.random() * 26, age: 0, width: (1.5 + Math.random() * 3.5) * scale, colour: i % 3 ? '#fff6dc' : colours[i % colours.length] };
  });
  let flash = 1;
  const frame = () => {
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.globalCompositeOperation = 'lighter';
    if (flash > 0) {                                              // the white-hot centre, gone in a few frames
      const glow = g.createRadialGradient(cx, cy, 0, cx, cy, 150 * scale * (1.3 - flash * 0.3));
      glow.addColorStop(0, `rgba(255,255,255,${flash})`);
      glow.addColorStop(0.3, `rgba(255,236,190,${flash * 0.6})`);
      glow.addColorStop(1, 'rgba(255,200,120,0)');
      g.fillStyle = glow;
      g.fillRect(0, 0, canvas.width, canvas.height);
      flash -= 0.12;
    }
    let alive = false;
    for (const s of list) {
      if (s.age++ >= s.life) continue;
      alive = true;
      const t = s.age / s.life, tail = 3.2 - t * 1.6;
      g.strokeStyle = s.colour;
      g.globalAlpha = 1 - t * t;
      g.lineWidth = s.width * (1 - t * 0.6);
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(s.x - s.vx * tail, s.y - s.vy * tail);
      g.lineTo(s.x, s.y);
      g.stroke();
      s.x += s.vx;
      s.y += s.vy;
      s.vx *= 0.9;
      s.vy = s.vy * 0.9 + 0.5 * scale;
    }
    g.globalAlpha = 1;
    if (alive || flash > 0) requestAnimationFrame(frame);
    else canvas.remove();
  };
  requestAnimationFrame(frame);
}

/** The torn seam between the two panels, as SVG: a jagged white line from the top at 57% to the bottom at 43%. */
export function seam(seed = 3) {
  const r = seeded(seed), points: string[] = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24, x = 57 - 14 * t + (i % 24 ? (r() - 0.5) * 1.6 : 0);
    points.push(`${x.toFixed(2)},${(t * 100).toFixed(2)}`);
  }
  return `<svg class="seam" viewBox="0 0 100 100" preserveAspectRatio="none">`
    + `<polyline points="${points.join(' ')}" fill="none" stroke="#120a10" stroke-width="18" vector-effect="non-scaling-stroke" stroke-linejoin="bevel"/>`
    + `<polyline points="${points.join(' ')}" fill="none" stroke="#fff8e2" stroke-width="5" vector-effect="non-scaling-stroke" stroke-linejoin="bevel"/></svg>`;
}

/** Sparks all down the seam, for the moment the two sides meet. */
export function seamBurst(host: HTMLElement, colours: string[]) {
  sparks(host, [0.5, 0.5], colours, 110);
  sparks(host, [0.555, 0.12], colours, 40, Math.PI, 0.3);
  sparks(host, [0.445, 0.88], colours, 40, Math.PI, Math.PI + 0.3);
}
