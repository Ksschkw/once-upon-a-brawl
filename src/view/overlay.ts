// Everything laid over the picture: flashes, speed lines, cinema bars, sprayed move names and callouts.
import './ui.css';
import { face, loadFaces, Role } from './fonts';
import { lettering } from './lettering';
import { artReady, dice } from './paint';

const el = (cls: string, tag = 'div') => {
  const node = document.createElement(tag);
  node.className = `fx ${cls}`;
  document.body.append(node);
  return node;
};

/** Ready the lettering and the pictures before anything is painted with them on a canvas. */
export async function fonts() {
  await Promise.all([artReady(), loadFaces()]);
}


/** A broad swipe of the roller laid behind big words: ragged top and bottom, dry bristle streaks and tails at both ends. */
function swipeBand(width: number, height: number, ink: string, edge: string, seed: number) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(width);
  c.height = Math.ceil(height);
  const g = c.getContext('2d')!, r = dice(seed * 53 + 11), step = height * 0.09, half = height * 0.36, mid = height / 2;
  const x0 = width * 0.04, x1 = width * 0.96;
  const edgeLine = (dy: number, colour: string) => {
    g.fillStyle = colour;
    g.beginPath();
    g.moveTo(x0 - r(0, half * 0.5), mid - half * 0.4 + dy);
    for (let x = x0; x <= x1; x += step) g.lineTo(x, mid - half + dy + r(-half * 0.1, half * 0.08));
    g.lineTo(x1 + r(half * 0.4, half * 1.1), mid - half * 0.3 + dy);
    for (let x = x1; x >= x0; x -= step) g.lineTo(x, mid + half + dy + r(-half * 0.08, half * 0.12));
    g.lineTo(x0 - r(half * 0.3, half * 0.9), mid + half * 0.4 + dy);
    g.fill();
  };
  edgeLine(half * 0.16, edge);                       // the second pass, a little lower, shows beneath as a coloured lip
  edgeLine(-half * 0.04, ink);
  g.strokeStyle = '#ffffff22';                       // bristle streaks along the stroke
  g.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const y = mid + r(-half, half), from = r(x0, x1 * 0.6);
    g.lineWidth = r(1, height * 0.018 + 1);
    g.beginPath();
    g.moveTo(from, y);
    g.lineTo(from + r(width * 0.1, width * 0.5), y + r(-2, 2));
    g.stroke();
  }
  return c;
}

/** The same canvas copied, so a cached picture can be hung up twice. */
const copyOf = (from: HTMLCanvasElement) => {
  const c = document.createElement('canvas');
  c.width = from.width;
  c.height = from.height;
  c.getContext('2d')!.drawImage(from, 0, 0);
  return c;
};

/** Slammed in out of the depth of the picture: from far back and turned away, past where it rests, then settling
 *  at its own lean, which the CSS keeps it at (--lean). */
const sprayOn = (node: Element, ms = 210) => {
  const lean = getComputedStyle(node).getPropertyValue('--lean').trim() || 'rotateY(0deg)';
  return node.animate([
    { transform: `perspective(900px) translateZ(-1400px) ${lean} rotateY(-30deg)`, opacity: 0 },
    { transform: `perspective(900px) translateZ(90px) ${lean}`, opacity: 1, offset: 0.65 },
    { transform: `perspective(900px) ${lean}` },
  ], { duration: ms * 1.6, easing: 'cubic-bezier(.2,.8,.3,1)' });
};

/** Where each kind of words' lines run away to: below and toward the middle of the screen, so they stand over us. */
const VP: Record<string, [number, number]> = { shout: [0.5, 2.6], left: [1.4, 2.2], right: [-0.4, 2.2], card: [0.5, -1.8], tag: [0.5, 2.4] };

export interface Title { id: string; name: string; move: string; aura: string; art?: HTMLCanvasElement; right: boolean }

export class Overlay {
  private flash = el('flash');
  private lines = el('lines');
  private bars = [el('bar top'), el('bar bottom')];
  private banner = el('banner');
  private board = el('callout');
  private shout = el('shout');
  private small = [el('special p1'), el('special p2')];
  private tags: { node: HTMLElement; timer: number }[] = [];
  private shown = '';
  private carded = '';
  private cache = new Map<string, HTMLCanvasElement>();

