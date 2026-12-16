// The game: the storybook opening and its menu, choosing fighters, the versus card, rounds and the last page.
import './game.css';
import { MAX_HP } from '../../sim/game';
import { CharId, ROSTER, SPECIAL_LIST, commandOf } from '../../sim/moves';
import { Arena, CARD, createRenderer, faceCards, FINALE_FACE, FINALE_WALK, INTRO, loadRoster } from '../arena';
import { page } from '../assets';
import { Cpu } from '../cpu';
import { onFightStart, playOpeningMusic, playVoice, resetMatchVoices } from '../audio';
import { sound } from '../effects';
import { fonts } from '../overlay';
import { AURA, Hud } from '../hud';
import { illustrate, Portrait } from '../illustrate';
import { url, wall, weather } from '../graffiti';
import { endFrame, read } from '../keys';
import { STAGES, StageId } from '../stages';
import { Book, CHOICES } from './book';
import { gritBand, gritSplat, seam, seamBurst, sparks } from './clash';
import { look } from '../looks';
import { band } from '../ball/band';
import { Banter, parting } from './banter';
import { Showcase } from './showcase';

const banter = new Banter();

const ROUND_FRAMES = 99 * 60, TO_WIN = 2;
const PARTING: Record<CharId, string> = {
  goldilocks: '“Too easy would have been too cold. Too hard, too hot. That one was just right.”',
  snowwhite: '“Mirror, you saw that. Now say it.”',
  pan: '“Is that all a grown-up can do?”',
  redhood: '“Tell the wolf I am walking home the long way.”',
  star: '“…did I win? Wake me if it matters.”',
};

document.body.innerHTML = '<div class="loading" id="loading">Once upon a time…</div>';
const roster = await loadRoster();
await fonts();
weather();
const renderer = createRenderer();
const arena = new Arena(renderer, roster);
const hud = new Hud();
const faces = faceCards(renderer, roster);
const book = new Book(renderer, roster);
const cpu = new Cpu();
const showcase = new Showcase(roster);              // the fighters alive on select and versus
hud.show(false);

type Screen = 'book' | 'select' | 'versus' | 'fight' | 'result';
let screen: Screen = 'book';
let solo = true;                                    // one player against the book
const picks: CharId[] = [roster.ids[0], roster.ids[1] ?? roster.ids[0]];
let stage: StageId = 'cottage';
let layer: HTMLElement | null = null;
let paused: HTMLElement | null = null;
let wins: [number, number] = [0, 0];
let round = 1, clock = ROUND_FRAMES, ended = 0, meter: [number, number] = [0, 0];

// ---------- pictures ----------
const cache = new Map<string, HTMLCanvasElement>();
function art(id: CharId, crop: Portrait['crop'], width: number, height: number, extra: Partial<Portrait> = {}) {
  const key = `${id}:${crop}:${width}:${JSON.stringify(extra)}`;
  let made = cache.get(key);
  if (!made) cache.set(key, (made = illustrate(renderer, roster.assets[id], { width, height, crop, colour: AURA[id], ...extra })));
  const copy = document.createElement('canvas');
  copy.width = width;
  copy.height = height;
  copy.getContext('2d')!.drawImage(made, 0, 0);
  return copy;
}

function open(cls: string, html = '') {
  showcase.detach();
  layer?.remove();
  layer = document.createElement('div');
  layer.className = `screen ${cls}`;
  layer.innerHTML = html;
  document.body.append(layer);
  return layer;
}
function close() {
  showcase.detach();
  layer?.remove();
  layer = null;
}

// ---------- the book ----------
function toBook(menu = true) {
  screen = 'book';
  band.end();
  banter.end();
  close();
  unpause();
  hud.show(false);
  arena.overlay.say('');
  arena.overlay.cinema(false);
  if (menu) book.skip();
  book.resize();
  playOpeningMusic();
}

function chapter(i: number) {
  const id = CHOICES[i].id;
  sound('block');
  if (id === 'lessons') location.href = page('dev/training.html');
  else if (id === 'desk') location.href = page('dev/');
  else {
    solo = id === 'cpu';
    toSelect();
  }
}

