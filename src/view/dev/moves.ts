// Move viewer: every move of every fighter from a button, performed in a real fight, with its numbers.
import './dev.css';
import { moveOf } from '../../sim/game';
import { CharId, ROSTER, commandOf } from '../../sim/moves';
import { Arena, createRenderer, faceCards, loadFighters, loadRoster, startRoster } from '../arena';
import { page } from '../assets';
import { Hud } from '../hud';
import { STAGES, StageId } from '../stages';
import { command } from '../pads';
import { MOVE_ORDER, Stunt } from './stunt';

const params = new URLSearchParams(location.search);
document.body.innerHTML = '<div class="loading" id="loading">Sharpening quills…</div>';

// ?cast=wolf,goldilocks loads only those: the whole cast takes gigabytes
const only = params.get('cast')?.split(',').filter((id): id is CharId => id in ROSTER);
const roster = only ? await startRoster() : await loadRoster();
if (only) { await loadFighters(roster, only); roster.ids = only; }
const renderer = createRenderer();
const arena = new Arena(renderer, roster);
arena.fidgets = false;
const hud = new Hud();
const faces = faceCards(renderer, roster);
const stunt = new Stunt();

let who = (params.get('char') as CharId) || 'goldilocks';
let move = params.get('move') || '5H';
let foe: CharId = who === 'goldilocks' ? 'snowwhite' : 'goldilocks';
let speed = 1, paused = false, step = false, repeat = true;
let stage: StageId | 'training' = 'training';

const panel = document.createElement('div');
panel.className = 'side-panel sheet';
const card = document.createElement('div');
card.className = 'sheet';
card.style.cssText = 'position:fixed;right:12px;bottom:64px;width:290px;padding:6px 16px 10px;z-index:7;line-height:1.4';
const home = document.createElement('a');
home.className = 'tab home';
home.textContent = '← desk';
home.href = page('dev/');
home.style.left = '334px';
document.body.append(panel, card, home);
document.head.insertAdjacentHTML('beforeend', `<style>.hud .plot.p1{left:330px}
  .side-panel{width:300px;bottom:10px;padding:2px 10px 8px}.side-panel h1{font-size:17px;margin:6px 0 0}.side-panel h2{font-size:11px;margin:7px 0 3px}
  .side-panel .row{gap:3px}.side-panel .tab{font:600 11.5px/1.2 var(--f-dev);padding:2px 7px 3px}
  .inputs{margin:4px 0}.inputs .way{display:flex;align-items:center;gap:3px;flex-wrap:wrap;margin:2px 0}
  .inputs .way>small{width:74px;opacity:.7}.inputs i{font-style:normal;opacity:.6;margin:0 1px}.inputs .cap{font-size:12px}</style>`);

function row(title: string) {
  const h = document.createElement('h2');
  h.textContent = title;
  const r = document.createElement('div');
  r.className = 'row';
  panel.append(h, r);
  return r;
}
function button(r: HTMLElement, label: string, on: boolean, action: () => void) {
  const b = document.createElement('button');
  b.className = `tab${on ? ' on' : ''}`;
  b.textContent = label;
  b.onclick = () => { action(); b.blur(); list(); };
  r.append(b);
}

function play() {
  arena.setStage(stage);
  stunt.start(arena, who, move, foe);
  hud.setup(arena.picks, faces);
  describe();
}

function list() {
  const scroll = panel.scrollTop;
  panel.innerHTML = '<h1>Move viewer</h1>';
  const people = row('Fighter');
  for (const id of roster.ids) {
    button(people, ROSTER[id].name, id === who, () => {
      who = id;
      foe = id === 'goldilocks' ? 'snowwhite' : 'goldilocks';
      if (!ROSTER[who].moves[move]) move = '5H';
      play();
    });
  }
  const moves = ROSTER[who].moves;
  const groups: [string, (id: string) => boolean][] = [
    ['Combos and named moves', (id) => CHAIN_IDS.includes(id)],
    ['Normals', (id) => /^([25][LH]|j.|runH|throw)$/.test(id)],
    ['Specials', (id) => !/^([25][LH]|j.|runH|throw)$/.test(id) && !/^(super|ultra)$/.test(id) && !CHAIN_IDS.includes(id)],
    ['Supers', (id) => /^(super|ultra)$/.test(id)],
  ];
  for (const [title, test] of groups) {
    const r = row(title);
    for (const id of MOVE_ORDER.filter((m) => moves[m] && test(m))) button(r, moves[id].name, id === move, () => { move = id; play(); });
  }
  const show = row('Show');
  button(show, paused ? 'Play' : 'Pause', paused, () => (paused = !paused));
  button(show, 'Step one frame', false, () => { paused = true; step = true; });
  button(show, 'Play again', false, play);
  button(show, 'Repeat', repeat, () => (repeat = !repeat));
  for (const s of [1, 0.5, 0.2]) button(show, `${s}×`, speed === s, () => (speed = s));
  button(show, 'Hit boxes', arena.boxes, () => (arena.boxes = !arena.boxes));
  const where = row('Stage');
  for (const id of ['training', ...Object.keys(STAGES)] as (StageId | 'training')[]) {
    button(where, id === 'training' ? 'Grid' : STAGES[id].name, id === stage, () => { stage = id; arena.setStage(id); });
  }
  panel.scrollTop = scroll;
}

