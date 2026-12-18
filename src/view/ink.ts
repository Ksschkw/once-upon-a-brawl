// Hit marks painted in code: light streak bursts and ink splashes, each in a handful of seeded variants so no two
// hits in a row look the same. The ink is drawn white with a black edge, so a sprite tint gives it any fighter's
// colour while the edge stays ink. Directional marks are drawn travelling to the right; flip them for the left.
import * as THREE from 'three';
import { look } from './looks';

type G = CanvasRenderingContext2D;
type Rand = () => number;

/** A small seeded random source (mulberry32), so variant 3 of a splash is always the same splash. */
export function seeded(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function texture(w: number, h: number, draw: (g: G) => void) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.translate(w / 2, h / 2);
  draw(g);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- light ----------

/** Long needle rays from a white-hot centre, longer on the side the blow travels. `soft` is the wide glow pass. */
function streaks(rand: Rand, soft: boolean) {
  return texture(512, 512, (g) => {
    g.globalCompositeOperation = 'lighter';
    if (!soft) {
      const core = g.createRadialGradient(0, 0, 0, 0, 0, 46);
      core.addColorStop(0, 'rgba(255,255,255,1)');
      core.addColorStop(0.45, 'rgba(255,255,255,0.75)');
      core.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = core;
      g.beginPath();
      g.arc(0, 0, 46, 0, Math.PI * 2);
      g.fill();
    }
    const count = soft ? 26 : 64;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.18;
      const ahead = Math.cos(a);                                   // +1 along the blow
      const reach = (70 + rand() ** 0.55 * 150) * (0.72 + 0.42 * Math.max(0, ahead)) * (i % 5 === 0 ? 1.18 : 1);
      const from = 6 + rand() * 16;
      const width = soft ? 9 + rand() * 9 : i % 4 === 0 ? 3.4 + rand() * 1.6 : 1.1 + rand() * 1.4;
      const paint = g.createLinearGradient(Math.cos(a) * from, Math.sin(a) * from, Math.cos(a) * reach, Math.sin(a) * reach);
      paint.addColorStop(0, `rgba(255,255,255,${soft ? 0.5 : 1})`);
      paint.addColorStop(0.55, `rgba(255,255,255,${soft ? 0.22 : 0.85})`);
      paint.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = paint;
      const n = -Math.sin(a), m = Math.cos(a);
      g.beginPath();
      g.moveTo(Math.cos(a) * from + n * width, Math.sin(a) * from + m * width);
      g.lineTo(Math.cos(a) * reach, Math.sin(a) * reach);
      g.lineTo(Math.cos(a) * from - n * width, Math.sin(a) * from - m * width);
      g.closePath();
      g.fill();
      if (!soft && rand() < 0.4) {                                // embers riding out past the ray
        const r = reach * (0.8 + rand() * 0.35), s = 1.5 + rand() * 2.5;
        g.fillStyle = 'rgba(255,255,255,0.9)';
        g.beginPath();
        g.arc(Math.cos(a) * r, Math.sin(a) * r, s, 0, Math.PI * 2);
        g.fill();
      }
    }
  });
}

/** A hard four-point glint, the cross-flare at the heart of a clean hit. */
function glint() {
  return texture(256, 256, (g) => {
    g.globalCompositeOperation = 'lighter';
    for (const [len, w] of [[124, 7], [70, 5]] as const) {
      for (let k = 0; k < 4; k++) {
        g.save();
        g.rotate((k * Math.PI) / 2 + (len === 70 ? Math.PI / 4 : 0));
        const paint = g.createLinearGradient(0, 0, len, 0);
        paint.addColorStop(0, 'rgba(255,255,255,1)');
        paint.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = paint;
        g.beginPath();
        g.moveTo(0, -w);
        g.lineTo(len, 0);
        g.lineTo(0, w);
        g.fill();
        g.restore();
      }
    }
  });
}

// ---------- ink ----------

