// The opening: a leather storybook in candlelight. Its cover swings open, the pages turn through the tale,
// and the last spread is the main menu. Pages are painted on canvas; a shader lights and curls them.
import { DIFFICULTY_NAME, getDifficulty } from '../cpu';
import * as THREE from 'three';
import { CharId, ROSTER } from '../../sim/moves';
import { scrawl, scuff, wall } from '../graffiti';
import { AURA } from '../hud';
import { face } from '../fonts';
import { art, chapterArt, mine, plateOf, ready } from '../paint';
import { gritCanvas } from './clash';
import { Device } from '../pads';

const PW = 1024, PH = 1400;            // one page, in canvas pixels
const W = 1.5, H = W * (PH / PW);      // and in the world

type G = CanvasRenderingContext2D;
const INK = '#2a130c', RED = '#8f1d22', GOLD = '#d9a43c';

function dice(seed: number) {
  return (lo = 0, hi = 1) => {
    seed = (seed * 16807) % 2147483647;
    return lo + (seed / 2147483647) * (hi - lo);
  };
}
const canvas = (w: number, h: number) => Object.assign(document.createElement('canvas'), { width: w, height: h });

function parchment(g: G, seed: number) {
  const page = mine.page;
  if (page) return void g.drawImage(page, 0, 0, PW, PH);
  const r = dice(seed);
  g.fillStyle = '#ecdcb4';
  g.fillRect(0, 0, PW, PH);
  for (let i = 0; i < 260; i++) {                    // blotches and foxing
    const x = r(0, PW), y = r(0, PH), size = r(4, i < 24 ? 190 : 26);
    const fill = g.createRadialGradient(x, y, 0, x, y, size);
    fill.addColorStop(0, i < 24 ? 'rgba(160,110,50,0.13)' : 'rgba(120,70,30,0.12)');
    fill.addColorStop(1, 'rgba(160,110,50,0)');
    g.fillStyle = fill;
    g.fillRect(x - size, y - size, size * 2, size * 2);
  }
  const edge = g.createRadialGradient(PW / 2, PH / 2, PW * 0.35, PW / 2, PH / 2, PH * 0.75);
  edge.addColorStop(0, 'rgba(120,70,20,0)');
  edge.addColorStop(1, 'rgba(110,60,15,0.45)');
  g.fillStyle = edge;
  g.fillRect(0, 0, PW, PH);
}

/** A plain double rule round the margin, as a well-set book has: a firm line and a hairline inside it. */
function border(g: G, _seed: number) {
  if (mine.page) return;                        // a supplied page brings its own
  g.strokeStyle = INK;
  g.lineWidth = 4;
  g.strokeRect(70, 70, PW - 140, PH - 140);
  g.lineWidth = 1.5;
  g.strokeRect(84, 84, PW - 168, PH - 168);
}

/** A large red initial, then the text flowing round it. */
export function story(g: G, text: string, top: number, size = 56) {
  const left = 170, width = PW - 340, lead = size * 1.42;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `220px ${face('dropcap')}`;
  g.fillStyle = RED;
  g.fillText(text[0], left + 105, top + 118);

  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  g.fillStyle = INK;
  g.font = `${size}px ${face('book')}`;
  let x = left + 236, y = top + size;
  let line = '';
  // a line wraps round the initial while any of its letters would reach up beside the gilt square
  const beside = () => y - size * 0.8 < top + 236;
  const room = () => (beside() ? width - 236 : width);
  const start = () => (beside() ? left + 236 : left);
  for (const word of text.slice(1).split(' ')) {
    const trial = line ? `${line} ${word}` : word;
    if (g.measureText(trial).width > room()) {
      g.fillText(line, x, y);
      line = word;
      y += lead;
      x = start();
    } else line = trial;
  }
  g.fillText(line, x, y);
  return y + lead;
}

function fleuron(g: G, x: number, y: number) {
  g.strokeStyle = INK;
  g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(x - 150, y); g.lineTo(x - 22, y);
  g.moveTo(x + 22, y); g.lineTo(x + 150, y);
  g.stroke();
  g.beginPath();
  g.moveTo(x, y - 10); g.lineTo(x + 10, y); g.lineTo(x, y + 10); g.lineTo(x - 10, y);
  g.closePath();
  g.fillStyle = RED;
  g.fill();
}

/** Set the book face at `size`, or smaller where the text would run wider than `room`. */
function fit(g: G, text: string, size: number, room: number) {
  g.font = `${size}px ${face('book')}`;
  const wide = g.measureText(text).width;
  if (wide > room) g.font = `${(size * room) / wide}px ${face('book')}`;
}

function caption(g: G, text: string, y: number, size = 40) {
  g.textAlign = 'center';
  g.font = `${size}px ${face('book')}`;
  const room = PW - 300, wide = g.measureText(text).width;              // keep clear of the border's vines
  if (wide > room) g.font = `${(size * room) / wide}px ${face('book')}`;
  g.fillStyle = INK;
  g.fillText(text, PW / 2, y);
}

