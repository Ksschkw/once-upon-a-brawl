// The UI lab: give any place in the game another typeface and see it on the real pieces.
// Picks are kept in this browser, so the game wears them until "Defaults".
import './dev.css';
import { CharId, ROSTER } from '../../sim/moves';
import { page } from '../assets';
import { chosen, face, FACES, loadFaces, onFaces, picked, resetFaces, Role, ROLES, setFace, stack } from '../fonts';
import { samplePages } from '../game/book';
import { wall, url } from '../graffiti';
import { AURA, Hud } from '../hud';
import { lettering } from '../lettering';
import { artReady } from '../paint';
import { LookId, LOOKS, lookPicker } from '../looks';

const TABS = ['Fight', 'Book', 'Screens', 'Moves', 'Faces'] as const;
const GROUPS: [string, (r: Role) => boolean][] = [
  ['Book', (r) => ['once', 'brawl', 'book', 'dropcap', 'numeral', 'folio', 'scrawl', 'margin'].includes(r)],
  ['Screens', (r) => ['name', 'head', 'flourish', 'button', 'body', 'quote', 'place', 'wall'].includes(r)],
  ['Fight', (r) => ['shout', 'ko', 'combo', 'hud', 'card', 'hit'].includes(r)],
  ['Move names', (r) => r.startsWith('move-')],
];

let tab: (typeof TABS)[number] = (location.hash.slice(1) as (typeof TABS)[number]) || 'Fight';
let role: Role = 'move-redhood';

document.body.innerHTML = `<div class="loading" id="loading">Mixing paint…</div>
  <aside class="side-panel sheet" style="width:330px"><h1>UI lab</h1>
    <div class="row"><button class="tab" data-do="all">Shuffle all</button><button class="tab" data-do="reset">Defaults</button><button class="tab" data-do="copy">Copy picks</button></div>
    <p style="margin:6px 0 0;font-size:14px">Space shuffles the lit row. The arrows step through every face.</p>
    <div id="looks"></div><div id="roles"></div></aside>
  <nav id="tabs" class="row" style="position:fixed;left:370px;top:10px;z-index:8"></nav>
  <main id="view" style="position:fixed;left:370px;right:10px;top:52px;bottom:10px;overflow:auto;transform:translateZ(0);background-size:cover;border:3px solid var(--ink)"></main>
  <a class="tab home" href="${page('dev/')}" style="left:auto;right:16px;bottom:16px">← desk</a>`;

const view = document.getElementById('view')!;
const rolesBox = document.getElementById('roles')!;
// Switchable looks: the game wears whichever is lit the next time it opens that screen.
const looksBox = document.getElementById('looks')!;
looksBox.append(el('h2', '', 'Looks'), el('p', 'margin:0;font-size:14px', 'Hover a button for what it is. The game wears the lit one next time it opens that screen.'));
for (const id of Object.keys(LOOKS) as LookId[]) looksBox.append(lookPicker(id));
looksBox.append(el('p', 'margin:6px 0 10px;font-size:14px', `<a href="${page('')}">Open the game</a> · <a href="${page('dev/vfx.html')}">Hit effects room</a>`));
const shuffle = (r: Role) => setFace(r, FACES[(Math.random() * FACES.length) | 0].id);
const step = (r: Role, by: number) => setFace(r, FACES[(FACES.indexOf(picked(r)) + by + FACES.length) % FACES.length].id);

function el<K extends keyof HTMLElementTagNameMap>(tag: K, css = '', html = '') {
  const node = document.createElement(tag);
  node.style.cssText = css;
  node.innerHTML = html;
  return node;
}

