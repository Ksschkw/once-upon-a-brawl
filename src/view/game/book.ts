// The opening: a leather storybook in candlelight. Its cover swings open, the pages turn through the tale,
// and the last spread is the main menu. Pages are painted on canvas; a shader lights and curls them.
import fist from './fist.json';
import { DIFFICULTY_NAME, getDifficulty } from '../cpu';
import * as THREE from 'three';
import { scrawl, scuff, wall } from '../graffiti';
import { face } from '../fonts';
import { Verse, mine, ready, storyArt } from '../paint';
import { gritCanvas } from './clash';
import { Device } from '../pads';

const PW = 1024, PH = 1400;            // one page, in canvas pixels
const W = 1.5, H = W * (PH / PW);      // and in the world

type G = CanvasRenderingContext2D;
const INK = '#2a130c', RED = '#8f1d22', GOLD = '#d9a43c';

/** The cover's fist, as outlines: [x, y] from the middle of the emblem. The fist is traced from a CC0 drawing on Wikimedia Commons. */
const FIST = fist as unknown as { solid: [number, number][][] };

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

/** Set the book face at `size`, or smaller where the text would run wider than `room`. */
function fit(g: G, text: string, size: number, room: number) {
  g.font = `${size}px ${face('book')}`;
  const wide = g.measureText(text).width;
  if (wide > room) g.font = `${(size * room) / wide}px ${face('book')}`;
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

/** The cover's emblem, tooled in gold: a clenched fist. */
function medallion(g: G, cx: number, cy: number, R: number) {
  const well = g.createRadialGradient(cx, cy - R * 0.2, R * 0.1, cx, cy, R);
  well.addColorStop(0, 'rgba(150,34,20,0.5)');
  well.addColorStop(1, 'rgba(10,0,0,0.5)');
  g.save();
  g.fillStyle = well;
  g.beginPath(); g.arc(cx, cy, R - 18, 0, Math.PI * 2); g.fill();
  g.restore();
  const GROOVE = '#2a0b06', tilt = ([x, y]: [number, number]): [number, number] => [cx + x * 1.14, cy + y * 1.14];
  const trace = (g: G, pts: [number, number][], at: typeof tilt) => { g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...at(p))); g.closePath(); };
  const groove = (list: [number, number][][], at: typeof tilt, width: number) => {                   // dark leather left standing round each piece
    g.save();
    g.strokeStyle = g.fillStyle = GROOVE; g.lineWidth = width; g.lineJoin = 'round';
    for (const pts of list) { trace(g, pts, at); g.stroke(); g.fill(); }
    g.restore();
  };
  const gold = (list: [number, number][][], at: typeof tilt) => tooled(g, (c) => { for (const pts of list) { trace(c, pts, at); c.fill(); } }, cy - R, cy + R);

  tooled(g, (c) => {
    c.lineWidth = 10;
    c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.stroke();
    c.lineWidth = 3;
    c.beginPath(); c.arc(cx, cy, R - 18, 0, Math.PI * 2); c.stroke();
  }, cy - R, cy + R);
  groove(FIST.solid, tilt, 24);
  gold(FIST.solid, tilt);
}