function coverArt(g: G) {
  const leather = mine.cover;
  if (leather) g.drawImage(leather, 0, 0, PW, PH);
  else {
  const r = dice(99);
  g.fillStyle = '#4a150f';
  g.fillRect(0, 0, PW, PH);
  for (let i = 0; i < 2600; i++) {                    // grain of old leather
    g.beginPath();
    g.ellipse(r(0, PW), r(0, PH), r(2, 14), r(1, 6), r(0, 3.14), 0, Math.PI * 2);
    g.fillStyle = r() < 0.5 ? 'rgba(20,0,0,0.22)' : 'rgba(150,60,30,0.13)';
    g.fill();
  }
  // light falling across the board from the upper left, and the edges darkened and rubbed by handling
  const lit = g.createRadialGradient(PW * 0.34, PH * 0.26, 60, PW * 0.45, PH * 0.45, PH * 0.75);
  lit.addColorStop(0, 'rgba(255,110,80,0.08)');
  lit.addColorStop(0.5, 'rgba(0,0,0,0)');
  lit.addColorStop(1, 'rgba(10,0,0,0.5)');
  g.fillStyle = lit;
  g.fillRect(0, 0, PW, PH);
  for (let i = 0; i < 260; i++) {                     // rubbed patches along the edges, where hands hold it
    const side = r(0, 4) | 0, t2 = r(0, 1), x = side === 0 ? r(0, 30) : side === 1 ? PW - r(0, 30) : t2 * PW, y = side === 2 ? r(0, 30) : side === 3 ? PH - r(0, 30) : t2 * PH;
    g.beginPath();
    g.ellipse(x, y, r(4, 22), r(2, 8), r(0, 3.14), 0, Math.PI * 2);
    g.fillStyle = 'rgba(150,60,40,0.12)';
    g.fill();
  }
  // a blind-tooled band between the gold rules: little diamonds and dots pressed into the leather, no gold
  const band = (x: number, y: number) => {
    for (const [dx, dy, a] of [[1.5, 1.5, 'rgba(0,0,0,0.45)'], [-1, -1, 'rgba(190,110,80,0.18)'], [0, 0, 'rgba(40,6,4,0.55)']] as const) {
      g.fillStyle = a;
      g.beginPath();
      g.moveTo(x + dx, y - 9 + dy); g.lineTo(x + 7 + dx, y + dy); g.lineTo(x + dx, y + 9 + dy); g.lineTo(x - 7 + dx, y + dy);
      g.closePath();
      g.fill();
      g.beginPath(); g.arc(x + 17 + dx, y + dy, 2.6, 0, 7); g.fill();
    }
  };
  for (let x = 140; x < PW - 140; x += 34) { band(x, 95); band(x, PH - 95); }
  for (let y = 140; y < PH - 140; y += 34) { g.save(); g.translate(95, y); g.rotate(Math.PI / 2); band(0, 0); g.restore(); g.save(); g.translate(PW - 95, y); g.rotate(Math.PI / 2); band(0, 0); g.restore(); }
  const gilt = g.createLinearGradient(0, 0, PW, PH);   // gold leaf catches the light unevenly
  for (const [at, c] of [[0, '#f6d982'], [0.22, '#b8832c'], [0.45, '#f0c45c'], [0.7, '#9c6a22'], [1, '#e2b04e']] as const) gilt.addColorStop(at, c);
  g.strokeStyle = gilt;
  for (const [inset, width] of [[46, 10], [72, 3], [118, 5]]) {
    g.lineWidth = width;
    g.strokeRect(inset, inset, PW - inset * 2, PH - inset * 2);
  }
  for (const [x, y, sx, sy] of [[60, 60, 1, 1], [PW - 60, 60, -1, 1], [60, PH - 60, 1, -1], [PW - 60, PH - 60, -1, -1]]) {
    g.save();
    g.translate(x, y);
    g.scale(sx, sy);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(230, 0);
    g.quadraticCurveTo(90, 40, 70, 70);
    g.quadraticCurveTo(40, 90, 0, 230);
    g.closePath();
    g.fillStyle = gilt;
    g.fill();
    g.lineWidth = 4;
    g.strokeStyle = '#2a0b06';
    g.stroke();
    for (const [dx, dy] of [[40, 40], [130, 22], [22, 130]]) { g.beginPath(); g.arc(dx, dy, 12, 0, 7); g.fillStyle = '#7a1218'; g.fill(); g.stroke(); }
    g.restore();
  }
  }
  const emblem = mine.emblem;
  if (emblem) {
    const scale = 520 / Math.max(emblem.naturalWidth, emblem.naturalHeight), w = emblem.naturalWidth * scale, h = emblem.naturalHeight * scale;
    g.drawImage(emblem, PW / 2 - w / 2, PH * 0.6 - h / 2, w, h);
  }
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  // "Once Upon a" together on the first line in the storybook face, so "a" never drops onto the next line.
  let onceSize = 144;
  g.font = `${onceSize}px ${face('once')}`;
  const onceWide = g.measureText('Once Upon a').width;
  if (onceWide > PW - 230) onceSize *= (PW - 230) / onceWide;
  g.font = `${onceSize}px ${face('once')}`;
  g.fillStyle = '#1d0603';
  g.fillText('Once Upon a', PW / 2 + 5, 306);
  g.fillStyle = '#f0c45c';
  g.fillText('Once Upon a', PW / 2, 300);

  // "BRAWL" sprayed alone on the second line, sized to fit cleanly inside the gold frame.
  let big = 235;
  g.font = `${big}px ${face('brawl')}`;
  const brawlWide = g.measureText('BRAWL').width;
  if (brawlWide > PW - 260) big *= (PW - 260) / brawlWide;
  scrawl(g, 'BRAWL', PW / 2, 472, big, '#ff3440', -0.07, face('brawl'), 4);
  if (!emblem) medallion(g, PW / 2, 905, 225);
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.font = `40px ${face('book')}`;
  g.fillStyle = '#1d0603';
  g.fillText('press any button to open the book', PW / 2 + 2, 1232 + 3);
  g.fillStyle = '#e6b95a';
  g.fillText('press any button to open the book', PW / 2, 1232);
  scuff(g, PW, PH, 6, 0.9);
}

