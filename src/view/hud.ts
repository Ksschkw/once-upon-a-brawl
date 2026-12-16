// The fight's HUD: slanted health bars with name plates, a crest for the clock, the PLOT gauge and combo counts.
import './ui.css';
import { art, ready } from './paint';
import { Game, MAX_HP, MAX_TIME } from '../sim/game';
import { CharId, ROSTER } from '../sim/moves';
import { face } from './fonts';
import { namePlate } from './plate';

export const AURA: Record<CharId, string> = { goldilocks: '#ffb524', snowwhite: '#49c6f2', pan: '#4fe06a', redhood: '#e8323c', star: '#8f7bff' };

/** A run of chain links, drawn flat: the trim under each name. */
const chain = `<svg class="chain" viewBox="0 0 220 30" preserveAspectRatio="none">${Array.from({ length: 11 }, (_, i) =>
  i % 2
    ? `<rect x="${i * 19 + 2}" y="12" width="22" height="6" rx="3" fill="#f6ecd2" stroke="#170a0c" stroke-width="3"/>`
    : `<ellipse cx="${i * 19 + 12}" cy="15" rx="13" ry="9" fill="none" stroke="#170a0c" stroke-width="9"/><ellipse cx="${i * 19 + 12}" cy="15" rx="13" ry="9" fill="none" stroke="#f6ecd2" stroke-width="3.5"/>`).join('')}</svg>`;

const crest = `<svg viewBox="0 0 130 110" preserveAspectRatio="xMidYMin meet">
  <path d="M4 6 L36 14 L50 2 L65 12 L80 2 L94 14 L126 6 L112 36 L122 52 L102 60 L106 80 L82 78 L65 106 L48 78 L24 80 L28 60 L8 52 L18 36 Z" fill="#170a0c"/>
  <path d="M34 22 L65 15 L96 22 L103 48 L92 70 L65 84 L38 70 L27 48 Z" fill="#3a1d2c" stroke="#f2b53a" stroke-width="3.5"/></svg>`;

const side = (i: number) => `<div class="side p${i + 1}">
  <div class="burst"></div><div class="face"><img alt=""></div>
  <div class="life"><span><u></u><i></i></span></div><div class="edge"></div>${chain}
  <div class="plate"><b></b></div><div class="wins"><s></s><s></s></div></div>`;
const plot = (i: number) => `<div class="plot p${i + 1}"><em>PLOT</em><span><i></i></span><span><i></i></span><span><i></i></span></div>`;

export class Hud {
  readonly el = document.createElement('div');
  private sides: { life: HTMLElement; hp: HTMLElement; chip: HTMLElement; plot: HTMLElement; cells: HTMLElement[]; combo: HTMLElement; note: HTMLElement; lag: number; wait: number; show: number; hits: number }[];
  private clock: HTMLElement;
  private label: HTMLElement;

  constructor() {
    this.el.className = 'hud';
    this.el.innerHTML = `${side(0)}${side(1)}<div class="medal">${crest}<b>∞</b><small></small></div>${plot(0)}${plot(1)}
      <div class="combo p1"></div><div class="combo p2"></div><div class="note p1"></div><div class="note p2"></div>`;
    // painted pieces take the drawn ones' place once they are in
    for (const [drawn, name] of [['svg.chain', 'chain'], ['.medal svg', 'hud_crest']]) {
      const image = art(`cut/${name}`);
      if (ready(image)) for (const node of this.el.querySelectorAll(drawn)) node.replaceWith(Object.assign(image.cloneNode() as HTMLImageElement, { className: name, alt: '' }));
    }
    document.body.append(this.el);
    const q = <T extends HTMLElement = HTMLElement>(s: string) => this.el.querySelector<T>(s)!;
    this.clock = q('.medal b');
    this.label = q('.medal small');
    this.sides = [1, 2].map((n) => ({
      life: q(`.side.p${n} .life`), hp: q(`.side.p${n} .life i`), chip: q(`.side.p${n} .life u`),
      plot: q(`.plot.p${n}`), cells: [...this.el.querySelectorAll<HTMLElement>(`.plot.p${n} i`)],
      combo: q(`.combo.p${n}`), note: q(`.note.p${n}`), lag: 100, wait: 0, show: 0, hits: 0,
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
      s.querySelector('img')!.src = faces[id] ?? '';
      s.style.setProperty('--aura', AURA[id]);
      this.sides[i].plot.style.setProperty('--aura', AURA[id]);
      Object.assign(this.sides[i], { lag: 100, wait: 0, show: 0, hits: 0 });
      this.sides[i].combo.innerHTML = this.sides[i].note.innerHTML = '';
    });
  }

  /** The clock in the crest; null means no time limit. */
  time(seconds: number | null, label: string) {
    const text = seconds === null ? '∞' : String(Math.max(0, Math.ceil(seconds)));
    if (this.clock.textContent !== text) this.clock.textContent = text;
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
      h.hp.style.width = `${hp}%`;
      h.life.classList.toggle('low', hp < 25);
      // the red bar behind lags, so each combo's cost stays readable
      if (p.state === 'hit' || p.state === 'airHit') h.wait = 24;
      else if (h.wait > 0) h.wait--;
      if (hp >= h.lag) h.lag = hp;
      else if (h.wait === 0) h.lag = Math.max(hp, h.lag - 0.9);
      h.chip.style.width = `${h.lag}%`;
      const max = p.maxTimer > 0;
      h.plot.classList.toggle('max', max);
      h.cells.forEach((cell, c) => {
        const fill = Math.max(0, Math.min(1, max ? (p.maxTimer / MAX_TIME) * 3 - c : p.meter / 1000 - c));
        cell.style.width = `${fill * 100}%`;
        cell.parentElement!.classList.toggle('full', fill === 1);
      });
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
