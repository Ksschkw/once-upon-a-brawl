// The training room (the developer's desk): dummy settings, frame data, hit boxes and the lesson book.
import './dev.css';
import { Fighter as SimFighter, Game, GameEvent, moveOf } from '../../sim/game';
import { summon } from '../../sim/assists';
import { DOWN, H, L, LEFT, M, RIGHT, S, UP, numpad } from '../../sim/input';
import { CharId, ROSTER, SPECIAL_LIST, commandOf } from '../../sim/moves';
import { Arena, createRenderer, faceCards, INTRO, loadRoster, phase, within } from '../arena';
import { page } from '../assets';
import { Cpu } from '../cpu';
import { Hud } from '../hud';
import { endFrame, read } from '../keys';
import { STAGES, StageId } from '../stages';
import { look, LOOKS, setLook } from '../looks';
import { Tutorial } from '../tutorial';

const query = new URLSearchParams(location.search);
const add = <K extends keyof HTMLElementTagNameMap>(tag: K, id: string, cls = '', html = '') => {
  const node = document.createElement(tag);
  node.id = id;
  node.className = cls;
  node.innerHTML = html;
  document.body.append(node);
  return node;
};
add('div', 'loading', 'loading', 'Turning the page…');

const historyEl = add('div', 'history');
const helpEl = add('div', 'help', 'sheet');
add('div', 'lesson', 'sheet').hidden = true;
const meterEl = add('div', 'meter', 'sheet', `<div class="row"></div><div class="row"></div><div class="key">${[
  ['#35c46a', 'startup'], ['#ff4545', 'active'], ['#3d7bff', 'recovery'], ['#ffd83a', 'hit stun'], ['#b08cff', 'block stun'], ['#ff8a3d', 'knocked down'], ['#ff7ad9', 'counter stance'],
].map(([c, t]) => `<span><s style="background:${c}"></s>${t}</span>`).join('')}</div>`);
const menu = add('div', 'menu', 'bar-menu');

const goldSet = query.get('gold') === 'mine' ? 'goldilocks' : 'goldilocks-mixamo';
const roster = await loadRoster(goldSet);
const renderer = createRenderer();
const arena = new Arena(renderer, roster);
const hud = new Hud();
const faces = faceCards(renderer, roster);
const tutorial = new Tutorial();
const CHARS = roster.ids;

const DUMMIES = ['stand', 'block', 'crouch', 'jump', 'CPU', 'player 2'] as const;
const picks: [CharId, CharId] = [(query.get('p1') as CharId) || 'goldilocks', (query.get('p2') as CharId) || 'snowwhite'];
const stages = ['training', ...Object.keys(STAGES)] as (StageId | 'training')[];
let stage: StageId | 'training' = (query.get('stage') as StageId) || 'training';
const options = { dummy: (query.get('dummy') ?? 'stand') as (typeof DUMMIES)[number], round: false, help: false, meter: true, slow: false, paused: false };
arena.boxes = query.has('boxes');
let stepOnce = false;

function reset(round = options.round) {
  options.round = round;
  if (round && options.dummy !== 'player 2') options.dummy = 'CPU';
  arena.setStage(stage);
  arena.setup([picks[0], picks[1]], !round, round ? INTRO : 0);
  hud.setup(arena.picks, faces);
  hud.wins([0, 0], false);
  cpu.reset();
  clearMeter();
  drawHelp();
}