/**
 * Wear paint down so it reads as paint and not a vector shape: patches where it went on thin, dry-brush scratches
 * along the throw, and pits where it never took. Works in the canvas's own pixels; the ink edge breaks up too.
 */
export function distress(g: G, rand: Rand, amount = 1, along = 0) {
  if (look('grit') === 'clean') return;
  const { width: w, height: h } = g.canvas;
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 7; i++) {
    const x = rand() * w, y = rand() * h, r = (0.1 + rand() * 0.28) * Math.max(w, h);
    const thin = g.createRadialGradient(x, y, 0, x, y, r);
    thin.addColorStop(0, `rgba(0,0,0,${((0.16 + rand() * 0.3) * amount).toFixed(3)})`);
    thin.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = thin;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.lineCap = 'round';
  for (let i = 0; i < 80; i++) {
    const x = rand() * w, y = rand() * h, len = (0.08 + rand() * 0.45) * w;
    g.strokeStyle = `rgba(0,0,0,${((0.08 + rand() * 0.32) * amount).toFixed(3)})`;
    g.lineWidth = 0.6 + rand() * 2.6;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(along) * len, y + Math.sin(along) * len + (rand() - 0.5) * 6);
    g.stroke();
  }
  const pits = Math.round((w * h) / 240 * amount);
  for (let i = 0; i < pits; i++) {
    g.fillStyle = `rgba(0,0,0,${(0.3 + rand() * 0.7).toFixed(2)})`;
    g.beginPath();
    g.arc(rand() * w, rand() * h, 0.5 + rand() * rand() * 3.2, 0, 7);
    g.fill();
  }
  g.restore();
}

type Shape = (g: G) => void;

/** Draw the shapes black and fat, then white on top: one ink edge round the whole mark. */
function inked(g: G, shapes: Shape[], edge = 7) {
  g.fillStyle = '#0d0710';
  g.strokeStyle = '#0d0710';
  g.lineWidth = edge * 2;
  g.lineJoin = 'round';
  for (const s of shapes) {
    g.beginPath();
    s(g);
    g.fill();
    g.stroke();
  }
  g.fillStyle = '#ffffff';
  for (const s of shapes) {
    g.beginPath();
    s(g);
    g.fill();
  }
}

/** A splat: a wobbly round body. */
const blob = (rand: Rand, x: number, y: number, r: number, wobble = 0.22): Shape => {
  const k = [rand() * 6, rand() * 6, rand() * 6], n = 40;
  return (g) => {
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const rr = r * (1 + wobble * (0.5 * Math.sin(a * 3 + k[0]) + 0.3 * Math.sin(a * 5 + k[1]) + 0.2 * Math.sin(a * 9 + k[2])));
      if (i) g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      else g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
  };
};

/** A thrown droplet: a round head with a tail pointing back to where it came from. */
const drop = (x: number, y: number, r: number, tail: number): Shape => (g) => {
  const a = Math.atan2(y, x);
  const bx = x - Math.cos(a) * tail, by = y - Math.sin(a) * tail;
  g.moveTo(bx, by);
  g.lineTo(x + Math.cos(a + Math.PI / 2) * r, y + Math.sin(a + Math.PI / 2) * r);
  g.arc(x, y, r, a + Math.PI / 2, a - Math.PI / 2, true);
  g.closePath();
};

/** A run of paint down from a point, ending in a bead. */
const drip = (x: number, y: number, length: number, w: number): Shape => (g) => {
  g.moveTo(x - w / 2, y);
  g.lineTo(x - w * 0.38, y + length);
  g.arc(x, y + length, w * 0.62, Math.PI, 0, true);
  g.lineTo(x + w / 2, y);
  g.closePath();
};

const dot = (x: number, y: number, r: number): Shape => (g) => g.arc(x, y, r, 0, Math.PI * 2);