// ---------- choosing ----------
let cursor = [0, 1], locked = [false, false];
function toSelect() {
  screen = 'select';
  band.end();
  banter.end();
  cursor = picks.map((id) => Math.max(0, roster.ids.indexOf(id)));
  locked = [false, false];
  const clash = look('select') === 'clash';
  const hint = `<div class="hint">${solo ? 'A D to choose · J to take them · then choose your rival · Esc back' : 'Player one: A D, J · Player two: ← →, Numpad 1 or / · Esc back'}</div>`;
  const view = clash
    ? open('select clash', `<div class="panel p1"><div class="half p1"></div></div><div class="panel p2"><div class="half p2"></div></div>${seam(12)}
      <div class="title">Who steps into the story?</div><div class="name p1"></div><div class="name p2"></div><div class="cards"></div>${hint}`)
    : open('select', `<div class="half p1"></div><div class="half p2"></div><div class="title">Who steps into the story?</div>
    <div class="name p1"></div><div class="name p2"></div><div class="cards"></div>${hint}`);
  if (clash) {
    view.style.setProperty('--ring-one', gritSplat('#e8323c', 1));
    view.style.setProperty('--ring-two', gritSplat('#2f8cff', 2));
    setTimeout(() => layer === view && seamBurst(view, [AURA[picks[0]], AURA[picks[1]], '#ffd36b']), 260);
  } else view.style.backgroundImage = url(wall({ seed: 12, words: [['once upon', 0.5, 0.3, 0.1, '#f4ead2', -0.12], ['a BRAWL', 0.5, 0.43, 0.14, '#e8323c', -0.06], ['wake up!', 0.09, 0.2, 0.06, '#4fe06a', -0.2]] }));
  const cards = view.querySelector('.cards')!;
  roster.ids.forEach((id, i) => {
    const b = document.createElement('button');
    b.className = 'card';
    b.append(art(id, 'face', 256, 320, CARD[id]));
    b.onmouseenter = () => hover(solo && locked[0] ? 1 : 0, i);
    b.onclick = () => { hover(solo && locked[0] ? 1 : 0, i); lock(solo && locked[0] ? 1 : 0); };
    cards.append(b);
  });
  showcase.framing = 'waist';
  showcase.attach(view);
  paintSelect(0);
  paintSelect(1);
}

function hover(player: number, i: number) {
  if (locked[player]) return;
  const next = (i + roster.ids.length) % roster.ids.length;
  if (next === cursor[player]) return;
  cursor[player] = next;
  sound('swing');
  paintSelect(player);
}

function paintSelect(player: number) {
  if (!layer) return;
  const id = roster.ids[cursor[player]], half = layer.querySelector<HTMLElement>(`.half.p${player + 1}`)!;
  const clash = layer.classList.contains('clash');
  half.style.setProperty('--aura', AURA[id]);
  if (clash) layer.querySelector<HTMLElement>(`.panel.p${player + 1}`)!.style.setProperty('--aura', AURA[id]);
  showcase.set(player, id, locked[player]);
  const name = layer.querySelector<HTMLElement>(`.name.p${player + 1}`)!;
  if (clash) {
    name.style.setProperty('--band', gritBand(AURA[id], 5 + player * 11 + cursor[player]));
    name.style.animation = 'none';
    void name.offsetWidth;                         // restart the band's wipe for the new name
    name.style.animation = '';
    layer.querySelector(`.ready.p${player + 1}`)?.remove();
    if (locked[player]) layer.insertAdjacentHTML('beforeend', `<div class="ready p${player + 1}">Ready!</div>`);
  }
  name.innerHTML = `<small>${player === 0 ? 'Player one' : solo ? 'Rival' : 'Player two'}${locked[player] ? ' · ready' : ''}</small>${ROSTER[id].name}`;
  layer.querySelectorAll('.card').forEach((card, i) => {
    card.classList.toggle('p1', cursor[0] === i);
    card.classList.toggle('p2', cursor[1] === i && (!solo || locked[0]));
    card.querySelectorAll('b').forEach((b) => b.remove());
    for (const [p, cls, label] of [[0, 'one', '1P'], [1, 'two', solo ? 'CPU' : '2P']] as const) {
      if (cursor[p] === i && (p === 0 || !solo || locked[0])) card.insertAdjacentHTML('beforeend', `<b class="${cls}">${label}</b>`);
    }
  });
}

