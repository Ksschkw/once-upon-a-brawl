// The desk: every developer room, pinned up as a card.
import './dev.css';
import '../fonts';
import { page } from '../assets';

const CARDS: [string, string, string, string][] = [
  ['dev/preview.html', 'Choreography & voice preview', 'Preview all unbaked restructured moves (A/B vs old baked GLB) + audition Snow White & Red Hood voices.', '#9b1c31'],
  ['dev/training.html', 'Training room', 'Dummy settings, frame data, hit boxes and the lesson book.', '#c22a35'],
  ['dev/moves.html', 'Move viewer', 'Play any move or special from a button, with its numbers and boxes.', '#2e8f8a'],
  ['dev/gallery.html', 'The toy chest', 'Every model, helpers included: their animations and specials.', '#d98824'],
  ['dev/animations.html', 'Animation room', 'Scrub one fighter frame by frame, try faces and camera angles.', '#54397c'],
  ['dev/cutscenes.html', 'Cutscene mock-ups', 'Short scripted scenes: who meets whom, and how the camera sees it.', '#3d6b33'],
  ['dev/lab.html', 'UI lab', 'Swap and shuffle every typeface, on the real HUD, book, screens and move names.', '#1e5fae'],
  ['dev/audio.html', 'Music & sound', 'Audition opening, boss and fight music, SFX packs, announcer lines and volume mix.', '#7b2cbf'],
  ['dev/vfx.html', 'VFX lab', 'Preview hit impacts, slashes, blocks, bursts and every ripped Unity WebP sprite.', '#d64526'],
  ['./', 'The game', 'The storybook opening, character select and rounds.', '#170a0c'],
  ['./?skip', 'Straight to select', 'The game without the opening.', '#8a3f2a'],
];

document.body.innerHTML = `<main style="position:fixed;inset:0;overflow:auto;background:#8a5a37;padding:4vh 6vw">
  <h1 style="font:400 48px var(--f-book);margin:0 0 3vh;color:var(--paper);text-shadow:4px 4px 0 var(--ink)">The writing desk</h1>
  <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:26px">
  ${CARDS.map(([url, name, text, colour], i) => `<a href="${page(url)}" class="sheet card" style="text-decoration:none;display:block;padding:0 0 14px;transform:rotate(${((i * 37) % 5) - 2}deg)">
    <span style="display:block;height:92px;background:${colour};border-bottom:3px solid var(--ink);clip-path:polygon(0 0,100% 0,100% 82%,0 100%);position:relative">
      <b style="position:absolute;left:16px;top:6px;font:400 58px var(--f-hud);color:#f6ecd2aa">${i + 1}</b></span>
    <b style="display:block;padding:8px 18px 0;font:400 28px var(--f-book)">${name}</b>
    <span style="display:block;padding:4px 18px 0;font-size:18px">${text}</span></a>`).join('')}
  </div></main>
  <style>.card{transition:transform .15s} .card:hover,.card:focus-visible{transform:scale(1.04)!important;outline:4px solid var(--gold)}</style>`;