export interface Choice { id: string; numeral: string; label: string; sub: string }
export const CHOICES: Choice[] = [
  { id: 'story', numeral: 'I', label: 'The Storybook', sub: 'five chapters, one fight each' },
  { id: 'cpu', numeral: 'II', label: 'Challenge a Rival', sub: 'one player against the book' },
  { id: 'versus', numeral: 'III', label: 'Two Readers', sub: 'two players side by side' },
  { id: 'lessons', numeral: 'IV', label: 'The Lesson Book', sub: 'learn the craft in the practice room' },
  { id: 'settings', numeral: 'V', label: 'Settings', sub: 'how hard the rival fights, and the sound' },
];
/** The developer rooms: only on the author's own machine (`npm run dev`) with ?desk in the address, never on the menu a player sees. */
if (import.meta.env?.DEV && new URLSearchParams(location.search).has('desk')) CHOICES.push({ id: 'desk', numeral: 'VI', label: "The Writer's Desk", sub: 'developer rooms' });
const LESSONS = CHOICES.findIndex((c) => c.id === 'lessons'), BEGUN = 'brawl.begun';
/** Nobody has played here yet: the menu opens on the lessons, with a tag on them. */
export const newcomer = () => { try { return !localStorage.getItem(BEGUN); } catch { return false; } };
export const begin = () => { try { localStorage.setItem(BEGUN, '1'); } catch { /* not kept */ } };
const MENU_TOP = 392, MENU_STEP = 156;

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
      g.drawImage(gritCanvas('#7a1218', 3 + i), 96, -84, PW - 150, 186);
      g.drawImage(gritCanvas('#8f1d22', 40 + i), 104, -80, PW - 170, 178);      // a second pass fills the gaps between the bristles
      g.restore();
    }
    g.textAlign = 'center';
    g.lineJoin = 'round';
    const chosen = i === at;
    // the chosen chapter in paper-white on the red, the same size as the rest
    fit(g, c.label, 88, PW - 420);
    g.fillStyle = chosen ? '#fffaf0' : INK;
    g.fillText(c.label, PW / 2 + 44, y + 4);
    const tagged = i === LESSONS && newcomer();       // first visit: a solid gold strip takes the place of this row's own small print, so it covers nobody else's
    if (tagged) {
      g.save();
      g.translate(PW / 2 + 44, y + 47);
      g.rotate(-0.012);
      g.fillStyle = '#2a130c';
      g.fillRect(-322, -31, 652, 68);
      g.fillStyle = '#f7bd3c';
      g.fillRect(-326, -35, 652, 68);
      g.restore();
    }
    fit(g, tagged ? '★ New here? Start with this! ★' : c.sub, tagged ? 58 : 54, tagged ? 610 : PW - 420);
    g.fillStyle = tagged ? '#2a130c' : chosen ? '#ffe9b8' : '#6d4a32';
    g.fillText(tagged ? '★ New here? Start with this! ★' : c.sub, PW / 2 + 44, y + 64);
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

/** A picture pasted into the book: a hand-torn edge, its shadow on the page and an inked line round it. */
function mounted(g: G, image: HTMLImageElement, x: number, y: number, w: number, h: number, seed: number) {
  const r = dice(seed), edge: [number, number][] = [];
  const along = (x0: number, y0: number, x1: number, y1: number, nx: number, ny: number) => {
    const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 14);
    for (let k = 0; k < n; k++) {
      const s = k / n, d = r(0, 7);
      edge.push([x0 + (x1 - x0) * s + nx * d, y0 + (y1 - y0) * s + ny * d]);
    }
  };
  along(x, y, x + w, y, 0, -1); along(x + w, y, x + w, y + h, 1, 0); along(x + w, y + h, x, y + h, 0, 1); along(x, y + h, x, y, -1, 0);
  const trace = () => { g.beginPath(); for (const [px, py] of edge) g.lineTo(px, py); g.closePath(); };
  g.save();
  g.translate(9, 12);
  g.fillStyle = 'rgba(42,19,12,0.45)';
  trace();
  g.fill();
  g.restore();
  g.fillStyle = '#1b1430';
  trace();
  g.fill();
  if (ready(image)) g.drawImage(image, x, y, w, h);             // whole, never cropped: the torn edge lies outside it
  g.lineWidth = 9;
  g.lineJoin = 'round';
  g.strokeStyle = INK;
  trace();
  g.stroke();
}

/** A verse set line for line, the rhymes kept at the line ends, under a red initial. */
function verse(g: G, lines: string[], middle: number, size = 66) {
  const lead = size * 1.32, top = middle - ((lines.length - 1) * lead) / 2;
  g.textBaseline = 'alphabetic';
  g.textAlign = 'left';
  let wide = 0;
  g.font = `${size}px ${face('book')}`;
  for (const line of lines) wide = Math.max(wide, g.measureText(line).width);
  const room = PW - 230, k = Math.min(1, room / wide);
  const left = PW / 2 - (wide * k) / 2;
  lines.forEach((line, i) => {
    const y = top + i * lead + size * 0.32;
    let x = left;
    if (i === 0) {
      g.font = `${size * 1.75 * k}px ${face('book')}`;
      g.fillStyle = RED;
      g.fillText(line[0]!, x, y);
      x += g.measureText(line[0]!).width + 3;
      line = line.slice(1);
    }
    g.font = `${size * k}px ${face('book')}`;
    g.fillStyle = INK;
    g.fillText(line, x, y);
  });
}