/** Combos, named moves and the short ultimates: shown first, with their own inputs for each fighter. */
const CHAIN_IDS = ['combo', 'LLLH', '22L', 'ex'];
const BASIC: Record<string, string> = { '5L': 'J', '2L': 'down + J', '5H': 'K', '2H': 'down + K', jL: 'in the air: J', jH: 'in the air: K', throw: 'U, or J + K together or one quickly after the other', runH: 'while running: K', jD: 'in the air: down + K' };
/** The command in the labels of all three: the keys, a PlayStation pad and an Xbox pad. */
function inputs(text: string) {
  const short = text.replace(/ together or quickly one after the other/, '').replace(/, each as the last one hits/, ' <small>on hit</small>')
    .replace(/\s*\((\d) (bars?)\)/, ' <small>$1 $2</small>');
  const line = (label: string, on: 'keys' | 'ps' | 'xbox') => `<div class="way"><small>${label}</small> ${command(short, on).replace(/ \+ /g, '<i>+</i>').replace(/, /g, '<i>›</i>')}</div>`;
  return line('Keys', 'keys') + line('PlayStation', 'ps') + line('Xbox', 'xbox');
}

function describe() {
  const m = ROSTER[who].moves[move];
  const total = m.startup + m.active + m.recovery;
  const bar = [[m.startup, '#35c46a'], [m.active, '#ff4545'], [m.recovery, '#3d7bff']].map(([n, c]) => `<i style="flex:${n};background:${c}"></i>`).join('');
  const tags = [m.level !== 'mid' && m.level, m.throwMove && 'unblockable', m.armor && 'armoured', m.counter && 'counter', m.invuln && `invulnerable ${m.invuln[0]}–${m.invuln[1]}`, m.launch && 'launches', m.assist && 'calls a helper', m.cost && `${m.cost / 1000} bar${m.cost > 1000 ? 's' : ''}`, m.trigger && 'the rest only if the first blow lands'].filter(Boolean);
  card.innerHTML = `<b style="font:400 24px var(--f-book);color:var(--blood)">${m.name}</b><br>
    <div class="inputs">${inputs(BASIC[move] ?? commandOf(who, move))}</div>
    <div style="display:flex;height:12px;margin:6px 0;border:2px solid var(--ink)">${bar}</div>
    startup <b>${m.startup}</b> · active <b>${m.active}</b> · recovery <b>${m.recovery}</b> (${total} frames)<br>
    damage <b>${m.damage}</b>${m.chip ? ` · chip ${m.chip}` : ''}${tags.length ? `<br><i>${tags.join(' · ')}</i>` : ''}
    <br><span id="now" style="color:var(--teal)"></span>`;
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') { e.preventDefault(); paused = !paused; list(); }
  if (e.code === 'Period') { paused = true; step = true; }
  if (e.code === 'KeyR') play();
});

list();
play();
document.getElementById('loading')!.remove();

let owed = 0, last = performance.now();
function tick() {
  arena.tick(stunt.next(), 0);
  hud.tick(arena.game);
  hud.time(null, 'MOVES');
  if (stunt.done && repeat) play();
}
renderer.setAnimationLoop((now) => {
  owed += Math.min((now - last) / 1000, 0.1) * 60 * (paused ? 0 : speed * arena.pace);
  last = now;
  if (step) { owed = 1; step = false; }
  for (let n = 0; owed >= 1 && n < 5; n++, owed--) tick();
  const p = arena.game.f[0];
  const m = moveOf(p);
  const label = document.getElementById('now');
  if (label) label.textContent = m ? `frame ${p.frame}: ${p.frame <= m.startup ? 'startup' : p.frame <= m.startup + m.active ? 'ACTIVE' : 'recovery'}` : p.state;
  arena.draw();
});

(window as unknown as Record<string, unknown>).moves = {
  /** The move being performed and how far into it they are. */
  frame() { const p = arena.game.f[0]; return { move: p.state === 'attack' ? p.move : '', frame: p.frame }; },
  show(c: CharId, m: string) { who = c; move = m; foe = c === 'goldilocks' ? 'snowwhite' : 'goldilocks'; list(); play(); },
  /** Run the script this many frames and hold there. */
  at(frames: number) { paused = true; for (let i = 0; i < frames; i++) { arena.tick(stunt.next(), 0); hud.tick(arena.game); } arena.draw(); },
};
