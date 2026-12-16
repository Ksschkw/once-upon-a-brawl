// Painted storybook stages: flat inked paper layers at different depths, so the camera gets parallax without scenery models.
import * as THREE from 'three';

export type StageId = 'cottage' | 'lagoon' | 'wood' | 'hall' | 'ball';
export type PaintedId = Exclude<StageId, 'ball'>;
export const STAGES: Record<StageId, { name: string; home: string }> = {
  cottage: { name: "The Bears' Cottage", home: 'goldilocks' },
  hall: { name: "The Queen's Hall", home: 'snowwhite' },
  lagoon: { name: 'Neverland Lagoon', home: 'pan' },
  wood: { name: 'The Wolfwood', home: 'redhood' },
  ball: { name: 'The Midnight Ball', home: 'star' },
};

type G = CanvasRenderingContext2D;
type Pt = [number, number];
const INK = '#1d0f14';

/** Steady pseudo-randomness, so a stage looks the same every visit. */
function dice(seed: number) {
  return (lo = 0, hi = 1) => {
    seed = (seed * 16807) % 2147483647;
    return lo + (seed / 2147483647) * (hi - lo);
  };
}

/** A closed shape with a hand-cut edge and an ink line. All sizes are metres, y up. */
function cut(g: G, pts: Pt[], fill: string, ink = 0.035, wob = 0.03, r = dice(pts.length * 97 + 11)) {
  g.beginPath();
  pts.forEach(([x, y], i) => {
    const [nx, ny] = pts[(i + 1) % pts.length];
    if (i === 0) g.moveTo(x, y);
    g.quadraticCurveTo((x + nx) / 2 + r(-wob, wob) * 2, (y + ny) / 2 + r(-wob, wob) * 2, nx, ny);
  });
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  if (ink) {
    g.lineWidth = ink;
    g.strokeStyle = INK;
    g.stroke();
  }
}
const rect = (g: G, x: number, y: number, w: number, h: number, fill: string, ink = 0.035) => cut(g, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], fill, ink, 0.015);
const disc = (g: G, x: number, y: number, rad: number, fill: string, ink = 0) => {
  g.beginPath();
  g.arc(x, y, rad, 0, Math.PI * 2);
  g.fillStyle = fill;
  g.fill();
  if (ink) { g.lineWidth = ink; g.strokeStyle = INK; g.stroke(); }
};
const line = (g: G, pts: Pt[], width: number, colour = INK) => {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.lineWidth = width;
  g.strokeStyle = colour;
  g.stroke();
};

/** A rolling ridge across the whole layer. */
function hills(g: G, w: number, base: number, bump: number, fill: string, seed: number, ink = 0.04) {
  const r = dice(seed), pts: Pt[] = [[-w / 2 - 1, -1]];
  for (let x = -w / 2 - 1; x <= w / 2 + 1; x += 2.2) pts.push([x, base + r(-bump, bump)]);
  pts.push([w / 2 + 1, -1]);
  cut(g, pts, fill, ink, bump * 0.35, r);
}

function pine(g: G, x: number, y: number, h: number, fill: string, shade: string) {
  rect(g, x - h * 0.04, y, h * 0.08, h * 0.2, '#4a2f22', 0.03);
  for (let i = 0; i < 3; i++) {
    const at = y + h * (0.14 + i * 0.24), half = h * (0.3 - i * 0.07);
    cut(g, [[x - half, at], [x, at + h * 0.4], [x + half, at]], fill, 0.035);
    cut(g, [[x + half * 0.1, at + h * 0.03], [x, at + h * 0.4], [x + half, at]], shade, 0);
  }
}

function cloud(g: G, x: number, y: number, s: number, fill: string) {
  const bumps: [number, number, number][] = [[-0.9, 0, 0.55], [-0.3, 0.28, 0.72], [0.45, 0.2, 0.66], [1.05, -0.02, 0.45]];
  for (const [dx, dy, r] of bumps) disc(g, x + dx * s, y + dy * s, r * s, INK);
  for (const [dx, dy, r] of bumps) disc(g, x + dx * s, y + dy * s, r * s - 0.04, fill);
  rect(g, x - 0.9 * s, y - 0.5 * s, 1.95 * s, 0.5 * s, fill, 0);
  line(g, [[x - 0.95 * s, y - 0.5 * s], [x + 1.1 * s, y - 0.48 * s]], 0.04);
}