/** The story's pages, as drawing functions: left pages and right pages, in reading order. The last left page faces the menu. */
export function leaves() {
  const page = (seed: number, draw: (g: G) => void) => (g: G) => { parchment(g, seed); border(g, seed + 3); draw(g); scuff(g, PW, PH, seed, 0.3); };
  const told = (seed: number, name: Verse, lines: string[], size?: number) => page(seed, (g) => {
    mounted(g, storyArt[name], 132, 130, PW - 264, PW - 264, seed);
    verse(g, lines, 1102, size);
  });
  return {
    lefts: [
      told(11, 'hall', ['The best of the land came,', 'hand in hand,', 'to the Queen\'s great hall,', 'as she had planned.']),
      told(31, 'wishes', ['Some wanted it jolly,', 'some wanted it cold,', 'some wanted it young,', 'and some wanted it old.']),
      told(51, 'last', ['One fight each,', 'till one stands tall.', 'The brawl of a lifetime.', 'Last one wins it all.']),
      page(71, (g) => { const h = PH - 112, w = (h * 9) / 16; mounted(g, storyArt.cast, (PW - w) / 2, 56, w, h, 71); }),
    ],
    rights: [
      told(21, 'treason', ['But treason! The Queen', 'lay dead on the floor.', 'Who\'ll wear the crown', 'and rule once more?']),
      told(41, 'torn', ['Nobody would share it,', 'nobody would yield,', 'so they tore out of their tales', 'and took to the field.']),
      page(61, (g) => { const h = PH - 250, w = (h * 9) / 13; mounted(g, storyArt.brawl, (PW - w) / 2, 125, w, h, 61); }),
    ],
  };
}