function lock(player: number) {
  if (locked[player]) return;
  locked[player] = true;
  picks[player] = roster.ids[cursor[player]];
  sound('heavy');
  paintSelect(player);
  paintSelect(1 - player);
  if (layer?.classList.contains('clash')) {
    const id = picks[player];
    sparks(layer, [player ? 0.8 : 0.2, 0.6], [AURA[id], '#fff3b0'], 60);
    layer.classList.remove('flash');
    void layer.offsetWidth;
    layer.classList.add('flash');
  }
  if (locked[0] && locked[1]) setTimeout(() => screen === 'select' && toVersus(), 450);
}

// ---------- versus ----------
let versusTimer = 0;
function toVersus() {
  screen = 'versus';
  const home = (Object.keys(STAGES) as StageId[]).find((s) => STAGES[s].home === picks[1]);
  const all = Object.keys(STAGES) as StageId[];
  const asked = new URLSearchParams(location.search).get('stage') as StageId | null;   // ?stage=ball, for trying one out
  stage = asked && asked in STAGES ? asked : home ?? all[Math.floor(Math.random() * all.length)];
  const split = look('versus') === 'split';
  const side = (p: number) => `<div class="half p${p + 1}" style="--aura:${AURA[picks[p]]}"><strong>${ROSTER[picks[p]].name}</strong></div>`;
  const view = split
    ? open('versus split clash', `<div class="panel p1" style="--aura:${AURA[picks[0]]}">${side(0)}</div><div class="panel p2" style="--aura:${AURA[picks[1]]}">${side(1)}</div>${seam(7)}
      <div class="vs">VS</div><div class="where">${STAGES[stage].name}</div>`)
    : open('versus', `${side(0)}${side(1)}<div class="vs">VS</div><div class="where">${STAGES[stage].name}</div>`);
  if (split) {
    // the names sit over both panels, so lift them out of the clipped halves
    view.querySelectorAll('strong').forEach((name, p) => { name.classList.add(`p${p + 1}`); name.style.setProperty('--band', gritBand(AURA[picks[p]], 21 + p)); view.append(name); });
    setTimeout(() => layer === view && seamBurst(view, [AURA[picks[0]], AURA[picks[1]], '#ffd36b']), 420);
  } else view.style.backgroundImage = url(wall({ seed: 7, clouds: [[0.22, 0.48, 0.42, AURA[picks[0]]], [0.78, 0.52, 0.42, AURA[picks[1]]]], words: [['settle it', 0.5, 0.16, 0.075, '#f4ead2', -0.05]] }));
  showcase.framing = 'bust';
  showcase.attach(view);
  showcase.set(0, picks[0], true);
  showcase.set(1, picks[1], true);
  sound('super');
  versusTimer = window.setTimeout(startMatch, 2600);
}

// ---------- the fight ----------
function startMatch() {
  clearTimeout(versusTimer);
  wins = [0, 0];
  round = 1;
  meter = [0, 0];
  close();
  arena.setStage(stage);                       // the ballroom strikes up its own band
  hud.show(true);
  resetMatchVoices(picks);
  if (stage !== 'ball') onFightStart(stage);
  banter.begin(picks[0], picks[1]);
  startRound();
}

function startRound() {
  screen = 'fight';
  arena.setup([picks[0], picks[1]], false, INTRO, round === 1 && wins[0] + wins[1] === 0);
  arena.encore = round > 1;
  arena.game.f.forEach((p, i) => (p.meter = meter[i]));
  hud.setup(arena.picks, faces);
  hud.wins(wins, true);
  cpu.reset();
  clock = ROUND_FRAMES;
  ended = 0;
}

