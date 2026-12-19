// What the fighters say to each other before the first round and after the last: a line each while the camera
// opens on them, picked for the matchup when there is one, and a parting shot written for the one who lost.
import { CharId } from '../../sim/moves';
import { AURA } from '../hud';
import { Line, opening } from '../lines';
import { HeadOnScreen, placeBalloon } from './place';

/** The Duckling has no English: whatever he is given to say comes out as quacks and honks, as long as the line was. */
const NOISES = ['QUAAACK!', 'HONK?!', 'Quack quack!', 'QUACK. Quack?', 'HONK! HONK!', 'Quaaaack…', 'Quack!', 'HONK.'];
export function quacks(text: string, seed = 0): string {
  const words = Math.max(1, Math.min(4, Math.round(text.length / 18)));
  let n = 0; for (const c of text) n = (n * 31 + c.charCodeAt(0)) | 0;
  return Array.from({ length: words }, (_, i) => NOISES[Math.abs(n + seed + i * 3) % NOISES.length]).join(' ');
}

/** A line as it is written on the page: the Duckling's come out as quacks. */
export const written = (char: CharId, line: Line, seed = 0) => char === 'duckling' ? quacks(line.text, seed) : line.text;

const SVG = 'http://www.w3.org/2000/svg';
const CPS = 42;                                                     // letters a second as a line is lettered in
const PAGE = 40;                                                    // the most letters one balloon holds
const HOLD = (text: string) => Math.max(1100, text.length * 48);     // and the last page, before the talk moves on
const READ = (text: string) => Math.max(1300, text.length * 55);    // how long a finished balloon stays before the next page

/** A line cut into balloon-sized pages: at sentence ends first, then at commas, then at the space nearest the middle,
 *  where a cut mid-sentence carries on with "…" the way a letterer runs one balloon into the next. */