/** A blank page of the book, for the screens that are laid out in HTML. */
let sheetUrl = '';
export function pageUrl() {
  if (!sheetUrl) {
    const c = canvas(PW, PH), g = c.getContext('2d')!;
    parchment(g, 404);
    border(g, 8);
    scuff(g, PW, PH, 21, 0.3);
    sheetUrl = c.toDataURL('image/jpeg', 0.9);
  }
  return sheetUrl;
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
  private inked = false;        // the menu is drawn once the book is open, or when its leaf comes up, whichever is first
  private stills: { left: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; right: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> };
  private turning: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private board: THREE.Mesh;
  /** How many leaves have gone over; 0 is the closed book, the last is the menu. */
  private at = 0;
  private motion = 0;           // progress of the leaf now turning, 0 = none
  private way = 1;              // which way that leaf is going: 1 on, -1 back
  private time = 0;
  private dust: THREE.Points;
  choice = newcomer() ? LESSONS : 0;

  constructor(private renderer: THREE.WebGLRenderer) {
    performance.mark('book:start');
    this.cover = painted(coverArt);
    performance.mark('book:cover');
    this.menuMap = texture(this.menu);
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

  /** The story leaves: the book opens at once, and they are inked in again when their pictures have arrived. */
  private paintLeaves() {
    const pages = leaves();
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
    if (i >= this.rightDraws.length) { if (!this.inked) this.drawMenu(); return this.menuMap; }
    let t = this.rightMaps.get(i);
    if (!t) this.rightMaps.set(i, (t = painted(this.rightDraws[i]!)));
    return t;
  }
  /** Paints the pages nobody has asked for yet, one at a time with a rest between, so turning a leaf never has to wait. */
  warm() {
    clearTimeout(this.warming);
    const next = () => {
      const l = this.leftDraws.findIndex((_, i) => !this.leftMaps.has(i)), r = this.rightDraws.findIndex((_, i) => !this.rightMaps.has(i));
      if (l < 0 && r < 0 && this.inked) return;
      if (l < 0 && r < 0) this.drawMenu(); else if (r >= 0) this.rightAt(r); else this.leftAt(l);
      this.warming = window.setTimeout(next, 90);
    };
    this.warming = window.setTimeout(next, 250);
  }
  /** Draws the pictures in once they have loaded. */
  fill() {
    this.paintLeaves();
    this.settle();
    this.warm();
  }

  private get leaves() { return this.rightDraws.length + 1; }         // the cover and each story leaf
  /** Which opening of the book is showing, or being turned to: 0 is the shut cover, 1 the first two pages. */
  get spread() { return this.direct ? this.leaves : this.at + (this.motion > 0 && this.way > 0 ? 1 : 0); }
  get onMenu() { return this.at >= this.leaves && this.motion === 0; }
  get closed() { return this.at === 0 && this.motion === 0; }

  private device: Device = 'keys';
  /** Redraw the menu's how-to line for the keyboard or the pad just picked up. */
  /** Draws the menu page again, as after the settings change. */
  refresh() { if (this.inked) this.drawMenu(); }
  relabel(on: Device) {
    if (on === this.device) return;
    this.device = on;
    this.refresh();
  }

  private drawMenu() {
    this.inked = true;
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
    if (this.motion > 0) { if (this.way > 0) this.motion = Math.max(this.motion, 0.85); else this.way = 1; }
    else if (this.at < this.leaves) { this.way = 1; this.motion = 1e-4; }
  }
  /** Turn a leaf back over; false if the book is shut already. */
  back() {
    this.direct = false;
    if (this.motion > 0) { if (this.way < 0) this.motion = Math.min(this.motion, 0.15); else this.way = -1; return true; }
    if (this.at === 0) return false;
    this.at--;
    this.way = -1;
    this.motion = 1 - 1e-4;
    return true;
  }
  /** Open somewhere in the story, between the cover and the menu. */
  get reading() { return !this.closed && !this.onMenu; }
  /** Whether this screen point is on the left-hand page. */
  onLeft(x: number, y: number) {
    if (this.at === 0) return false;
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((x / window.innerWidth) * 2 - 1, 1 - (y / window.innerHeight) * 2), this.camera);
    return ray.intersectObject(this.stills.left).length > 0;
  }

  private direct = false;                                       // the leaf in the air goes straight to the menu
  /** On to the menu past whatever is left to read: its leaf turns, so the menu is uncovered and not just there. */
  hurry() {
    if (this.onMenu) return;
    this.direct = true;
    this.way = 1;
    this.motion ||= 1e-4;
  }
  /** Straight to the menu spread. */
  skip() {
    this.direct = false;
    this.at = this.leaves;
    this.motion = 0;
    this.settle();
  }

  /** What lies flat when nothing is moving, and what is on the two faces of the leaf in the air. */
  private settle() {
    const { left, right } = this.stills, n = this.at, turning = this.motion > 0;
    left.visible = n > 0;
    right.visible = true;                                          // the menu lies ready under the last leaf, and is seen as it lifts
    if (n > 0) left.material.uniforms.front.value = this.leftAt(n - 1);
    const under = this.direct ? this.leaves - 1 : turning ? n : n - 1;                            // the right page revealed, or showing
    right.material.uniforms.front.value = n === 0 && !turning ? this.cover : this.rightAt(Math.min(under, this.leaves - 1));
    right.material.uniforms.gilt.value = n === 0 && !turning ? 1 : 0;
    this.turning.visible = turning;
    if (turning) {
      const m = this.turning.material.uniforms;
      m.front.value = n === 0 ? this.cover : this.rightAt(n - 1);
      m.back.value = this.leftAt(this.direct ? this.leaves - 1 : n);
      m.gilt.value = n === 0 ? 1 : 0;
    }
  }

  draw(dt: number) {
    this.time += dt;
    if (this.motion > 0) {
      this.motion = Math.min(1, this.motion + (this.way * dt) / (this.at === 0 ? 1.7 : 1.15));
      if (this.motion >= 1 || this.motion <= 0) {
        if (this.way > 0) this.at = this.direct ? this.leaves : this.at + 1;
        this.direct = false;
        this.motion = 0;
      }
    }                                                             // a page stays open until the reader turns it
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
    draw(leaves().lefts[0]!),
    draw(leaves().lefts[3]!),
    draw((g) => menuPage(g, 0)),
    draw((g) => menuPage(g, 1, 'xbox')),
    draw((g) => menuPage(g, 2, 'ps')),
  ];
}