/** One frame of the match: the arena, the clock and the announcer. */
function fightFrame() {
  const g = arena.game, say = arena.overlay;
  const mine = read(0), theirs = solo ? cpu.input(g) : read(1);
  arena.tick(mine, theirs);
  hud.tick(g);
  if (round === 1) {                                 // they size each other up while the camera opens on them
    if (arena.intro === INTRO - 14) banter.say(0);
    else if (arena.spoken === 2 && !banter.said(1)) banter.say(1);   // the second balloon comes with the second voice
    else if (arena.intro <= 6) banter.end();
  }
  const live = arena.intro === 0 && g.over === 0;
  if (live && ended === 0 && !g.cinema) clock--;          // the story stops while a super is told
  hud.time(clock / 60, `ROUND ${round}`);
  if (stage === 'ball' && arena.ballroom) {
    // the night wears on with the match: every round won and every bit of health lost brings midnight closer
    const hurt = 1 - Math.min(g.f[0].hp, g.f[1].hp) / MAX_HP, done = wins[0] + wins[1] - (ended > 0 ? 1 : 0);
    const late = Math.min(1, (done + hurt) / 2.1 + (1 - clock / ROUND_FRAMES) * 0.12);
    arena.ballroom.drive(late);
    band.turn(late >= 0.8 ? 2 : late >= 0.28 ? 1 : 0);
  }

  const [a, b] = g.f;
  if (ended === 0 && (g.over > 0 || clock <= 0)) {
    ended = 1;
    const winner: number = a.hp === b.hp ? -1 : a.hp > b.hp ? 0 : 1;
    if (winner >= 0) wins[winner]++;
    if (g.over === 0) g.over = 1;                   // time: the clock decides it
    meter = [a.meter, b.meter];
    hud.wins(wins, true);
  }
  if (ended > 0) {
    ended++;
    const winner: number = a.hp === b.hp ? -1 : a.hp > b.hp ? 0 : 1;
    const perfect = winner >= 0 && g.f[winner]!.hp === MAX_HP;
    if (ended < 100) say.say(clock <= 0 ? 'TIME!' : 'K.O.!');
    else if (ended < 210) say.say(winner < 0 ? 'DRAW' : perfect ? 'PERFECT!' : solo && winner === 1 ? 'DEFEAT' : `${ROSTER[picks[winner]!].name.toUpperCase()} WINS`, winner < 0 ? '#54397c' : AURA[picks[winner]!]);
    else say.say('');
    if (ended > 100 && (wins[0] >= TO_WIN || wins[1] >= TO_WIN)) return toResult(wins[0] >= TO_WIN ? 0 : 1);
    if (ended > 290) {
      if (winner >= 0) round++;
      startRound();
    }
  } else if (arena.intro > 70) say.say(round >= 3 && wins[0] === wins[1] ? 'FINAL ROUND' : `ROUND ${round}`, '#54397c');
  else if (arena.intro > 34) say.say('');
  else if (arena.intro > 0) say.say('BRAWL!');
  else if (clock < ROUND_FRAMES - 26) say.say('');
}

// ---------- the last page ----------
let resultChoice = 0, winnerSide = 0, menuUp = false;
const RESULT: [string, () => void][] = [['Turn back a page (rematch)', () => startMatch()], ['Choose again', () => toSelect()], ['Close the book', () => toBook()]];
/** The match is won: the arena plays its finale (hero shot, the face in slow motion, the walk away), then the menu slides in over it. */
function toResult(winner: number) {
  screen = 'result';
  winnerSide = winner;
  menuUp = false;
  hud.show(false);
  banter.end();
  arena.finale = { who: winner, t: 0 };
  playVoice(picks[winner], 'win', 0);
  resultChoice = 0;
}
function finaleFrame() {
  arena.tick(0, 0);
  const t = arena.finale?.t ?? 0, id = picks[winnerSide];
  const lost = solo && winnerSide === 1;
  arena.overlay.say(t < FINALE_FACE - 10 ? (lost ? 'DEFEAT' : `${ROSTER[id].name.toUpperCase()} WINS`) : '', lost ? '#54397c' : AURA[id]);
  if (!menuUp && t >= FINALE_WALK + 40) resultMenu();
}
function resultMenu() {
  menuUp = true;
  const id = picks[winnerSide], lost = solo && winnerSide === 1;
  const view = open('result finale', `<div class="page"><div class="words"><small>${lost ? 'and so it ends for you' : 'and the winner is'}</small><h1>${ROSTER[id].name}</h1><p>${parting(id, picks[1 - winnerSide], PARTING[id])}</p>
    ${RESULT.map(([label]) => `<button class="tab">${label}</button>`).join('')}</div></div>`);
  view.querySelector('h1')!.style.setProperty('--band', gritBand(AURA[id], 40 + winnerSide));
  view.querySelectorAll('button').forEach((b, i) => {
    b.onmouseenter = () => chooseResult(i);
    b.onclick = () => RESULT[i][1]();
  });
  chooseResult(0);
}
function chooseResult(i: number) {
  resultChoice = (i + RESULT.length) % RESULT.length;
  layer?.querySelectorAll('button').forEach((b, k) => b.classList.toggle('on', k === resultChoice));
}