const buttons: (() => void)[] = [];
const refresh = () => buttons.forEach((f) => f());
function button(label: () => string, isOn: () => boolean, action: () => void) {
  const b = document.createElement('button');
  b.className = 'tab';
  b.onclick = () => { action(); b.blur(); refresh(); };
  buttons.push(() => { b.textContent = label(); b.classList.toggle('on', isOn()); });
  menu.append(b);
}
const after = <T,>(list: T[], item: T) => list[(list.indexOf(item) + 1) % list.length];
button(() => `You: ${ROSTER[picks[0]].name} ⇄`, () => false, () => { picks[0] = after(CHARS, picks[0]); reset(); });
button(() => `Foe: ${ROSTER[picks[1]].name} ⇄`, () => false, () => { picks[1] = after(CHARS, picks[1]); reset(); });
for (const d of DUMMIES) button(() => `P2: ${d}`, () => options.dummy === d, () => { options.dummy = d; cpu.reset(); });
button(() => 'Lesson book (T)', () => tutorial.active, () => lessons(!tutorial.active));
button(() => 'Training', () => !options.round, () => { tutorial.close(); reset(false); });
button(() => 'Fight a round', () => options.round, () => { tutorial.close(); reset(true); });
button(() => `Stage: ${stage === 'training' ? 'grid' : STAGES[stage].name} ⇄`, () => false, () => { stage = after(stages, stage); arena.setStage(stage); });
button(() => 'Reset (R)', () => false, () => reset());
button(() => 'Hit boxes (B)', () => arena.boxes, () => (arena.boxes = !arena.boxes));
button(() => 'Frame data (F)', () => options.meter, () => (options.meter = !options.meter));
button(() => 'Pause (P) · step (O)', () => options.paused, () => (options.paused = !options.paused));
button(() => 'Slow motion', () => options.slow, () => (options.slow = !options.slow));
button(() => 'Move list (H)', () => options.help, () => (options.help = !options.help));
button(() => `Goldilocks: ${goldSet === 'goldilocks' ? 'my' : 'Mixamo'} moves ⇄`, () => false, () => {
  query.set('gold', goldSet === 'goldilocks' ? 'mixamo' : 'mine');
  location.search = query.toString();
});
button(() => `Fighter look: ${look('fighters')} ⇄`, () => false, () => {
  setLook('fighters', after(Object.keys(LOOKS.fighters.options), look('fighters') as string));
  location.reload();                       // the fighters are drawn with the look they were built in
});
const home = add('a', 'home', 'tab home', '← desk');
home.href = page('dev/');
buttons.push(() => { helpEl.hidden = !options.help; meterEl.hidden = !options.meter; });
function lessons(on: boolean) {
  if (!on) return tutorial.close();
  options.dummy = 'stand';
  options.help = false;
  reset(false);
  tutorial.open(picks[0]);
}
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyT') lessons(!tutorial.active);
  if (e.code === 'KeyN') tutorial.skip(picks[0]);
  if (e.code === 'Escape') tutorial.close();
  if (e.code === 'KeyR') reset();
  if (e.code === 'KeyY' && !options.round) arena.game.assists.push(summon(0, 'hunter', arena.game.f[0], arena.game.f[1]));
  if (e.code === 'KeyB') arena.boxes = !arena.boxes;
  if (e.code === 'KeyH') options.help = !options.help;
  if (e.code === 'KeyF') options.meter = !options.meter;
  if (e.code === 'KeyP') options.paused = !options.paused;
  if (e.code === 'KeyO') stepOnce = true;
  refresh();
});

function drawHelp() {
  const moves = ROSTER[picks[0]].moves;
  const specials = [...SPECIAL_LIST, 'jD', 'runH']
    .filter((id) => moves[id]).map((id) => `<div><b>${commandOf(picks[0], id)}</b><span>${moves[id].name}</span></div>`).join('');
  helpEl.innerHTML = `<h2>Getting about</h2>A / D walk · S crouch · W or Space jump<br>tap forward twice to dash · back twice to hop away${picks[0] === 'pan' ? '<br>hold up while falling to float' : ''}
  <h2>Striking</h2><b>J</b> light · <b>K</b> heavy · <b>L</b> special<br><b>I</b> MAX (2 bars) · <b>U</b> or <b>J+K</b> (together or one quickly after the other) throw · hold away to block
  <h2>${ROSTER[picks[0]].name}</h2><div class="moves">${specials}</div><h2>Try</h2>J, J, K, L &nbsp;·&nbsp; <b>T</b> opens the lesson book`;
}