/** A bare, crooked tree grown by forking branches. */
function gnarl(g: G, x: number, y: number, len: number, angle: number, width: number, colour: string, r: ReturnType<typeof dice>) {
  const mx = x + Math.cos(angle + r(-0.3, 0.3)) * len * 0.5, my = y + Math.sin(angle) * len * 0.5;
  const ex = x + Math.cos(angle) * len, ey = y + Math.sin(angle) * len;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x, y);
  g.quadraticCurveTo(mx, my, ex, ey);
  g.lineWidth = width;
  g.strokeStyle = colour;
  g.stroke();
  if (width < 0.07) return;
  gnarl(g, ex, ey, len * r(0.62, 0.78), angle + r(0.25, 0.75), width * 0.6, colour, r);
  gnarl(g, ex, ey, len * r(0.6, 0.8), angle - r(0.25, 0.75), width * 0.62, colour, r);
}

interface Layer { z: number; w: number; h: number; y?: number; draw: (g: G, w: number, h: number) => void }
interface Stage { sky: [string, string, string]; floor: (g: G) => void; floorBase: string; layers: Layer[]; light: number }

function sheet(width: number, height: number, draw: (g: G) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const g = c.getContext('2d')!;
  g.lineJoin = g.lineCap = 'round';
  draw(g);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const DEFS: Record<PaintedId, Stage> = {
  cottage: {
    sky: ['#f7b267', '#f9d58f', '#fcefc4'], floorBase: '#8fae4c', light: 0xfff2dc,
    floor: (g) => {                                        // 8 m square of meadow with a trodden path
      const r = dice(5);
      cut(g, [[0, 3], [2.5, 3.3], [5, 2.8], [8, 3.1], [8, 5.6], [5.4, 5.2], [2.6, 5.7], [0, 5.4]], '#d9b073', 0);
      for (let i = 0; i < 90; i++) {
        const x = r(0, 8), y = r(0, 8), inPath = y > 3.1 && y < 5.3;
        if (inPath) disc(g, x, y, r(0.02, 0.06), '#c09558');
        else line(g, [[x - 0.09, y + 0.1], [x, y - 0.05], [x + 0.02, y + 0.14], [x + 0.06, y - 0.04], [x + 0.13, y + 0.08]], 0.025, '#5c7a2c');
      }
    },
    layers: [
      { z: -13, w: 36, h: 12, draw: (g, w) => {
        disc(g, -7, 7.2, 1.3, '#fff3c4');
        cloud(g, 4, 7.4, 1.1, '#fff8e3');
        cloud(g, -12, 5.8, 0.8, '#fff8e3');
        cloud(g, 12, 6.2, 0.9, '#fff8e3');
        hills(g, w, 3.4, 0.9, '#b9c46a', 3);
        hills(g, w, 2.2, 0.7, '#93ac55', 8);
      } },
      { z: -7, w: 28, h: 9, draw: (g, w) => {
        const r = dice(12);
        for (let x = -w / 2; x < w / 2; x += r(0.7, 1.4)) if (Math.abs(x - 2.4) > 2.6) pine(g, x, 0.5, r(1.9, 3.4), '#4f7a46', '#3c5f39');
        hills(g, w, 0.75, 0.25, '#7a9c43', 21);
        // the bears' house: crooked timber under a fat thatch
        rect(g, 0.6, 0.4, 3.6, 1.9, '#f0dfb6', 0.05);
        for (const x of [0.6, 1.7, 3.1, 4.05]) rect(g, x, 0.4, 0.16, 1.9, '#6b4227');
        line(g, [[0.7, 2.2], [1.7, 0.5]], 0.14, '#6b4227');
        line(g, [[3.2, 0.5], [4.1, 2.2]], 0.14, '#6b4227');
        rect(g, 1.95, 0.4, 0.9, 1.25, '#8a3f2a', 0.05);
        disc(g, 2.68, 1.0, 0.05, '#f2c14e', 0.02);
        for (const x of [0.95, 3.35]) { rect(g, x, 1.15, 0.55, 0.55, '#ffd36b', 0.05); line(g, [[x + 0.275, 1.15], [x + 0.275, 1.7]], 0.04); line(g, [[x, 1.42], [x + 0.55, 1.42]], 0.04); }
        rect(g, 3.5, 3.0, 0.4, 0.95, '#a5523c', 0.05);
        cut(g, [[0.15, 2.15], [1.3, 3.55], [2.4, 3.95], [3.6, 3.5], [4.65, 2.15], [3.4, 2.4], [2.4, 2.2], [1.2, 2.45]], '#c08a35', 0.06, 0.08);
        const s = dice(3);
        for (let i = 0; i < 40; i++) { const x = s(0.8, 4.0), y = s(2.45, 3.2); line(g, [[x, y], [x + s(-0.1, 0.1), y - s(0.15, 0.35)]], 0.03, '#8d5f1f'); }
        for (let i = 0; i < 4; i++) disc(g, 3.7 + i * 0.22, 4.25 + i * 0.32, 0.2 + i * 0.06, '#f6ead2', 0.03);
      } },
      { z: -2.6, w: 22, h: 3, draw: (g, w) => {
        const r = dice(31);
        for (let x = -w / 2; x < w / 2; x += 0.55) {
          if (Math.abs(x) < 1.1) continue;
          cut(g, [[x, 0], [x + 0.2, 0], [x + 0.19, 0.62], [x + 0.1, 0.78], [x + 0.01, 0.62]], '#c99a63', 0.028, 0.01);
        }
        for (const side of [-1, 1]) line(g, [[side * 1.2, 0.45], [side * w / 2, 0.47]], 0.09, '#a5774a');
        for (let i = 0; i < 70; i++) {
          const x = r(-w / 2, w / 2), y = r(0.05, 0.3);
          line(g, [[x, 0], [x, y]], 0.03, '#4d6b2a');
          disc(g, x, y, r(0.05, 0.09), ['#e8563f', '#fff1f1', '#ffcf3a', '#8f6fd6'][i % 4], 0.02);
        }
      } },
    ],
  },
  hall: {
    sky: ['#2b1c4a', '#3b2762', '#54397c'], floorBase: '#4b3a63', light: 0xf1e8ff,
    floor: (g) => {
      for (let x = 0; x < 8; x++) for (let y = 0; y < 8; y++) if ((x + y) % 2) rect(g, x, y, 1, 1, '#7a6593', 0.02);
    },
    layers: [
      { z: -9, w: 30, h: 10, draw: (g, w, h) => {
        rect(g, -w / 2, 0, w, h, '#46306a', 0);
        const r = dice(9);
        for (let y = 0.2; y < h; y += 0.62) for (let x = -w / 2 + (Math.round(y * 10) % 2) * 0.6; x < w / 2; x += 1.25) rect(g, x, y, 1.15, 0.52, r() < 0.5 ? '#4d3673' : '#432d65', 0.025);
        for (const x of [-9.5, -4.7, 4.7, 9.5]) {             // tall windows with a night outside
          const arch: Pt[] = [[x - 0.95, 1.4], [x + 0.95, 1.4], [x + 0.95, 4.2], [x + 0.6, 5.0], [x, 5.45], [x - 0.6, 5.0], [x - 0.95, 4.2]];
          cut(g, arch, '#101a3e', 0.16, 0.02);
          for (let i = 0; i < 14; i++) disc(g, x + r(-0.8, 0.8), r(1.7, 4.8), r(0.015, 0.035), '#dfe9ff');
          line(g, [[x, 1.4], [x, 5.4]], 0.07); line(g, [[x - 0.95, 3.0], [x + 0.95, 3.0]], 0.07);
        }
        for (const x of [-7.1, 7.1]) {                        // banners
          cut(g, [[x - 0.55, 5.6], [x + 0.55, 5.6], [x + 0.55, 2.2], [x, 2.75], [x - 0.55, 2.2]], '#9b2244', 0.06);
          disc(g, x, 4.3, 0.3, '#f0c45a', 0.05);
          cut(g, [[x - 0.2, 4.2], [x - 0.24, 4.55], [x - 0.08, 4.4], [x, 4.6], [x + 0.08, 4.4], [x + 0.24, 4.55], [x + 0.2, 4.2]], '#9b2244', 0.025, 0.005);
        }
      } },
      { z: -5, w: 24, h: 8, draw: (g) => {
        // the mirror: an ornate oval watching the fight
        const oval = (rx: number, ry: number, fill: string, ink: number) => { g.beginPath(); g.ellipse(0, 2.55, rx, ry, 0, 0, Math.PI * 2); g.fillStyle = fill; g.fill(); g.lineWidth = ink; g.strokeStyle = INK; g.stroke(); };
        oval(1.3, 1.95, '#d9a441', 0.06);
        oval(1.05, 1.68, '#8fd2d8', 0.05);
        line(g, [[-0.7, 2.9], [-0.15, 3.85]], 0.14, '#d9f6f6');
        line(g, [[-0.75, 2.45], [-0.45, 2.98]], 0.09, '#d9f6f6');
        for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; disc(g, Math.cos(a) * 1.18, 2.55 + Math.sin(a) * 1.82, 0.085, '#f7d577', 0.025); }
        cut(g, [[-0.55, 4.4], [-0.7, 5.05], [-0.25, 4.75], [0, 5.3], [0.25, 4.75], [0.7, 5.05], [0.55, 4.4]], '#f0c45a', 0.05);
        for (const x of [-8.5, -3.6, 3.6, 8.5]) {             // pillars
          rect(g, x - 0.34, 0, 0.68, 5.6, '#8d79ab', 0.05);
          rect(g, x + 0.08, 0.1, 0.2, 5.4, '#705c91', 0);
          rect(g, x - 0.55, 0, 1.1, 0.35, '#a996c4', 0.05);
          rect(g, x - 0.55, 5.45, 1.1, 0.4, '#a996c4', 0.05);
        }
      } },
      { z: -2.4, w: 20, h: 3, draw: (g) => {
        for (const x of [-7, -5.2, 5.2, 7]) {                 // candle stands
          line(g, [[x, 0], [x, 1.25]], 0.09, '#c8953a');
          cut(g, [[x - 0.3, 0], [x, 0.3], [x + 0.3, 0]], '#c8953a', 0.035);
          rect(g, x - 0.07, 1.25, 0.14, 0.38, '#f5ecd5', 0.028);
          cut(g, [[x - 0.09, 1.72], [x, 2.0], [x + 0.09, 1.72], [x, 1.64]], '#ffb53c', 0.025);
        }
      } },
    ],
  },
  lagoon: {
    sky: ['#081433', '#14305e', '#2d6a8a'], floorBase: '#8a5a37', light: 0xdcecff,
    floor: (g) => {                                        // the deck of a jetty
      const r = dice(17);
      for (let y = 0; y < 8; y += 0.55) {
        line(g, [[0, y], [8, y]], 0.035);
        for (let i = 0; i < 3; i++) { const x = r(0, 8); line(g, [[x, y], [x, y + 0.55]], 0.03); disc(g, x + 0.09, y + 0.15, 0.025, INK); disc(g, x + 0.09, y + 0.4, 0.025, INK); }
        for (let i = 0; i < 4; i++) { const x = r(0, 7); line(g, [[x, y + r(0.1, 0.45)], [x + r(0.3, 1), y + r(0.1, 0.45)]], 0.015, '#6c4327'); }
      }
    },
    layers: [
      { z: -14, w: 38, h: 13, draw: (g, w) => {
        const r = dice(23);
        for (let i = 0; i < 160; i++) disc(g, r(-w / 2, w / 2), r(2.5, 12.5), r(0.015, 0.05), '#f3f1c9');
        disc(g, 7, 7.3, 1.9, '#fff0b0', 0.06);
        for (const [x, y, s] of [[6.4, 8.0, 0.35], [7.8, 6.8, 0.25], [6.7, 6.4, 0.18]]) disc(g, x, y, s, '#f0dc8c');
        line(g, [[-11, 9.6], [-10.2, 9.9]], 0.05, '#fff'); disc(g, -10.2, 9.9, 0.09, '#fff');        // second star to the right
        hills(g, w, 1.7, 0.2, '#14284d', 4, 0.03);
        cut(g, [[-13, 1.2], [-10.5, 4.6], [-9.2, 3.2], [-8, 5.4], [-5.5, 2.0], [-3.5, 1.2]], '#1b335c', 0.05, 0.12);
      } },
      { z: -8, w: 30, h: 10, draw: (g, w) => {
        for (let i = 0; i < 6; i++) rect(g, -w / 2, -0.1 + i * 0.3, w, 0.34, ['#1c4f72', '#1f5b7d', '#236788', '#28758f', '#2d8296', '#35919c'][i], 0);
        const r = dice(41);
        for (let i = 0; i < 70; i++) { const x = r(-w / 2, w / 2), y = r(0.1, 1.6); line(g, [[x, y], [x + r(0.2, 0.7), y]], 0.035, '#a8e3dc'); }
        // a pirate ship at anchor
        cut(g, [[-8.4, 1.5], [-3.6, 1.5], [-3.0, 2.6], [-4.2, 2.3], [-7.4, 2.35], [-8.9, 2.8]], '#3b2130', 0.06);
        for (const [x, top] of [[-7.2, 6.2], [-5.6, 7.0], [-4.3, 5.6]]) {
          line(g, [[x, 2.3], [x, top]], 0.11);
          cut(g, [[x - 0.85, top - 0.4], [x + 0.85, top - 0.5], [x + 0.65, top - 2.0], [x - 0.65, top - 1.85]], '#d8cfb4', 0.05, 0.1);
        }
        cut(g, [[-5.6, 7.0], [-4.8, 6.82], [-5.6, 6.6]], '#1d0f14', 0.02);
        for (let i = 0; i < 6; i++) disc(g, -7.6 + i * 0.7, 1.95, 0.1, '#ffd36b', 0.03);
      } },
      { z: -2.7, w: 22, h: 3, draw: (g) => {
        for (const x of [-7.4, -4.4, 4.4, 7.4]) {            // mooring posts and rope
          rect(g, x - 0.16, 0, 0.32, 0.95, '#5c3a26', 0.04);
          rect(g, x - 0.2, 0.9, 0.4, 0.14, '#6f472e', 0.04);
        }
        for (const [a, b] of [[-7.4, -4.4], [4.4, 7.4]]) line(g, [[a, 0.75], [(a + b) / 2, 0.45], [b, 0.75]], 0.07, '#c9a86a');
      } },
    ],
  },
  wood: {
    sky: ['#2a0712', '#6b1323', '#c0452f'], floorBase: '#3d2620', light: 0xffe1d6,
    floor: (g) => {
      const r = dice(29);
      for (let i = 0; i < 260; i++) {
        const x = r(0, 8), y = r(0, 8), a = r(0, 6.3), s = r(0.06, 0.14);
        cut(g, [[x + Math.cos(a) * s, y + Math.sin(a) * s], [x + Math.cos(a + 1.9) * s * 0.5, y + Math.sin(a + 1.9) * s * 0.5], [x - Math.cos(a) * s, y - Math.sin(a) * s], [x + Math.cos(a - 1.9) * s * 0.5, y + Math.sin(a - 1.9) * s * 0.5]],
          ['#8d2f24', '#a3502a', '#5a3b2a', '#6e1f20'][i % 4], 0, 0.02, r);
      }
    },
    layers: [
      { z: -13, w: 36, h: 12, draw: (g, w) => {
        disc(g, -4.5, 6.3, 2.3, '#f25a3c', 0.06);
        disc(g, -4.5, 6.3, 1.9, '#ff7a4d');
        const r = dice(51);
        for (let x = -w / 2; x < w / 2; x += r(0.6, 1.3)) pine(g, x, 0.8, r(2.6, 5.4), '#3d0d18', '#30080f');
        hills(g, w, 1.4, 0.3, '#330b14', 52, 0);
      } },
      { z: -6, w: 26, h: 9, draw: (g) => {
        const r = dice(61);
        for (const x of [-10, -6.8, -3.9, 4.2, 7.3, 10.6]) {
          gnarl(g, x, 0, r(2.0, 2.9), Math.PI / 2 + r(-0.18, 0.18), r(0.55, 0.85), '#1a080d', r);
        }
        hills(g, 26, 0.3, 0.18, '#1f0a0e', 62, 0.03);
        for (const [x, y] of [[-8.6, 1.3], [8.9, 1.8], [-2.9, 0.75]]) {      // something is watching
          for (const dx of [0, 0.3]) cut(g, [[x + dx - 0.1, y], [x + dx, y + 0.05], [x + dx + 0.1, y + 0.01], [x + dx, y - 0.045]], '#ffc23a', 0, 0.005);
        }
      } },
      { z: -2.5, w: 22, h: 3, draw: (g, w) => {
        const r = dice(71);
        for (let i = 0; i < 46; i++) {
          const x = r(-w / 2, w / 2);
          if (Math.abs(x) < 1.6) continue;
          const h = r(0.2, 0.75);
          cut(g, [[x - 0.3, 0], [x - 0.22, h * 0.7], [x - 0.08, h * 0.45], [x, h], [x + 0.1, h * 0.5], [x + 0.26, h * 0.75], [x + 0.3, 0]], i % 3 ? '#2c1016' : '#4a1a1c', 0.03, 0.02);
        }
        for (const x of [-5.9, 6.4]) { rect(g, x - 0.05, 0, 0.1, 0.3, '#f1e6d2', 0.025); cut(g, [[x - 0.28, 0.27], [x - 0.16, 0.5], [x, 0.56], [x + 0.18, 0.48], [x + 0.28, 0.27]], '#c22a2a', 0.035); disc(g, x - 0.08, 0.42, 0.04, '#fff'); disc(g, x + 0.1, 0.36, 0.03, '#fff'); }
      } },
    ],
  },
};

