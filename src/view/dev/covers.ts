// Cover studio 2: original covers with the whole cast, each with its own shader finish. Driven by tools/launch/covers2.py.
import * as THREE from 'three';
import { outlineUniforms } from '../fighter';
import { asset } from '../assets';
import { INK } from '../ink';
import { coat, palm, pose, poseFor, Pose, prop, V3, Who } from './coverkit';
import { Press, Style } from './coverfx';
import { buildProp } from '../props3d';

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
document.body.append(renderer.domElement);
const press = new Press(renderer);

type G = CanvasRenderingContext2D;
interface Lights { key?: [number, number, V3]; sky?: [number, number, number]; rim?: [number, number, V3] }
interface Layer { people?: [Who, Pose][]; extra?: (scene: THREE.Scene, cast: Awaited<ReturnType<typeof pose>>[]) => Promise<void> | void; style: Style; lights?: Lights; camera?: Cam;
  /** Painted straight on to the sheet at this depth instead of a 3D scene. */
  paint?: (g: G, w: number, h: number) => void }
interface Cam {
  at: V3; to: V3; fov: number; roll?: number;
  /** Frame on someone: layer, person and bone; `at` and `to` are then measured from that bone. */
  on?: [number, number, string];
  /** Closer without changing the perspective, and a slide of the frame in parts of its width and height. */
  zoom?: number; pan?: [number, number];
}
interface Cover { /** Nobody is the hero: everyone gets the same outline in every look. */ even?: boolean; /** The red streak stays red on its page in every look: the inks to use, and the looks whose page goes black. */ streak?: { inks: Partial<Record<string, Ink3>>; night: string[] }; size: [number, number]; camera: Cam; back: (g: G, w: number, h: number) => void; layers: Layer[]; front?: (g: G, w: number, h: number) => void }

// ---- painting helpers ----
function rng(seed: number) { let a = seed; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const fill = (g: G, c: string | CanvasGradient, w: number, h: number) => { g.fillStyle = c; g.fillRect(0, 0, w, h); };
function down(g: G, h: number, stops: [number, string][]) { const gr = g.createLinearGradient(0, 0, 0, h); for (const [t, c] of stops) gr.addColorStop(t, c); return gr; }
function glow(g: G, x: number, y: number, r: number, stops: [number, string][]) { const gr = g.createRadialGradient(x, y, 0, x, y, r); for (const [t, c] of stops) gr.addColorStop(t, c); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
function poly(g: G, pts: [number, number][], c: string) { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); }
/** Wedges from a point: speed lines, sun rays. */
function rays(g: G, x: number, y: number, n: number, from: number, to: number, width: number, c: string, seed = 1) {
  const r = rng(seed); g.fillStyle = c;
  for (let i = 0; i < n; i++) {
    const a = ((i + r() * 0.8) / n) * Math.PI * 2, w = (width * (0.3 + r())) / 2, s = from * (0.75 + r() * 0.6);
    g.beginPath(); g.moveTo(x + Math.cos(a) * s, y + Math.sin(a) * s); g.lineTo(x + Math.cos(a - w) * to, y + Math.sin(a - w) * to); g.lineTo(x + Math.cos(a + w) * to, y + Math.sin(a + w) * to); g.fill();
  }
}
function splat(g: G, x: number, y: number, r: number, c: string, seed: number, arms = 14) {
  const q = rng(seed); g.fillStyle = c; g.beginPath();
  for (let i = 0; i <= arms * 2; i++) { const a = (i / (arms * 2)) * Math.PI * 2, d = r * (i % 2 ? 0.62 + q() * 0.2 : 0.85 + q() * 0.6); g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * d, y + Math.sin(a) * d); }
  g.fill();
  for (let i = 0; i < arms * 2; i++) { const a = q() * 6.3, d = r * (1.1 + q() * 1.1); g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r * 0.07 * q() + 1, 0, 7); g.fill(); }
}
function star(g: G, x: number, y: number, r: number, c: string, points = 4, pinch = 0.2, turn = 0) {
  g.fillStyle = c; g.beginPath();
  for (let i = 0; i < points * 2; i++) { const a = turn + (i / (points * 2)) * Math.PI * 2 - Math.PI / 2, d = i % 2 ? r * pinch : r; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * d, y + Math.sin(a) * d); }
  g.fill();
}

/** The bottom of the picture sinks into one colour, quiet enough for a title. */
function fadeUp(g: G, w: number, h: number, rgb: string, part: number) { const gr = g.createLinearGradient(0, h * (1 - part), 0, h); gr.addColorStop(0, `rgba(${rgb},0)`); gr.addColorStop(1, `rgba(${rgb},.94)`); g.fillStyle = gr; g.fillRect(0, h * (1 - part), w, h * part); }
/** Petals or scraps of paper blown along a spiral. */
function petals(g: G, x: number, y: number, R: number, n: number, colours: string[], ink: string, seed: number) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const t = (i + r()) / n, a = t * 9 + 0.6, d = R * (0.35 + 0.75 * t), z = 7 + r() * r() * 26;
    g.save(); g.translate(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.62); g.rotate(a + r() * 2);
    g.beginPath(); g.moveTo(-z, 0); g.quadraticCurveTo(0, -z * 0.9, z, 0); g.quadraticCurveTo(0, z * 0.45, -z, 0); g.fillStyle = colours[i % colours.length]!; g.fill(); g.strokeStyle = ink; g.lineWidth = 2; g.stroke(); g.restore();
  }
}

// ---- the game's own effects (public/vfx sheets and the ink textures), sharpened to poster size ----
const SHEETS: Record<string, [file: string, cols: number, frame: number]> = {
  burst: ['impact_v6', 3, 3], burst2: ['impact_v6', 3, 2], ring: ['ring_fp', 3, 3], puff: ['smoke_ground', 3, 2],
  slash: ['slash_3', 3, 3], smear: ['slash_5', 3, 3], flare: ['flare', 1, 0],
};
const masks = new Map<string, HTMLCanvasElement>();
const MASK = 1000;
const effectsReady = () => Promise.all(Object.entries(SHEETS).filter(([k]) => !masks.has(k)).map(async ([k, [file, cols, frame]]) => {
  const img = new Image(); img.src = asset(`vfx/${file}.webp`); await img.decode();
  const c = document.createElement('canvas'); c.width = c.height = MASK; const g = c.getContext('2d', { willReadFrequently: true })!, z = img.width / cols;
  g.fillStyle = '#000'; g.fillRect(0, 0, MASK, MASK); g.imageSmoothingQuality = 'high'; g.filter = k === 'flare' ? 'none' : 'blur(5px)';
  g.drawImage(img, (frame % cols) * z, Math.floor(frame / cols) * z, z, z, 0, 0, MASK, MASK);
  const d = g.getImageData(0, 0, MASK, MASK);
  for (let i = 0; i < d.data.length; i += 4) { const v = d.data[i]! / 255, e = Math.min(1, Math.max(0, (v - 0.4) / 0.12)); d.data[i] = d.data[i + 1] = d.data[i + 2] = 255; d.data[i + 3] = 255 * (k === 'flare' ? v : e * e * (3 - 2 * e)); }
  g.putImageData(d, 0, 0); masks.set(k, c);
}));
const tints = new Map<string, HTMLCanvasElement>();
function tinted(key: string, source: HTMLCanvasElement, colour: string, multiply = false) {
  const k = key + colour + multiply; let c = tints.get(k);
  if (!c) {
    c = document.createElement('canvas'); c.width = source.width; c.height = source.height; const g = c.getContext('2d')!;
    g.drawImage(source, 0, 0); g.globalCompositeOperation = multiply ? 'multiply' : 'source-in'; g.fillStyle = colour; g.fillRect(0, 0, c.width, c.height);
    if (multiply) { g.globalCompositeOperation = 'destination-in'; g.drawImage(source, 0, 0); }
    tints.set(k, c);
  }
  return c;
}
interface Mark { size: number; turn?: number; flip?: boolean; add?: boolean; line?: number; lineColour?: string }
function mark(g: G, c: HTMLCanvasElement, x: number, y: number, o: Mark) {
  g.save(); g.translate(x, y); g.rotate(o.turn ?? 0); if (o.flip) g.scale(-1, 1); if (o.add) g.globalCompositeOperation = 'lighter';
  const h = (o.size * c.height) / c.width; g.drawImage(c, -o.size / 2, -h / 2, o.size, h); g.restore();
}
/** One of the sheet shapes in a colour, with a drawn line round it if asked. */
function shape(g: G, name: string, x: number, y: number, colour: string, o: Mark) {
  const m = masks.get(name)!;
  if (o.line) { const c = tinted(name, m, o.lineColour ?? '#0d0710'); for (let i = 0; i < 20; i++) mark(g, c, x + Math.cos(i * 0.314) * o.line, y + Math.sin(i * 0.314) * o.line, o); }
  mark(g, tinted(name, m, colour), x, y, o);
}
/** One of the ink textures the game throws off a blow. */
function ink(g: G, name: keyof typeof INK, which: number, x: number, y: number, colour: string, o: Mark) {
  const list = INK[name](), n = which % list.length; mark(g, tinted(name + n, list[n]!.image as HTMLCanvasElement, colour, true), x, y, o);
}
// ---- dry-brush marks painted by tools/launch/brushes.py ----
const brushes = new Map<string, HTMLImageElement>();
const brushesReady = () => Promise.all(['stroke1', 'stroke2', 'stroke3', 'swoosh1', 'swoosh2', 'swoosh3', 'slash1', 'slash2', 'burst1', 'blot1', 'blot2', 'blot3'].filter((k) => !brushes.has(k)).map(async (k) => { const i = new Image(); i.src = `/dev/brush/${k}.png`; await i.decode(); brushes.set(k, i); }));
function brush(g: G, name: string, x: number, y: number, colour: string, o: Mark) {
  const b = brushes.get(name)!, c = document.createElement('canvas'); c.width = b.width; c.height = b.height; const k = c.getContext('2d')!;
  k.drawImage(b, 0, 0); k.globalCompositeOperation = 'source-in'; k.fillStyle = colour; k.fillRect(0, 0, c.width, c.height);
  g.imageSmoothingQuality = 'high'; mark(g, c, x, y, o); c.width = 0;
}
/** A forked bolt, thick at the root and drawn to a point. */
function bolt(g: G, x: number, y: number, a: number, long: number, wide: number, colour: string, r: () => number, forks = 2) {
  const n = 7, pts: [number, number][] = [[x, y]];
  for (let i = 1; i <= n; i++) { const h = a + (i % 2 ? 1 : -1) * (0.25 + r() * 0.5), [u, v] = pts[i - 1]!; pts.push([u + (Math.cos(h) * long) / n, v + (Math.sin(h) * long) / n]); }
  const rib = (w: number): [number, number][] => {
    const nx = -Math.sin(a), ny = Math.cos(a), k = (i: number) => w * (1 - i / n) ** 0.8;
    return [...pts.map(([u, v], i) => [u + nx * k(i), v + ny * k(i)] as [number, number]), ...pts.map(([u, v], i) => [u - nx * k(i), v - ny * k(i)] as [number, number]).reverse()];
  };
  g.save(); g.shadowColor = colour; g.shadowBlur = 30; poly(g, rib(wide), colour); g.restore(); poly(g, rib(wide * 0.45), '#ffffff');
  for (let f = 0; f < forks; f++) { const at = pts[2 + Math.floor(r() * 3)]!; bolt(g, at[0], at[1], a + (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.5), long * 0.42, wide * 0.5, colour, r, 0); }
}
/** Where two blows meet: built the way the game builds a super's hit, one colour thrown each way. */
function clash(g: G, x: number, y: number, R: number, left: string, right: string, hot: string, dark: string, seed: number) {
  const r = rng(seed);
  glow(g, x, y, R * 3, [[0, hot + 'ff'], [0.25, hot + '99'], [1, hot + '00']]);
  ink(g, 'glow', seed, x, y, hot, { size: R * 5.4, turn: r() * 3, add: true });
  shape(g, 'puff', x - R * 0.5, y + R * 0.15, left, { size: R * 2.9, turn: 0.5, line: 7, lineColour: dark });
  shape(g, 'puff', x + R * 0.55, y - R * 0.1, right, { size: R * 2.7, turn: 2.2, line: 7, lineColour: dark });
  for (const [c, dir, k] of [[left, Math.PI, 1], [right, 0, 2], [left, 2.5, 3], [right, -0.6, 4]] as const) ink(g, 'flick', seed + k, x + Math.cos(dir) * R * 1.25, y + Math.sin(dir) * R, c, { size: R * 2.3, turn: dir });
  shape(g, 'ring', x, y, hot, { size: R * 4.1, turn: -0.4, line: 5, lineColour: dark });
  for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283 + r() * 0.5; bolt(g, x + Math.cos(a) * R * 0.5, y + Math.sin(a) * R * 0.5, a, R * (1.5 + r() * 0.9), R * 0.075, Math.cos(a) < 0 ? left : right, r); }
  shape(g, 'burst', x, y, right, { size: R * 3.5, turn: 0.35, line: 10, lineColour: dark });
  shape(g, 'burst', x, y, left, { size: R * 3, turn: 2.4, line: 6, lineColour: dark });
  shape(g, 'burst2', x, y, hot, { size: R * 2.7, turn: 1.1 }); shape(g, 'burst2', x, y, '#ffffff', { size: R * 2.2, turn: 3.6 });
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x, y, R * 0.34, 0, 7); g.fill();
  ink(g, 'streaks', seed + 1, x, y, '#ffffff', { size: R * 4.4, turn: r() * 6, add: true });
  shape(g, 'flare', x, y, hot, { size: R * 4.2, turn: 0.3, add: true });
  for (let i = 0; i < 46; i++) {
    const a = r() * 6.283, d = R * (0.9 + r() * 1.9), z = 4 + r() * 15; g.save(); g.translate(x + Math.cos(a) * d, y + Math.sin(a) * d); g.rotate(a);
    poly(g, [[-z * 2.2, 0], [0, -z * 0.45], [z, 0], [0, z * 0.45]], i % 3 ? hot : Math.cos(a) < 0 ? left : right); g.restore();
  }
}
/** Leaves of the book blown about; near ones are big and out of focus. */
function pages(g: G, w: number, h: number, n: number, from: number, to: number, seed: number, blur = 0, out = 0.28) {
  const r = rng(seed); g.save(); if (blur) g.filter = `blur(${blur}px)`;
  for (let i = 0; i < n; i++) {
    const a = out > 0.4 ? [0.62, 2.5, 2.15, 0.95, 0.3][i % 5]! : r() * 6.283, d = out + r() * (out > 0.4 ? 0.06 : 0.34), z = from + r() * (to - from);
    g.save(); g.translate(w / 2 + Math.cos(a) * d * w, h * 0.45 + Math.sin(a) * d * h * 1.25); g.rotate(r() * 6.3); g.transform(1, (r() - 0.5) * 0.9, (r() - 0.5) * 0.7, 0.45 + r() * 0.5, 0, 0);
    g.beginPath(); g.moveTo(-z, -z * 1.3); g.quadraticCurveTo(0, -z * 1.65, z, -z * 1.3); g.lineTo(z, z * 1.3); g.quadraticCurveTo(0, z * 0.95, -z, z * 1.3); g.closePath();
    g.fillStyle = i % 3 ? '#fff3d0' : '#f1d9a4'; g.fill(); g.strokeStyle = '#3a1a22'; g.lineWidth = Math.max(2, z * 0.045); g.stroke();
    g.lineWidth = Math.max(1, z * 0.04); g.strokeStyle = 'rgba(58,26,34,.5)';
    for (let k = -4; k < 5; k++) { g.beginPath(); g.moveTo(-z * 0.72, k * z * 0.24); g.quadraticCurveTo(0, k * z * 0.24 - z * 0.2, z * (0.72 - r() * 0.4), k * z * 0.24); g.stroke(); }
    g.restore();
  }
  g.restore();
}
/** A bramble: a tapering, twisting stem with thorns. */
function bramble(g: G, pts: [number, number][], wide: number, colour: string, line: string) {
  const at = (t: number): [number, number] => {
    const n = pts.length - 1, i = Math.min(n - 1, Math.floor(t * n)), f = t * n - i, p = (k: number) => pts[Math.max(0, Math.min(n, k))]!;
    const c = (k: 0 | 1) => { const a = p(i - 1)[k], b = p(i)[k], d = p(i + 1)[k], e = p(i + 2)[k]; return 0.5 * (2 * b + (d - a) * f + (2 * a - 5 * b + 4 * d - e) * f * f + (3 * b - a - 3 * d + e) * f ** 3); };
    return [c(0), c(1)];
  };
  for (const [extra, c] of [[7, line], [0, colour]] as const) for (let i = 0; i <= 260; i++) {
    const t = i / 261, [x, y] = at(t), [u, v] = at(t + 0.003), a = Math.atan2(v - y, u - x), w = wide * (1 - t * 0.75);
    g.fillStyle = c; g.beginPath(); g.arc(x, y, w / 2 + extra, 0, 7); g.fill();
    if (i % 13 === 6) { const q = a + (i % 26 === 6 ? 1.35 : -1.35), L = w * 1.5 + extra * 1.6, b = w * 0.5 + extra; poly(g, [[x + Math.cos(a) * b, y + Math.sin(a) * b], [x + Math.cos(q) * L, y + Math.sin(q) * L], [x - Math.cos(a) * b, y - Math.sin(a) * b]], c); }
  }
}
function rose(g: G, x: number, y: number, z: number, line: string) {
  for (let k = 0; k < 4; k++) {
    g.save(); g.translate(x, y); g.rotate(k * 0.6); g.fillStyle = ['#8c1238', '#d8285a', '#ff5f86', '#ffc0cc'][k]!; g.strokeStyle = line; g.lineWidth = 7; g.beginPath(); const R = z * (1 - k * 0.24); g.moveTo(R, 0);
    for (let i = 1; i <= 5; i++) { const a = (i / 5) * 6.283; g.quadraticCurveTo(Math.cos(a - 0.63) * R * 1.35, Math.sin(a - 0.63) * R * 1.35, Math.cos(a) * R, Math.sin(a) * R); }
    g.fill(); g.stroke(); g.restore();
  }
}

