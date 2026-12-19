// Music & sound dev room: audition every track, SFX pack, game hook, and announcer line.
import './dev.css';
import '../fonts';
import { page } from '../assets';
import {
  ANNOUNCER_LINES,
  getMusicState,
  getVolumes,
  MUSIC_TRACKS,
  MusicTrack,
  onAudioChange,
  onFightStart,
  playAnnouncer,
  playOpeningMusic,
  playRandomFight,
  playBossMusic,
  playSfxFile,
  playTrack,
  playVoiceFile,
  preloadSfx,
  setVolumes,
  SFX_FLESHY,
  SFX_HITS,
  SFX_METAL,
  SfxKind,
  stopMusic,
  unlockAudio,
  VOICE_CLIPS,
  VolumeState,
} from '../audio';
import { sound } from '../effects';

const GROUPS: { key: string; title: string; note: string }[] = [
  { key: 'opening', title: 'Opening (music/opening)', note: 'Plays under the book and menus, and again as the boss\'s tune from where the band comes in (Boss Entrance). Never in an ordinary fight. Storybook Riot, made with ElevenLabs Music.' },
  { key: 'boss', title: 'Boss (music/boss)', note: 'Trouble, kept out of ordinary fights. The boss himself is fought to the opening tune.' },
  { key: 'fight', title: 'Fight (music/fight)', note: 'Plays through, then another random fight track after a pause. A looping one plays 1 to 3 times, mostly 2.' },
  { key: 'loop_pack_2', title: 'Fight — Loop Pack #2 (music/fight/loop_pack_2)', note: 'Seamless looping fight tracks (Of Far Different Nature, CC-BY).' },
];

const HOOKS: SfxKind[] = ['swing', 'hit', 'block', 'big', 'heavy', 'super'];

const root = document.createElement('main');
root.style.cssText = 'position:fixed;inset:0;overflow:auto;background:#8a5a37;padding:24px 32px 72px';
document.body.append(root);

root.innerHTML = `
  <div style="display:flex;align-items:baseline;justify-content:space-between;flex-wrap:wrap;gap:12px;margin-bottom:16px">
    <h1 style="font:400 42px var(--f-book);margin:0;color:var(--paper);text-shadow:3px 3px 0 var(--ink)">Music &amp; sound</h1>
    <div style="color:var(--paper);font-size:15px;opacity:.9">Credits: <b>Fairy on Fire</b> by TUD &amp; HitCTRL · <b>Storybook Riot / Music Box Mayhem</b> made with ElevenLabs Music · <b>Loop Pack #2 / Whrghahstep</b> by Of Far Different Nature (CC-BY)</div>
  </div>
  <section class="sheet" style="padding:14px 18px;margin-bottom:18px">
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px">
      <div>
        <div style="font:400 13px var(--f-hud);letter-spacing:.08em;text-transform:uppercase;color:var(--blood)">Now playing</div>
        <div id="now-title" style="font:400 24px var(--f-book)">Idle</div>
        <div id="now-meta" style="font-size:14px;opacity:.8">Click any track or transport button to start WebAudio.</div>
      </div>
      <div class="row">
        <button class="tab" id="btn-opening">Play Opening</button>
        <button class="tab" id="btn-fight">Random Fight</button>
        <button class="tab" id="btn-sim-fight">Simulate Fight Start</button>
        <button class="tab" id="btn-boss">Boss Entrance</button>
        <button class="tab" id="btn-fade">Fade Out (1.5s)</button>
        <button class="tab" id="btn-stop">Stop</button>
      </div>
    </div>
    <div id="volumes" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;margin-top:12px;padding-top:10px;border-top:2px solid #0002"></div>
  </section>
  <div id="music-groups" style="display:grid;gap:14px;margin-bottom:18px"></div>
  <section class="sheet" style="padding:14px 18px;margin-bottom:18px">
    <h2 style="margin-top:0">Game Sound Hooks (effects.ts → sound())</h2>
    <div id="hooks" class="row"></div>
    <h2>Metal Interactions (sfx/metal)</h2>
    <div id="sfx-metal" class="row"></div>
    <h2>Fleshy Fight Sounds (sfx/fleshy)</h2>
    <div id="sfx-fleshy" class="row"></div>
    <h2>Hits &amp; Punches (sfx/hits)</h2>
    <div id="sfx-hits" class="row"></div>
  </section>
  <section class="sheet" style="padding:14px 18px;margin-bottom:18px">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
      <h2 style="margin:0">Announcer (announcer/)</h2>
      <button class="tab" id="btn-ann-rand">Random Announcer</button>
    </div>
    <div id="announcer" class="row" style="margin-top:8px"></div>
  </section>
  <section class="sheet" style="padding:14px 18px">
    <h2 style="margin-top:0">Character Voices (voices/)</h2>
    <div id="voices" style="display:grid;gap:10px"></div>
  </section>
  <a class="tab home" href="${page('dev/')}">Back to desk</a>
`;

const nowTitle = root.querySelector<HTMLElement>('#now-title')!;
const nowMeta = root.querySelector<HTMLElement>('#now-meta')!;
const trackButtons = new Map<string, HTMLButtonElement>();

function renderNow() {
  const s = getMusicState();
  if (!s.track) {
    nowTitle.textContent = 'Idle';
    nowMeta.textContent = `Mode: ${s.mode} · No active track`;
  } else {
    nowTitle.textContent = s.track.title;
    const parts = [`role: ${s.track.role}`, `folder: ${s.track.group}`, s.looping ? 'looping' : 'one-shot -> random next'];
    if (s.track.stages) parts.push(`only on: ${s.track.stages.join(', ')}`);
    if (s.track.shelved) parts.push('shelved (not in the fight rotation)');
    if (s.track.credit) parts.push(`credit: ${s.track.credit}`);
    nowMeta.textContent = `${s.playing ? 'Playing' : 'Stopped/Fading'} · ${parts.join(' · ')}`;
  }
  for (const [id, btn] of trackButtons) btn.classList.toggle('on', s.track?.id === id && s.playing);
}

