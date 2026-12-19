// The fight's HUD: slanted health bars with name plates, a crest for the clock, the PLOT gauge and combo counts.
import './ui.css';
import { Game, MAX_HP, MAX_TIME } from '../sim/game';
import { CharId, ROSTER, nextBlows } from '../sim/moves';
import { face } from './fonts';
import { namePlate } from './plate';
import { dyed } from './recolour';
import { hudPaint, lifeClip, plotPaint } from './hudpaint';

export const AURA: Record<CharId, string> = { goldilocks: '#ffb524', snowwhite: '#49c6f2', pan: '#4fe06a', redhood: '#e8323c', star: '#8f7bff', wolf: '#e8a24a', pinocchio: '#e0b070', santa: '#ff3b30', jack: '#7ed957', duckling: '#ffe96a' };

const side = (i: number) => `<div class="side p${i + 1}">
  <div class="burst"></div><div class="face"><img alt=""></div>
  <div class="life"><span><u></u><i></i></span></div><div class="edge"></div>
  <div class="plate"><b></b></div><div class="wins"><s></s><s></s></div></div>`;
const plot = (i: number) => `<div class="plot p${i + 1}"><em>PLOT</em><span><i></i></span><span><i></i></span><span><i></i></span></div>`;

export class Hud {
  readonly el = document.createElement('div');
  private sides: { life: HTMLElement; hp: HTMLElement; chip: HTMLElement; plot: HTMLElement; cells: HTMLElement[]; word: HTMLElement; combo: HTMLElement; note: HTMLElement; cue: HTMLElement; lag: number; wait: number; show: number; hits: number }[];
  private clock: HTMLElement;
  private label: HTMLElement;
  private medal: HTMLElement;
  private drain: HTMLElement;

  constructor() {
    this.el.className = 'hud';
    for (const [name, value] of Object.entries(hudPaint())) this.el.style.setProperty(name, value);
    this.el.innerHTML = `${side(0)}${side(1)}<div class="medal"><i class="rim"></i><i class="slab"></i><i class="ticks"></i><em class="tag">TIME</em><b>∞</b><u class="drain"><s></s></u><small></small></div>${plot(0)}${plot(1)}
      <div class="combo p1"></div><div class="combo p2"></div><div class="note p1"></div><div class="note p2"></div><div class="cue p1"></div><div class="cue p2"></div>`;
    document.body.append(this.el);
    const q = <T extends HTMLElement = HTMLElement>(s: string) => this.el.querySelector<T>(s)!;
    this.medal = q('.medal');
    this.drain = q('.medal .drain s');
    this.clock = q('.medal b');
    this.label = q('.medal small');
    this.sides = [1, 2].map((n) => ({
      life: q(`.side.p${n} .life`), hp: q(`.side.p${n} .life i`), chip: q(`.side.p${n} .life u`),
      plot: q(`.plot.p${n}`), cells: [...this.el.querySelectorAll<HTMLElement>(`.plot.p${n} i`)], word: q(`.plot.p${n} em`),
      combo: q(`.combo.p${n}`), note: q(`.note.p${n}`), cue: q(`.cue.p${n}`), lag: 100, wait: 0, show: 0, hits: 0,
    }));
  }

  setup(picks: [CharId, CharId], faces: Partial<Record<CharId, string>>) {
    picks.forEach((id, i) => {
      const s = this.el.querySelector<HTMLElement>(`.side.p${i + 1}`)!;
      const plate = s.querySelector<HTMLElement>('.plate')!, paint = () => {
        const c = namePlate(ROSTER[id].name, AURA[id]);
        c.setAttribute('aria-label', ROSTER[id].name);
        plate.replaceChildren(c);
      };
      paint();
      document.fonts?.load(`40px ${face('hud')}`).then(paint, () => undefined);   // again once its letters are in
      const portrait = s.querySelector('img')!;
      portrait.src = faces[id] ?? '';
      if (i && picks[0] === id && faces[id]) {                                      // the same fighter twice: this portrait wears the other colours too
        const plain = Object.assign(new Image(), { src: faces[id] });
        void plain.decode().then(() => { if (portrait.src === plain.src) portrait.src = dyed(plain, plain.naturalWidth, plain.naturalHeight, id).toDataURL(); }, () => undefined);
      }
      s.style.setProperty('--aura', AURA[id]);
      this.sides[i].plot.style.setProperty('--aura', AURA[id]);
      for (const [name, value] of Object.entries(plotPaint(AURA[id]))) this.sides[i].plot.style.setProperty(name, value);
      Object.assign(this.sides[i], { lag: 100, wait: 0, show: 0, hits: 0 });
      this.sides[i].combo.innerHTML = this.sides[i].note.innerHTML = '';
    });
  }