// ---------- the other side ----------
const cpu = new Cpu();
function dummyInput(g: Game): number {
  if (options.dummy === 'player 2') return read(1);
  if (tutorial.wantsAttack) {                              // walk up and jab, so there is something to block
    const near = Math.abs(g.f[0].x - g.f[1].x) < 850;
    return near ? (g.frame % 40 < 2 ? L : 0) : g.f[1].facing === 1 ? RIGHT : LEFT;
  }
  const me = g.f[1], foe = g.f[0];
  const back = me.facing === 1 ? LEFT : RIGHT;
  const attack = moveOf(foe);
  if (options.dummy === 'stand') return 0;
  if (options.dummy === 'block') return attack && Math.abs(foe.x - me.x) < 1900 ? back | (attack.level === 'low' || (foe.crouching && attack.level !== 'overhead') ? DOWN : 0) : 0;
  if (options.dummy === 'crouch') return DOWN;
  if (options.dummy === 'jump') return g.frame % 50 < 8 ? UP : 0;
  return cpu.input(g);
}

// ---------- frame meter and move data ----------
const COLOURS: Record<string, string> = {
  idle: '#2a1c26', startup: '#35c46a', active: '#ff4545', recovery: '#3d7bff', guard: '#ff7ad9',
  hit: '#ffd83a', block: '#b08cff', down: '#ff8a3d',
};
const CELLS = 80;
const meterRows = [...meterEl.querySelectorAll<HTMLElement>('.row')].map((row) => {
  const cells = Array.from({ length: CELLS }, () => row.appendChild(document.createElement('i')));
  return { cells, frames: [] as string[] };
});
let quiet = 0;
const lastData = ['', ''], advantage = ['', ''];
function clearMeter() {
  meterRows.forEach((r) => {
    r.frames.length = 0;
    r.cells.forEach((c) => { c.style.background = ''; c.textContent = ''; c.className = ''; });
  });
  quiet = 0;
}
function recordMeter(g: Game) {
  const now = g.f.map(phase);
  const busy = now.some((s) => s !== 'idle');
  if (busy && quiet > 24) clearMeter();                  // a new exchange starts a new bar
  quiet = busy ? 0 : quiet + 1;
  if (quiet > 24) return;
  g.f.forEach((p: SimFighter, i) => {
    const row = meterRows[i], move = moveOf(p);
    const extra = within(p.frame, move?.armor) ? ' armour' : within(p.frame, move?.invuln) ? ' invuln' : '';
    row.frames.push(now[i] + extra);
    if (row.frames.length > CELLS) row.frames.shift();
    const kinds = row.frames.map((f) => f.split(' ')[0]);
    row.cells.forEach((cell, c) => {
      const kind = kinds[c] ?? '';
      cell.style.background = COLOURS[kind] ?? '';
      cell.className = row.frames[c]?.split(' ')[1] ?? '';
      // print how long each run lasted on its final cell
      let run = 0;
      if (kind && kind !== 'idle' && kinds[c + 1] !== kind) while (kinds[c - run] === kind) run++;
      cell.textContent = run > 2 ? String(run) : '';
    });
  });
}
function noteAdvantage(g: Game, e: GameEvent) {
  if (e.type !== 'hit' && e.type !== 'block' && e.type !== 'sweet' && e.type !== 'throw') return;
  const a = g.f[1 - e.who], d = g.f[e.who], move = moveOf(a);
  const damage = e.type === 'block' ? `chip ${e.damage ?? 0}` : `${e.damage} damage (${e.scaling}%)`;
  let frames = 'knockdown';
  if (move && (d.state === 'hit' || d.state === 'block')) {
    const n = d.stun - (move.startup + move.active + move.recovery - a.frame);
    frames = `<b class="${n >= 0 ? 'plus' : 'minus'}">${n >= 0 ? '+' : ''}${n}</b> on ${e.type === 'block' ? 'block' : 'hit'}`;
  }
  advantage[1 - e.who] = `${damage} · ${frames}`;
}
function moveData(g: Game, i: number) {
  const move = moveOf(g.f[i]);
  if (move) {
    const extra = move.armor ? ' · armoured' : move.counter ? ' · counter stance' : move.throwMove ? ' · unblockable'
      : move.invuln ? ` · invulnerable ${move.invuln[0]}-${move.invuln[1]}` : move.level !== 'mid' ? ` · ${move.level}` : '';
    lastData[i] = `<em>${move.name}</em> startup ${move.startup} · active ${move.active} · recovery ${move.recovery}${extra}`;
  }
  return `${lastData[i]}<br>${advantage[i]}`;
}