/** The storybook itself, open and lying flat: two swollen halves of paper in red boards, printed. */
function openBook(scale: number) {
  const book = new THREE.Group(), W = 3.1, D = 4.3, toon = (color: string, map: THREE.Texture | null = null) => new THREE.MeshToonMaterial({ color, map, side: THREE.DoubleSide });
  const rise = (x: number) => 0.06 + 0.52 * Math.sin(Math.min(1, x / 0.9) * Math.PI * 0.5) - 0.3 * (x / W) ** 1.6;
  for (const side of [-1, 1]) {
    const end = new THREE.Shape(); end.moveTo(0, -0.1); for (let i = 0; i <= 30; i++) end.lineTo((side * W * i) / 30, rise((W * i) / 30)); end.lineTo(side * W, -0.1);
    const block = new THREE.Mesh(new THREE.ExtrudeGeometry(end, { depth: D, bevelEnabled: false }), toon('#e6cf9a')); block.position.z = -D / 2; book.add(block);
    const k = document.createElement('canvas'); k.width = 900; k.height = 1250; const g = k.getContext('2d')!, r = rng(side + 9); g.fillStyle = '#fff3d0'; g.fillRect(0, 0, 900, 1250);
    g.strokeStyle = '#8a2a2a'; g.lineWidth = 9; g.strokeRect(50, 50, 800, 1150); g.lineWidth = 3; g.strokeRect(70, 70, 760, 1110); g.fillStyle = '#8a2a2a'; g.fillRect(110, 120, 210, 230); star(g, 215, 235, 80, '#ffd27a', 8, 0.4);
    g.strokeStyle = 'rgba(58,26,34,.75)'; g.lineWidth = 11;
    for (let y = 140; y < 1130; y += 46) { let x = y < 360 ? 350 : 110; while (x < 760) { const l = 30 + r() * 110; g.beginPath(); g.moveTo(x, y); g.lineTo(Math.min(790, x + l), y); g.stroke(); x += l + 26; } }
    const map = new THREE.CanvasTexture(k); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    const page = new THREE.PlaneGeometry(W, D, 30, 1); page.rotateX(-Math.PI / 2); page.translate((side * W) / 2, 0, 0);
    const p = page.attributes.position!; for (let i = 0; i < p.count; i++) p.setY(i, rise(Math.abs(p.getX(i))) + 0.012); page.computeVertexNormals();
    book.add(new THREE.Mesh(page, toon('#ffffff', map)));
  }
  const board = new THREE.Mesh(new THREE.BoxGeometry(W * 2 + 0.35, 0.12, D + 0.35), toon('#9c1f2a')); board.position.y = -0.16; book.add(board); book.scale.setScalar(scale);
  return book;
}
/** A tower clock, a little before midnight. */
function clockFace(g: G, x: number, y: number, R: number) {
  const disc = (k: number, c: string) => { g.fillStyle = c; g.beginPath(); g.arc(0, 0, R * k, 0, 7); g.fill(); };
  g.save(); g.translate(x, y); g.rotate(0.16); disc(1.08, '#1c2358'); disc(1.03, '#ffd92e'); disc(0.94, '#1c2358'); disc(0.91, '#fff3d8'); disc(0.64, '#1c2358'); disc(0.625, '#ffe2b0');
  for (let i = 0; i < 60; i++) { g.save(); g.rotate((i / 60) * 6.2832); g.fillStyle = '#1c2358'; const big = i % 5 === 0; g.fillRect(-R * (big ? 0.012 : 0.005), -R * 0.89, R * (big ? 0.024 : 0.01), R * (big ? 0.05 : 0.03)); g.restore(); }
  g.fillStyle = '#1c2358'; g.font = `900 ${R * 0.17}px Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => { g.save(); g.rotate((i / 12) * 6.2832); g.fillText(n, 0, -R * 0.74); g.restore(); });
  for (let i = 0; i < 12; i++) { g.save(); g.rotate((i / 12) * 6.2832 + 0.26); g.strokeStyle = '#e88a4a'; g.lineWidth = R * 0.014; g.beginPath(); g.moveTo(0, -R * 0.12); g.quadraticCurveTo(R * 0.13, -R * 0.36, 0, -R * 0.58); g.quadraticCurveTo(-R * 0.13, -R * 0.36, 0, -R * 0.12); g.stroke(); g.restore(); }
  for (const [turn, long, wide] of [[-0.2, 0.46, 0.075], [-0.5, 0.8, 0.05]] as const) { g.save(); g.rotate(turn); poly(g, [[-R * wide * 0.5, R * 0.14], [-R * wide, -R * long * 0.6], [0, -R * long], [R * wide, -R * long * 0.6], [R * wide * 0.5, R * 0.14]], '#1c2358'); g.restore(); }
  disc(0.07, '#ff4f6d'); g.restore();
}
async function hang(scene: THREE.Scene, url: string, size: number, at: V3, turn: V3) { const o = await prop(url, size); o.position.set(...at); o.rotation.set(...turn); scene.add(o); }
const FLAT: Style = { finish: 'comic' };

const HANG: [string, string, V3][] = [
  ['LeftArm', 'LeftForeArm', [0.28, -0.95, 0.1]], ['LeftForeArm', 'LeftHand', [0.1, -0.95, 0.25]],
  ['RightArm', 'RightForeArm', [-0.28, -0.95, 0.1]], ['RightForeArm', 'RightHand', [-0.1, -0.95, 0.25]],
];
const APPLE = 'assists/apple.glb';

/** The whole cast charging to the right, side on, each with their own cut-out edge; `between` is painted in front of the big ones at the back. */
const RIGHT: V3 = [12, 1.4, 0.6], CHARGE: Cam = { at: [0, 0.55, 4.2], to: [0, 1.25, 0], fov: 42, roll: 0.1 };
const charge = (paper: string, between?: Layer['paint']): Layer[] => {
  const one = (who: Who, p: Pose, d: number): Layer => ({ people: [[who, { look: RIGHT, ...p }]], style: { finish: 'wash', ink: '#1a1220', exposure: 1.08 + 0.12 * d, saturation: 1.1 + 0.3 * d, border: 9, borderColour: paper } });
  return [
    one('jack', { clip: '5L~lead-jab', t: 0.35, put: [0.2, 0.13, 6.8], turn: [1.3, 0, 0.05], scale: 1.8 }, 0),
    one('wolf', { clip: 'run~drunk-run-forward', t: 0.4, put: [0.73, 0.17, 6.4], turn: [1.5, 0, 0.1], scale: 1.9, aims: [['LeftArm', 'LeftForeArm', [0.1, 0.15, 1]], ['LeftForeArm', 'LeftHand', [0, 0.3, 1]]], big: [['LeftHand', 1.35]] }, 0.2),
    ...(between ? [{ paint: between, style: FLAT }] : []),
    one('santa', { clip: 'jL~flying-kick', t: 0.4, put: [0.4, 0.13, 5.8], turn: [1.45, 0, 0.05], scale: 1.35 }, 0.3),
    one('duckling', { clip: '236S~flying-kick', t: 0.35, put: [0.08, 0.34, 5.0], turn: [1.2, 0, 0], scale: 1.2 }, 0.4),
    one('pinocchio', { clip: 'jL~flying-knee-punch-combo', t: 0.3, put: [0.7, 0.44, 4.7], turn: [1.3, 0, -0.1], scale: 1.15 }, 0.5),
    one('pan', { clip: 'jH~inside-crescent-kick', t: 0.4, put: [0.32, 0.37, 4.2], turn: [0.25, 0, 0.1], scale: 1.1 }, 0.7),
    one('snowwhite', { clip: '5L', t: 0.35, put: [0.52, 0.42, 4.0], turn: [1.15, 0, -0.05], face: { angry: 1, browsangry: 1 } }, 0.8),
    one('redhood', { clip: 'run', t: 0.35, put: [0.67, 0.63, 3.5], turn: [0.85, -0.25, 0], face: { angry: 1, browsangry: 1 } }, 0.9),
    one('star', { clip: 'jL', t: 0.4, put: [0.84, 0.55, 3.8], turn: [1.0, 0, 0], pillow: { hand: 'Right', hang: [-0.5, -0.8, -0.35], face: [0.75, 0, 0.6] } }, 0.8),
    one('goldilocks', { clip: 'jL', t: 0.4, put: [0.49, 0.64, 3.1], turn: [1.1, 0, 0.1], face: { angry: 1, open: 1 } }, 1),
  ];
};

/** A queen with her head bowed over the apple, square to us, in front of a wall of scowling faces. Rows run from the far one to the near one. */
type Faces = [Who, number, number, number, number?][];
const SCOWL: Record<string, Omit<Pose, 'put'>> = {
  goldilocks: { clip: 'idle~breathing-idle', t: 0.2, face: { angry: 1, browsangry: 1, frown: 1 } }, redhood: { clip: 'idle~angry', t: 0.4, face: { angry: 1, browsangry: 1 } },
  pan: { clip: 'idle~floating', t: 0.3, aims: HANG, face: { angry: 1, browsangry: 1 } }, star: { clip: 'prejump', t: 0.4, aims: HANG, face: { browsangry: 1, frown: 1 } },
  pinocchio: { clip: 'idle~idle', t: 0.2, aims: HANG }, santa: { clip: 'idle~idle', t: 0.2, aims: HANG }, jack: { clip: 'idle~idle', t: 0.2, aims: HANG, twist: [['Head', [-0.3, 0, 0]]] },
  wolf: { clip: 'idle~idle', t: 0.2, aims: HANG, twist: [['Head', [-0.35, 0, 0]]] }, duckling: { clip: 'idle~idle', t: 0.2, aims: HANG, twist: [['Head', [-0.2, 0, 0]]] },
};
function queen(size: [number, number], hero: [number, number, number], rows: Faces[], tints: [string, string], sky: string, fade: number, o: { camera?: Cam; pose?: Partial<Pose>; rim?: number; near?: number; crowd?: Partial<Style>; hero?: Partial<Style>; fur?: [lit: string, mid: string, dark: string]; key?: number } = {}): Cover {
  const side: Lights = { sky: [0xd5e2ee, 0x2a3440, 1.15], key: [0xffffff, 3.4, [3, 2.2, 2]], rim: [0xffffff, 0.01, [0, 0, -1]] };
  return {
    size, camera: o.camera ?? { at: [0, 2.75, 6.2], to: [0, 1.3, 0], fov: 20 }, back: (g, w, h) => fill(g, sky, w, h),
    layers: [
      ...rows.map((row, i): Layer => ({
        people: row.map(([who, x, y, scale, yaw = 0]) => [who, { ...SCOWL[who]!, put: [x, y, (o.near ?? 6.8) - i * 0.9], turn: [yaw, 0, 0], look: 'lens', scale, ...(who === 'wolf' ? { gaze: (x > 0.5 ? [0.12, -0.5, 1.3] : [0.75, -0.55, 1.1]) as V3 } : {}) }] as [Who, Pose]),
        style: { finish: 'comic', tint: blend(tints[0], tints[1], i / (rows.length - 1)), saturation: 0.45, contrast: 1.2, exposure: 1.12, border: 4, borderColour: '#05070b', ...o.crowd }, lights: side,
      })),
      {
        people: [['snowwhite', {
          clip: 'idle~idle', t: 0.2, put: hero, turn: [-0.08, 0, 0], gaze: [-0.22, -0.62, 0.55], twist: [['Neck', [0.22, -0.08, 0]], ['Head', [0.25, -0.16, -0.06]]], face: { angry: 1, browsangry: 1, frown: 0.7, blink: 0.55 }, scale: 1.1,
          aims: [['LeftArm', 'LeftForeArm', [0.35, -0.95, 0]], ['LeftForeArm', 'LeftHand', [0.05, -0.95, 0.2]], ['RightArm', 'RightForeArm', [-0.45, -0.85, 0.2]], ['RightForeArm', 'RightHand', [0.2, 0.42, 0.85]], ['RightHand', 'RightHandMiddle1', [0.25, -0.12, 0.95]]],
          palms: { Right: [0.05, 1, 0.15] }, grip: { Right: 0.2 }, ...o.pose,
        }]],
        extra: async (scene, [her]) => {
          const hand = palm(her!.view, 'Right'), apple = await prop(APPLE, 0.33);
          apple.position.copy(hand.centre).addScaledVector(hand.out, 0.165); apple.rotation.set(-0.12, 0.25, 0.08); scene.add(apple);
          scene.add(coat(her!.view, { lit: o.fur?.[0] ?? '#f7f6f2', mid: o.fur?.[1] ?? '#b4bace', dark: o.fur?.[2] ?? '#5c6580', cape: '#2a2f52', capeDark: '#12142a', light: [3, 2.6, 1.8], cuff: 'Right', pen: !!o.fur }));
        },
        style: { finish: 'comic', contrast: 1.2, saturation: 1.15, exposure: 0.9, border: 6, borderColour: '#05070b', ...o.hero }, lights: { sky: [0xccd2ec, 0x40344a, 0.95], key: [o.key ?? 0xfff0dc, 3.6, [3, 2.6, 1.8]], rim: [o.rim ?? 0xa6f060, 0.5, [-2.2, -0.8, 0.6]] },
      },
    ],
    front: (g, w, h) => fadeUp(g, w, h, '5,7,11', fade),
  };
}

const COVERS: Record<string, Cover> = {
  // Snow White thrusts the apple right into the lens; the whole court is jammed in over her shoulders.
  '01_the_fairest': queen([1920, 1080], [0.6, 0.38, 3.8], [
    [['duckling', 0.06, 0.17, 1.8, 0.2], ['jack', 0.24, 0.13, 2.1, 0.1], ['santa', 0.42, 0.16, 2.0], ['pinocchio', 0.6, 0.09, 2.0], ['wolf', 0.79, 0.2, 1.9, -0.1]],
    [['goldilocks', 0.08, 0.53, 1.6, 0.15], ['pan', 0.24, 0.47, 1.6, 0.1], ['star', 0.39, 0.46, 1.55, 0.1], ['redhood', 0.92, 0.55, 1.6, -0.15]],
  ], ['#6f929c', '#a9c8cb'], '#0a1218', 0.3),

  // Four of them in one knot of limbs and ink.
  '03_spilt_ink': {
    even: true, size: [1920, 1080], camera: CHARGE,
    back: (g, w, h) => {
      fill(g, '#f6f0e4', w, h);
      brush(g, 'stroke3', w * 0.3, h * 0.36, '#12a5d8', { size: 1750, turn: -0.3 });
      brush(g, 'slash1', w * 0.56, h * 0.46, '#e0252f', { size: 2750, turn: 0.06 });
      brush(g, 'stroke1', w * 0.68, h * 0.9, '#ffb81c', { size: 1900, turn: -0.2 });
      brush(g, 'swoosh2', w * 0.7, h * 0.46, '#ec2c86', { size: 1500, turn: 0.15 });
      brush(g, 'stroke2', w * 0.86, h * 0.16, '#171019', { size: 1150, turn: -0.5 });
      brush(g, 'blot2', w * 0.1, h * 0.14, '#171019', { size: 420 }); brush(g, 'blot1', w * 0.93, h * 0.66, '#12a5d8', { size: 520 });
    },
    layers: charge('#f6f0e4', (g, w, h) => {
      brush(g, 'swoosh1', w * 0.47, h * 0.5, '#ffb81c', { size: 1250, turn: -0.35 });
      brush(g, 'stroke2', w * 0.78, h * 0.78, '#12a5d8', { size: 1300, turn: -0.42 });
    }),
    front: (g, w, h) => { brush(g, 'blot3', w * 0.3, h * 0.6, '#ec2c86', { size: 260 }); brush(g, 'blot2', w * 0.975, h * 0.94, '#ffb81c', { size: 420 }); },
  },

  // Looking down on Sleeping Beauty as she floats up through the rose window.
  '06_rose_window': {
    size: [1080, 1920], camera: { at: [0, 2.25, 2.2], to: [0, 1.35, 0], fov: 50, roll: -0.1 },
    back: (g, w, h) => {
      fill(g, down(g, h, [[0, '#1a1050'], [0.6, '#5b2a8c'], [1, '#0c0a1c']]), w, h); const cx = w * 0.5, cy = h * 0.31, cols = ['#2f6fd8', '#b04ac0', '#f2b23a', '#25a39a', '#e0486a'];
      for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.283; g.fillStyle = i % 2 ? 'rgba(255,220,140,.28)' : 'rgba(120,90,220,.25)'; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, 2000, a, a + 0.262); g.closePath(); g.fill(); }
      for (let ring = 4; ring >= 1; ring--) for (let n = ring * 8, R = ring * 122, i = 0; i < n; i++) {
        const a = (i / n) * 6.283 + ring * 0.2, b = a + 6.283 / n, m = (a + b) / 2; g.fillStyle = cols[(i + ring) % 5]!; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
        g.quadraticCurveTo(cx + Math.cos(m) * R * 1.2, cy + Math.sin(m) * R * 1.2, cx + Math.cos(b) * R, cy + Math.sin(b) * R); g.closePath(); g.fill(); g.strokeStyle = '#0c0a1c'; g.lineWidth = 10; g.stroke();
      }
      glow(g, cx, cy, 620, [[0, 'rgba(255,245,200,.95)'], [0.45, 'rgba(255,220,140,.4)'], [1, 'rgba(255,200,120,0)']]);
      bramble(g, [[-60, 1500], [160, 1180], [40, 820], [230, 480], [90, 160], [380, -60]], 64, '#1f6b4a', '#0c0a1c'); bramble(g, [[1140, 1650], [930, 1290], [1050, 900], [850, 560], [1010, 220], [720, -60]], 64, '#1f6b4a', '#0c0a1c');
    },
    layers: [{ people: [['star', { clip: '5S', t: 0.5, put: [0.5, 0.28, 1.55], turn: [0.12, -0.12, 0.06], face: { blink: 1, smile: 1 } }]], style: { finish: 'glass', ink: '#0c0a1c', grain: 60, contrast: 1.15, saturation: 1.5, exposure: 1.2, border: 10, borderColour: '#0c0a1c' } }],
    front: (g, w, h) => {
      bramble(g, [[-80, 1500], [240, 1420], [520, 1560], [800, 1400], [1180, 1500]], 70, '#2a8a5c', '#0c0a1c');
      rose(g, 210, 1410, 92, '#0c0a1c'); rose(g, 800, 1415, 104, '#0c0a1c'); rose(g, 1010, 1480, 70, '#0c0a1c'); fadeUp(g, w, h, '12,10,28', 0.24);
    },
  },

  // Peter Pan coming straight through the lens, fist first.
  '08_second_star': {
    size: [1920, 1080], camera: { at: [0, 0.8, 2.2], to: [0, 1.3, 0], fov: 66, roll: -0.2 },
    back: (g, w, h) => {
      fill(g, down(g, h, [[0, '#ff4f6d'], [0.55, '#ffa63d'], [1, '#ffe27a']]), w, h); rays(g, w * 0.6, h * 0.45, 30, 100, 2200, 0.12, 'rgba(255,250,210,.55)', 8);
      const r = rng(31); for (let i = 0; i < 9; i++) { const x = r() * w, y = h * (0.8 + r() * 0.2); for (let k = 0; k < 6; k++) { g.fillStyle = k % 2 ? '#fff6e0' : '#ffd9c0'; g.beginPath(); g.arc(x + (k - 2.5) * 80, y + (k % 2) * 26, 80 + r() * 60, 0, 7); g.fill(); } }
    },
    layers: [
      { paint: (g, w, h) => clockFace(g, w * 0.66, h * 0.46, 500), style: FLAT },
      { people: [['pan', { clip: 'super~flying-bicycle-kick', t: 0.6, put: [0.6, 0.29, 1.55], turn: [-0.32, 0, 0.12], face: { smile: 1, browsangry: 0.7 }, look: 'lens', big: [['LeftFoot', 1.2], ['RightFoot', 1.2]] }]], style: { finish: 'comic', contrast: 1.3, saturation: 1.45, exposure: 1.05, border: 15, borderColour: '#ffffff' } },
    ],
    front: (g, w, h) => { const r = rng(4); for (let i = 0; i < 22; i++) star(g, r() * w, r() * h, 12 + r() * 44, i % 3 ? '#ffffff' : '#35e0d0', 4, 0.2); },
  },

  // Under the Duckling: wings from edge to edge.
  '09_not_so_ugly': {
    size: [1920, 1080], camera: { at: [0, 0.9, 2.2], to: [0, 1.4, 0], fov: 74, roll: 0.12 },
    back: (g, w, h) => {
      fill(g, down(g, h, [[0, '#05030f'], [0.58, '#2a0c5c'], [0.6, '#05030f'], [1, '#12042c']]), w, h); glow(g, w * 0.5, h * 0.4, 900, [[0, 'rgba(255,60,180,.85)'], [1, 'rgba(80,0,160,0)']]);
      g.fillStyle = '#ff9ad8'; g.beginPath(); g.arc(w * 0.5, h * 0.36, 330, 0, 7); g.fill(); g.fillStyle = '#2a0c5c'; for (let i = 0; i < 7; i++) g.fillRect(0, h * 0.36 + 60 + i * 42, w, 5 + i * 4);
      g.strokeStyle = 'rgba(0,240,255,.85)'; g.shadowColor = '#00f0ff'; g.shadowBlur = 24; g.lineWidth = 4;
      for (let i = 0; i < 12; i++) { const y = h * (0.62 + (i / 12) ** 2 * 0.4); g.beginPath(); for (let x = 0; x <= w; x += 20) g.lineTo(x, y + Math.sin(x * 0.012 + i * 2) * (2 + i * 1.6)); g.stroke(); }
      const r = rng(6); g.lineWidth = 8;
      for (let i = 0; i < 46; i++) { const x = r() < 0.5 ? r() * w * 0.28 : w - r() * w * 0.28, t = h * (0.3 + r() * 0.35); g.strokeStyle = g.shadowColor = i % 2 ? '#ff2aa8' : '#00e0ff'; g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + (r() - 0.5) * 60, h * 0.8, x + (r() - 0.5) * 190, t); g.stroke(); }
    },
    layers: [
      { paint: (g, w, h) => { ink(g, 'glow', 2, w * 0.5, h * 0.4, '#ff5fc0', { size: 2100, add: true }); ink(g, 'streaks', 1, w * 0.5, h * 0.4, '#8ffcff', { size: 2300, add: true }); }, style: FLAT },
      { people: [['duckling', { clip: 'airborne~flying-idle', t: 0.3, put: [0.5, 0.34, 1.1], turn: [0, -0.25, 0.1], scale: 1.1, look: 'lens' }]], style: { finish: 'neon', ink: '#0a0326', mid: '#e0218a', light: '#8ffcff', contrast: 1.3, exposure: 1.05, border: 6, borderColour: '#8ffcff' }, lights: { key: [0xffffff, 3, [-2, 3, 2]], rim: [0xffffff, 3, [2, 1, -1]] } },
    ],
  },

  // An ant's view: Jack braced under the giant's sole.
  '10_fee_fi_fo': {
    size: [1080, 1920], camera: { at: [0, 0.35, 2.2], to: [0, 1.6, 0], fov: 62, roll: -0.14 },
    back: (g, w, h) => { fill(g, '#f6efd9', w, h); g.fillStyle = '#ffc23d'; g.beginPath(); g.arc(w * 0.56, h * 0.42, 560, 0, 7); g.fill(); rays(g, w * 0.56, h * 0.42, 34, 620, 2600, 0.07, '#8fd0c4', 3); },
    layers: [
      { extra: (scene) => hang(scene, 'props/beanstalk.glb', 7.5, [-1.0, 2.4, -2.0], [-0.1, 0.4, 0.2]), style: { finish: 'riso', ink: '#1d3a6e', mid: '#2f9a78', light: '#f6efd9', grain: 11, contrast: 1.3, border: 8, borderColour: '#f6efd9' } },
      { extra: (scene) => hang(scene, 'props/giant_foot.glb', 2.2, [0.75, 3.35, -0.5], [0.35, -0.5, 0.15]), style: { finish: 'riso', ink: '#1d3a6e', mid: '#ff5a4a', light: '#f6efd9', grain: 10, contrast: 1.3, border: 9, borderColour: '#f6efd9' } },
      { people: [['jack', { clip: 'jL~flying-knee-punch-combo', t: 0.3, put: [0.45, 0.47, 1.85], turn: [0.15, 0.1, 0.16], big: [['LeftHand', 1.25], ['RightHand', 1.25]] }]], style: { finish: 'riso', ink: '#1d3a6e', mid: '#ff5a4a', light: '#f6efd9', grain: 7, contrast: 1.3, exposure: 1.25, border: 11, borderColour: '#f6efd9' } },
    ],
  },

  // ---- three graphic posters: one figure, one flat colour, half the sheet left empty ----
  // Snow White's iron hand reaches for the lens.
  '11_cold_iron': {
    size: [1920, 1080], camera: { at: [0, 1.15, 1.8], to: [0, 1.35, 0], fov: 70, roll: 0.3 },
    back: (g, w, h) => fill(g, '#a6e22e', w, h),
    layers: [{
      people: [['snowwhite', {
        clip: 'win~catwalk-idle-twist-r', t: 0.4, put: [0.72, 0.27, 1.12], turn: [-0.1, 0, 0.12], face: { smirk: 1, browsangry: 1 }, look: 'lens',
        aims: [['RightArm', 'RightForeArm', [-0.7, -0.8, 0.3]], ['RightForeArm', 'RightHand', [-0.5, -0.12, 0.85]], ['RightHand', 'RightHandMiddle1', [-0.3, 0.6, 0.7]]],
        palms: { Right: [0.1, -0.3, 1] }, grip: { Right: 0.28 }, big: [['RightHand', 1.2]],
      }]],
      style: { finish: 'poster', ink: '#0d1210', mid: '#e0283c', light: '#fbffe9', grain: 7, contrast: 1.35, exposure: 1.0 },
      lights: { sky: [0xffffff, 0x222222, 0.8], key: [0xffffff, 2.8, [-2.5, 2, 1.6]], rim: [0xffffff, 6, [2.5, 1.5, -1.5]] },
    }],
  },
  // Jack's flying kick, sole first.
  '12_barefoot': {
    size: [1920, 1080], camera: { at: [0, 1.15, 2.2], to: [0, 1.25, 0], fov: 70, roll: -0.12 },
    back: (g, w, h) => fill(g, '#1747ff', w, h),
    layers: [{
      people: [['jack', { clip: 'jL~flying-kick', t: 0.4, put: [0.2, 0.36, 1.9], turn: [0.72, 0, 0.08] }]],
      style: { finish: 'poster', ink: '#0a0c1c', mid: '#ff7a3c', light: '#fff4e2', grain: 7, contrast: 1.35, exposure: 1.1 },
      lights: { sky: [0xffffff, 0x222222, 0.8], key: [0xffffff, 2.8, [2.5, 2, 1.8]], rim: [0xffffff, 6, [-2.5, 1.5, -1.5]] },
    }],
  },
  // Goldilocks brings the spoon round into our teeth.
  '13_too_hot': {
    size: [1920, 1080], camera: { at: [0, 1.35, 2.1], to: [0, 1.25, 0], fov: 70, roll: 0.06 },
    back: (g, w, h) => fill(g, '#00b3a4', w, h),
    layers: [{
      people: [['goldilocks', { clip: '236S', t: 0.5, put: [0.2, 0.36, 1.55], turn: [0.0, 0, 0.12], face: { angry: 1, open: 1 }, look: 'lens' }]],
      style: { finish: 'poster', ink: '#10151a', mid: '#ffc81e', light: '#fffaf0', grain: 7, contrast: 1.3, exposure: 1.05 },
      lights: { sky: [0xffffff, 0x222222, 0.8], key: [0xffffff, 2.8, [-0.6, 2.2, 3]], rim: [0xffffff, 6, [2.5, 1.5, -1.5]] },
    }],
  },

  // ---- faces kept from us: one figure, one colour, nothing else ----
  // From the floor: Snow White's hand comes down between us and her face.
  '17_bow': {
    size: [1920, 1080], camera: { at: [0, 0.45, 1.8], to: [0, 1.35, 0], fov: 70, roll: 0.16 },
    back: (g, w, h) => fill(g, '#d3122a', w, h),
    layers: [{
      people: [['snowwhite', {
        clip: 'win~catwalk-idle-twist-r', t: 0.4, put: [0.69, 0.33, 1.4], turn: [0.05, 0.05, 0.05], face: { smirk: 1, browsangry: 1 }, look: 'lens',
        aims: [['RightArm', 'RightForeArm', [-0.7, -0.65, 0.3]], ['RightForeArm', 'RightHand', [-0.1, 0.3, 0.9]], ['RightHand', 'RightHandMiddle1', [0.25, 0.85, 0.4]]],
        palms: { Right: [0, -0.5, 1] }, grip: { Right: 0.2 },
      }]],
      style: { finish: 'poster', ink: '#12060a', mid: '#d3122a', light: '#fff4ee', grain: 7, contrast: 1.35, exposure: 0.95 },
      lights: { sky: [0xffffff, 0x222222, 0.7], key: [0xffffff, 2.8, [-2.5, 1.5, 1.4]], rim: [0xffffff, 6, [2.5, 1.5, -1.5]] },
    }],
  },
  // Red with a hand over her face; her black clothes are the page.
  '18_red_handed': {
    size: [1920, 1080], camera: { at: [0, 1.2, 2.2], to: [0, 1.4, 0], fov: 46, roll: -0.12 },
    back: (g, w, h) => fill(g, '#0c0a0e', w, h),
    layers: [{
      people: [['redhood', { clip: 'taunt~insult', t: 0.5, put: [0.7, 0.32, 1.05], turn: [-0.15, 0, 0], face: { angry: 1, browsangry: 1 }, look: 'lens' }]],
      style: { finish: 'poster', ink: '#0c0a0e', mid: '#ff2436', light: '#fff0e4', grain: 7, contrast: 1.35, exposure: 1.1 },
      lights: { sky: [0xffffff, 0x222222, 0.6], key: [0xffffff, 3, [-2.5, 2, 1.6]], rim: [0xffffff, 3, [2.5, 1.5, -1.5]] },
    }],
  },
  // Goldilocks behind her own spoon; her hair is the page.
  '19_one_more_spoonful': {
    size: [1920, 1080], camera: { at: [0, 0.7, 2.1], to: [0, 1.15, 0], fov: 68, roll: 0.1 },
    back: (g, w, h) => fill(g, '#ffc81e', w, h),
    layers: [{
      people: [['goldilocks', { clip: '236S', t: 0.5, put: [0.24, 0.42, 1.6], turn: [-0.6, 0, 0], face: { smile: 1 } }]],
      style: { finish: 'poster', ink: '#1a1008', mid: '#ffc81e', light: '#fffaf0', grain: 7, contrast: 1.3, exposure: 1.0 },
      lights: { sky: [0xffffff, 0x222222, 0.7], key: [0xffffff, 2.8, [2.5, 2, 1.8]], rim: [0xffffff, 6, [-2.5, 1.5, -1.5]] },
    }],
  },

  // 03 with nothing behind them but the page.
  '20_blank_page': { even: true, size: [1920, 1080], camera: CHARGE, back: (g, w, h) => fill(g, '#f6f0e4', w, h), layers: charge('#f6f0e4') },
  // 03 over one hard red slash.
  '21_red_slash': {
    streak: { night: ['duotone', 'neon', 'glass'], inks: {
      duotone: ['#0d0406', '#b3161f', '#ffe0cf'], halftone: ['#14070a', '#e01f27', '#fff8f0'], wash: ['#1a1220', '#e01f27', '#f7f5f1'], lino: ['#1a1113', '#e01f27', '#f7f1e2'],
      riso: ['#1d2a5e', '#ff3b36', '#f7f1e2'], neon: ['#160206', '#ff2a2a', '#ffe27a'], poster: ['#0d0b0c', '#e01f27', '#fffaf2'],
    } },
    even: true, size: [1920, 1080], camera: CHARGE,
    back: (g, w, h) => { fill(g, '#f7f5f1', w, h); brush(g, 'slash1', w * 0.54, h * 0.5, '#e01f27', { size: 2500 }); brush(g, 'stroke2', w * 0.8, h * 0.78, '#2a0d10', { size: 1300, turn: -0.56 }); },
    layers: charge('#f7f5f1'),
    front: (g, w, h) => brush(g, 'blot1', w * 0.95, h * 0.9, '#e01f27', { size: 420 }),
  },
  // 03 with black strokes tearing out of the left and across the page.
  '22_black_burst': {
    even: true, size: [1920, 1080], camera: CHARGE,
    back: (g, w, h) => { fill(g, '#f7f5f1', w, h); brush(g, 'burst1', w * 0.56, h * 0.5, '#141014', { size: 2350 }); },
    layers: charge('#f7f5f1'),
  },
  // 01 again, tall, with the faces stacked to the top of the page.
  '23_the_fairest_tall': queen([1080, 1920], [0.62, 0.43, 5.0], [
    [['jack', 0.13, 0.08, 1.5, 0.1], ['santa', 0.45, 0.07, 1.5], ['wolf', 0.74, 0.12, 1.4, -0.1]],
    [['duckling', 0.15, 0.25, 1.2, 0.2], ['pinocchio', 0.47, 0.22, 1.25], ['redhood', 0.89, 0.285, 1.2, -0.15]],
    [['star', 0.1, 0.43, 0.95, 0.15], ['pan', 0.31, 0.385, 0.95, 0.1], ['goldilocks', 0.93, 0.41, 0.95, -0.2]],
  ], ['#6f929c', '#a9c8cb'], '#0a1218', 0.28),
  // 01 again, closer, the crowd gone blood red so the apple burns green.
  '24_the_fairest_close': queen([1920, 1080], [0.66, 0.35, 2.9], [
    [['wolf', 0.13, 0.2, 2.1, 0.25], ['santa', 0.37, 0.15, 2.1, 0.1], ['pinocchio', 0.54, 0.1, 2.1], ['jack', 0.82, 0.1, 2.1, -0.1], ['duckling', 0.96, 0.22, 1.7, -0.2]],
    [['pan', 0.05, 0.56, 1.6, 0.2], ['redhood', 0.24, 0.55, 1.75, 0.1], ['goldilocks', 0.4, 0.47, 1.65, 0.1], ['star', 0.95, 0.56, 1.6, -0.2]],
  ], ['#a83a3e', '#e0756a'], '#14060a', 0.25),
  // 01 turned round: she stands on the left, and the crowd piles up to the right under a cold violet light.
  '25_the_fairest_dusk': queen([1920, 1080], [0.35, 0.36, 3.3], [
    [['pinocchio', 0.07, 0.14, 2.0, 0.15], ['jack', 0.26, 0.08, 2.0], ['santa', 0.52, 0.14, 2.1, -0.05], ['wolf', 0.75, 0.19, 2.1, -0.1], ['duckling', 0.96, 0.16, 1.6, -0.2]],
    [['star', 0.06, 0.52, 1.6, 0.15], ['pan', 0.58, 0.52, 1.6, -0.1], ['goldilocks', 0.72, 0.56, 1.5, -0.1], ['redhood', 0.89, 0.52, 1.7, -0.15]],
  ], ['#7a68a8', '#c3b2e6'], '#0d0818', 0.28, { rim: 0xc58aff }),
  // From the floor: she looks down at us past the apple, with the others leaning in behind her.
  '26_the_fairest_below': queen([1920, 1080], [0.6, 0.27, 3.6], [
    [['santa', 0.1, 0.2, 1.9, 0.15], ['jack', 0.29, 0.14, 1.9, 0.1], ['pinocchio', 0.45, 0.13, 1.8], ['wolf', 0.83, 0.17, 1.9, -0.2]],
    [['goldilocks', 0.07, 0.5, 1.5, 0.15], ['duckling', 0.22, 0.45, 1.3, 0.15], ['pan', 0.37, 0.42, 1.5, 0.1], ['star', 0.75, 0.45, 1.4, -0.1], ['redhood', 0.92, 0.47, 1.6, -0.15]],
  ], ['#4f8a5a', '#b4d8a4'], '#06120a', 0.26, { camera: { at: [0, 0.35, 4.2], to: [0, 1.5, 0], fov: 34, roll: -0.05 }, pose: { gaze: undefined, look: 'lens', twist: [['Head', [0.1, 0, -0.08]]] }, near: 6.2 }),
  // Dead centre, the apple lifted to her lips, the rest in two wings behind her.
  '27_the_fairest_bite': queen([1920, 1080], [0.5, 0.33, 3.1], [
    [['duckling', 0.06, 0.15, 1.7, 0.2], ['santa', 0.24, 0.14, 2.1, 0.1], ['jack', 0.41, 0.07, 1.9], ['pinocchio', 0.61, 0.07, 1.9], ['wolf', 0.77, 0.19, 2.0, -0.1]],
    [['pan', 0.05, 0.54, 1.6, 0.2], ['goldilocks', 0.19, 0.5, 1.6, 0.1], ['star', 0.7, 0.3, 1.5, -0.15], ['redhood', 0.9, 0.54, 1.7, -0.1]],
  ], ['#9a7440', '#e8c88c'], '#140c04', 0.3, { pose: { gaze: undefined, look: 'lens', twist: [['Head', [0.3, 0, -0.1]]], aims: [['LeftArm', 'LeftForeArm', [0.35, -0.95, 0]], ['LeftForeArm', 'LeftHand', [0.05, -0.95, 0.2]], ['RightArm', 'RightForeArm', [-0.5, -0.75, 0.45]], ['RightForeArm', 'RightHand', [0.45, 0.8, 0.5]], ['RightHand', 'RightHandMiddle1', [0.5, 0.2, 0.8]]] } }),
  // The comic panel: flat colour and pen hatching, a muted teal crowd, and her warm in pale grey fur.
  '28_the_fairest_panel': queen([1920, 1080], [0.61, 0.37, 3.6], [
    [['pinocchio', 0.06, 0.15, 1.9, 0.2], ['santa', 0.23, 0.14, 2.0, 0.1], ['jack', 0.42, 0.09, 2.0], ['duckling', 0.59, 0.1, 1.6], ['wolf', 0.8, 0.19, 2.0, -0.1]],
    [['pan', 0.07, 0.5, 1.6, 0.15], ['goldilocks', 0.22, 0.5, 1.6, 0.1], ['star', 0.385, 0.46, 1.55, 0.1], ['redhood', 0.92, 0.55, 1.65, -0.15]],
  ], ['#5f8d90', '#9cc6c0'], '#0c1a1e', 0.24, {
    crowd: { finish: 'panel', grain: 9, saturation: 0.4, contrast: 1.05, exposure: 1.15, ink: '#060b0e' }, hero: { finish: 'panel', grain: 9, saturation: 1.15, contrast: 1.08, exposure: 0.95, ink: '#0a0708' }, fur: ['#d6dce2', '#a9b4c0', '#6c7886'], rim: 0xffc890, key: 0xfff3e6,
  }),
};

// ---- the book's opening, verse by verse: printed in stained glass for the pages (tools/pipeline/portraits.py story) ----
const LEAD = '#0c0a1c', PAGE: Cam = { at: [0, 1.15, 6], to: [0, 1.15, 0], fov: 30 }, NIGHT: Partial<Pose> = { tint: 0x000000 };
/** A pointed window. */
function lancet(g: G, x: number, y: number, w: number, h: number, paint: () => void) {
  const trace = () => { g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + w * 0.9); g.quadraticCurveTo(x, y + w * 0.3, x + w / 2, y); g.quadraticCurveTo(x + w, y + w * 0.3, x + w, y + w * 0.9); g.lineTo(x + w, y + h); g.closePath(); };
  g.save(); trace(); g.clip(); paint(); g.restore(); trace(); g.strokeStyle = LEAD; g.lineWidth = 16; g.stroke();
}
let crownArt: HTMLCanvasElement | undefined;
/** The crown, modelled in 3D and photographed once on nothing; also saved on its own (tools/pipeline/portraits.py crown). */
function crownPicture() {
  if (crownArt) return crownArt;
  const scene = new THREE.Scene(), it = buildProp('crown'), camera = new THREE.PerspectiveCamera(22, 1, 0.1, 20);
  it.rotation.y = 0.12;
  scene.add(it, new THREE.HemisphereLight(0xfff6ea, 0x7a4a3a, 1.7));
  const key = new THREE.DirectionalLight(0xfff1dc, 2.6); key.position.set(-1.4, 2.4, 3); scene.add(key);
  const rim = new THREE.DirectionalLight(0xbfd6ff, 1.2); rim.position.set(2.4, 1, -1); scene.add(rim);
  camera.position.set(0, 1.0, 3.95); camera.lookAt(0, 0.25, 0);
  const was = renderer.getSize(new THREE.Vector2()), alpha = renderer.getClearAlpha();
  renderer.setRenderTarget(null); renderer.setSize(900, 900, false); renderer.setClearAlpha(0); renderer.clear(); renderer.render(scene, camera);
  crownArt = Object.assign(document.createElement('canvas'), { width: 900, height: 900 });
  crownArt.getContext('2d')!.drawImage(renderer.domElement, 0, 0);
  renderer.setClearAlpha(alpha); renderer.setSize(was.x, was.y, false);
  return crownArt;
}
function crown(g: G, x: number, y: number, z: number, turn = 0) {
  g.save(); g.translate(x, y); g.rotate(turn); g.drawImage(crownPicture(), -z * 2, -z * 2, z * 4, z * 4); g.restore();
}
/** The Queen's great hall: windows down both sides, a carpet, and the throne at the end of it. */
function hall(g: G, w: number, h: number, dark: boolean) {
  fill(g, down(g, h, dark ? [[0, '#2a1650'], [1, '#150b30']] : [[0, '#e8a23a'], [0.7, '#c2612c'], [1, '#7a2c3a']]), w, h);
  const cols = dark ? ['#4a3aa0', '#7a2f8a', '#2c5aa8'] : ['#ffe27a', '#4fb6e8', '#ff8f6a'];
  [0.03, 0.22, 0.64, 0.83].forEach((x, i) => lancet(g, w * x, h * 0.08, w * 0.14, h * 0.5, () => { fill(g, cols[i % 3]!, w, h); rays(g, w * (x + 0.07), h * 0.2, 10, 0, 600, 0.3, cols[(i + 1) % 3]!, i + 3); }));
  poly(g, [[0, h * 0.72], [w, h * 0.72], [w, h], [0, h]], dark ? '#3c3470' : '#f0cf8a');
  poly(g, [[w * 0.42, h * 0.7], [w * 0.58, h * 0.7], [w * 0.86, h], [w * 0.14, h]], dark ? '#8a1230' : '#c8202f');
  poly(g, [[w * 0.4, h * 0.72], [w * 0.4, h * 0.3], [w * 0.5, h * 0.16], [w * 0.6, h * 0.3], [w * 0.6, h * 0.72]], dark ? '#b07a1e' : '#ffcf3c');
  poly(g, [[w * 0.43, h * 0.66], [w * 0.43, h * 0.34], [w * 0.5, h * 0.24], [w * 0.57, h * 0.34], [w * 0.57, h * 0.66]], '#a8162c');
}
const glassed = (people: [Who, Pose][], extra?: Layer['extra']): Layer => ({ people, extra, style: { finish: 'glass' } });
const STORY: Record<string, Cover> = {
  // "The best of the land came, hand in hand, to the Queen's great hall, as she had planned."
  // Black shapes against the lit windows, one behind another, all facing the same way.
  '31_story_hall': { even: true, size: [1080, 1080], camera: { at: [0, 1.45, 10], to: [0, 1.45, 0], fov: 30 }, back: (g, w, h) => hall(g, w, h, false), layers: [
    glassed(([['santa', 'idle~boxing', 0.3], ['goldilocks', 'idle', 0.2], ['jack', 'idle~idle', 0.3], ['snowwhite', 'idle', 0.2], ['pinocchio', 'idle~idle', 0.3], ['redhood', 'idle~idle-2', 0.2]] as [Who, string, number][]).map(([who, clip, t], i): [Who, Pose] =>
      [who, { clip, t, at: [-1.95 + i * 0.78, 0, 0], turn: [Math.PI / 2, 0, 0], ...NIGHT }])),
  ] },
  // "But treason! The Queen lay dead on the floor. Who'll wear the crown and rule once more?"
  '32_story_treason': { even: true, size: [1080, 1080], camera: { at: [0, 1.5, 5.2], to: [0, 0.85, 0], fov: 32 }, back: (g, w, h) => {
    hall(g, w, h, true); poly(g, [[w * 0.36, 0], [w * 0.64, 0], [w * 1.05, h], [w * -0.05, h]], 'rgba(255,232,150,.42)'); g.save(); g.translate(w * 0.46, h * 0.87); g.scale(1, 0.26); splat(g, 0, 0, w * 0.34, '#d0142c', 8, 12); g.restore();
  }, layers: [glassed([['star', { clip: 'down', t: 0.9, at: [0.75, 0, 0.6], turn: [-1.57, 0, 0], ...NIGHT }]])], front: (g, w, h) => crown(g, w * 0.83, h * 0.84, 92, 0.42) },
  // "Some wanted it jolly, some wanted it cold, some wanted it young, and some wanted it old."
  '33_story_wishes': { even: true, size: [1080, 1080], camera: PAGE, back: (g, w, h) => {
    fill(g, '#2a1c48', w, h); const tint: [string, string][] = [['#ffc21f', '#fff0a0'], ['#2f7fd8', '#bfeaff'], ['#2f9a44', '#c8f070'], ['#c8202f', '#ffb070']];
    tint.forEach(([a, b], i) => lancet(g, w * (0.02 + i * 0.245), h * 0.05, w * 0.225, h * 0.9, () => { fill(g, a, w, h); rays(g, w * (0.132 + i * 0.245), h * 0.4, 14, 40, 900, 0.22, b, i + 5); const r = rng(i + 2); for (let k = 0; k < 7; k++) star(g, w * (0.03 + i * 0.245 + r() * 0.2), h * (0.14 + r() * 0.7), 14 + r() * 22, '#ffffff', [8, 6, 5, 4][i], 0.35); }));
  }, layers: [glassed([
    ['goldilocks', { clip: 'taunt~pointing-gesture', t: 0.3, put: [0.135, 0.42, 6.6], turn: [0.35, 0, 0], ...NIGHT }], ['snowwhite', { clip: 'idle', t: 0.3, put: [0.38, 0.4, 6.4], turn: [0.6, 0, 0], ...NIGHT }],
    ['pan', { clip: 'taunt~being-cocky', t: 0.5, put: [0.625, 0.44, 6.6], turn: [-0.3, 0, 0], ...NIGHT }], ['santa', { clip: 'idle~boxing', t: 0.3, put: [0.87, 0.38, 6.6], turn: [-0.4, 0, 0], ...NIGHT }]])] },
  // "Nobody would share it, nobody would yield, so they tore out of their tales and took to the field."
  '34_story_torn': { even: true, size: [1080, 1080], camera: { at: [0, 2.3, 6.4], to: [0, 1.25, 0], fov: 34 }, back: (g, w, h) => { fill(g, down(g, h, [[0, '#35207a'], [0.6, '#b0406a'], [1, '#ffb24a']]), w, h); rays(g, w / 2, h * 0.74, 26, 60, 1500, 0.16, 'rgba(255,226,130,.85)', 4); pages(g, w, h, 12, 40, 80, 6); },
    layers: [
      { extra: (scene) => { const b = openBook(0.62); b.position.set(0, 0.1, 0); scene.add(b); }, style: { finish: 'glass' } },
      glassed([['redhood', { clip: 'jL~mixamo', t: 0.45, put: [0.27, 0.2, 6], turn: [-0.9, 0, 0.2], face: { angry: 1, open: 1 } }], ['pinocchio', { clip: 'jL~flying-kick', t: 0.4, put: [0.74, 0.2, 6], turn: [1.0, 0, -0.1] }]]),
      glassed([['jack', { clip: 'jL~flying-kick', t: 0.4, put: [0.2, 0.47, 5.2], turn: [-1.1, 0, 0] }], ['duckling', { clip: 'jL~flying-kick', t: 0.4, put: [0.8, 0.47, 5.2], turn: [1.1, 0, 0] }], ['star', { clip: 'jL', t: 0.4, put: [0.5, 0.33, 4.9], turn: [0.3, 0, 0] }]]),
    ] },
  // "One fight each, till one stands tall. The brawl of a lifetime. Last one wins it all."
  '35_story_last': { even: true, size: [1080, 1080], camera: PAGE, back: (g, w, h) => { fill(g, down(g, h, [[0, '#7a1218'], [0.7, '#e0502c'], [1, '#ffc24a']]), w, h); rays(g, w / 2, h * 0.24, 22, 90, 1500, 0.15, '#ffd35a', 9); poly(g, [[0, h * 0.84], [w, h * 0.84], [w, h], [0, h]], '#3a1430'); },
    front: (g, w, h) => crown(g, w / 2, h * 0.2, 92),
    layers: [glassed([['goldilocks', { clip: 'idle~fighting-idle', t: 0.4, put: [0.25, 0.42, 5.4], turn: [1.25, 0, 0], ...NIGHT }], ['redhood', { clip: 'idle~bouncing-fight-idle', t: 0.3, put: [0.75, 0.42, 5.4], turn: [-1.25, 0, 0], ...NIGHT }]])] },
  // the facing page: the brawl itself, under the crown
  '36_story_brawl': { even: true, size: [1080, 1560], camera: { at: [0, 1.2, 6], to: [0, 1.2, 0], fov: 40 }, back: (g, w, h) => { fill(g, down(g, h, [[0, '#1c2f86'], [0.55, '#8a3aa0'], [1, '#ff9a4a']]), w, h); rays(g, w / 2, h * 0.2, 28, 120, 2000, 0.14, 'rgba(255,220,110,.9)', 12); },
    front: (g, w, h) => crown(g, w / 2, h * 0.105, 92),
    layers: [
      glassed([['santa', { clip: '5H', t: 0.35, put: [0.23, 0.31, 6], turn: [1.0, 0, 0], scale: 1.15 }], ['jack', { clip: '5L~lead-jab', t: 0.35, put: [0.79, 0.3, 6], turn: [-1.0, 0, 0], scale: 1.15 }]]),
      glassed([['pan', { clip: 'jH~inside-crescent-kick', t: 0.42, put: [0.5, 0.26, 5.2], turn: [0.4, 0, 0], face: { smile: 1 } }], ['snowwhite', { clip: '5L', t: 0.35, put: [0.2, 0.52, 5], turn: [1.1, 0, 0], face: { angry: 1, browsangry: 1 } }], ['redhood', { clip: '5H', t: 0.25, put: [0.82, 0.54, 5], turn: [-1.0, 0, 0], face: { angry: 1, open: 1 } }]]),
      glassed([['goldilocks', { clip: 'jL', t: 0.4, put: [0.48, 0.58, 4.3], turn: [0.7, 0, 0.1], face: { angry: 1, open: 1 } }]]),
    ] },
};
Object.assign(COVERS, STORY);

// ---- looks: the same staging printed another way. Each has a few palettes, dealt out so no two neighbours share one ----
function blend(a: string, b: string, t: number) { return '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join(''); }
type Ink3 = [ink: string, mid: string, light: string];
interface Look {
  palettes: Ink3[];
  /** The backdrop's and the foreground paint's finish; left out, they keep their own colours. */
  back?: (p: Ink3) => Style;
  /** A layer's finish, from the furthest (0) to the hero (1). */
  layer: (p: Ink3, depth: number) => Style;
  title: (p: Ink3) => Pick<Title, 'fill' | 'edge' | 'outer' | 'drop' | 'onceFill' | 'onceEdge' | 'inner' | 'glow'>;
}
const LOOKS: Record<string, Look> = {
  comic: {
    palettes: [['#140a14', '#ffd23a', '#ffffff']],
    layer: (p, d) => ({ finish: 'comic', contrast: 1.2, saturation: 0.95 + 0.4 * d, exposure: 0.82 + 0.16 * d, tint: blend('#b4bede', '#ffffff', d), soft: 1.2 * (1 - d), border: 4 + 6 * d, borderColour: d === 1 ? p[2] : p[0] }),
    title: (p) => ({ fill: ['#fff2a0', '#ff9a1f'], edge: p[0], outer: p[2], drop: [10, 12, p[0]], onceFill: p[2], onceEdge: p[0] }),
  },
  duotone: {
    palettes: [['#04070c', '#274a66', '#b9d9e6'], ['#0d0410', '#6a2450', '#ffc2b0'], ['#040b08', '#1f5a48', '#cfeec2'], ['#0b0705', '#7a4420', '#ffe0a0']],
    back: (p) => ({ finish: 'duotone', ink: p[0], mid: blend(p[0], p[1], 0.6), light: blend(p[1], p[2], 0.2) }),
    layer: (p, d) => ({ finish: 'duotone', ink: p[0], mid: blend(p[0], p[1], 0.65 + 0.35 * d), light: blend(p[1], p[2], 0.35 + 0.65 * d), contrast: 1.3, soft: 1.5 * (1 - d), border: d === 1 ? 5 : 0, borderColour: p[0] }),
    title: (p) => ({ fill: ['#ffffff', p[2]], edge: p[0], outer: p[1], onceFill: p[2], onceEdge: p[0] }),
  },
  halftone: {
    palettes: [['#150b0e', '#ff7a00', '#fff8ea'], ['#0b1020', '#ffc400', '#ffffff'], ['#14070c', '#ff3d5a', '#fff3e8'], ['#08131a', '#14b8ae', '#fffbe8']],
    back: (p) => ({ finish: 'duotone', ink: blend(p[1], p[0], 0.3), mid: p[1], light: blend(p[1], p[2], 0.35) }),
    layer: (p, d) => ({ finish: 'halftone', ink: p[0], light: d === 1 ? p[2] : blend(p[1], d < 0.4 ? p[0] : p[2], d < 0.4 ? 0.3 : 0.45), contrast: 1.4, exposure: 1.25, grain: 11 - 4 * d, border: d === 1 ? 10 : 4, borderColour: d === 1 ? p[2] : p[0] }),
    title: (p) => ({ fill: [p[2], p[2]], edge: p[0], drop: [12, 12, p[0]], onceFill: p[2], onceEdge: p[0] }),
  },
  wash: {
    palettes: [['#1a1220', '#c9605a', '#f4ecdc'], ['#101a2a', '#4d7fa6', '#f1eee4'], ['#1c1a12', '#c98a3a', '#f6efdb'], ['#13201a', '#5d9272', '#eff0e0']],
    back: (p) => ({ finish: 'wash', ink: blend(p[1], p[2], 0.5), tint: '#ffffff', exposure: 1.35, saturation: 0.75, contrast: 0.6 }),
    layer: (p, d) => ({ finish: 'wash', ink: p[0], exposure: 1.05 + 0.15 * d, saturation: 1.1 + 0.3 * d, soft: 0.8 * (1 - d), border: 9, borderColour: p[2] }),
    title: (p) => ({ fill: [p[2], blend(p[1], p[2], 0.4)], edge: p[0], outer: p[2], onceFill: p[1], onceEdge: p[2] }),
  },
  lino: {
    palettes: [['#1a1113', '#c8281e', '#f2e7cf'], ['#10182a', '#d9822b', '#f4ead0'], ['#122018', '#b8321f', '#eef0d8'], ['#1b1022', '#c23a6a', '#f6e8dc']],
    back: (p) => ({ finish: 'duotone', ink: blend(p[1], p[0], 0.55), mid: p[1], light: p[2], contrast: 1.3 }),
    layer: (p, d) => ({ finish: 'lino', ink: p[0], mid: p[1], light: p[2], grain: 9, contrast: 1.35, exposure: 1.25, border: 9, borderColour: d === 1 ? p[2] : p[0] }),
    title: (p) => ({ fill: [p[2], p[2]], edge: p[0], outer: p[1], onceFill: p[2], onceEdge: p[0], inner: 'cuts' }),
  },
  glass: {
    palettes: [['#0c0a1c', '#d99a2b', '#fff0c0']],
    back: (p) => ({ finish: 'glass', ink: p[0], grain: 130, saturation: 1.6, contrast: 1.1 }),
    layer: (p, d) => ({ finish: 'glass', ink: p[0], grain: 46 + 14 * d, contrast: 1.15, saturation: 1.5, exposure: 1.0 + 0.2 * d, border: 10, borderColour: p[0] }),
    title: (p) => ({ fill: ['#ffd76a', '#d9662b'], edge: p[0], outer: p[0], onceFill: p[2], onceEdge: p[0], inner: 'panes' }),
  },
  paint: {
    palettes: [['#1a0f24', '#e8913c', '#fff3d0']],
    back: () => ({ finish: 'paint', saturation: 1.05, contrast: 1.05 }),
    layer: (p, d) => ({ finish: 'paint', exposure: 0.82 + 0.13 * d, contrast: 1.17, saturation: 0.85 + 0.35 * d, tint: blend('#b7aee0', '#fff6ea', d), soft: 1.2 * (1 - d), border: 2 + 4 * d, borderColour: p[0] }),
    title: (p) => ({ fill: [p[2], p[1]], edge: p[0], outer: p[2], drop: [0, 12, p[0]], onceFill: p[2], onceEdge: p[0] }),
  },
  manga: {
    palettes: [['#0a0a0a', '#8a8a8a', '#ffffff']],
    back: (p) => ({ finish: 'manga', ink: p[0], light: p[2], grain: 8, contrast: 1.1, exposure: 1.25 }),
    layer: (p, d) => ({ finish: 'manga', ink: d === 1 ? p[0] : blend(p[0], p[1], 0.35 * (1 - d)), light: p[2], grain: 7, contrast: 1.35, exposure: 1.2, border: 10, borderColour: p[2] }),
    title: (p) => ({ fill: [p[2], p[2]], edge: p[0], outer: p[2], drop: [10, 12, p[0]], onceFill: p[0], onceEdge: p[2], inner: 'dots' }),
  },
  riso: {
    palettes: [['#1d3a6e', '#ff5a4a', '#f6efd9'], ['#2c2a6b', '#ff77a8', '#f8f0dc'], ['#0f4a4a', '#ff8a2a', '#f5efd6'], ['#4a1f5c', '#f2b01e', '#f7f0de']],
    back: (p) => ({ finish: 'riso', ink: blend(p[0], p[2], 0.45), mid: blend(p[1], p[2], 0.35), light: p[2], grain: 14, exposure: 1.25 }),
    layer: (p, d) => ({ finish: 'riso', ink: p[0], mid: p[1], light: p[2], grain: 10 - 3 * d, contrast: 1.3, exposure: 1.25, border: 10, borderColour: p[2] }),
    title: (p) => ({ fill: [p[2], p[1]], edge: p[0], outer: p[2], drop: [12, 12, p[0]], onceFill: p[0], onceEdge: p[2] }),
  },
  neon: {
    palettes: [['#0a0326', '#e0218a', '#8ffcff'], ['#02101c', '#1466ff', '#8affc8'], ['#12021c', '#8a2cff', '#ffd25a'], ['#160206', '#ff3a20', '#ffe27a']],
    back: (p) => ({ finish: 'duotone', ink: blend(p[0], '#000000', 0.5), mid: blend(p[0], p[1], 0.28), light: blend(p[0], p[1], 0.75) }),
    layer: (p, d) => ({ finish: 'neon', ink: p[0], mid: blend(p[0], p[1], 0.55 + 0.45 * d), light: blend(p[1], p[2], 0.3 + 0.7 * d), contrast: 1.3, exposure: 1.05, border: 5, borderColour: d === 1 ? p[2] : p[1] }),
    title: (p) => ({ fill: ['#ffffff', p[2]], edge: p[0], onceFill: blend(p[1], '#ffffff', 0.35), onceEdge: p[0], glow: p[1] }),
  },
  poster: {
    palettes: [['#0d1210', '#e0283c', '#fbffe9'], ['#10151a', '#ffc81e', '#fffaf0'], ['#0a0c1c', '#ff7a3c', '#fff4e2'], ['#120a18', '#3a7cff', '#fdf6ff']],
    back: (p) => ({ finish: 'duotone', ...({ '#e0283c': { ink: '#8fc823', mid: '#a6e22e', light: '#b9ee4e' }, '#ffc81e': { ink: '#009a8d', mid: '#00b3a4', light: '#22c9ba' }, '#ff7a3c': { ink: '#1038dd', mid: '#1747ff', light: '#3d66ff' }, '#3a7cff': { ink: '#f0a800', mid: '#ffbe1a', light: '#ffd04d' } } as Record<string, { ink: string; mid: string; light: string }>)[p[1]]! }),
    layer: (p, d) => ({ finish: 'poster', ink: p[0], mid: p[1], light: p[2], grain: 7, contrast: 1.35, exposure: 1.05, border: 6, borderColour: d === 1 ? p[2] : p[0] }),
    title: (p) => ({ fill: [p[2], p[2]], edge: p[0], drop: [10, 10, p[0]], onceFill: p[2], onceEdge: p[0] }),
  },
  panel: {
    palettes: [['#0a0809', '#c8452f', '#f4efe2']],
    layer: (p, d) => ({ finish: 'panel', ink: p[0], grain: 9, tint: blend('#7fa9a8', '#ffeedd', d), saturation: 0.5 + 0.6 * d, contrast: 1.06, exposure: 1.1, border: 5, borderColour: p[0] }),
    title: (p) => ({ fill: [p[2], p[2]], edge: p[0], drop: [9, 10, p[1]], onceFill: p[2], onceEdge: p[0] }),
  },
};
const paletteFor = (id: string, look: Look) => COVERS[id]!.streak?.inks[Object.keys(LOOKS).find((k) => LOOKS[k] === look)!] ?? look.palettes[(parseInt(id, 10) - 1 + Object.keys(LOOKS).indexOf(Object.keys(LOOKS).find((k) => LOOKS[k] === look)!)) % look.palettes.length]!;

/** Whoever is not yet in the game is printed as a black shape (the chapters page). */
const blackedOut = new Set<Who>();

/** The scenes of the last cover asked for, kept so it can be printed in look after look. */
let stage: { id: string; built: { layer: Layer; scene: THREE.Scene; cast: Awaited<ReturnType<typeof pose>>[] }[] } | undefined;

async function cover(id: string, over = 1.5, shrink = 1, as?: string) {
  const look = as ? LOOKS[as] : undefined; if (as && !look) throw new Error(`no look ${as}`);
  const inks = look && paletteFor(id, look);
  await effectsReady(); await brushesReady();
  crownPicture();                                                       // before the press takes the renderer
  const c = COVERS[id]!, [W, H] = c.size, w = Math.round(W * shrink), h = Math.round(H * shrink);
  press.size(W, H, over);
  const paint = (draw: (g: G, w: number, h: number) => void, base?: HTMLCanvasElement) => {
    const s = base ? 1 : over, k = document.createElement('canvas'); k.width = W * s; k.height = H * s;
    const g = k.getContext('2d')!; if (base) g.drawImage(base, 0, 0, W, H); g.scale(s, s); draw(g, W, H); return k;
  };
  press.begin(paint(c.back));
  const red: Style | undefined = look && c.streak && (c.streak.night.includes(as!) ? { finish: 'duotone', ink: '#ff4530', mid: '#e01f27', light: '#0f0407', contrast: 1.2 } : { finish: as === 'paint' ? 'paint' : 'comic' });
  if (red) press.stamp(paint(c.back), red); else if (look?.back) press.stamp(paint(c.back), look.back(inks!));
  const lens = (cam: Cam, from = new THREE.Vector3()) => {
    const camera = new THREE.PerspectiveCamera(cam.fov, W / H, 0.05, 60);
    camera.position.set(...cam.at).add(from); camera.lookAt(new THREE.Vector3(...cam.to).add(from)); if (cam.roll) camera.rotateZ(cam.roll);
    camera.zoom = cam.zoom ?? 1;
    if (cam.pan) camera.setViewOffset(W, H, cam.pan[0] * W, cam.pan[1] * H, W, H);
    camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
    return camera;
  };
  const free = c.camera.on ? undefined : lens(c.camera);
  const built = stage?.id === id ? stage.built : [];
  if (!built.length) for (const layer of c.layers) {
    const scene = new THREE.Scene(), L = layer.lights ?? {};
    const sky = L.sky ?? [0xfff6ea, 0x3b2a44, 1.5]; scene.add(new THREE.HemisphereLight(...sky));
    for (const [colour, power, at] of [L.key ?? [0xfff1dc, 2.4, [1.6, 2.8, 3]], L.rim ?? [0xbfd6ff, 1.8, [-2.4, 1.8, -2]]] as [number, number, V3][]) { const d = new THREE.DirectionalLight(colour, power); d.position.set(...at); scene.add(d); }
    const cast = [];
    for (const [who, p] of layer.people ?? []) { const a = await poseFor(who, blackedOut.has(who) ? { ...p, tint: 0x000000 } : p, free); cast.push(a); scene.add(a.holder); }
    await layer.extra?.(scene, cast);
    built.push({ layer, scene, cast });
  }
  stage = { id, built };
  for (const [n, { layer, scene }] of built.entries()) {
    if (layer.paint) { press.stamp(paint(layer.paint), look?.back ? { ...look.back(inks!), finish: 'duotone', ink: inks![0], mid: inks![1], light: inks![2] } : layer.style); continue; }
    const cam = layer.camera ?? c.camera, from = new THREE.Vector3();
    if (cam.on) built[cam.on[0]]!.cast[cam.on[1]]!.view.bone(cam.on[2])!.getWorldPosition(from);
    outlineUniforms.uAspect.value = W / H;
    const own = layer.style;
    const styled = look?.layer(inks!, built.length > 1 ? n / (built.length - 1) : 1);
    if (styled && c.even) { const hero = look!.layer(inks!, 1); styled.border = hero.border; styled.borderColour = hero.borderColour; if (styled.finish === 'halftone') styled.light = hero.light; if (styled.finish === 'panel') { styled.tint = hero.tint; styled.saturation = hero.saturation; } }
    press.print(scene, lens(cam, from), styled ? { ...styled, foot: own.foot, fade: own.fade } : own);
  }
  const plain = id in STORY;                                            // the crown keeps its gold and red on the stained-glass pages
  if (c.front && red) press.stamp(paint(c.front), { finish: 'comic' });
  else if (c.front && look?.back && !plain) press.stamp(paint(c.front), { ...look.back(inks!), finish: 'duotone', ink: inks![0], mid: inks![1], light: inks![2] });
  let out = press.end(W, H);
  if (c.front && (plain || !look?.back) && !red) { const bare = out; out = paint(c.front, bare); bare.width = 0; }
  if (shrink !== 1) { const k = document.createElement('canvas'); k.width = w; k.height = h; const g = k.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(out, 0, 0, w, h); out = k; }
  return out.toDataURL('image/png');
}

/** The same staging taken apart: each one printed alone on nothing, cropped, with where they stood in the frame (the select screen puts them back together). */
async function cutout(id: string, as: string, n: number, over = 1.5) {
  if (stage?.id !== id) await cover(id, over, 1, as);
  const all = stage!.built.flatMap((b, layer) => b.cast.map((one, i) => ({ layer, one, who: b.layer.people![i]![0] })));
  const it = all[n]; if (!it) return null;
  const c = COVERS[id]!, [W, H] = c.size, { scene, cast } = stage!.built[it.layer]!;
  for (const o of cast) o.holder.visible = o === it.one;
  const look = LOOKS[as]!, camera = new THREE.PerspectiveCamera(c.camera.fov, W / H, 0.05, 60);
  camera.position.set(...c.camera.at); camera.lookAt(new THREE.Vector3(...c.camera.to)); camera.updateMatrixWorld(true);
  outlineUniforms.uAspect.value = W / H;
  const on = (paper: string) => { const k = document.createElement('canvas'); k.width = W * over; k.height = H * over; fill(k.getContext('2d')!, paper, k.width, k.height); press.size(W, H, over); press.begin(k); press.print(scene, camera, look.layer(paletteFor(id, look), it.layer / (stage!.built.length - 1))); return press.end(W, H).getContext('2d')!.getImageData(0, 0, W, H); };
  const a = on('#000000'), b = on('#ffffff');
  for (const o of cast) o.holder.visible = true;
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    const alpha = Math.max(0, Math.min(1, 1 - (b.data[i]! + b.data[i + 1]! + b.data[i + 2]! - a.data[i]! - a.data[i + 1]! - a.data[i + 2]!) / 765));
    if (alpha < 0.02) { a.data[i + 3] = 0; continue; }
    for (let k = 0; k < 3; k++) a.data[i + k] = Math.min(255, a.data[i + k]! / alpha);
    a.data[i + 3] = Math.round(alpha * 255);
    const x = (i / 4) % W, y = Math.floor(i / 4 / W); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  const whole = document.createElement('canvas'); whole.width = W; whole.height = H; whole.getContext('2d')!.putImageData(a, 0, 0);
  const out = document.createElement('canvas'); out.width = x1 - x0 + 1; out.height = y1 - y0 + 1; out.getContext('2d')!.drawImage(whole, -x0, -y0);
  return { who: it.who, box: [x0 / W, y0 / H, out.width / W, out.height / H], url: out.toDataURL('image/png') };
}

/** Contact sheet: many poses on grey, for choosing by eye. Each cell is [who, clip, t, yaw]. */
async function sheet(cells: [Who, string, number, number][], cols = 6, w = 300, h = 300) {
  const rows = Math.ceil(cells.length / cols), out = document.createElement('canvas');
  out.width = cols * w; out.height = rows * h;
  const g = out.getContext('2d')!;
  renderer.setSize(w, h, false);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9aa0aa);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x554455, 1.6));
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(2, 3, 3); scene.add(key);
  const camera = new THREE.PerspectiveCamera(30, w / h, 0.05, 50);
  outlineUniforms.uAspect.value = w / h;
  for (const [i, [who, clip, t, yaw]] of cells.entries()) {
    const x = (i % cols) * w, y = Math.floor(i / cols) * h;
    const { view, holder } = await pose(who, { clip, t, turn: [yaw, 0, 0] });
    scene.add(holder);
    const hips = view.bone('Hips')!.getWorldPosition(new THREE.Vector3());
    camera.position.set(hips.x, hips.y + 0.2, hips.z + 4.4); camera.lookAt(hips.x, hips.y + 0.1, hips.z);
    renderer.render(scene, camera);
    g.drawImage(renderer.domElement, x, y, w, h);
    scene.remove(holder);
    g.fillStyle = 'rgba(0,0,0,.65)'; g.fillRect(x, y + h - 20, w, 20);
    g.fillStyle = '#fff'; g.font = '13px sans-serif'; g.fillText(`${i} ${who} ${clip} @${t} y${yaw}`, x + 4, y + h - 6);
  }
  return out.toDataURL('image/jpeg', 0.85);
}

// ---- titles: the main menu's lettering, coloured to suit each cover ----
interface Title {
  /** Centre of BRAWL in the frame (0 to 1), and the tilt of the whole block; `width` is the word's, in pixels. */
  at: [number, number]; tilt?: number; lean?: number;
  fill: [string, string]; edge: string; outer?: string; drop?: [number, number, string];
  onceFill: string; onceEdge?: string; arch?: number; jitter?: number; inner?: 'dots' | 'cuts' | 'panes'; glow?: string; width?: number;
}
const TITLES: Record<string, Title> = {
  '01_the_fairest': { at: [0.2, 0.9], width: 700, fill: ['#f4fbff', '#9fc6da'], edge: '#04070c', outer: '#8fe03a', drop: [8, 10, '#04070c'], onceFill: '#b6f25a', onceEdge: '#04070c', arch: 0.1 },
  '03_spilt_ink': { at: [0.2, 0.84], tilt: -0.1, fill: ['#ffffff', '#ffd23a'], edge: '#171019', outer: '#f6f0e4', onceFill: '#e0252f', onceEdge: '#f6f0e4', jitter: 0.05 },
  '06_rose_window': { at: [0.5, 0.91], fill: ['#ffd76a', '#d9662b'], edge: '#0c0a1c', outer: '#0c0a1c', onceFill: '#fff0c0', onceEdge: '#0c0a1c', inner: 'panes', width: 940 },
  '08_second_star': { at: [0.22, 0.84], tilt: -0.1, fill: ['#ffd92e', '#ffd92e'], edge: '#1c0f66', outer: '#ffffff', drop: [14, 14, '#35e0d0'], onceFill: '#ffffff', onceEdge: '#1c0f66', jitter: 0.05 },
  '09_not_so_ugly': { at: [0.5, 0.87], lean: -0.22, fill: ['#ffffff', '#8ffcff'], edge: '#0a0326', onceFill: '#ffffff', onceEdge: '#0a0326', glow: '#ff2aa8', width: 900 },
  '10_fee_fi_fo': { at: [0.5, 0.91], tilt: -0.05, lean: -0.12, fill: ['#fff6df', '#ffc23d'], edge: '#1d3a6e', outer: '#f6efd9', drop: [12, 12, '#1d3a6e'], onceFill: '#1d3a6e', onceEdge: '#f6efd9', width: 940 },
  '11_cold_iron': { at: [0.2, 0.84], tilt: -0.12, fill: ['#fbffe9', '#fbffe9'], edge: '#0d1210', onceFill: '#fbffe9', onceEdge: '#0d1210' },
  '12_barefoot': { at: [0.74, 0.84], tilt: 0.08, lean: -0.15, fill: ['#fff4e2', '#fff4e2'], edge: '#0a0c1c', onceFill: '#ff7a3c', onceEdge: '#0a0c1c', jitter: 0.04 },
  '13_too_hot': { at: [0.75, 0.86], tilt: -0.06, fill: ['#fffaf0', '#fffaf0'], edge: '#10151a', drop: [12, 12, '#ffc81e'], onceFill: '#fffaf0', onceEdge: '#10151a', arch: 0.15 },
  '17_bow': { at: [0.2, 0.85], tilt: -0.05, fill: ['#fff4ee', '#fff4ee'], edge: '#12060a', onceFill: '#fff4ee', onceEdge: '#12060a' },
  '18_red_handed': { at: [0.2, 0.85], fill: ['#ff2436', '#ff2436'], edge: '#0c0a0e', onceFill: '#fff0e4', onceEdge: '#0c0a0e' },
  '19_one_more_spoonful': { at: [0.76, 0.86], tilt: -0.05, fill: ['#fffaf0', '#fffaf0'], edge: '#1a1008', onceFill: '#1a1008', onceEdge: '#ffc81e' },
  '20_blank_page': { at: [0.2, 0.84], tilt: -0.1, fill: ['#f6f0e4', '#f6f0e4'], edge: '#171019', onceFill: '#e0252f', onceEdge: '#f6f0e4', jitter: 0.05 },
  '21_red_slash': { at: [0.2, 0.84], tilt: -0.1, fill: ['#ffffff', '#ffffff'], edge: '#171019', outer: '#ffffff', onceFill: '#171019', onceEdge: '#ffffff', jitter: 0.05 },
  '22_black_burst': { at: [0.2, 0.84], tilt: -0.1, fill: ['#e0252f', '#e0252f'], edge: '#141014', outer: '#ffffff', onceFill: '#e0252f', onceEdge: '#ffffff', jitter: 0.05 },
  '23_the_fairest_tall': { at: [0.5, 0.93], width: 820, fill: ['#f4fbff', '#9fc6da'], edge: '#04070c', outer: '#8fe03a', drop: [8, 10, '#04070c'], onceFill: '#b6f25a', onceEdge: '#04070c', arch: 0.1 },
  '25_the_fairest_dusk': { at: [0.77, 0.89], width: 760, tilt: -0.04, fill: ['#ffffff', '#c9a2ff'], edge: '#0b0418', outer: '#a66bff', onceFill: '#e2ccff', onceEdge: '#0b0418' },
  '26_the_fairest_below': { at: [0.2, 0.89], width: 720, tilt: -0.06, fill: ['#f6ffe6', '#a6e84a'], edge: '#04100a', outer: '#e0252f', onceFill: '#f6ffe6', onceEdge: '#04100a' },
  '27_the_fairest_bite': { at: [0.5, 0.93], width: 820, fill: ['#fffbe6', '#ffc84a'], edge: '#140a02', outer: '#b3271e', onceFill: '#ffe7a8', onceEdge: '#140a02', arch: 0.1 },
  '28_the_fairest_panel': { at: [0.21, 0.91], width: 700, fill: ['#f4efe2', '#f4efe2'], edge: '#0a0809', drop: [9, 10, '#c8452f'], onceFill: '#f4efe2', onceEdge: '#0a0809' },
  '24_the_fairest_close': { at: [0.2, 0.9], width: 720, tilt: -0.04, fill: ['#fff6ea', '#b6f25a'], edge: '#0c0406', outer: '#8fe03a', onceFill: '#b6f25a', onceEdge: '#0c0406' },
};
// The charge again with Peter Pan in other poses, each a cover of its own beside the first.
const PANS: Record<string, Pose> = {
  leading: { clip: 'run', t: 0.3, put: [0.9, 0.4, 4.1], turn: [1.3, 0, 0.05], scale: 1.1 },
  flying: { clip: 'run', t: 0.3, put: [0.41, 0.43, 4.0], turn: [1.3, 0, 0.05], scale: 1.15 },
  kicking: { clip: 'jL~mixamo', t: 0.3, put: [0.31, 0.37, 4.2], turn: [1.3, 0, 0], scale: 1.15 },
  punching: { clip: 'jL', t: 0.3, put: [0.33, 0.38, 4.2], turn: [1.3, 0, 0.08], scale: 1.15 },
};
for (const id of ['03_spilt_ink', '20_blank_page', '21_red_slash', '22_black_burst']) for (const [name, p] of Object.entries(PANS)) {
  const c = COVERS[id]!;
  COVERS[`${id}_pan_${name}`] = { ...c, layers: c.layers.map((l) => (l.people?.[0]?.[0] === 'pan' ? { ...l, people: [['pan', { look: RIGHT, face: { browsangry: 1, smile: 1 }, ...p }]] } : l)) };
  TITLES[`${id}_pan_${name}`] = TITLES[id]!;
}
// The main menu's lettering: Beyond Wonderland for "Once Upon a", Against Myself for "BRAWL" (roles 'once' and 'brawl' in fonts.ts).
let faces: Promise<unknown> | undefined;
const lettering = () => (faces ??= Promise.all([['t-once', 'wonderland.ttf'], ['t-brawl', 'against.ttf']].map(async ([n, f]) => document.fonts.add(await new FontFace(n!, `url(/fonts/${f})`).load()))));

interface Glyph { w: number; h: number; whole: HTMLCanvasElement; body: HTMLCanvasElement; line: HTMLCanvasElement }
/** A letter of the scratched, hollow face taken apart: its whole shape, the space inside its lines, and the lines. Loose specks are dropped. */
function glyph(c: string, size: number): Glyph {
  const W = Math.ceil(size * 2), H = Math.ceil(size * 2), k = document.createElement('canvas'); k.width = W; k.height = H;
  const g = k.getContext('2d', { willReadFrequently: true })!; g.font = `${size}px t-brawl`; g.textAlign = 'center'; g.fillText(c, W / 2, H * 0.72);
  const px = g.getImageData(0, 0, W, H).data, n = W * H, ink = new Uint8Array(n); for (let i = 0; i < n; i++) ink[i] = px[i * 4 + 3]! > 110 ? 1 : 0;
  const mark = new Int32Array(n), flood = (from: number, id: number, ok: (i: number) => boolean) => {
    const q = [from]; mark[from] = id; let count = 0;
    while (q.length) { const i = q.pop()!; count++; const x = i % W; for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < n && !mark[j] && ok(j)) { mark[j] = id; q.push(j); } }
    return count;
  };
  flood(0, 1, (i) => !ink[i]);                                            // all that is outside the letter
  const outside = mark.slice(); mark.fill(0); let best = 0, most = 0, id = 1;
  for (let i = 0; i < n; i++) if (outside[i] !== 1 && !mark[i]) { const m = flood(i, ++id, (j) => outside[j] !== 1); if (m > most) { most = m; best = id; } }
  const keep = mark.slice(); let x0 = W, x1 = 0, y0 = H, y1 = 0;
  for (let i = 0; i < n; i++) if (keep[i] === best) { const x = i % W, y = (i / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  // B and R: the smaller holes inside stay holes
  mark.fill(0); id = 1; const areas = new Map<number, number>();
  for (let i = 0; i < n; i++) if (keep[i] === best && !ink[i] && !mark[i]) { const m = flood(i, ++id, (j) => keep[j] === best && !ink[j]); areas.set(id, m); }
  const top = Math.max(1, ...areas.values()), hole = (i: number) => 'BR'.includes(c) && (areas.get(mark[i]!) ?? 0) < top * 0.5;
  const cut = (ok: (i: number) => number) => {
    const o = document.createElement('canvas'); o.width = x1 - x0 + 5; o.height = y1 - y0 + 5; const d = o.getContext('2d')!, im = d.createImageData(o.width, o.height);
    for (let y = 0; y < o.height; y++) for (let x = 0; x < o.width; x++) { const i = (y + y0 - 2) * W + x + x0 - 2; if (i >= 0 && i < n) { const p = (y * o.width + x) * 4; im.data[p] = im.data[p + 1] = im.data[p + 2] = 255; im.data[p + 3] = ok(i); } }
    d.putImageData(im, 0, 0); return o;
  };
  return { w: x1 - x0 + 5, h: y1 - y0 + 5, whole: cut((i) => (keep[i] === best ? 255 : 0)), body: cut((i) => (keep[i] === best && !hole(i) ? 255 - px[i * 4 + 3]! : 0)), line: cut((i) => (keep[i] === best ? (hole(i) ? 255 : px[i * 4 + 3]!) : 0)) };
}

const letters = new Map<string, Glyph>();
async function title(id: string, raw: string, as?: string) {
  const look = as ? LOOKS[as]! : undefined, own = TITLES[id]!;
  const t: Title = look ? { at: own.at, tilt: own.tilt, lean: own.lean, arch: own.arch, jitter: own.jitter, width: own.width, ...look.title(paletteFor(id, look)) } : own, img = new Image(); img.src = raw; await img.decode(); await lettering();
  const W = img.width, H = img.height, over = 1.5, sheet = () => { const k = document.createElement('canvas'); k.width = W * over; k.height = H * over; return k; };
  const r = rng(id.charCodeAt(1) + 7), parts = [...'BRAWL'].map((c) => letters.get(c) ?? (letters.set(c, glyph(c, 520)), letters.get(c)!));
  const gap = 10, raww = parts.reduce((a, p) => a + p.w + gap, -gap), total = t.width ?? 800, f = total / raww, tall = Math.max(...parts.map((p) => p.h)) * f;
  const turns = parts.map(() => (r() - 0.5) * 2 * (t.jitter ?? 0.03)), arch = t.arch ?? 0;
  const a = Math.abs(t.tilt ?? 0), os = total * 0.15, e = total * 0.011;
  const halfW = (total / 2) * Math.cos(a) + Math.abs(t.lean ?? 0) * tall * 0.5 + e * 3;
  const reach = (tall / 2) * (1 + Math.abs(arch)) + (total / 2) * Math.sin(a) + e * 3;
  const cx = Math.min(W * 0.955 - halfW, Math.max(W * 0.045 + halfW, t.at[0] * W)), cy = Math.max(H * 0.06 + reach + os * 0.9, Math.min(H * 0.95 - reach - (t.drop?.[1] ?? 0), t.at[1] * H));
  const place = (k: G) => { k.scale(over, over); k.translate(cx, cy); k.rotate(t.tilt ?? 0); k.transform(1, 0, t.lean ?? 0, 1, 0, 0); };
  const layer = (which: 'whole' | 'body' | 'line', paint: string | ((k: G) => void), spread = 0) => {
    const c = sheet(), k = c.getContext('2d')!; k.imageSmoothingQuality = 'high'; place(k);
    const steps = spread ? 72 : 1;
    for (let q = 0; q < steps; q++) {
      const dx = spread ? Math.cos((q / steps) * 6.283) * spread : 0, dy = spread ? Math.sin((q / steps) * 6.283) * spread : 0; let x = -total / 2;
      parts.forEach((p, i) => { const w = p.w * f, h = p.h * f, u = (x + w / 2) / (total / 2), grow = 1 + (arch > 0 ? arch * u * u : -arch * (1 - u * u)); k.save(); k.translate(x + w / 2 + dx, dy); k.rotate(turns[i]!); k.scale(1, grow); k.drawImage(p[which], -w / 2, -h / 2, w, h); k.restore(); x += w + gap * f; });
    }
    k.globalCompositeOperation = 'source-in'; if (typeof paint === 'string') { k.fillStyle = paint; k.fillRect(-W * 2, -H * 2, W * 4, H * 4); } else paint(k);
    return c;
  };
  const out = document.createElement('canvas'); out.width = W; out.height = H; const g = out.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0);
  const lay = (c: HTMLCanvasElement, dx = 0, dy = 0, keep = false) => { g.drawImage(c, dx, dy, W, H); if (!keep) c.width = 0; };
  if (t.glow) { const c = layer('whole', t.glow, e); g.save(); g.shadowColor = t.glow; for (const b of [80, 40, 16]) { g.shadowBlur = b; lay(c, 0, 0, true); } g.restore(); c.width = 0; }
  if (t.drop) { const shade = layer('whole', t.drop[2], e * (t.outer ? 2.4 : 1.2)); for (let i = 1; i <= 10; i++) lay(shade, (t.drop[0] * i) / 10, (t.drop[1] * i) / 10, true); shade.width = 0; }
  if (t.outer) lay(layer('whole', t.outer, e * 2.4));
  lay(layer('whole', t.edge, e * 1.1));
  lay(layer('body', (k) => {
    const gr = k.createLinearGradient(0, -tall / 2, 0, tall / 2); gr.addColorStop(0.15, t.fill[0]); gr.addColorStop(0.9, t.fill[1]); k.fillStyle = gr; k.fillRect(-W * 2, -H * 2, W * 4, H * 4);
    k.globalCompositeOperation = 'source-atop'; k.fillStyle = k.strokeStyle = t.edge; const X = total / 2 + 20, Y = tall / 2;
    if (t.inner === 'dots') for (let y = 0, row = 0; y < Y * 1.3; y += 10, row++) for (let x = -X + (row % 2) * 5; x < X; x += 10) { k.beginPath(); k.arc(x, y, 0.6 + (y / (Y * 1.3)) * 3.6, 0, 7); k.fill(); }
    if (t.inner === 'cuts') for (let i = 0; i < 80; i++) { const x = -X + r() * X * 2, y = -Y * 0.2 + r() * Y * 1.3, l = 16 + r() * 50; poly(k, [[x, y], [x + l, y - 2 - r() * 3], [x + l * 0.5, y + 2]], t.edge); }
    if (t.inner === 'panes') { k.lineWidth = 4; for (let x = -X; x < X; x += 90) { k.beginPath(); k.moveTo(x, -Y * 1.3); k.lineTo(x + (r() - 0.5) * 80, Y * 1.3); k.stroke(); } }
  }));
  lay(layer('line', t.edge));
  // "Once Upon a" over the left shoulder of the word, with a soft shade: the face sheds specks, and an outline would blot
  g.save(); g.translate(cx, cy); g.rotate((t.tilt ?? 0) - 0.02); g.font = `${os}px t-once`; g.textAlign = 'left'; g.fillStyle = t.onceFill;
  const ox = -total / 2 + total * 0.02, oy = -(tall / 2) * (1 + Math.abs(arch)) - os * 0.28;
  if (t.onceEdge) { g.shadowColor = t.onceEdge; for (const b of [40, 24, 14, 8, 8, 4, 4]) { g.shadowBlur = b; g.fillText('Once Upon a', ox, oy); } g.shadowColor = 'transparent'; }
  g.fillText('Once Upon a', ox, oy); g.restore();
  return out.toDataURL('image/png');
}

(window as unknown as Record<string, unknown>).studio = { crown: () => crownPicture().toDataURL(), sheet, cover, cutout, title, story: Object.keys(STORY), black: (who: Who[]) => { blackedOut.clear(); who.forEach((w) => blackedOut.add(w)); stage = undefined; }, looks: Object.keys(LOOKS), own: Object.fromEntries(Object.entries(COVERS).map(([k, c]) => [k, c.layers.at(-1)!.style.finish])), ids: Object.keys(COVERS).filter((k) => !(k in STORY)) };
