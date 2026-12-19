// The loading screen: a night wall with two rough bands of paint behind the title, and a brush that drags a
// fat stroke of gold along the bottom as things arrive. No music; the words say what is being fetched. Everything
// is made of the same grit bands the menus use, so it is ready the moment the script runs.
import { gritBand, gritSplat } from './clash';

export class Loading {
  readonly el = document.createElement('div');
  private fill: HTMLElement;
  private what: HTMLElement;
  private pct: HTMLElement;
  private goal = 0;
  private shown = 0;
  private frame = 0;
  private last = performance.now();

  constructor() {
    const el = this.el;
    el.className = 'loading paint';
    el.id = 'loading';
    el.style.setProperty('--red', gritBand('#8f1d22', 3));
    el.style.setProperty('--teal', gritBand('#1f6f72', 8));
    el.style.setProperty('--ghost', gritBand('#2a2342', 5));
    el.style.setProperty('--wet', gritBand('#f2b53a', 11));
    el.style.setProperty('--blob', gritSplat('#f2b53a', 4));
    el.innerHTML = `<i class="slash a"></i><i class="slash b"></i>
      <h1><small>once upon a</small>BRAWL</h1>
      <div class="track"><i class="ghost"></i><i class="gold"></i><i class="blob"></i></div>
      <p class="what"><span>Opening the book…</span><b>0%</b></p>`;
    document.body.append(el);
    this.fill = el;
    this.what = el.querySelector('.what span')!;
    this.pct = el.querySelector('.what b')!;
    this.loop();
  }

  /** How far along (0 to 1), and what is being fetched. */
  set(fraction: number, note?: string) {
    this.goal = Math.max(this.goal, Math.min(1, fraction));
    if (note) this.what.textContent = note;
  }

  private loop = () => {
    const now = performance.now(), dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.shown += (this.goal - this.shown) * Math.min(1, dt * 9);
    this.fill.style.setProperty('--p', `${(this.shown * 100).toFixed(2)}%`);
    this.pct.textContent = `${Math.round(this.shown * 100)}%`;
    this.frame = requestAnimationFrame(this.loop);
  };

  /** Fill the stroke to its end, let that be seen for a frame, then lift the wall away. */
  async finish() {
    this.goal = 1;
    this.what.textContent = 'Turning the page…';
    this.shown = 1;
    for (let n = 0; n < 2; n++) await new Promise((r) => { requestAnimationFrame(r); setTimeout(r, 100); });      // a tab in the background draws no frames: go on without one
    this.el.classList.add('done');
    cancelAnimationFrame(this.frame);
    setTimeout(() => this.el.remove(), 420);
  }
}