/** Specks thrown in a cone around +x. */
function specks(rand: Rand, count: number, cone: number, near: number, far: number, size: number): Shape[] {
  return Array.from({ length: count }, () => {
    const a = (rand() - 0.5) * cone, d = near + rand() * (far - near);
    return dot(Math.cos(a) * d, Math.sin(a) * d, Math.max(1.5, size * (1 - (d - near) / (far - near + 1)) * (0.5 + rand())));
  });
}

/** A splash: a spiky crown of paint with long flung drops, thrown forward, and a fine spray of specks round it. */
function flick(rand: Rand) {
  return texture(512, 512, (g) => {
    // spikes of every length round the body, longest ahead of it; worked out here once, so both passes draw the same shape
    const n = 26 + Math.floor(rand() * 8), radii = Array.from({ length: n * 2 }, (_, i) => {
      const a = (i / (n * 2)) * Math.PI * 2, ahead = 0.5 + 0.5 * Math.cos(a);
      return i % 2 ? 22 + rand() * 14 : 42 + rand() * 38 + ahead * ahead * rand() * 120;
    });
    const crown: Shape = (gg) => {
      radii.forEach((r, i) => {
        const a = (i / radii.length) * Math.PI * 2, x = -50 + Math.cos(a) * r, y = Math.sin(a) * r * 0.86;
        if (i) gg.lineTo(x, y);
        else gg.moveTo(x, y);
      });
      gg.closePath();
    };
    const shapes: Shape[] = [crown, blob(rand, -50, 0, 34 + rand() * 10, 0.3)];
    const heads = 9 + Math.floor(rand() * 5);
    for (let i = 0; i < heads; i++) {
      const a = (rand() - 0.5) * 1.9, d = 110 + rand() * 120;
      shapes.push(drop(Math.cos(a) * d - 30, Math.sin(a) * d, 5 + rand() * rand() * 15, 30 + rand() * 80));
    }
    shapes.push(...specks(rand, 70, 2.6, 60, 245, 6));
    inked(g, shapes, 4);
    distress(g, rand, 1.15);
  });
}

/** Heavy hit: one dry-brush stroke dragged forward, bristle gaps at the tail, paint running off its underside. */
function stroke(rand: Rand) {
  return texture(1024, 512, (g) => {
    const from = -420, to = 450, bend = (rand() - 0.5) * 80, fat = 150 + rand() * 40;
    const mid = (x: number) => bend * Math.sin(((x - from) / (to - from)) * Math.PI) - 10;
    const thick = (x: number) => {
      const t = (x - from) / (to - from);
      return fat * Math.min(1, 0.55 + t * 7) * (1 - 0.62 * t ** 1.4) * Math.min(1, (1 - t) / 0.2) + 3;
    };
    const k = [rand() * 9, rand() * 9];
    const ragged = (x: number, side: number) => 1 + 0.12 * Math.sin(x * 0.05 + k[side]) + 0.08 * Math.sin(x * 0.17 + k[side] * 2);
    const band: Shape = (gg) => {
      for (let x = from; x <= to; x += 6) gg.lineTo(x, mid(x) - (thick(x) / 2) * ragged(x, 0));
      for (let x = to; x >= from; x -= 6) gg.lineTo(x, mid(x) + (thick(x) / 2) * ragged(x, 1));
      gg.closePath();
    };
    const shapes: Shape[] = [band, blob(rand, from + fat * 0.3, mid(from), fat * 0.5, 0.25)];
    const drips = 3 + Math.floor(rand() * 3);
    for (let i = 0; i < drips; i++) {
      const x = from + 60 + rand() * (to - from) * 0.55;
      shapes.push(drip(x, mid(x) + thick(x) * 0.4, 30 + rand() * 110, 9 + rand() * 9));
    }
    shapes.push(...specks(rand, 26, 0.9, 260, 480, 9).map((s) => (gg: G) => { gg.save(); gg.translate(-40, -10); s(gg); gg.restore(); }));
    inked(g, shapes, 4.5);
    // dry-brush: bristle lines cut out of the tail end, longer the further along the stroke
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 46; i++) {
      const lane = (rand() - 0.5) * 0.92, edge = Math.abs(lane) > 0.3;
      const start = from + (to - from) * (edge ? 0.15 + rand() * 0.3 : 0.4 + rand() * 0.4);
      g.lineWidth = 1.5 + rand() * (edge ? 3 : 5);
      g.beginPath();
      for (let x = start; x <= to + 10; x += 8) {
        const y = mid(x) + lane * thick(x);
        if (x === start) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
    }
    g.globalCompositeOperation = 'source-over';
    distress(g, rand, 1.1);
  });
}