// ---------- pause ----------
let pauseChoice = 0;
const PAUSE: [string, () => void][] = [['Keep reading', () => unpause()], ['Choose again', () => { unpause(); hud.show(false); arena.overlay.say(''); toSelect(); }], ['Close the book', () => toBook()]];
function pause() {
  pauseChoice = 0;
  const moves = ROSTER[picks[0]].moves;
  const caps = (command: string) => command.replace(/\s*\((\d) bars\)/, ' <small>$1 bars</small>').replace(/forward/g, '<kbd>→</kbd>').replace(/back/g, '<kbd>←</kbd>')
    .replace(/down/g, '<kbd>S</kbd>').replace(/\bL\b/g, '<kbd>L</kbd>').replace(/\bK\b/g, '<kbd>K</kbd>').replace(/ \+ /g, '<i>+</i>').replace(/, /g, '<i>›</i>');
  const list = SPECIAL_LIST.filter((id) => moves[id])
    .map((id) => `<li class="${id === 'super' || id === 'ultra' ? 'big' : ''}"><b>${moves[id].name}</b><span>${caps(commandOf(picks[0], id))}</span></li>`).join('');
  const keys: [string, string][] = [['<kbd>A</kbd><kbd>D</kbd>', 'Walk; tap twice to dash'], ['<kbd>W</kbd>', 'Jump'], ['<kbd>S</kbd>', 'Crouch'], ['<kbd>J</kbd>', 'Light'],
    ['<kbd>K</kbd>', 'Heavy'], ['<kbd>L</kbd>', 'Special'], ['<kbd>U</kbd>', 'Throw'], ['<kbd>Esc</kbd>', 'Back to the fight']];
  paused = document.createElement('div');
  paused.className = 'screen pause';
  paused.innerHTML = `<div class="sheet">
    <div class="menu"><h1>A bookmark</h1>${PAUSE.map(([label]) => `<button class="tab">${label}</button>`).join('')}</div>
    <section class="keys"><h2>Controls</h2><dl>${keys.map(([k, what]) => `<dt>${k}</dt><dd>${what}</dd>`).join('')}</dl></section>
    <section class="moves" style="--aura:${AURA[picks[0]]}"><h2>${ROSTER[picks[0]].name}</h2><ol>${list}</ol></section></div>`;
  document.body.append(paused);
  paused.querySelectorAll('button').forEach((b, i) => {
    b.onmouseenter = () => choosePause(i);
    b.onclick = () => PAUSE[i][1]();
  });
  choosePause(0);
}
function choosePause(i: number) {
  pauseChoice = (i + PAUSE.length) % PAUSE.length;
  paused?.querySelectorAll('button').forEach((b, k) => b.classList.toggle('on', k === pauseChoice));
}
function unpause() {
  paused?.remove();
  paused = null;
}