  /** Lettering sized against the window, painted once per wording. */
  private paint(text: string, vh: number, colour: string, role: Role, sub?: string, stroke = true, vp?: [number, number], length = 0.16) {
    const font = face(role);
    const size = Math.round((vh / 100) * window.innerHeight * (window.devicePixelRatio || 1));
    const key = `${text}|${size}|${colour}|${font}|${sub}|${stroke}|${vp}|${length}`;
    let made = this.cache.get(key);
    if (!made) this.cache.set(key, (made = lettering(text, { size, colour, font, sub, stroke, widest: window.innerWidth * (window.devicePixelRatio || 1) * 0.62, depth: vp && { vp, length } })));
    const copy = copyOf(made);
    copy.style.width = `${made.width / (window.devicePixelRatio || 1)}px`;
    return copy;
  }

  screenFlash(colour: string, strength: number) {
    this.flash.style.background = colour;
    this.flash.animate([{ opacity: strength }, { opacity: 0 }], { duration: 260, easing: 'ease-out' });
  }

  /** The announcer, across the middle; an empty string takes it away. Saying the same words again does nothing. */
  say(text: string, accent = '#c22a35') {
    if (text === this.shown) return;
    this.shown = text;
    this.board.replaceChildren();
    if (!text) return;
    const words = this.paint(text, 13, accent, /K\.O|TIME|DEFEAT|DOWN/.test(text) ? 'ko' : 'shout', undefined, true, VP.shout, 0.14);
    const seed = [...text].reduce((n, ch) => n + ch.charCodeAt(0), 3), w = parseFloat(words.style.width) * 0.8, h = w * 0.2;
    const ratio = window.devicePixelRatio || 1;
    const band = swipeBand(w * ratio, h * ratio, '#120a10e6', accent, seed);
    band.className = 'band';
    band.style.width = `${w}px`;
    this.board.append(band, words);
    // the roller goes on first, left to right, and the words are thrown at it
    band.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 170, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' });
    sprayOn(words);
  }

  /** A super's name, sprayed low on its owner's side beside their picture. */
  title(who: Title | null) {
    this.banner.replaceChildren();
    if (!who) return;
    this.banner.className = `fx banner ${who.right ? 'right' : 'left'}`;
    if (who.art) {
      const photo = document.createElement('figure');
      photo.style.setProperty('--aura', who.aura);
      photo.append(copyOf(who.art));
      this.banner.append(photo);
    }
    const words = this.paint(who.move.replace(/!+$/, ''), 7, who.aura, `move-${who.id}` as Role, who.name, true, who.right ? VP.right : VP.left);
    this.banner.append(words);
    sprayOn(words);
  }

  /** A line of a super scene, low in the middle; an empty string takes it away. */
  card(text: string, colour = '#c22a35') {
    if (text === this.carded) return;
    this.carded = text;
    this.shout.replaceChildren();
    if (!text) return;
    this.shout.append(this.paint(text, 6.2, colour, 'card', undefined, true, VP.card, 0.12));
    sprayOn(this.shout.firstElementChild!, 160);
  }

  /** A small word tagged at a point of the screen (fractions of it), gone in a moment. */
  tag(text: string, x: number, y: number, colour: string) {
    const node = el('tagged');
    node.style.left = `${Math.min(88, Math.max(12, x * 100))}%`;
    node.style.top = `${Math.min(80, Math.max(12, y * 100))}%`;
    node.style.setProperty('--tilt', `${(Math.random() - 0.5) * 14}deg`);
    node.append(this.paint(text, 4.6, colour.length === 7 ? colour : '#ffd23a', 'hit', undefined, false, VP.tag, 0.12));
    sprayOn(node.firstElementChild!, 120);
    this.tags.push({ node, timer: window.setTimeout(() => node.remove(), 700) });
  }

  /** An ordinary special's name, under its owner's health bar. */
  special(player: number, move: string, colour: string, who: string) {
    const slot = this.small[player];
    slot.replaceChildren(this.paint(move, 3.4, colour, `move-${who}` as Role, undefined, true, player ? VP.right : VP.left, 0.12));
    const words = slot.firstElementChild!;
    sprayOn(words, 130);
    words.animate([{ opacity: 1 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }], { duration: 1100, fill: 'forwards', easing: 'ease-in' });
  }

  /** Sweep away everything that was said. */
  clear() {
    this.say('');
    this.card('');
    this.title(null);
    for (const slot of this.small) slot.replaceChildren();
    for (const t of this.tags.splice(0)) {
      clearTimeout(t.timer);
      t.node.remove();
    }
  }

  cinema(on: boolean) { document.body.classList.toggle('cinema', on); }

  speed(opacity: number) {
    this.lines.style.opacity = String(opacity);
    if (opacity) this.lines.style.transform = `rotate(${Math.random() * 8}deg) scale(1.3)`;
  }

  dispose() {
    this.clear();
    for (const node of [this.flash, this.lines, this.banner, this.board, this.shout, ...this.small, ...this.bars]) node.remove();
  }
}