const built = new Map<PaintedId, THREE.Group>();

/** The stage as a group of planes plus its lights; the sky is the scene background. */
export function paintedStage(id: PaintedId): { group: THREE.Group; sky: THREE.Texture } {
  const def = DEFS[id];
  const sky = sheet(8, 512, (g) => {
    const fill = g.createLinearGradient(0, 0, 0, 512);
    def.sky.forEach((c, i) => fill.addColorStop(i * 0.34, c));
    g.fillStyle = fill;
    g.fillRect(0, 0, 8, 512);
  });
  let group = built.get(id);
  if (group) return { group, sky };
  built.set(id, (group = new THREE.Group()));

  const floorMap = sheet(1024, 1024, (g) => {
    g.fillStyle = def.floorBase;
    g.fillRect(0, 0, 1024, 1024);
    g.scale(128, 128);
    def.floor(g);
  });
  floorMap.wrapS = floorMap.wrapT = THREE.RepeatWrapping;
  floorMap.repeat.set(5, 3);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 24), new THREE.MeshBasicMaterial({ map: floorMap, fog: false }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = -4;
  group.add(floor);

  def.layers.forEach((layer, i) => {
    const px = Math.min(96, Math.floor(4096 / layer.w));
    const map = sheet(layer.w * px, layer.h * px, (g) => {
      g.translate((layer.w * px) / 2, layer.h * px);
      g.scale(px, -px);
      layer.draw(g, layer.w, layer.h);
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(layer.w, layer.h), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false }));
    plane.position.set(0, layer.h / 2 + (layer.y ?? 0), layer.z);
    plane.renderOrder = -20 + i;
    group!.add(plane);
  });

  group.add(new THREE.HemisphereLight(def.light, 0x6a5a70, 1.9));
  const sun = new THREE.DirectionalLight(def.light, 1.5);
  sun.position.set(2, 4, 5);
  const rim = new THREE.DirectionalLight(id === 'wood' ? 0xff8a6a : 0xbfd4ff, 1.2);
  rim.position.set(-4, 2, -3);
  group.add(sun, rim);
  return { group, sky };
}