  /** The round clock; null means no time limit. It punches on every second and goes red and shaky for the last ten. */
  time(seconds: number | null, label: string) {
    const left = seconds === null ? null : Math.max(0, Math.ceil(seconds));
    const text = left === null ? '∞' : String(left).padStart(2, '0');
    const medal = this.medal;
    if (this.clock.textContent !== text) {
      this.clock.textContent = text;
      if (left !== null && left < 99) {
        this.clock.animate([{ transform: 'scale(1.35) skewX(-8deg)' }, { transform: 'scale(1) skewX(-8deg)' }], { duration: left <= 10 ? 340 : 200, easing: 'cubic-bezier(.2,1.6,.4,1)' });
        if (left <= 10) medal.animate([{ filter: 'brightness(2.2)' }, { filter: 'none' }], { duration: 380 });
      }
    }
    medal.classList.toggle('low', left !== null && left <= 10);
    medal.classList.toggle('endless', left === null);
    this.drain.style.transform = `scaleX(${seconds === null ? 1 : Math.max(0, Math.min(1, seconds / 99))})`;
    if (this.label.textContent !== label) this.label.textContent = label;
  }

  wins(counts: [number, number], show: boolean) {
    counts.forEach((n, i) => this.el.querySelectorAll(`.side.p${i + 1} .wins s`).forEach((s, k) => {
      s.classList.toggle('won', k < n);
      (s as HTMLElement).hidden = !show;
    }));
  }

  note(i: number, html: string) {
    if (this.sides[i].note.innerHTML !== html) this.sides[i].note.innerHTML = html;
  }

  /** Once per sim frame. */
  tick(g: Game) {
    g.f.forEach((p, i) => {
      const h = this.sides[i];
      const hp = (p.hp / MAX_HP) * 100;
      h.hp.style.clipPath = lifeClip(100 - hp);       // the paint stays put and is uncovered, never squashed
      h.life.classList.toggle('low', hp < 25);
      // the red bar behind lags, so each combo's cost stays readable
      if (p.state === 'hit' || p.state === 'airHit') h.wait = 24;
      else if (h.wait > 0) h.wait--;
      if (hp >= h.lag) h.lag = hp;
      else if (h.wait === 0) h.lag = Math.max(hp, h.lag - 0.9);
      h.chip.style.clipPath = lifeClip(100 - h.lag);
      const max = p.maxTimer > 0;
      h.plot.classList.toggle('max', max);
      h.cells.forEach((cell, c) => {
        const fill = Math.max(0, Math.min(1, max ? (p.maxTimer / MAX_TIME) * 3 - c : p.meter / 1000 - c));
        if (cell.dataset.fill !== (cell.dataset.fill = fill.toFixed(3))) cell.style.clipPath = `inset(0 ${(100 - fill * 100).toFixed(1)}% 0 0)`;
        cell.parentElement!.classList.toggle('full', fill === 1);
      });
      // the label says what the gauge would buy right now
      const buys = max ? 'MAX' : p.meter >= 3000 ? 'ULTRA' : p.meter >= 2000 ? 'SUPER' : 'PLOT';
      if (h.word.textContent !== buys) {
        h.word.textContent = buys;
        h.plot.classList.toggle('ready', buys !== 'PLOT');
        h.plot.classList.toggle('brim', buys === 'ULTRA');
        if (buys !== 'PLOT') h.word.animate([{ transform: 'scale(1.6)' }, { transform: 'scale(1)' }], { duration: 220, easing: 'cubic-bezier(.2,1.6,.4,1)' });
      }
      // a string that is landing says what carries it on: the next button, or the one that ends it
      const live = (p.state === 'attack' ? p.moveHit : p.linkAge <= 14 && !!p.linked) && g.f[1 - i].combo >= 1 && (g.f[1 - i].state === 'hit' || g.f[1 - i].state === 'airHit');
      const next = live ? nextBlows(p.char, p.route) : [];
      const cue = next.length ? `<span>NEXT</span>${next.map((b) => `<b>${b}</b>`).join('<i>/</i>')}` : '';
      if (h.cue.innerHTML !== cue) h.cue.innerHTML = cue;
      // the combo counter belongs to the attacker: it counts what the other side took
      const victim = g.f[1 - i];
      if (victim.combo >= 2 && (victim.state === 'hit' || victim.state === 'airHit')) {
        h.show = 80;
        if (victim.combo !== h.hits) {
          h.hits = victim.combo;
          h.combo.innerHTML = `<strong>${victim.combo}</strong><span>HITS</span><small>${victim.comboDamage} damage</small>`;
          h.combo.firstElementChild!.animate([{ fontSize: '150%' }, { fontSize: '100%' }], { duration: 150, easing: 'ease-out' });
        }
      } else if (h.show > 0 && --h.show === 0) {
        h.combo.innerHTML = '';
        h.hits = 0;
      }
    });
  }

  show(on: boolean) { this.el.hidden = !on; }
  dispose() { this.el.remove(); }
}