/** Gold tooling pressed into the leather: whatever `shape` traces is stamped in shadow, then laid in gold leaf. */
function tooled(g: G, shape: (g: G) => void, top: number, bottom: number) {
  // the shape is cut out on its own sheet first, so its knocked-out holes (a bite, a face) never reach the leather
  const cut = canvas(PW, PH), c = cut.getContext('2d')!;
  c.fillStyle = c.strokeStyle = '#fff';
  shape(c);
  const tint = (fill: string | CanvasGradient) => {
    const sheet = canvas(PW, PH), s = sheet.getContext('2d')!;
    s.drawImage(cut, 0, 0);
    s.globalCompositeOperation = 'source-in';
    s.fillStyle = fill;
    s.fillRect(0, 0, PW, PH);
    return sheet;
  };
  const leaf = g.createLinearGradient(0, top, 0, bottom);
  leaf.addColorStop(0, '#fbe08c');
  leaf.addColorStop(0.35, '#d9a43c');
  leaf.addColorStop(0.55, '#f6cf6a');
  leaf.addColorStop(1, '#a8701f');
  g.drawImage(tint('rgba(18,2,0,0.85)'), 3, 5);         // pressed in: its shadow sits below and right
  g.drawImage(tint('rgba(255,240,190,0.55)'), -1, -1);  // and a bright lip where the candle catches the edge
  g.drawImage(tint(leaf), 0, 0);
}

/** The cover's emblem, tooled simply in gold: a fist raised over an open book inside a clean ring. */
function medallion(g: G, cx: number, cy: number, R: number) {
  const ring = (g: G) => {
    g.lineWidth = 10;
    g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 3;
    g.beginPath(); g.arc(cx, cy, R - 18, 0, Math.PI * 2); g.stroke();
  };
  const crest = (g: G) => {
    // a clean open book
    const by = cy + 44;
    g.lineWidth = 7; g.lineJoin = 'round';
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(cx, by + 6);
      g.quadraticCurveTo(cx + s * 46, by - 20, cx + s * 98, by - 4);
      g.lineTo(cx + s * 98, by + 48);
      g.quadraticCurveTo(cx + s * 46, by + 32, cx, by + 58);
      g.closePath();
      g.stroke();
    }
    g.beginPath(); g.moveTo(cx, by + 6); g.lineTo(cx, by + 58); g.stroke();
    // a clenched fist above it: four knuckled fingers, a thick palm, a cuff
    const top = cy - 90, base = cy - 12;
    const rounded = (x: number, y: number, w: number, h: number, r: number) => {
      g.beginPath();
      g.roundRect(x, y, w, h, r);
      g.fill();
    };
    [6, 0, 0, 8].forEach((drop, i) => rounded(cx - 76 + i * 38, top + drop, 36, 62, 17));      // the four fingers curled up
    rounded(cx - 78, top + 40, 156, base - top - 40, 20);                                        // the back of the hand
    g.save();                                                                                    // the thumb laid across the fingers
    g.lineCap = 'round';
    g.lineWidth = 26;
    g.beginPath(); g.moveTo(cx + 62, top + 64); g.quadraticCurveTo(cx + 10, top + 74, cx - 52, top + 58); g.stroke();
    g.restore();
    g.fillRect(cx - 62, base + 6, 124, 13);                                                      // the cuff
  };
  g.save();
  g.beginPath(); g.arc(cx, cy, R - 18, 0, Math.PI * 2);
  const well = g.createRadialGradient(cx, cy - R * 0.3, R * 0.1, cx, cy, R);
  well.addColorStop(0, 'rgba(90,26,16,0.32)');
  well.addColorStop(1, 'rgba(10,0,0,0.42)');
  g.fillStyle = well;
  g.fill();
  g.restore();
  tooled(g, ring, cy - R, cy + R);
  tooled(g, crest, cy - 100, cy + 115);
  // the cuts between the fingers and under the thumb, cut cleanly through the gold
  g.save();
  g.strokeStyle = '#2a0b06';
  g.lineWidth = 4;
  g.lineCap = 'round';
  g.beginPath();
  for (let i = 1; i < 4; i++) { g.moveTo(cx - 76 + i * 38, cy - 78); g.lineTo(cx - 76 + i * 38, cy - 40); }
  g.moveTo(cx + 62, cy - 28); g.quadraticCurveTo(cx + 10, cy - 18, cx - 52, cy - 34);
  g.stroke();
  g.restore();
}

export interface Choice { id: string; numeral: string; label: string; sub: string }
export const CHOICES: Choice[] = [
  { id: 'cpu', numeral: 'I', label: 'Challenge a Rival', sub: 'one player against the book' },
  { id: 'versus', numeral: 'II', label: 'Two Readers', sub: 'two players side by side' },
  { id: 'lessons', numeral: 'III', label: 'The Lesson Book', sub: 'learn the craft in the practice room' },
  { id: 'settings', numeral: 'IV', label: 'Settings', sub: 'how hard the rival fights, and the sound' },
  { id: 'desk', numeral: 'V', label: "The Writer's Desk", sub: 'developer rooms' },
];
const MENU_TOP = 420, MENU_STEP = 158;