function rows() {
  rolesBox.replaceChildren();
  for (const [title, has] of GROUPS) {
    rolesBox.append(el('h2', '', title));
    for (const [r, label] of ROLES.filter(([r]) => has(r))) {
      const row = el('div', `margin:0 -6px 4px;padding:2px 6px;cursor:pointer;background:${r === role ? 'var(--gold)' : 'transparent'}`);
      row.append(el('div', 'font-size:14px', label));
      const line = el('div', 'display:flex;align-items:center;gap:4px');
      const name = el('span', `flex:1;text-align:center;white-space:nowrap;overflow:hidden;font:22px ${stack(picked(r).id)}`);
      name.textContent = picked(r).name;
      for (const [text, by] of [['◀', -1], ['▶', 1], ['⟳', 0]] as const) {
        const b = el('button', 'padding:0 8px 2px', text);
        b.className = 'tab';
        b.style.font = '14px system-ui';        // the arrows must show whatever face is picked
        b.onclick = (e) => {
          e.stopPropagation();
          role = r;
          if (by) step(r, by);
          else shuffle(r);
        };
        line.append(b);
      }
      line.insertBefore(name, line.children[1]);
      row.append(line);
      row.onclick = () => { role = r; rows(); };
      rolesBox.append(row);
    }
  }
}

/** A word as the game sprays it. */
function sprayed(text: string, size: number, colour: string, r: Role, sub?: string) {
  const c = lettering(text, { size: size * 2, colour, font: face(r), sub, widest: 1200 });
  c.style.cssText = `width:${c.width / 2}px;max-width:100%;vertical-align:middle`;
  return c;
}

const paper = 'background:var(--paper);color:var(--ink);border:3px solid var(--ink);box-shadow:6px 6px 0 #0007;padding:8px 18px';
const outline = 'color:var(--paper);-webkit-text-stroke:7px var(--ink);paint-order:stroke fill';

function fight(hud: Hud) {
  const frame = el('div', 'position:relative;height:46vh;transform:translateZ(0);overflow:hidden');
  frame.append(hud.el);
  const words = el('div', 'display:flex;flex-wrap:wrap;gap:8px 30px;justify-content:center;align-items:center;padding:10px');
  words.append(
    sprayed('ROUND 1', 62, '#8f7bff', 'shout'), sprayed('BRAWL!', 62, '#e8323c', 'shout'), sprayed('K.O.!', 72, '#e8323c', 'ko'),
    sprayed('The Hunter', 46, AURA.redhood, 'move-redhood', 'Red Riding Hood'), sprayed('Somebody has been eating it!', 38, '#ffb524', 'card'),
    sprayed('CRUNCH', 34, '#ffd23a', 'hit'), sprayed('PUNISH', 34, '#49c6f2', 'hit'));
  view.append(frame, words);
}