// ---------- keys and mouse ----------
const UP_KEYS = ['KeyW', 'ArrowUp'], DOWN_KEYS = ['KeyS', 'ArrowDown'], YES = ['KeyJ', 'Enter', 'Space', 'Numpad1'];
window.addEventListener('keydown', (e) => {
  const k = e.code;
  if (e.ctrlKey || e.metaKey || e.altKey || /^F\d/.test(k)) return;
  if (screen === 'book') {
    if (!book.onMenu) {
      if (k === 'Escape' || k === 'Backspace') book.skip();
      else if (!e.repeat) { book.next(); sound('swing'); }
    } else if (UP_KEYS.includes(k)) book.select(book.choice - 1);
    else if (DOWN_KEYS.includes(k)) book.select(book.choice + 1);
    else if (YES.includes(k) && !e.repeat) chapter(book.choice);
  } else if (screen === 'select') {
    if (k === 'Escape') return toBook();
    const second = solo && locked[0] ? 1 : 0;           // alone, the same keys then choose the rival
    if (k === 'KeyA') hover(second, cursor[second] - 1);
    else if (k === 'KeyD') hover(second, cursor[second] + 1);
    else if ((k === 'KeyJ' || k === 'Enter') && !e.repeat) lock(second);
    else if (!solo && k === 'ArrowLeft') hover(1, cursor[1] - 1);
    else if (!solo && k === 'ArrowRight') hover(1, cursor[1] + 1);
    else if (!solo && (k === 'Numpad1' || k === 'Slash')) lock(1);
    else if (solo && k === 'ArrowLeft') hover(second, cursor[second] - 1);
    else if (solo && k === 'ArrowRight') hover(second, cursor[second] + 1);
  } else if (screen === 'versus') {
    if (!e.repeat && YES.includes(k)) startMatch();
  } else if (screen === 'fight') {
    if (k === 'Escape' || k === 'KeyP') return paused ? unpause() : pause();
    if (!paused) return;
    if (UP_KEYS.includes(k)) choosePause(pauseChoice - 1);
    else if (DOWN_KEYS.includes(k)) choosePause(pauseChoice + 1);
    else if (YES.includes(k)) PAUSE[pauseChoice][1]();
  } else if (screen === 'result') {
    if (!menuUp) { if ((YES.includes(k) || k === 'Escape') && !e.repeat && arena.finale) { arena.finale.t = Math.max(arena.finale.t, FINALE_WALK); resultMenu(); } return; }
    if (UP_KEYS.includes(k)) chooseResult(resultChoice - 1);
    else if (DOWN_KEYS.includes(k)) chooseResult(resultChoice + 1);
    else if (YES.includes(k) && !e.repeat) RESULT[resultChoice][1]();
    else if (k === 'Escape') toBook();
  }
});
window.addEventListener('pointermove', (e) => {
  if (screen !== 'book') return;
  const i = book.pick(e.clientX, e.clientY);
  if (i !== null) book.select(i);
});
window.addEventListener('pointerdown', (e) => {
  if (screen !== 'book') return;
  if (!book.onMenu) { book.next(); sound('swing'); return; }
  const i = book.pick(e.clientX, e.clientY);
  if (i !== null) chapter(i);
});
window.addEventListener('resize', () => book.resize());

// ---------- the loop ----------
// ?skip opens on the select screen; ?show=select|versus|fight opens straight on that screen (the UI lab's live view)
const showing = new URLSearchParams(location.search).get('show');
if (showing === 'versus' || showing === 'fight') {
  solo = true;
  picks[0] = 'goldilocks';
  picks[1] = 'redhood';
  if (showing === 'versus') toVersus();
  else { stage = 'wood'; startMatch(); }
} else if (showing === 'select' || new URLSearchParams(location.search).has('skip')) { solo = true; toSelect(); }
else playOpeningMusic();
document.getElementById('loading')!.remove();

let owed = 0, last = performance.now(), held = false;
renderer.setAnimationLoop((now) => {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  if (screen === 'book') book.draw(dt);
  else if (screen === 'select' || screen === 'versus') showcase.frame(dt);
  else if (screen === 'fight') {
    owed += paused || held ? 0 : dt * 60 * arena.pace;
    for (let n = 0; owed >= 1 && n < 5; n++, owed--) {
      fightFrame();
      endFrame();
      if (screen !== 'fight') break;
    }
    arena.draw(owed);
  } else if (screen === 'result') {
    owed += dt * 60 * arena.pace;
    for (let n = 0; owed >= 1 && n < 5; n++, owed--) finaleFrame();
    arena.draw(owed);
  }
  if (screen !== 'fight') endFrame();
});

// for screenshots and tests
(window as unknown as Record<string, unknown>).brawl = {
  book, chapter, toSelect, toResult, arena,
  fight(a: CharId, b: CharId, frames = 0, where?: StageId) {
    picks[0] = a;
    picks[1] = b;
    if (where) stage = where;
    startMatch();
    for (let i = 0; i < frames; i++) fightFrame();
    arena.draw();
  },
  get screen() { return screen; },
  /** The ballroom's hour, for trying the three styles: 0 waltz, 1 disco, 2 midnight. */
  ball(mood: 0 | 1 | 2) { band.turn(mood); arena.ballroom?.drive([0, 0.5, 1][mood]); },
  /** Stops the clock without the pause menu, for stills: `step` then runs frames by hand. */
  hold(on: boolean) { held = on; },
  step(frames = 1, mine = 0, theirs = 0) { for (let i = 0; i < frames; i++) { arena.tick(mine, theirs); hud.tick(arena.game); } arena.draw(); },
};