const ARROWS = ['', '↙', '↓', '↘', '←', '·', '→', '↖', '↑', '↗'];
const inputLog: { text: string; frames: number }[] = [];
function logInput(input: number) {
  const text = ARROWS[numpad(input, 1)] + (input & L ? ' J' : '') + (input & H ? ' K' : '') + (input & S ? ' L' : '') + (input & M ? ' I' : '');
  if (inputLog[0]?.text === text) inputLog[0].frames = Math.min(99, inputLog[0].frames + 1);
  else inputLog.unshift({ text, frames: 1 });
  inputLog.length = Math.min(inputLog.length, 12);
}

// ---------- one sim frame ----------
let helpUsed = false;
function tick(mine: number, theirs: number) {
  if (!helpUsed && mine & (L | H | S)) {                 // the move list gets out of the way once you start swinging
    helpUsed = true;
    options.help = false;
    refresh();
  }
  const frozen = arena.game.hitstop > 0;
  arena.tick(mine, theirs);
  const g = arena.game;
  logInput(mine);
  tutorial.update(g, picks[0]);
  for (const e of g.events) noteAdvantage(g, e);
  if (!frozen) recordMeter(g);
  hud.tick(g);
  hud.time(null, options.round ? 'ROUND' : 'TRAINING');
  for (const i of [0, 1]) hud.note(i, options.meter ? moveData(g, i) : '');
  historyEl.innerHTML = options.round ? '' : inputLog.map((e) => `${String(e.frames).padStart(2, ' ')}  ${e.text}`).join('<br>').replace(/ {2}/g, '&nbsp;&nbsp;');

  const intro = arena.intro;
  arena.overlay.say(intro > 40 ? '' : intro > 0 ? 'BRAWL!' : g.over > 0 ? (g.over < 140 ? 'THE END' : '') : '');
}

reset(query.has('round'));
refresh();
document.getElementById('loading')!.remove();

let last = performance.now(), owed = 0;
renderer.setAnimationLoop((now) => {
  const speed = options.paused ? 0 : options.slow ? 0.25 : arena.pace;
  owed += Math.min((now - last) / 1000, 0.1) * 60 * speed;
  last = now;
  if (options.paused && stepOnce) owed = 1;
  stepOnce = false;
  for (let n = 0; owed >= 1 && n < 5; n++, owed--) {
    tick(read(0), dummyInput(arena.game));
    endFrame();
  }
  meterEl.hidden = !options.meter || (options.round && arena.game.over > 0);
  arena.draw();
});

// for automated checks: drive the sim by hand
(window as unknown as Record<string, unknown>).game = {
  get state() { return arena.game; },
  arena,
  options,
  reset,
  /** Look at the Hunter before the character who calls him is in. */
  hunter() { arena.game.assists.push(summon(0, 'hunter', arena.game.f[0], arena.game.f[1])); },
  /** Hold these inputs for some frames, then freeze so the moment can be looked at. */
  play(p1: number, frames: number, p2 = 0) { options.paused = true; for (let i = 0; i < frames; i++) tick(p1, p2); arena.draw(); },
};
