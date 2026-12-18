// Hit sparks, the guard barrier, shout words, screen shake and small synthesised sounds.
import * as THREE from 'three';
import { asset } from './assets';
import { playSfx } from './audio';
import { face } from './fonts';
import { INK, PAINTS } from './ink';
import { look } from './looks';
import { freeStroke, paintStroke, stepStroke, type Stroke } from './stroke';
import { art, cut, ready, textureOf, type CutKind } from './paint';

function canvas(size: number, draw: (g: CanvasRenderingContext2D) => void, w = size, h = size) {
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

/** Razor-sharp needle starburst with a blinding white-hot core and fiery outer glow. */
function spikes(points: number, fill: string, edge: string) {
  return canvas(512, (g) => {
    const aura = g.createRadialGradient(0, 0, 10, 0, 0, 220);
    aura.addColorStop(0, '#ffffff');
    aura.addColorStop(0.28, fill);
    aura.addColorStop(0.65, edge);
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = 0.55;
    g.fillStyle = aura;
    g.fillRect(-256, -256, 512, 512);
    g.globalAlpha = 1;

    const rayPaint = g.createRadialGradient(0, 0, 8, 0, 0, 248);
    rayPaint.addColorStop(0, '#ffffff');
    rayPaint.addColorStop(0.22, '#fff9d6');
    rayPaint.addColorStop(0.6, fill);
    rayPaint.addColorStop(1, edge);
    g.fillStyle = rayPaint;

    for (let i = 0; i < points; i++) {
      const a = (i / points) * Math.PI * 2 + (Math.random() - 0.5) * 0.14;
      const long = i % 2 === 0;
      const rOuter = long ? 185 + Math.random() * 64 : 95 + Math.random() * 60;
      const rInner = 8 + Math.random() * 8;
      const half = long ? 0.032 + Math.random() * 0.022 : 0.02 + Math.random() * 0.018;
      g.beginPath();
      g.moveTo(Math.cos(a) * rInner, Math.sin(a) * rInner);
      g.lineTo(Math.cos(a - half) * (rInner + 28), Math.sin(a - half) * (rInner + 28));
      g.lineTo(Math.cos(a) * rOuter, Math.sin(a) * rOuter);
      g.lineTo(Math.cos(a + half) * (rInner + 28), Math.sin(a + half) * (rInner + 28));
      g.closePath();
      g.fill();
    }

    g.lineCap = 'round';
    for (let i = 0; i < Math.ceil(points * 0.7); i++) {
      const a = Math.random() * Math.PI * 2;
      const r0 = 12 + Math.random() * 18;
      const r1 = 170 + Math.random() * 80;
      g.strokeStyle = i % 3 === 0 ? fill : '#ffffff';
      g.lineWidth = 1.5 + Math.random() * 2;
      g.beginPath();
      g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      g.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      g.stroke();
    }

    const core = g.createRadialGradient(0, 0, 0, 0, 0, 74);
    core.addColorStop(0, '#ffffff');
    core.addColorStop(0.45, '#fffce6');
    core.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = core;
    g.beginPath();
    g.arc(0, 0, 74, 0, Math.PI * 2);
    g.fill();
  });
}

const flare = () => canvas(256, (g) => {
  const paint = g.createRadialGradient(0, 0, 0, 0, 0, 128);
  paint.addColorStop(0, 'rgba(255,255,255,1)');
  paint.addColorStop(0.28, 'rgba(255,248,210,0.95)');
  paint.addColorStop(0.6, 'rgba(255,140,40,0.45)');
  paint.addColorStop(1, 'rgba(255,80,20,0)');
  g.fillStyle = paint;
  g.fillRect(-128, -128, 256, 256);
});

/** Thick tapered calligraphic smear arc with dry-brush bristles and flung droplets. */
const slash = () => canvas(0, (g) => {
  const paint = g.createLinearGradient(-250, 0, 250, 0);
  paint.addColorStop(0, 'rgba(255,110,20,0)');
  paint.addColorStop(0.28, '#ff9824');
  paint.addColorStop(0.62, '#fff4bf');
  paint.addColorStop(1, '#ffffff');
  g.fillStyle = paint;
  g.beginPath();
  g.moveTo(-250, 32);
  g.quadraticCurveTo(0, -82, 250, -8);
  g.quadraticCurveTo(0, -24, -250, 32);
  g.fill();

  g.strokeStyle = 'rgba(255,255,255,0.85)';
  g.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const dy = (i - 1.5) * 11;
    g.lineWidth = 2 + (i % 2) * 2;
    g.beginPath();
    g.moveTo(-220 + i * 24, 24 + dy);
    g.quadraticCurveTo(0, -56 + dy * 0.7, 238 - i * 12, -4 + dy * 0.4);
    g.stroke();
  }

  for (let i = 0; i < 10; i++) {
    const t = 0.25 + Math.random() * 0.7;
    const px = -240 + t * 480;
    const py = -42 * Math.sin(t * Math.PI) + (Math.random() - 0.5) * 34;
    g.fillStyle = i % 2 ? '#ffffff' : '#ffb84a';
    g.beginPath();
    g.arc(px, py, 2 + Math.random() * 4.5, 0, Math.PI * 2);
    g.fill();
  }
}, 512, 180);