/** The menu's paper and border never change, and painting them is the slow part: done once, then copied under every redraw (each time the choice moves). */
let menuPaper: HTMLCanvasElement | undefined;
function menuPage(g: G, at: number, on: Device = 'keys') {
  if (!menuPaper) {
    menuPaper = canvas(PW, PH);
    const p = menuPaper.getContext('2d')!;
    parchment(p, 404);
    border(p, 8);
  }
  g.drawImage(menuPaper, 0, 0);
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.font = `104px ${face('book')}`;
  g.fillStyle = RED;
  g.fillText('Chapters', PW / 2, 255);
  g.save();                                           // and a short stroke of paint under it, not a rule
  g.translate(PW / 2, 318);
  g.rotate(-0.02);
  g.globalAlpha = 0.9;
  g.drawImage(gritCanvas('#2a130c', 17), -240, -22, 480, 44);
  g.restore();
  CHOICES.forEach((c_, i) => {
    const c = c_.id === 'settings' ? { ...c_, sub: `rival on ${DIFFICULTY_NAME[getDifficulty()].toLowerCase()}, and the sound` } : c_;
    const y = MENU_TOP + i * MENU_STEP;
    if (i === at) {                                   // the chosen chapter sits on a swipe of the book's red, dragged on with a dry brush
      g.save();
      g.translate(0, y + 4);
      g.rotate(-0.012);
      g.drawImage(gritCanvas('#7a1218', 3 + i), 96, -104, PW - 150, 208);
      g.drawImage(gritCanvas('#8f1d22', 40 + i), 104, -100, PW - 170, 200);      // a second pass fills the gaps between the bristles
      g.restore();
    }
    g.textAlign = 'center';
    g.lineJoin = 'round';
    const chosen = i === at;
    // the chosen chapter in paper-white on the red, the same size as the rest
    fit(g, c.label, 88, PW - 420);
    g.fillStyle = chosen ? '#fffaf0' : INK;
    g.fillText(c.label, PW / 2 + 44, y + 4);
    fit(g, c.sub, 54, PW - 420);
    g.fillStyle = chosen ? '#ffe9b8' : '#6d4a32';
    g.fillText(c.sub, PW / 2 + 44, y + 62);
    g.font = `58px ${face('numeral')}`;
    g.fillStyle = chosen ? '#ffe9b8' : '#8d2a22';
    g.fillText(c.numeral, 178, y);
  });
  hintLine(g, on, PH - 175);
  scuff(g, PW, PH, 21, 0.3);
}

/** How to work the menu, in the buttons of whatever was touched last: keycaps for the keyboard, the coloured
 *  face buttons for an Xbox pad, the shapes for a PlayStation pad. */
type Bit = string | { cap: string; fill?: string; ink?: string; round?: boolean };
function hintLine(g: G, on: Device, y: number) {
  const bits: Bit[] = on === 'keys'
    ? [{ cap: 'W' }, ' ', { cap: 'S' }, '  to choose  ·  ', { cap: 'J' }, ' or ', { cap: 'Enter' }, '  to turn the page']
    : [{ cap: '↑' }, ' ', { cap: '↓' }, '  to choose  ·  ',
      on === 'ps' ? { cap: '✕', fill: '#1b1826', ink: '#8fb6ff', round: true } : { cap: 'A', fill: '#3fae49', ink: '#fff', round: true },
      '  to turn the page'];
  const size = 44, capH = 58;
  g.font = `${size}px ${face('book')}`;
  const capW = (t: string) => Math.max(capH, t.length > 1 ? g.measureText(t).width * 0.8 + 34 : capH);
  const width = bits.reduce((sum, b) => sum + (typeof b === 'string' ? g.measureText(b).width : capW(b.cap) + 4), 0);
  let x = PW / 2 - width / 2;
  const room = PW - 300, k = Math.min(1, room / width);   // keep clear of the border's vines
  g.save();
  g.translate(PW / 2, y);
  g.scale(k, k);
  g.translate(-PW / 2, -y);
  g.textBaseline = 'middle';
  for (const b of bits) {
    if (typeof b === 'string') {
      g.textAlign = 'left';
      g.fillStyle = INK;
      g.font = `${size}px ${face('book')}`;
      g.fillText(b, x, y);
      x += g.measureText(b).width;
      continue;
    }
    const w = capW(b.cap), cx = x + w / 2 + 2;
    g.save();
    g.beginPath();
    if (b.round) g.arc(cx, y, capH / 2, 0, Math.PI * 2);
    else g.roundRect(cx - w / 2, y - capH / 2, w, capH, 10);
    g.fillStyle = 'rgba(29,15,20,0.35)';
    g.translate(2, 4); g.fill(); g.translate(-2, -4);
    g.fillStyle = b.fill ?? '#fbf3dc';
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = '#1d0f14';
    g.stroke();
    g.fillStyle = b.ink ?? INK;
    g.textAlign = 'center';
    if (b.cap === '↑' || b.cap === '↓' || b.cap === '✕') {        // drawn, since the book face has no such letters
      g.translate(cx, y);
      g.beginPath();
      if (b.cap === '✕') {
        g.strokeStyle = b.ink ?? INK; g.lineWidth = 6; g.lineCap = 'round';
        g.moveTo(-12, -12); g.lineTo(12, 12); g.moveTo(12, -12); g.lineTo(-12, 12); g.stroke();
      } else {
        if (b.cap === '↓') g.rotate(Math.PI);
        g.moveTo(0, -18); g.lineTo(16, 2); g.lineTo(6, 2); g.lineTo(6, 18); g.lineTo(-6, 18); g.lineTo(-6, 2); g.lineTo(-16, 2); g.closePath(); g.fill();
      }
    } else {
      g.font = `${b.cap.length > 1 ? 34 : 40}px ${b.round ? 'sans-serif' : face('book')}`;
      if (b.round) g.font = `bold 34px sans-serif`;
      g.fillText(b.cap, cx, y + 3);
    }
    g.restore();
    x += w + 4;
  }
  g.restore();
  g.textBaseline = 'alphabetic';
}