export function pages(line: string, most = PAGE): string[] {
  if (line.length <= most) return [line];
  const sentences = line.match(/[^.!?…]+[.!?…]+[”"’]?\s*|[^.!?…]+$/g)?.map((t) => t.trim()).filter(Boolean) ?? [line];
  if (sentences.length > 1) return join(sentences, most).flatMap((t) => pages(t, most));
  const clauses = line.split(/(?<=,)\s+/);
  if (clauses.length > 1) return join(clauses, most).flatMap((t) => pages(t, most));
  const mid = line.length / 2;
  let cut = -1;
  for (let i = 0; i < line.length; i++) if (line[i] === ' ' && (cut < 0 || Math.abs(i - mid) < Math.abs(cut - mid))) cut = i;
  if (cut < 0) return [line];
  return [...pages(`${line.slice(0, cut)}…`, most), ...pages(`…${line.slice(cut + 1)}`, most)];
}
/** Puts short neighbouring pieces back together while they fit one balloon. */
function join(parts: string[], most: number) {
  const out: string[] = [];
  for (const part of parts) {
    if (out.length && (out[out.length - 1] + ' ' + part).length <= most) out[out.length - 1] += ' ' + part;
    else out.push(part);
  }
  return out;
}

type Balloon = { node: HTMLElement; svg: SVGSVGElement; shown: HTMLElement; rest: HTMLElement; text: string; born: number; at: [number, number] | null;
  more: string[]; done: number; c: [number, number] | null; pick: number };

/** The two speech balloons over the opening shot: round comic balloons, lettered in, each with its tail on the
 *  speaker's mouth. A press finishes the line being lettered; the game skips the rest of the talk on the next. */
export class Banter {
  private bubbles: (Balloon | undefined)[] = [];
  private lines: [string, string] = ['', ''];
  private who: [CharId, CharId] = ['goldilocks', 'goldilocks'];
  private told = [false, false];

  /** Picks the lines for this matchup and hands them back, so the voices say just what the balloons show. */
  begin(a: CharId, b: CharId): [Line, Line] {
    this.end();
    const said = opening(a, b);
    this.lines = [written(a, said[0]), written(b, said[1], 1)];
    this.who = [a, b];
    this.told = [false, false];
    return said;
  }

  /** Whether this side has had their balloon this opening. */
  said(side: 0 | 1) { return this.told[side]; }

  /** One speaker's balloon; the other one's goes, so they take turns. */
  say(side: 0 | 1) {
    this.drop(side, true);
    this.told[side] = true;
    this.drop((1 - side) as 0 | 1);
    const node = document.createElement('div');
    node.className = `speech p${side + 1}`;
    node.style.setProperty('--aura', AURA[this.who[side]]);
    const svg = document.createElementNS(SVG, 'svg');
    const words = document.createElement('div');
    words.className = 'words';
    const shown = document.createElement('span'), rest = document.createElement('span');
    rest.className = 'rest';
    const [first, ...more] = pages(this.lines[side]);
    rest.textContent = first;                            // the whole page takes its room from the start, unseen
    words.append(shown, rest);
    node.append(svg, words);
    document.body.append(node);
    this.bubbles[side] = { node, svg, shown, rest, text: first, born: performance.now(), at: null, more, done: 0, c: null, pick: -1 };
  }

  /** Turns a balloon to its next page: the words change and it pops again where it is. */
  private turn(b: Balloon) {
    b.text = b.more.shift()!;
    b.shown.textContent = '';
    b.rest.textContent = b.text;
    b.born = performance.now();
    b.done = 0;
    b.node.style.animation = 'none';
    void b.node.offsetWidth;
    b.node.style.animation = '';
  }

  /** Whether someone still has words to come or to be read: a line being lettered, more pages of it, or the last page only just finished. */
  get busy() { return this.bubbles.some((b) => b && !b.node.classList.contains('gone') && (b.more.length > 0 || b.shown.textContent!.length < b.text.length || !b.done || performance.now() - b.done < HOLD(b.text))); }

  /** A press: finishes the page being lettered, or turns to the next one. False when there was nothing left to show. */
  advance() {
    if (this.lettering) { this.finish(); return true; }
    const b = this.bubbles.find((x) => x && x.more.length);
    if (!b) return false;
    this.turn(b);
    return true;
  }

  /** Whether a line is still being lettered in. */
  get lettering() { return this.bubbles.some((b) => b && b.shown.textContent!.length < b.text.length); }

  /** The whole line at once. */
  finish() { for (const b of this.bubbles) if (b) { b.shown.textContent = b.text; b.rest.textContent = ''; } }

  /** Each frame: letters the lines in and keeps each balloon over its speaker, its tail on their mouth. */
  tick(mouth: (side: 0 | 1) => [number, number] | null, head: (side: 0 | 1) => HeadOnScreen | null = () => null) {
    const now = performance.now();
    this.bubbles.forEach((b, side) => {
      if (!b || b.node.classList.contains('gone')) return;
      const n = Math.min(b.text.length, Math.floor(((now - b.born) / 1000) * CPS));
      if (n > b.shown.textContent!.length) { b.shown.textContent = b.text.slice(0, n); b.rest.textContent = b.text.slice(n); }
      if (b.shown.textContent!.length >= b.text.length) {
        b.done ||= now;
        if (b.more.length && now - b.done > READ(b.text)) this.turn(b);
      }
      const m = mouth(side as 0 | 1);
      if (m) b.at = b.at ? [b.at[0] + (m[0] - b.at[0]) * 0.25, b.at[1] + (m[1] - b.at[1]) * 0.25] : m;
      if (b.at) this.draw(b, head(side as 0 | 1), head((1 - side) as 0 | 1));
    });
  }

  /** The balloon and its tail as one shape with one even outline: the outline is both drawn fat underneath, the
   *  paper on top, so where the tail meets the balloon there is no seam. */
  private draw(b: Balloon, me: HeadOnScreen | null, other: HeadOnScreen | null) {
    const vh = window.innerHeight / 100, vw = window.innerWidth / 100;
    const w = b.node.offsetWidth, h = b.node.offsetHeight;
    // an ellipse through the corners of the words' box is that box times root two; a little more keeps the letters off the ink
    // and never flatter than about two to three, so a short wide line still gets a round balloon, not a squashed oval
    const rx = w * 0.5 * Math.SQRT2 + 1.2 * vh, ry = Math.max(h * 0.5 * Math.SQRT2 + 1.4 * vh, rx * 0.68);
    const [mx, my] = b.at!;
    // ahead of the speaker's face, clear of both heads, kept on screen; it eases from spot to spot as they move
    const want = placeBalloon(me ?? { x: mx, y: my, r: 4 * vh, dir: 1 }, other, rx, ry, window.innerWidth, window.innerHeight, b.pick);
    b.pick = want.pick;
    b.c = b.c ? [b.c[0] + (want.cx - b.c[0]) * 0.2, b.c[1] + (want.cy - b.c[1]) * 0.2] : [want.cx, want.cy];
    const [cx, cy] = b.c;
    b.node.style.left = `${cx - w / 2}px`;
    b.node.style.top = `${cy - h / 2}px`;
    // the tail: two points on the rim either side of where it leaves, curving to a fine tip short of the mouth
    const dx = mx - cx, dy = my - cy, len = Math.hypot(dx, dy) || 1;
    const leave = Math.atan2(dy / ry, dx / rx);
    const rim = (a: number): [number, number] => [rx * Math.cos(a), ry * Math.sin(a)];
    const [ax, ay] = rim(leave - 0.11), [bx, by] = rim(leave + 0.11);        // a slim root: the tail is a quill stroke, not a wedge
    // the tip stops well short of the mouth: half the head's height and a little air away, so it
    // points at the speaker without touching the face
    const headHeight = me ? me.r * 2 : 8 * vh, gap = Math.max(6 * vh, headHeight * 0.5 + 2 * vh);
    const reach = Math.max(0, len - gap);
    const tx = (dx / len) * reach, ty = (dy / len) * reach;
    const bend = (dx > 0 ? 1 : -1) * 0.18 * reach;                   // a slight sweep, as a letterer draws it
    const qx = (ax + bx) / 2 * 0.5 + tx * 0.5 + (-dy / len) * bend, qy = (ay + by) / 2 * 0.5 + ty * 0.5 + (dx / len) * bend;
    const tail = `M${ax},${ay} Q${qx},${qy} ${tx},${ty} Q${qx + (bx - ax) * 0.15},${qy + (by - ay) * 0.15} ${bx},${by} Z`;
    const ink = Math.max(2.5, 0.42 * vh);
    const pad = Math.max(rx, ry) + reach + ink * 2;
    const ox = w / 2, oy = h / 2;
    b.svg.setAttribute('viewBox', `${-pad} ${-pad} ${pad * 2} ${pad * 2}`);
    Object.assign(b.svg.style, { left: `${ox - pad}px`, top: `${oy - pad}px`, width: `${pad * 2}px`, height: `${pad * 2}px` });
    b.svg.innerHTML =
      `<g class="ink" stroke-width="${ink * 2}"><ellipse rx="${rx}" ry="${ry}"/><path d="${tail}"/></g>` +
      `<g class="paper"><ellipse rx="${rx}" ry="${ry}"/><path d="${tail}"/></g>` +
      `<ellipse class="shine" rx="${rx * 0.86}" ry="${ry * 0.8}" cx="${-rx * 0.05}" cy="${-ry * 0.06}"/>`;
    b.node.style.transformOrigin = `${ox + tx}px ${oy + ty}px`;
  }

  private drop(side: 0 | 1, now = false) {
    const b = this.bubbles[side];
    if (!b) return;
    delete this.bubbles[side];
    if (now) return b.node.remove();
    b.node.classList.add('gone');
    setTimeout(() => b.node.remove(), 250);
  }

  /** The talk is skipped: the balloons go and no more come this opening. */
  hush() {
    this.told = [true, true];
    this.end();
  }

  /** Takes the balloons away. */
  end() {
    this.drop(0);
    this.drop(1);
  }
}