/** Branching jagged lightning bolts or dark ink-black cracks radiating from the impact. */
function lightning(colour: string, dark = false) {
  return canvas(512, (g) => {
    const bolt = (x0: number, y0: number, x1: number, y1: number, width: number, depth: number) => {
      const steps = 6;
      const dx = x1 - x0, dy = y1 - y0;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len;
      const pts: [number, number][] = [[x0, y0]];
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        const offset = (Math.random() - 0.5) * len * 0.26;
        pts.push([x0 + dx * t + nx * offset, y0 + dy * t + ny * offset]);
      }
      pts.push([x1, y1]);

      const trace = (w: number, style: string) => {
        g.strokeStyle = style;
        g.lineWidth = w;
        g.beginPath();
        pts.forEach(([px, py], idx) => (idx ? g.lineTo(px, py) : g.moveTo(px, py)));
        g.stroke();
      };

      if (dark) {
        trace(width + 4, colour);
        trace(width, '#09040a');
      } else {
        g.save();
        g.shadowColor = colour;
        g.shadowBlur = 16;
        trace(width, colour);
        g.restore();
        trace(Math.max(1.4, width * 0.38), '#ffffff');
      }

      if (depth > 0) {
        for (let b = 1; b < pts.length - 1; b++) {
          if (Math.random() > 0.52) continue;
          const [bx, by] = pts[b];
          const ba = Math.atan2(dy, dx) + (Math.random() > 0.5 ? 1 : -1) * (0.45 + Math.random() * 0.55);
          const blen = len * (0.35 + Math.random() * 0.3);
          bolt(bx, by, bx + Math.cos(ba) * blen, by + Math.sin(ba) * blen, width * 0.55, depth - 1);
        }
      }
    };

    g.lineCap = 'round';
    g.lineJoin = 'miter';
    const arms = dark ? 6 : 7;
    for (let i = 0; i < arms; i++) {
      const a = (i / arms) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const r0 = 14 + Math.random() * 14;
      const r1 = 170 + Math.random() * 76;
      bolt(Math.cos(a) * r0, Math.sin(a) * r0, Math.cos(a) * r1, Math.sin(a) * r1, dark ? 7.5 : 8, 1);
    }
  });
}