function show() {
  view.replaceChildren();
  view.style.backgroundImage = url(wall({ seed: 9, clouds: [[0.1, 0.2, 0.3, '#e8323c'], [0.9, 0.8, 0.35, '#49c6f2']] }));
  for (const b of document.querySelectorAll('#tabs button')) b.classList.toggle('on', b.textContent === tab);
  if (tab === 'Fight') fight(hud);
  else if (tab === 'Book') {
    const spread = el('div', 'display:flex;gap:20px;padding:20px;justify-content:center;flex-wrap:wrap');
    for (const c of samplePages()) {
      c.style.cssText = 'width:30%;min-width:260px;box-shadow:8px 8px 0 #0008';
      spread.append(c);
    }
    view.append(spread);
  } else if (tab === 'Screens') {
    view.append(el('div', 'display:flex;flex-direction:column;align-items:center;gap:22px;padding:24px', `
      <div style="font:46px var(--f-head);${outline};transform:rotate(-2deg)">Who steps into the story?</div>
      <div style="font:26px var(--f-place);${paper}">Neverland Lagoon</div>
      <div style="display:flex;gap:40px;align-items:center">
        <div style="text-align:center"><div style="font:22px var(--f-flourish);${outline}">Player one</div><div style="font:54px var(--f-name);${outline}">Goldilocks</div></div>
        <div style="font:130px var(--f-ko);color:var(--gold);-webkit-text-stroke:12px var(--ink);paint-order:stroke fill;text-shadow:8px 8px 0 var(--blood)">VS</div>
        <div style="text-align:center"><div style="font:22px var(--f-flourish);${outline}">Rival</div><div style="font:54px var(--f-name);${outline}">Peter Pan</div></div></div>
      <div style="font:26px var(--f-quote);max-width:520px;text-align:center;${paper}">"Tell the wolf I am walking home the long way."</div>
      <div class="row"><button class="tab">Keep reading</button><button class="tab on">Choose again</button><button class="tab">Close the book</button></div>
      <div style="font:18px var(--f-body);max-width:640px;${paper}">A D walk · W jump · S crouch · <kbd>J</kbd> light · <kbd>K</kbd> heavy · <kbd>L</kbd> special · <kbd>U</kbd> throw. 0123456789, and 100% of the punctuation: (yes!) "really?"</div>
      <div style="font:44px var(--f-wall);color:#4fe06a;text-shadow:4px 4px 0 var(--ink)">no more happy endings</div>`));
  } else if (tab === 'Moves') {
    for (const id of Object.keys(ROSTER) as CharId[]) {
      const block = el('div', 'display:flex;flex-wrap:wrap;gap:6px 22px;align-items:center;padding:12px 16px;border-bottom:3px solid var(--ink)');
      block.append(sprayed(ROSTER[id].name, 40, AURA[id], `move-${id}` as Role));
      for (const name of new Set(Object.values(ROSTER[id].moves).filter((m) => m.special || m.isSuper).map((m) => m.name))) block.append(sprayed(name, 30, AURA[id], `move-${id}` as Role));
      view.append(block);
    }
  } else {
    const grid = el('div', 'display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:12px;padding:14px');
    for (const f of FACES) {
      const card = el('button', `${paper};text-align:left;cursor:pointer`, `<div style="font-size:13px">${f.name} · ${f.group}</div>
        <div style="font:40px ${stack(f.id)};white-space:nowrap;overflow:hidden">Once Upon a Brawl</div>
        <div style="font:24px ${stack(f.id)};white-space:nowrap;overflow:hidden">Porridge Storm! 0123456789</div>`);
      card.onclick = () => setFace(role, f.id);
      grid.append(card);
    }
    view.append(el('div', `margin:14px 14px 0;font-size:16px;${paper}`, `Click a face to give it to: <b>${ROLES.find((r) => r[0] === role)![1]}</b>`), grid);
  }
}

await Promise.all([artReady(), loadFaces(FACES.map((f) => f.id))]);
const hud = new Hud();
hud.setup(['goldilocks', 'redhood'], {});
hud.time(97, 'ROUND 1');
hud.wins([1, 0], true);
hud.el.querySelectorAll<HTMLElement>('.life i, .life u').forEach((bar, i) => (bar.style.width = `${[72, 84, 46, 58][i]}%`));
const combo = hud.el.querySelector('.combo.p1')!;
combo.innerHTML = '<strong>12</strong><span>HITS</span><small>318 damage</small>';

for (const name of TABS) {
  const b = el('button', '', name);
  b.className = 'tab';
  b.onclick = () => { tab = name; history.replaceState(null, '', `#${name}`); show(); };
  document.getElementById('tabs')!.append(b);
}
document.querySelector<HTMLElement>('[data-do=all]')!.onclick = () => { for (const [r] of ROLES) shuffle(r); };
document.querySelector<HTMLElement>('[data-do=reset]')!.onclick = () => resetFaces();
document.querySelector<HTMLButtonElement>('[data-do=copy]')!.onclick = async (e) => {
  const button = e.currentTarget as HTMLButtonElement;
  await navigator.clipboard.writeText(JSON.stringify(chosen(), null, 2));
  button.textContent = 'Copied';
  setTimeout(() => (button.textContent = 'Copy picks'), 900);
};
addEventListener('keydown', (e) => {
  if (e.code !== 'Space') return;
  e.preventDefault();
  shuffle(role);
});

let queued = 0;
onFaces(() => {
  cancelAnimationFrame(queued);
  queued = requestAnimationFrame(() => { rows(); show(); });
});
rows();
show();
document.getElementById('loading')!.remove();