const vertex = /* glsl */ `
  uniform float turn, leaf;
  varying vec2 vUv;
  varying float vBend, vHeight;
  void main() {
    vUv = uv;
    vec3 p = position;
    vBend = 0.0;
    if (leaf > 0.5) {                      // a sheet turning on the spine, its free edge lagging behind
      float u = p.x, W = ${W.toFixed(3)};
      float lag = 0.85 * sin(turn);
      float a0 = turn + lag, c = -2.0 * lag / W;
      float a = a0 + c * u;
      if (abs(c) < 0.001) { p.x = u * cos(turn); p.z = u * sin(turn); }
      else { p.x = (sin(a) - sin(a0)) / c; p.z = -(cos(a) - cos(a0)) / c; }
      p.z += 0.012;
      vBend = sin(a);
    }
    vHeight = p.z;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;

const fragment = /* glsl */ `
  uniform sampler2D front, back;
  uniform float time, leaf, gilt, turn, side;
  varying vec2 vUv;
  varying float vBend, vHeight;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main() {
    bool behind = leaf > 0.5 && !gl_FrontFacing;
    vec4 c = behind ? texture2D(back, vec2(1.0 - vUv.x, vUv.y)) : texture2D(front, vUv);
    float spine = side < 0.0 ? 1.0 - vUv.x : vUv.x;            // distance from the gutter
    if (behind) spine = 1.0 - vUv.x == 0.0 ? 0.0 : vUv.x;
    vec3 col = c.rgb;
    if (leaf < 0.5) col *= 0.62 + 0.38 * smoothstep(0.0, 0.16, spine);     // the dip into the binding
    else col *= 1.0 - 0.45 * vBend * (1.0 - spine * 0.5);                  // the lifted sheet catches less light
    // candlelight: warm, from above left, never quite still
    float flick = 1.0 + 0.035 * sin(time * 9.0) + 0.025 * sin(time * 23.0 + 1.7) + 0.02 * sin(time * 4.3);
    vec2 at = gl_FragCoord.xy / 900.0;
    float lamp = smoothstep(2.2, 0.1, distance(at, vec2(0.55, 0.85)));
    col *= mix(vec3(0.42, 0.30, 0.30), vec3(1.14, 1.02, 0.84), lamp) * flick;
    if (gilt > 0.5 && c.r > 0.55 && c.g > 0.38 && c.b < 0.5) {             // the gold leaf glints as light sweeps it
      float band = smoothstep(0.09, 0.0, abs(fract((vUv.x + vUv.y * 0.6) * 0.5 - time * 0.16) - 0.5));
      col += vec3(1.0, 0.85, 0.45) * band * 0.75 + step(0.996, hash(floor(vUv * 420.0) + floor(time * 5.0))) * 0.8;
    }
    col += (hash(vUv * 900.0) - 0.5) * 0.045;
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`;

function texture(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const painted = (draw: (g: G) => void) => {
  const c = canvas(PW, PH);
  draw(c.getContext('2d')!);
  return texture(c);
};

/** What a page asks of a picture: who, and roughly how they stand (a clip name and which way they face). */
export interface Shot { clip?: string; turn?: number; frame?: number }
/** Draws one fighter's picture for a plate, or nothing yet if it has not arrived. */
export type Panel = (id: CharId, width: number, height: number, shot: Shot) => HTMLCanvasElement | null;
type Plate = Parameters<typeof plateOf>[1];
/** The nearest of the pre-rendered stained-glass poses to what the page wanted. */
const plateKind = (shot: Shot): Plate => {
  const clip = shot.clip ?? 'idle';
  if (clip.startsWith('walk')) return 'walk';
  if (/fight|bounc|boxing|angry/.test(clip) || Math.abs(shot.turn ?? 0) > 1) return 'fight';
  if (clip === 'idle' || clip.startsWith('idle')) return 'stand';
  return 'power';
};

/** The story's pages, as drawing functions: left pages and right pages, in reading order. */
export function leaves(panel: Panel) {
  // the pictures are pen drawings on the page itself: each figure drawn alone at one scale, then laid down
  // side by side on a shared floor, so two or five of them can stand in one picture
  type Figure = { id: CharId; shot: Shot; x: number; shadow?: boolean; size?: number; flip?: boolean };
  const FW = 560, FH = 1000, FLOOR = FH * 0.92;                 // where the feet land in a figure's drawing
  const figure = (g: G, f: Figure, floor: number) => {
    const c = panel(f.id, FW, FH, f.shot);
    if (!c) return;
    const k = f.size ?? 1;
    let art_: HTMLCanvasElement = c;
    if (f.shadow) {                                                    // a silhouette: the drawing filled solid with ink
      art_ = canvas(FW, FH);
      const t = art_.getContext('2d')!;
      t.drawImage(c, 0, 0);
      t.globalCompositeOperation = 'source-in';
      t.fillStyle = '#24100a';
      t.fillRect(0, 0, FW, FH);
    }
    g.save();
    g.globalCompositeOperation = 'multiply';                         // the ink sinks into the paper
    g.translate(f.x, floor);
    if (f.flip) g.scale(-1, 1);
    g.drawImage(art_, (-FW / 2) * k, -FLOOR * k, FW * k, FH * k);
    g.restore();
  };
  // a woodcut-style frame: a doubled, slightly wandering pen line, with a hatched floor and sky inside
  const picture = (g: G, x: number, y: number, w: number, h: number, seed: number, figures: Figure[], floor = y + h * 0.86, moon = true) => {
    const r = dice(seed);
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.strokeStyle = 'rgba(42,19,12,0.5)';
    g.lineCap = 'round';
    for (let yy = y + 30; yy < floor - 120; yy += r(16, 26)) {          // night sky in loose horizontal strokes
      g.lineWidth = r(1, 2.2);
      g.beginPath();
      const from = x + r(-20, w * 0.3);
      g.moveTo(from, yy);
      g.lineTo(from + r(w * 0.3, w), yy + r(-3, 3));
      g.stroke();
    }
    if (moon) {
      const mx = x + w * r(0.68, 0.82), my = y + h * 0.17, mr = h * 0.075;
      g.fillStyle = '#efe0b8';
      g.beginPath();
      g.arc(mx, my, mr * 1.35, 0, 7);
      g.fill();
      g.lineWidth = 4;
      g.strokeStyle = INK;
      g.beginPath();
      g.arc(mx, my, mr, 0, 7);
      g.stroke();
    }
    g.fillStyle = 'rgba(42,19,12,0.12)';
    g.fillRect(x, floor, w, y + h - floor);
    g.strokeStyle = INK;
    for (let k = 0; k < 70; k++) {                                     // the ground, scratched in
      const gx = x + r(0, w), gy = floor + r(4, y + h - floor);
      g.lineWidth = r(1.2, 3);
      g.beginPath();
      g.moveTo(gx, gy);
      g.lineTo(gx + r(20, 70), gy + r(-4, 4));
      g.stroke();
    }
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(x, floor + r(-4, 4));
    for (let k = 1; k <= 8; k++) g.lineTo(x + (w * k) / 8, floor + r(-6, 6));
    g.stroke();
    for (const f of figures) figure(g, f, floor);
    g.restore();
    g.strokeStyle = INK;
    for (const [inset, width] of [[0, 7], [14, 2.5]] as const) {
      g.lineWidth = width;
      g.beginPath();
      const corners: [number, number][] = [[x + inset, y + inset], [x + w - inset, y + inset], [x + w - inset, y + h - inset], [x + inset, y + h - inset]];
      g.moveTo(...corners[0]);
      for (let k = 1; k <= 4; k++) {
        const [ax, ay] = corners[k - 1], [bx, by] = corners[k % 4];
        g.quadraticCurveTo((ax + bx) / 2 + r(-4, 4), (ay + by) / 2 + r(-4, 4), bx, by);
      }
      g.stroke();
    }
  };
  // a short line of the tale, big, under a drop cap, with a small pen vignette beneath it
  const tale = (g: G, text: string, seed: number, vignette: Figure[]) => {
    const y = story(g, text, 260, 80);
    picture(g, 230, Math.max(y + 40, 760), PW - 460, 400, seed, vignette, undefined, false);
  };
  const page = (seed: number, draw: (g: G) => void) => (g: G) => { parchment(g, seed); border(g, seed + 3); draw(g); scuff(g, PW, PH, seed, 0.3); };
  const side = Math.PI / 2;                                            // turned to walk across the page

  const lefts = [
    page(11, (g) => {
      tale(g, "Every tale has a happy end, but who gets it? That is the trouble, friend.", 3, [
        { id: 'snowwhite', shot: { clip: 'walkF', frame: 10, turn: side }, x: 335, shadow: true, size: 0.29 },
        { id: 'goldilocks', shot: { clip: 'walkF', frame: 24, turn: side }, x: 422, shadow: true, size: 0.29 },
        { id: 'redhood', shot: { clip: 'walkF', frame: 4, turn: side }, x: 510, shadow: true, size: 0.29 },
        { id: 'star', shot: { clip: 'walkF', frame: 16, turn: side }, x: 598, shadow: true, size: 0.29 },
        { id: 'pan', shot: { clip: 'walkF', frame: 30, turn: side }, x: 685, shadow: true, size: 0.29 },
      ]);
    }),
    page(31, (g) => {
      tale(g, 'So tonight they tore out of the page, to settle the matter on the stage.', 5, [
        { id: 'pan', shot: { clip: 'idle~floating', frame: 20, turn: 0.9 }, x: 430, size: 0.32 },
        { id: 'snowwhite', shot: { clip: 'idle', frame: 30, turn: -0.7 }, x: 600, size: 0.33 },
      ]);
    }),
    page(51, (g) => {
      tale(g, 'One fight each, and one alone stays to take the book as their own.', 7, [
        { id: 'redhood', shot: { clip: 'idle~angry', frame: 20, turn: side }, x: 360, shadow: true, size: 0.34 },
        { id: 'star', shot: { clip: 'idle', frame: 40, turn: -side }, x: 660, shadow: true, size: 0.34 },
      ]);
    }),
    page(71, (g) => {
      // the whole cast at once, painted on the page: whoever is still locked stands there as a black cut-out
      const x = 92, y = 330, w = PW - 184, h = Math.round((w * 9) / 16), r = dice(71);
      g.textAlign = 'center';
      g.font = `100px ${face('book')}`;
      g.fillStyle = RED;
      g.fillText('The Cast', PW / 2, 255);
      const edge = (grow: number) => {                          // a hand-torn edge round the picture
        g.beginPath();
        const along = (x0: number, y0: number, x1: number, y1: number, nx: number, ny: number) => {
          const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 14);
          for (let k = 0; k < n; k++) {
            const t = k / n, d = grow + (r() - 0.5) * 7;
            g.lineTo(x0 + (x1 - x0) * t + nx * d, y0 + (y1 - y0) * t + ny * d);
          }
        };
        along(x, y, x + w, y, 0, -1); along(x + w, y, x + w, y + h, 1, 0); along(x + w, y + h, x, y + h, 0, 1); along(x, y + h, x, y, -1, 0);
        g.closePath();
      };
      g.save();
      g.fillStyle = 'rgba(42,19,12,0.45)';                      // its shadow on the page
      g.translate(10, 14);
      edge(6);
      g.fill();
      g.restore();
      g.save();
      edge(0);
      g.clip();
      if (chapterArt.complete && chapterArt.naturalWidth) g.drawImage(chapterArt, x - 8, y - 8, w + 16, h + 16);
      else { g.fillStyle = '#1b2a3f'; g.fillRect(x, y, w, h); }
      g.restore();
      g.lineWidth = 7;
      g.strokeStyle = INK;
      g.lineJoin = 'round';
      edge(0);
      g.stroke();
      g.save();                                                 // and a swipe of red paint for the caption
      g.translate(PW / 2, y + h + 130);
      g.rotate(-0.025);
      g.drawImage(gritCanvas('#7a1218', 23), -380, -86, 760, 150);
      g.drawImage(gritCanvas('#8f1d22', 29), -372, -82, 744, 144);
      g.font = `74px ${face('book')}`;
      g.fillStyle = '#fffaf0';
      g.fillText('Pick a fighter.', 0, 12);
      g.restore();
      caption(g, 'A shadow sleeps. Win, and wake it.', PH - 150, 44);
    }),
  ];
  const rights = [
    page(21, (g) => {
      picture(g, 130, 170, PW - 260, 1000, 21, [
        { id: 'goldilocks', shot: { clip: 'idle~fighting-idle', frame: 30, turn: 1.25 }, x: 340, size: 0.92 },
        { id: 'redhood', shot: { clip: 'idle~bouncing-fight-idle', frame: 12, turn: -1.25 }, x: 680, size: 0.92 },
      ]);
    }),
    page(41, (g) => {
      picture(g, 130, 170, PW - 260, 1000, 41, [
        { id: 'star', shot: { clip: 'idle', frame: 10, turn: -side }, x: 820, shadow: true, size: 0.62 },
        { id: 'snowwhite', shot: { clip: '236S', frame: 18, turn: 1.1 }, x: 345, size: 0.8 },
        { id: 'pan', shot: { clip: 'superIntro', frame: 55, turn: -0.9 }, x: 640, size: 0.74 },
      ]);
    }),
    page(61, (g) => {
      picture(g, 130, 170, PW - 260, 1000, 61, [
        { id: 'redhood', shot: { clip: 'superIntro', frame: 70, turn: 0.5 }, x: PW / 2, size: 1.0 },
      ]);
    }),
  ];
  return { lefts, rights };
}

export class Book {
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.1, 40);
  private sheets: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>[] = [];
  // the pages are painted when first needed (and in the background, one at a time, after the book is open), not all at once at the start
  private leftDraws: ((g: G) => void)[] = [];
  private rightDraws: ((g: G) => void)[] = [];
  private leftMaps = new Map<number, THREE.Texture>();
  private rightMaps = new Map<number, THREE.Texture>();
  private warming = 0;
  private cover: THREE.Texture;
  private menu = canvas(PW, PH);
  private menuMap: THREE.CanvasTexture;
  private stills: { left: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; right: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> };
  private turning: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private board: THREE.Mesh;
  /** How many leaves have gone over; 0 is the closed book, the last is the menu. */
  private at = 0;
  private motion = 0;           // progress of the leaf now turning, 0 = none
  private since = 0;
  private time = 0;
  private dust: THREE.Points;
  choice = 0;

  constructor(private renderer: THREE.WebGLRenderer) {
    performance.mark('book:start');
    this.cover = painted(coverArt);
    performance.mark('book:cover');
    this.menuMap = texture(this.menu);
    this.drawMenu();
    performance.mark('book:menu');
    this.paintLeaves();

    const sheet = (leafed: boolean) => {
      const geometry = new THREE.PlaneGeometry(W, H, leafed ? 64 : 1, 1).translate(W / 2, 0, 0);
      const material = new THREE.ShaderMaterial({
        vertexShader: vertex, fragmentShader: fragment, side: leafed ? THREE.DoubleSide : THREE.FrontSide,
        uniforms: { front: { value: this.cover }, back: { value: this.cover }, time: { value: 0 }, leaf: { value: leafed ? 1 : 0 }, gilt: { value: 0 }, turn: { value: 0 }, side: { value: 1 } },
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      this.sheets.push(mesh);
      return mesh;
    };
    this.stills = { left: sheet(false), right: sheet(false) };
    this.stills.left.geometry.translate(-W, 0, 0);
    this.stills.left.material.uniforms.side.value = -1;
    this.turning = sheet(true);

    // the leather boards under the pages, the block of leaves at the edges, and the table
    const leather = new THREE.MeshBasicMaterial({ color: 0x2a0c08 });
    this.board = new THREE.Mesh(new THREE.PlaneGeometry(1, H + 0.14), leather);
    this.board.position.z = -0.06;
    this.scene.add(this.board);
    const r = dice(7);
    performance.mark('book:sheets');
    const street = wall({ width: 2400, height: 1600, seed: 31, clouds: [[0.3, 0.42, 0.2, '#8f7bff'], [0.72, 0.6, 0.22, '#e8323c']] });
    performance.mark('book:wall');
    const wood = new THREE.Mesh(new THREE.PlaneGeometry(6, 4), new THREE.MeshBasicMaterial({ map: texture(street) }));
    wood.position.z = -0.12;
    this.scene.add(wood);

    const motes = new Float32Array(150 * 3);
    for (let i = 0; i < 150; i++) motes.set([r(-2.6, 2.6), r(-1.6, 1.6), r(0.1, 1.1)], i * 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(motes, 3));
    this.dust = new THREE.Points(geometry, new THREE.PointsMaterial({ color: 0xffd9a0, size: 0.012, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.scene.add(this.dust);
    this.settle();
    performance.mark('book:settled');
  }

  /** The story leaves, drawn with whichever fighters have arrived: the book opens at once, and the pictures are
   *  inked in again when the rest of the cast has loaded. */
  private paintLeaves() {
    // the pictures are stained-glass plates drawn ahead of time, so the book needs no fighter to be loaded; mirrored when the page turns them the other way
    const panel: Panel = (id, width, height, shot) => {
      const plate = plateOf(id, plateKind(shot));
      if (!ready(plate)) return null;
      const c = canvas(width, height), g = c.getContext('2d')!;
      if ((shot.turn ?? 0) < 0) { g.translate(width, 0); g.scale(-1, 1); }
      g.drawImage(plate, 0, 0, width, height);
      return c;
    };
    const pages = leaves(panel);
    for (const t of [...this.leftMaps.values(), ...this.rightMaps.values()]) t.dispose();
    this.leftMaps.clear();
    this.rightMaps.clear();
    this.leftDraws = pages.lefts;
    this.rightDraws = pages.rights;
  }
  private leftAt(i: number) {
    let t = this.leftMaps.get(i);
    if (!t && this.leftDraws[i]) this.leftMaps.set(i, (t = painted(this.leftDraws[i]!)));
    return t;
  }
  private rightAt(i: number) {
    if (i >= this.rightDraws.length) return this.menuMap;
    let t = this.rightMaps.get(i);
    if (!t) this.rightMaps.set(i, (t = painted(this.rightDraws[i]!)));
    return t;
  }
  /** Paints the pages nobody has asked for yet, one at a time with a rest between, so turning a leaf never has to wait. */
  warm() {
    clearTimeout(this.warming);
    const next = () => {
      const l = this.leftDraws.findIndex((_, i) => !this.leftMaps.has(i)), r = this.rightDraws.findIndex((_, i) => !this.rightMaps.has(i));
      if (l < 0 && r < 0) return;
      if (r >= 0) this.rightAt(r); else this.leftAt(l);
      this.warming = window.setTimeout(next, 90);
    };
    this.warming = window.setTimeout(next, 250);
  }
  /** Draws the pictures in once the fighters have loaded. */
  fill() {
    this.paintLeaves();
    this.settle();
    this.warm();
  }

  private get leaves() { return this.rightDraws.length + 1; }         // the cover and each story leaf
  get onMenu() { return this.at >= this.leaves && this.motion === 0; }
  get closed() { return this.at === 0 && this.motion === 0; }

  private device: Device = 'keys';
  /** Redraw the menu's how-to line for the keyboard or the pad just picked up. */
  /** Draws the menu page again, as after the settings change. */
  refresh() { this.drawMenu(); }
  relabel(on: Device) {
    if (on === this.device) return;
    this.device = on;
    this.drawMenu();
  }

  private drawMenu() {
    menuPage(this.menu.getContext('2d')!, this.choice, this.device);
    this.menuMap.needsUpdate = true;
  }

  select(i: number) {
    const next = (i + CHOICES.length) % CHOICES.length;
    if (next === this.choice) return;
    this.choice = next;
    this.drawMenu();
  }

  /** Which chapter is under this screen point, if any. */
  pick(x: number, y: number): number | null {
    if (!this.onMenu) return null;
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((x / window.innerWidth) * 2 - 1, 1 - (y / window.innerHeight) * 2), this.camera);
    const hit = ray.intersectObject(this.stills.right)[0];
    if (!hit?.uv) return null;
    const i = Math.round(((1 - hit.uv.y) * PH - MENU_TOP) / MENU_STEP);
    return i >= 0 && i < CHOICES.length ? i : null;
  }

  /** Turn the next leaf (or finish the one in the air). */
  next() {
    if (this.motion > 0) this.motion = Math.max(this.motion, 0.85);
    else if (this.at < this.leaves) this.motion = 1e-4;
  }

  /** Straight to the menu spread. */
  skip() {
    this.at = this.leaves;
    this.motion = 0;
    this.settle();
  }

  /** What lies flat when nothing is moving, and what is on the two faces of the leaf in the air. */
  private settle() {
    const { left, right } = this.stills, n = this.at, turning = this.motion > 0;
    left.visible = n > 0;
    right.visible = n + (turning ? 1 : 0) < this.leaves || !turning;
    if (n > 0) left.material.uniforms.front.value = this.leftAt(n - 1);
    const under = turning ? n : n - 1;                            // the right page revealed, or showing
    right.material.uniforms.front.value = n === 0 && !turning ? this.cover : this.rightAt(Math.min(under, this.leaves - 1));
    right.material.uniforms.gilt.value = n === 0 && !turning ? 1 : 0;
    this.turning.visible = turning;
    if (turning) {
      const m = this.turning.material.uniforms;
      m.front.value = n === 0 ? this.cover : this.rightAt(n - 1);
      m.back.value = this.leftAt(n);
      m.gilt.value = n === 0 ? 1 : 0;
    }
  }

  draw(dt: number) {
    this.time += dt;
    this.since += dt;
    if (this.motion > 0) {
      this.motion = Math.min(1, this.motion + dt / (this.at === 0 ? 1.7 : 1.15));
      if (this.motion >= 1) {
        this.motion = 0;
        this.at++;
        this.since = 0;
      }
    } else if (this.at > 0 && this.at < this.leaves && this.since > 5.5) this.next();
    this.settle();

    const t = this.motion, eased = t * t * (3 - 2 * t);
    this.turning.material.uniforms.turn.value = eased * Math.PI;
    for (const sheet of this.sheets) sheet.material.uniforms.time.value = this.time;

    // closed, the book sits in the middle; open, its spine does
    const open = this.at === 0 ? eased : 1;
    this.board.scale.x = W * (1 + open) + 0.14;
    this.board.position.x = (W / 2) * (1 - open);
    const half = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const fit = Math.max((H * 0.56) / half, (W * (0.62 + 0.52 * open)) / (half * this.camera.aspect));
    const breathe = Math.sin(this.time * 0.35) * 0.05;
    const x = (W / 2) * (1 - open);
    this.camera.position.set(x + breathe * 0.5, -fit * 0.24, fit);
    this.camera.lookAt(x, -0.02, 0);
    const positions = this.dust.geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      let y = positions.getY(i) + dt * (0.03 + (i % 5) * 0.008);
      if (y > 1.6) y = -1.6;
      positions.setY(i, y);
      positions.setX(i, positions.getX(i) + Math.sin(this.time * 0.6 + i) * dt * 0.02);
    }
    positions.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
  }

  resize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
  }
}

/** A cover, a story page and the chapter list, painted flat: what the UI lab shows. */
export function samplePages(): HTMLCanvasElement[] {
  const draw = (fn: (g: G) => void) => {
    const c = canvas(PW, PH);
    fn(c.getContext('2d')!);
    return c;
  };
  return [
    draw(coverArt),
    draw((g) => {
      parchment(g, 11);
      border(g, 14);
      const y = story(g, 'Once upon a time, every story ended the same way. Someone was rescued, someone was punished, and nobody was ever asked.', 230, 66);
      fleuron(g, PW / 2, y + 80);
    }),
    draw((g) => menuPage(g, 0)),
    draw((g) => menuPage(g, 1, 'xbox')),
    draw((g) => menuPage(g, 2, 'ps')),
  ];
}