onAudioChange(renderNow);

root.querySelector('#btn-opening')!.addEventListener('click', () => { unlockAudio(); playOpeningMusic(); });
root.querySelector('#btn-fight')!.addEventListener('click', () => { unlockAudio(); playRandomFight(); });
root.querySelector('#btn-sim-fight')!.addEventListener('click', () => { unlockAudio(); onFightStart(); });
root.querySelector('#btn-boss')!.addEventListener('click', () => { unlockAudio(); playBossMusic(); });
root.querySelector('#btn-fade')!.addEventListener('click', () => stopMusic(1.5));
root.querySelector('#btn-stop')!.addEventListener('click', () => stopMusic(0));
root.querySelector('#btn-ann-rand')!.addEventListener('click', () => { unlockAudio(); playAnnouncer(undefined, 0); });

// Volume sliders
const volHost = root.querySelector('#volumes')!;
const vols = getVolumes();
for (const [key, label] of [['master', 'Master'], ['music', 'Music'], ['sfx', 'SFX'], ['announcer', 'Announcer'], ['voices', 'Voices']] as [keyof VolumeState, string][]) {
  const wrap = document.createElement('label');
  wrap.style.cssText = 'display:flex;align-items:center;gap:8px;font-size:14px';
  const input = document.createElement('input');
  input.type = 'range';
  input.min = '0';
  input.max = '1';
  input.step = '0.02';
  input.value = String(vols[key]);
  input.style.flex = '1';
  const val = document.createElement('span');
  val.style.width = '36px';
  val.textContent = `${Math.round(vols[key] * 100)}%`;
  input.addEventListener('input', () => {
    const v = Number(input.value);
    val.textContent = `${Math.round(v * 100)}%`;
    setVolumes({ [key]: v });
  });
  wrap.append(Object.assign(document.createElement('b'), { textContent: label }), input, val);
  volHost.append(wrap);
}

// Music groups
const musicHost = root.querySelector('#music-groups')!;
for (const g of GROUPS) {
  const tracks = MUSIC_TRACKS.filter((t) => t.group === g.key);
  const sec = document.createElement('section');
  sec.className = 'sheet';
  sec.style.padding = '12px 18px';
  const h = document.createElement('h2');
  h.style.marginTop = '0';
  h.textContent = `${g.title} (${tracks.length})`;
  const p = document.createElement('div');
  p.style.cssText = 'font-size:13px;opacity:.78;margin:-2px 0 8px';
  p.textContent = g.note;
  const row = document.createElement('div');
  row.className = 'row';
  for (const t of tracks) {
    const b = document.createElement('button');
    b.className = 'tab';
    b.textContent = t.loop ? `${t.title} ↻` : t.title;
    b.title = t.path;
    b.addEventListener('click', () => {
      unlockAudio();
      playTrack(t, { fadeInSec: 1.2, fadeOutPrevSec: 0.8 });
    });
    trackButtons.set(t.id, b);
    row.append(b);
  }
  sec.append(h, p, row);
  musicHost.append(sec);
}

// Game hooks
const hookHost = root.querySelector('#hooks')!;
for (const k of HOOKS) {
  const b = document.createElement('button');
  b.className = 'tab';
  b.textContent = `sound('${k}')`;
  b.addEventListener('click', () => { unlockAudio(); sound(k); });
  hookHost.append(b);
}

// SFX lists
function fillSfx(selector: string, list: { label: string; path: string }[]) {
  const host = root.querySelector(selector)!;
  for (const item of list) {
    const b = document.createElement('button');
    b.className = 'tab';
    b.textContent = item.label;
    b.title = item.path;
    b.addEventListener('click', () => { unlockAudio(); playSfxFile(item.path); });
    host.append(b);
  }
}
fillSfx('#sfx-metal', SFX_METAL);
fillSfx('#sfx-fleshy', SFX_FLESHY);
fillSfx('#sfx-hits', SFX_HITS);

// Announcer
const annHost = root.querySelector('#announcer')!;
for (const line of ANNOUNCER_LINES) {
  const b = document.createElement('button');
  b.className = 'tab';
  b.textContent = line.label;
  b.title = line.path;
  b.addEventListener('click', () => { unlockAudio(); playAnnouncer(line.id, 0); });
  annHost.append(b);
}

// Voices
const voicesHost = root.querySelector('#voices')!;
const voiceChars = Array.from(new Set(VOICE_CLIPS.map((v) => v.char)));
for (const char of voiceChars) {
  const rowWrap = document.createElement('div');
  const label = document.createElement('div');
  label.style.cssText = 'font:700 13px var(--f-hud);letter-spacing:.06em;text-transform:uppercase;color:var(--teal);margin-bottom:4px';
  label.textContent = char;
  const row = document.createElement('div');
  row.className = 'row';
  for (const clip of VOICE_CLIPS.filter((v) => v.char === char)) {
    const b = document.createElement('button');
    b.className = 'tab';
    b.textContent = clip.slot;
    b.title = clip.path;
    b.addEventListener('click', () => { unlockAudio(); playVoiceFile(clip.path, clip.char); });
    row.append(b);
  }
  rowWrap.append(label, row);
  voicesHost.append(rowWrap);
}

preloadSfx();
renderNow();