/** Bold painterly ink/paint splatter burst with flying droplets. */
function splatter(colour: string) {
  return canvas(512, (g) => {
    g.fillStyle = colour;
    const lobes = 14;
    g.beginPath();
    for (let i = 0; i < lobes; i++) {
      const a = (i / lobes) * Math.PI * 2;
      const r = i % 2 ? 42 + Math.random() * 44 : 88 + Math.random() * 68;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      if (i === 0) g.moveTo(px, py);
      else {
        const ca = a - Math.PI / lobes;
        const cr = 28 + Math.random() * 34;
        g.quadraticCurveTo(Math.cos(ca) * cr, Math.sin(ca) * cr, px, py);
      }
    }
    g.closePath();
    g.fill();

    for (let i = 0; i < 24; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = 65 + Math.random() * 175;
      const rx = 5 + Math.random() * 14;
      const ry = 2.5 + Math.random() * 6;
      g.save();
      g.translate(Math.cos(a) * d, Math.sin(a) * d);
      g.rotate(a);
      g.fillStyle = i % 5 === 0 ? '#ffffff' : i % 4 === 0 ? '#14080e' : colour;
      g.beginPath();
      g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  });
}

/** The guard: a honeycomb barrier with a hard bright rim. */
function barrier() {
  return canvas(512, (g) => {
    const hex = (x: number, y: number, r: number) => {
      g.beginPath();
      for (let i = 0; i < 6; i++) g.lineTo(x + Math.cos((i / 6) * Math.PI * 2 + Math.PI / 6) * r, y + Math.sin((i / 6) * Math.PI * 2 + Math.PI / 6) * r);
      g.closePath();
    };
    g.save();
    g.scale(0.62, 1);
    hex(0, 0, 244);
    g.fillStyle = 'rgba(70,170,255,0.34)';
    g.fill();
    g.clip();
    g.strokeStyle = 'rgba(200,240,255,0.75)';
    g.lineWidth = 6;
    for (let row = -5; row <= 5; row++) for (let col = -5; col <= 5; col++) { hex(col * 87 + (row % 2) * 43.5, row * 75, 50); g.stroke(); }
    g.restore();
    g.save();
    g.scale(0.62, 1);
    hex(0, 0, 244);
    g.lineWidth = 22;
    g.strokeStyle = '#eaffff';
    g.stroke();
    hex(0, 0, 222);
    g.lineWidth = 8;
    g.strokeStyle = '#3f9dff';
    g.stroke();
    g.restore();
  });
}

function wordTexture(text: string, colour: string) {
  return canvas(0, (g) => {
    g.font = `92px ${face('hit')}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = 20;
    g.strokeStyle = '#2a140d';
    g.strokeText(text, 6, 12, 740);
    g.strokeText(text, 0, 4, 740);
    g.lineWidth = 8;
    g.strokeStyle = '#fff6df';
    g.strokeText(text, 0, 4, 740);
    g.fillStyle = colour;
    g.fillText(text, 0, 4, 740);
  }, 768, 160);
}

/** The painted picture if it has arrived, else the drawn stand-in. */
const painted = (name: string, drawn: () => THREE.Texture) => (ready(art(`cut/${name}`)) ? textureOf(art(`cut/${name}`)) : drawn());

const vfxLoader = new THREE.TextureLoader();
const vfxTex = (name: string) => {
  const t = vfxLoader.load(asset(`vfx/${name}.webp`));
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

export interface Flipbook {
  name: string;
  tex: THREE.Texture;
  cols: number;
  rows: number;
  from: number;
  to: number;
  add: boolean;
}

const sheet = (name: string, cols: number, rows: number, from: number, to: number, add = true): Flipbook => ({
  name, tex: vfxTex(name), cols, rows, from, to, add,
});

function setFrame(tex: THREE.Texture, cols: number, rows: number, frame: number) {
  const col = frame % cols;
  const row = Math.floor(frame / cols);
  tex.offset.set(col / cols, 1 - (row + 1) / rows);
}

interface Look { flip?: boolean; hold?: number; w: number; h: number; life: number; rise?: number; spin?: number; angle?: number; grow?: number; add?: boolean; vx?: number; vy?: number; gravity?: number; flicker?: boolean; order?: number; sheet?: Flipbook; ownedMap?: THREE.Texture }
interface Particle extends Look { sprite: THREE.Sprite; age: number }

export class Effects {
  shake = 0;
  private particles: Particle[] = [];
  private strokes: Stroke[] = [];
  private hitStars = [painted('spark_hit', () => spikes(22, '#ff7b1c', '#d91e2a')), painted('spark_hit', () => spikes(26, '#ffaa28', '#e62e1c'))];
  private sweetStar = painted('spark_sweet', () => spikes(30, '#ffe042', '#ff5a14'));
  private coldStar = painted('spark_cold', () => spikes(16, '#58b4ff', '#1a5cff'));
  private glow = flare();
  private cut = painted('swoosh', slash);
  private electricBolts = [lightning('#ff3b2f', false), lightning('#ff9e2c', false)];
  private inkCracks = [lightning('rgba(255,60,40,0.7)', true), lightning('rgba(255,220,140,0.65)', true)];
  private hitSplatters = [splatter('#ff4d1a'), splatter('#e61938')];
  private sweetSplatter = splatter('#ffca28');
  private hex = painted('guard', barrier);
  private vfxImpacts: Flipbook[] = [
    sheet('impact_v4', 3, 3, 0, 8),
    sheet('impact_v5', 3, 3, 0, 8),
    sheet('impact_v6', 3, 3, 0, 8),
    sheet('impact_01', 3, 3, 0, 6),
    sheet('impact_05', 3, 3, 0, 7),
  ];
  private vfxSlashes: Flipbook[] = [
    sheet('slash_1', 1, 1, 0, 0),
    sheet('slash_3', 3, 3, 0, 8),
    sheet('slash_5', 3, 3, 0, 8),
  ];
  private vfxRings: Flipbook[] = [
    sheet('ring_impact', 3, 3, 1, 8),
    sheet('ring_fp', 3, 3, 0, 8),
  ];
  private vfxSmoke: Flipbook[] = [
    sheet('smoke_impact', 3, 3, 0, 8, false),
    sheet('smoke_ground', 3, 3, 0, 7, false),
  ];
  private vfxFlare = vfxTex('flare');
  private shard = canvas(64, (g) => {
    g.beginPath();
    g.moveTo(-30, 0);
    g.lineTo(8, -9);
    g.lineTo(30, 0);
    g.lineTo(8, 9);
    g.fillStyle = '#ffffff';
    g.fill();
  });
  private words = new Map<string, THREE.CanvasTexture>();

  constructor(private scene: THREE.Scene) {
    for (const make of Object.values(INK)) make();                 // paint every variant now, not on the first blow
  }

  /** A shield that stays up for as long as someone is stuck blocking. */
  shield(): THREE.Sprite {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.hex, depthTest: false, transparent: true, opacity: 0.6 }));
    sprite.renderOrder = 9;
    sprite.visible = false;
    this.scene.add(sprite);
    return sprite;
  }

  private add(map: THREE.Texture, x: number, y: number, look: Look, colour = 0xffffff) {
    if (look.flip) {                                                   // a mirrored copy for marks thrown leftward
      map = map.clone();
      map.repeat.x = -1;
      map.offset.x = 1;
      map.needsUpdate = true;
      look = { ...look, ownedMap: map };
    }
    const material = new THREE.SpriteMaterial({ map, color: colour, depthTest: false, transparent: true, rotation: look.angle ?? 0, blending: look.add ? THREE.AdditiveBlending : THREE.NormalBlending });
    const sprite = new THREE.Sprite(material);
    sprite.position.set(x, y, 0.4);
    sprite.scale.set(look.w, look.h, 1);
    sprite.renderOrder = look.order ?? (look.add ? 12 : 10);
    this.scene.add(sprite);
    this.particles.push({ ...look, sprite, age: 0 });
  }

  /** Play an animated flipbook spritesheet across `look.life` frames. */
  playSheet(book: Flipbook, x: number, y: number, look: Omit<Look, 'sheet' | 'ownedMap'>, colour = 0xffffff) {
    const map = book.tex.clone();
    map.repeat.set(1 / book.cols, 1 / book.rows);
    setFrame(map, book.cols, book.rows, book.from);
    map.needsUpdate = true;
    this.add(map, x, y, { ...look, add: look.add ?? book.add, sheet: book, ownedMap: map }, colour);
  }

  /** Play any named VFX flipbook or sprite (used by the VFX dev lab). */
  playNamed(name: string, x: number, y: number, size = 1.1) {
    if (name === 'flare') return this.add(this.vfxFlare, x, y, { w: size, h: size, life: 16, grow: 0.4, add: true, order: 14 });
    const all = [...this.vfxImpacts, ...this.vfxSlashes, ...this.vfxRings, ...this.vfxSmoke];
    const book = all.find((b) => b.name === name);
    if (book) this.playSheet(book, x, y, { w: size, h: size, life: 22, grow: 0.25, order: 14 });
  }

  private shards(x: number, y: number, dir: number, colour: number, count: number, force: number, radial = false) {
    for (let i = 0; i < count; i++) {
      const a = radial ? Math.random() * Math.PI * 2 : (Math.random() - 0.5) * 2.2 + (dir > 0 ? 0.25 : Math.PI - 0.25);
      const v = force * (0.5 + Math.random());
      const size = 0.09 + Math.random() * 0.12;
      this.add(this.shard, x, y, { w: size * 2.1, h: size * 0.85, life: 13 + Math.random() * 12, angle: a, vx: Math.cos(a) * v, vy: Math.sin(a) * v, gravity: 0.004, add: true }, colour);
    }
  }

  /** A blow landing. `dir` is the way it was travelling. */
  spark(kind: 'hit' | 'sweet', x: number, y: number, heavy: boolean, dir = 1) {
    const sweet = kind === 'sweet';
    const size = (heavy ? 0.72 : 0.48) * (sweet ? 1.15 : 1);
    const pick = <T,>(arr: T[]) => arr[(Math.random() * arr.length) | 0]!;
    this.add(this.glow, x, y, { w: size * (heavy ? 1.0 : 0.8), h: size * (heavy ? 1.0 : 0.8), life: heavy ? 9 : 7, add: true, grow: 0.5, order: 13 });
    this.add(this.vfxFlare, x, y, { w: size * 0.9, h: size * 0.9, life: heavy ? 10 : 7, add: true, grow: 0.45, order: 13 }, sweet ? 0xfff4a8 : 0xffb85c);
    this.playSheet(pick(this.vfxImpacts), x, y, { w: size * 1.1, h: size * 1.1, life: heavy ? 16 : 12, angle: Math.random() * 6, spin: 0.015, grow: 0.3, flicker: heavy, order: 12 }, sweet ? 0xffe46b : heavy ? 0xff7b29 : 0xffc066);
    const star = sweet ? this.sweetStar : this.hitStars[(Math.random() * this.hitStars.length) | 0];
    this.add(star, x, y, { w: size * 0.82, h: size * 0.82, life: heavy ? 13 : 8, angle: Math.random() * 6, spin: 0.03, grow: 0.4, flicker: heavy, add: true, order: 11 });
    if (heavy || sweet) {
      const bolt = this.electricBolts[(Math.random() * this.electricBolts.length) | 0];
      const crack = this.inkCracks[(Math.random() * this.inkCracks.length) | 0];
      this.add(crack, x, y, { w: size * 1.0, h: size * 1.0, life: 12, angle: Math.random() * 6, grow: 0.25, order: 11 });
      this.add(bolt, x, y, { w: size * 1.0, h: size * 1.0, life: 10, angle: Math.random() * 6, grow: 0.3, flicker: true, add: true, order: 12 });
      this.add(this.cut, x, y, { w: size * 1.6, h: size * 0.6, life: 11, angle: dir * (-0.35 - Math.random() * 0.5) + (Math.random() - 0.5) * 0.3, grow: 0.35, add: true, order: 12 });
      this.playSheet(pick(this.vfxSlashes), x, y, { w: size * 1.5, h: size * 1.05, life: 14, angle: dir * (-0.3 - Math.random() * 0.45), grow: 0.25, order: 13 }, sweet ? 0xfff5b0 : 0xffaa44);
      this.playSheet(pick(this.vfxRings), x, y, { w: size * 1.05, h: size * 1.05, life: 16, grow: 0.55, order: 11 }, sweet ? 0xffe46b : 0xff7733);
      this.playSheet(pick(this.vfxSmoke), x, y, { w: size * 0.95, h: size * 0.95, life: 18, angle: Math.random() * 6, grow: 0.45, rise: 0.006, order: 9 }, 0xe8d8c8);
    }
    this.shards(x, y, dir, sweet ? 0xfff2a0 : 0xffaa4a, heavy ? 16 : 7, heavy ? 0.095 : 0.055, heavy || sweet);
    this.shake = Math.max(this.shake, sweet ? 0.12 : heavy ? 0.095 : 0.028);
  }

  /**
   * A blow landing, in whichever hit style is picked. `power` grows from a jab to a knockout; `char` is the
   * striker, whose colours the paint takes.
   */
  hit(power: 'light' | 'heavy' | 'super' | 'ko', x: number, y: number, dir: number, char?: string, heading?: [number, number] | null) {
    const style = look('hits');
    if (style === 'classic') return this.spark(power === 'light' ? 'hit' : power === 'heavy' ? 'hit' : 'sweet', x, y, power !== 'light', dir);
    const pick = <T,>(arr: T[]) => arr[(Math.random() * arr.length) | 0]!;
    const paints = look('splash') === 'ink' || !char ? ['#e8323c', '#16090f', '#ffe9d8'] : PAINTS[char] ?? ['#ffffff'];
    const tint = (i: number) => new THREE.Color(paints[i % paints.length]).getHex();
    const left = dir < 0, tilt = (Math.random() - 0.5) * 0.35;
    const level = { light: 0, heavy: 1, super: 2, ko: 3 }[power];
    // kept to a fighter's chest and head at the most: bigger, a close-up of a super was all glow
    // an ordinary blow gets a small, quick spark; the big ones are kept for heavies, supers and knockouts
    const size = [0.3, 0.72, 0.85, 1.0][level], quick = level === 0 ? 0.65 : 1;
    // light: a white-hot centre, a tinted glow, and needle rays that read even at a jab
    this.add(pick(INK.glow()), x, y, { w: size * 1.2, h: size * 1.2, life: Math.round((8 + level * 2) * quick), grow: 0.35, add: true, angle: tilt, flip: left, order: 12 }, style === 'light' ? 0xffc66b : tint(0));
    this.add(pick(INK.streaks()), x, y, { w: size * 1.2, h: size * 1.2, life: Math.round((7 + level * 2) * quick), grow: 0.25, add: true, angle: tilt, flip: left, flicker: level > 0, order: 14 });
    this.add(INK.glint()[0], x, y, { w: size * 0.75, h: size * 0.75, life: 5 + level, grow: 0.6, add: true, angle: Math.random() * 0.8, order: 15 });
    // the blow itself from the impact flipbooks (public/vfx). A jab is the glow, the streak, the glint and one burst.
    // A heavy adds a ring, a crack of lightning, an ink crack and a slash cut; a super or a knockout adds the slash
    // flipbook, smoke and a swipe of the striker's paint. Never a splatter: paint stays in strokes.
    const warm = style === 'light' || level === 0 ? 0xffd08a : tint(0);
    this.playSheet(pick(this.vfxImpacts), x, y, { w: size, h: size, life: Math.round((12 + level * 2) * quick), angle: Math.random() * 6, grow: 0.3, flicker: level >= 2, order: 12 }, warm);
    if (level >= 1) {
      this.playSheet(pick(this.vfxRings), x, y, { w: size * 0.95, h: size * 0.95, life: 14 + level * 2, grow: 0.5, order: 11 }, warm);
      this.add(pick(this.electricBolts), x, y, { w: size * 0.95, h: size * 0.95, life: 10, angle: Math.random() * 6, grow: 0.3, flicker: true, add: true, order: 13 });
      this.add(pick(this.inkCracks), x, y, { w: size * 0.9, h: size * 0.9, life: 12, angle: Math.random() * 6, grow: 0.25, order: 11 });
      this.add(this.cut, x, y, { w: size * 1.5, h: size * 0.55, life: 11, angle: dir * (-0.35 - Math.random() * 0.5) + (Math.random() - 0.5) * 0.3, grow: 0.35, add: true, order: 13 }, warm);
    }
    if (level >= 2) {
      this.playSheet(pick(this.vfxSlashes), x, y, { w: size * 1.35, h: size * 0.95, life: 14, angle: dir * (-0.3 - Math.random() * 0.45), grow: 0.25, order: 13 }, warm);
      this.playSheet(pick(this.vfxSmoke), x, y, { w: size * 0.85, h: size * 0.85, life: 18, angle: Math.random() * 6, grow: 0.45, rise: 0.006, order: 9 }, 0xe8d8c8);
    }
    // a long swipe of the striker's paint through it, only for the big ones: a super is one, a knockout a crossing pair.
    // Jabs, heavies and ordinary specials keep the plain sparks and splash.
    if (style !== 'light' && level >= 2) {
      const [hx, hy] = heading ?? [dir, 0.12];
      const reach = (1.1 + level * 0.25) * size * 1.5, thick = 0.42 + level * 0.06;
      this.swipe(x, y, [hx, hy], reach, thick, tint(0), tint(1), 1);
      if (level >= 3) this.swipe(x, y, [hx * 0.6 - hy * 0.8, hy * 0.6 + hx * 0.8 + 0.3], reach * 0.9, thick * 0.8, tint(1), tint(0), -1);
    }
    this.shards(x, y, dir, style === 'light' ? 0xffe2a8 : tint(0), [3, 10, 14, 18][level], [0.035, 0.085, 0.1, 0.12][level], level >= 2);
    this.shake = Math.max(this.shake, [0.02, 0.095, 0.12, 0.14][level]);
  }

  /** A swipe of the striker's paint through the point of a blow, along the way the hand or foot was travelling. */
  swipe(x: number, y: number, heading: [number, number], length: number, width: number, colour: number, edge: number, bend = 1) {
    const len = Math.hypot(heading[0], heading[1]) || 1, hx = heading[0] / len, hy = heading[1] / len;
    const px = -hy * bend, py = hx * bend;                                // to the side: the arc bows this way
    const at = (along: number, side: number) => new THREE.Vector3(x + hx * along * length + px * side * length, y + hy * along * length + py * side * length, 0.45);
    const stroke = paintStroke([at(-0.75, 0.32), at(-0.25, 0.17), at(0.25, 0.06), at(0.8, -0.1)], width, colour, edge);
    this.scene.add(stroke.mesh);
    this.strokes.push(stroke);
  }

  /** Big radial shockwave + impact burst for supers, counters, armor, and K.O.s. */
  burst(x: number, y: number, colour = 0xffffff, scale = 1.6) {
    const s = Math.min(scale, 1.5) * 0.55;                // never past a fighter's height, whatever is asked
    this.playSheet(this.vfxImpacts[3]!, x, y, { w: s * 1.25, h: s * 1.25, life: 18, angle: Math.random() * 6, grow: 0.4, order: 13 }, colour);
    this.playSheet(this.vfxRings[0]!, x, y, { w: s * 1.15, h: s * 1.15, life: 20, grow: 0.65, order: 12 }, colour);
    this.add(this.vfxFlare, x, y, { w: s * 1.1, h: s * 1.1, life: 14, grow: 0.45, add: true, order: 13 }, 0xffffff);
  }

  /** A blow stopped. The barrier stands in front of the defender; `dir` points from the attacker to them. */
  block(x: number, y: number, heavy: boolean, dir: number) {
    const size = heavy ? 0.85 : 0.65;
    this.add(this.hex, x, y, { w: size, h: size, life: heavy ? 26 : 20, grow: 0.12 });
    this.add(this.hex, x, y, { w: size, h: size, life: 9, grow: 0.6, add: true });
    this.playSheet(this.vfxRings[1]!, x, y, { w: size * 1.15, h: size * 1.15, life: 14, grow: 0.45, order: 11 }, 0x6ecbff);
    this.add(this.coldStar, x - dir * 0.12, y, { w: size * 0.55, h: size * 0.55, life: 8, angle: Math.random() * 6, grow: 0.4 });
    this.shards(x - dir * 0.1, y, -dir, 0x9fdcff, heavy ? 12 : 7, 0.06);
    this.shake = Math.max(this.shake, heavy ? 0.03 : 0.016);
  }

  /** A painted cut-out thrown off a blow (a bowl, a feather, a glint of glass), drifting, turning and falling. */
  fling(kind: CutKind, x: number, y: number, how: { size?: number; vx?: number; vy?: number; spin?: number; life?: number; gravity?: number; rise?: number; angle?: number; add?: boolean; grow?: number }, colour = 0xffffff) {
    const size = how.size ?? 0.22;
    this.add(textureOf(cut(kind)), x, y, { w: size, h: size, life: how.life ?? 34, vx: how.vx ?? 0, vy: how.vy ?? 0, spin: how.spin ?? 0, gravity: how.gravity ?? 0,
      rise: how.rise, angle: how.angle ?? 0, add: how.add, grow: how.grow ?? 0, order: 14 }, colour);
  }

  private zaps = new Map<string, THREE.Texture>();
  /** A crack of lightning in a colour, laid at an angle across a point. */
  zap(x: number, y: number, colour: string, size = 0.6, angle = Math.random() * 6) {
    let map = this.zaps.get(colour);
    if (!map) this.zaps.set(colour, (map = lightning(colour, false)));
    this.add(map, x, y, { w: size, h: size, life: 8, angle, grow: 0.3, flicker: true, add: true, order: 13 });
  }

  word(text: string, x: number, y: number, colour = '#ffd83a', width = 1.9) {
    let map = this.words.get(text + colour);
    if (!map) this.words.set(text + colour, (map = wordTexture(text, colour)));
    this.add(map, x, y, { w: width, h: width * 0.208, life: 46, rise: 0.006 });
  }

  update() {
    this.shake *= 0.82;
    for (let i = this.strokes.length - 1; i >= 0; i--) {
      if (stepStroke(this.strokes[i])) {
        this.scene.remove(this.strokes[i].mesh);
        freeStroke(this.strokes[i]);
        this.strokes.splice(i, 1);
      }
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age++;
      const t = p.age / p.life;
      const pop = Math.min(1, 0.45 + p.age / 4) * (1 + (p.grow ?? 0) * t) * (p.flicker && p.age % 3 === 2 ? 0.86 : 1);
      p.sprite.scale.set(p.w * pop, p.h * pop, 1);
      if (p.vy !== undefined) p.vy -= p.gravity ?? 0;
      p.sprite.position.x += p.vx ?? 0;
      p.sprite.position.y += (p.vy ?? 0) + (p.rise ?? 0);
      p.sprite.material.rotation += p.spin ?? 0;
      if (p.sheet && p.ownedMap) {
        const span = p.sheet.to - p.sheet.from + 1;
        const idx = p.sheet.from + Math.min(span - 1, Math.floor(t * span));
        setFrame(p.ownedMap, p.sheet.cols, p.sheet.rows, idx);
      }
      const hold = p.hold ?? 0.55;
      p.sprite.material.opacity = t < hold ? 1 : Math.max(0, 1 - (t - hold) / (1 - hold));
      if (p.age >= p.life) {
        this.scene.remove(p.sprite);
        p.ownedMap?.dispose();
        p.sprite.material.dispose();
        this.particles.splice(i, 1);
      }
    }
  }
}

let audio: AudioContext | undefined;
window.addEventListener('keydown', () => (audio ??= new AudioContext()), { once: true });

/** A wooden thock: a falling tone plus a burst of noise. */
export function sound(kind: 'swing' | 'hit' | 'block' | 'big' | 'heavy' | 'super', char?: string) {
  if (playSfx(kind, char)) return;
  if (!audio) return;
  if (kind === 'heavy' || kind === 'super') {          // a chest thump under the crack, or a rising charge
    const osc = audio.createOscillator(), gain = audio.createGain(), now = audio.currentTime;
    const rise = kind === 'super', length = rise ? 0.55 : 0.28;
    osc.type = rise ? 'sawtooth' : 'sine';
    osc.frequency.setValueAtTime(rise ? 110 : 120, now);
    osc.frequency.exponentialRampToValueAtTime(rise ? 880 : 34, now + length);
    gain.gain.setValueAtTime(rise ? 0.08 : 0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + length);
    osc.connect(gain).connect(audio.destination);
    osc.start(now);
    osc.stop(now + length);
    if (rise) return;
    kind = 'hit';
  }
  const t = audio.currentTime;
  if (kind === 'block') {
    for (const [pitch, level] of [[1320, 0.14], [1975, 0.09], [2640, 0.05]] as const) {
      const osc = audio.createOscillator(), gain = audio.createGain();
      osc.frequency.value = pitch;
      gain.gain.setValueAtTime(level, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain).connect(audio.destination);
      osc.start(t);
      osc.stop(t + 0.22);
    }
    return;
  }
  const out = audio.createGain();
  out.connect(audio.destination);
  const length = kind === 'big' ? 0.4 : kind === 'swing' ? 0.12 : 0.18;
  out.gain.setValueAtTime(kind === 'swing' ? 0.05 : 0.22, t);
  out.gain.exponentialRampToValueAtTime(0.001, t + length);

  if (kind !== 'swing') {
    const osc = audio.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(kind === 'big' ? 190 : 270, t);
    osc.frequency.exponentialRampToValueAtTime(55, t + length);
    osc.connect(out);
    osc.start(t);
    osc.stop(t + length);
  }
  const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * length), audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;
  const noise = audio.createBufferSource();
  noise.buffer = buffer;
  const filter = audio.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = kind === 'swing' ? 900 : 1600;
  noise.connect(filter).connect(out);
  noise.start(t);
}