/** A K.O.: a ring of ink round a clean hole, with spikes and drops thrown outward all round. */
function ring(rand: Rand) {
  return texture(512, 512, (g) => {
    const shapes: Shape[] = [blob(rand, 0, 0, 150, 0.12)];
    const spikes = 14 + Math.floor(rand() * 6);
    for (let i = 0; i < spikes; i++) {
      const a = (i / spikes) * Math.PI * 2 + (rand() - 0.5) * 0.3, d = 175 + rand() * 60;
      shapes.push(drop(Math.cos(a) * d, Math.sin(a) * d, 5 + rand() * 9, d - 120));
      if (rand() < 0.6) {
        const e = d + 18 + rand() * 30;
        shapes.push(dot(Math.cos(a + 0.05) * e, Math.sin(a + 0.05) * e, 2 + rand() * 4));
      }
    }
    for (let i = 0; i < 4; i++) {
      const x = (rand() - 0.5) * 220;
      shapes.push(drip(x, Math.sqrt(Math.max(0, 140 ** 2 - x * x)) - 6, 20 + rand() * 55, 10 + rand() * 8));
    }
    inked(g, shapes, 6);
    g.globalCompositeOperation = 'destination-out';
    g.beginPath();
    g.arc(0, 0, 98, 0, Math.PI * 2);
    g.fill();
    g.globalCompositeOperation = 'source-over';
    g.strokeStyle = '#0d0710';
    g.lineWidth = 9;
    g.beginPath();
    g.arc(0, 0, 102, 0, Math.PI * 2);
    g.stroke();
    distress(g, rand, 0.9);
  });
}

const VARIANTS = 6;
const made = new Map<string, THREE.Texture[]>();
function set(name: string, make: (rand: Rand) => THREE.Texture) {
  let list = made.get(name);
  if (!list) made.set(name, (list = Array.from({ length: VARIANTS }, (_, i) => make(seeded(1009 * (i + 1) + name.length * 7919)))));
  return list;
}

export const INK = {
  streaks: () => set('streaks', (r) => streaks(r, false)),
  glow: () => set('glow', (r) => streaks(r, true)),
  glint: () => set('glint', () => glint()).slice(0, 1),
  flick: () => set('flick', flick),
  stroke: () => set('stroke', stroke),
  ring: () => set('ring', ring),
};

/** Three paints for each fighter, strongest first, for the multicolour bursts. */
export const PAINTS: Record<string, string[]> = {
  goldilocks: ['#ffb524', '#ff5a1f', '#fff1c4'],
  snowwhite: ['#49c6f2', '#e8323c', '#f3f7ff'],
  pan: ['#4fe06a', '#ffd23a', '#e9fff0'],
  redhood: ['#e8323c', '#2a1218', '#ffd9c9'],
  star: ['#8f7bff', '#ff8ad8', '#fff3b0'],
  wolf: ['#e8a24a', '#3a2418', '#fff0d0'],
  pinocchio: ['#e0b070', '#7a3d18', '#fff1d8'],
  santa: ['#ff3b30', '#ffffff', '#1d1d1d'],
  jack: ['#7ed957', '#3a7a22', '#f3ffd8'],
  duckling: ['#ffe96a', '#ffffff', '#ff9a2a'],
};
