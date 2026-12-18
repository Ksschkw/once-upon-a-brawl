// Music, SFX, and announcer engine: smooth fades, opening-through-fight playback, and WebAudio buffer pools.
import { asset } from './assets';

export type MusicRole = 'opening' | 'boss' | 'fight';
import { sfxFiles, voiceOf, MATERIAL, type SfxKind } from './sfxbanks';
export type { SfxKind };

export interface MusicTrack {
  id: string;
  title: string;
  role: MusicRole;
  group: string;
  path: string;
  loop: boolean;
  credit?: string;
  /** Plays only on these stages, when set. */
  stages?: string[];
  /** Kept for later; never picked for a fight. */
  shelved?: boolean;
}

export interface AudioEntry {
  id: string;
  label: string;
  group: string;
  path: string;
}

export interface VolumeState {
  master: number;
  music: number;
  sfx: number;
  announcer: number;
  voices: number;
}

export type VoiceSlot = 'taunt' | 'special' | 'special_2' | 'super' | 'ultra' | 'grunt' | 'grunt_2' | 'hurt' | 'hurt_2' | 'ko' | 'win' | 'comedy' | 'comedy_2';

export interface VoiceEntry {
  char: string;
  slot: VoiceSlot;
  path: string;
}

const IMPLEMENTED_VOICE_SLOTS: VoiceSlot[] = ['taunt', 'special', 'super', 'ultra', 'grunt', 'grunt_2', 'hurt', 'hurt_2', 'ko', 'win', 'comedy'];

export const VOICE_CLIPS: VoiceEntry[] = [
  ...['goldilocks', 'snowwhite', 'star', 'pan', 'redhood'].flatMap((char) =>
    IMPLEMENTED_VOICE_SLOTS.map((slot) => ({ char, slot, path: `audio/voices/${char}/${slot}.ogg` })),
  ),
  { char: 'snowwhite', slot: 'special_2', path: 'audio/voices/snowwhite/special_2.ogg' },
  { char: 'snowwhite', slot: 'comedy_2', path: 'audio/voices/snowwhite/comedy_2.ogg' },
  { char: 'redhood', slot: 'special_2', path: 'audio/voices/redhood/special_2.ogg' },
  ...(['taunt', 'special', 'hurt', 'ko', 'win', 'comedy'] as VoiceSlot[]).map((slot) => ({
    char: 'pinocchio', slot, path: `audio/voices/pinocchio/${slot}.ogg`,
  })),
  ...(['taunt', 'special', 'grunt', 'ko', 'win', 'comedy'] as VoiceSlot[]).map((slot) => ({
    char: 'jack', slot, path: `audio/voices/jack/${slot}.ogg`,
  })),
  ...(['taunt', 'special', 'super', 'ko', 'win', 'comedy'] as VoiceSlot[]).map((slot) => ({
    char: 'wolf', slot, path: `audio/voices/wolf/${slot}.ogg`,
  })),
];

const LOOP_PACK_2_NAMES = [
  '0_to_100', 'absurd_machine', 'ai_contact_v2', 'back_to_zero', 'cruiser',
  'dark_ritual', 'ezdnb2', 'ezdnb3', 'frankenstein', 'gentle_one',
  'make_it_fit', 'no_time', 'noizy_v2', 'withstand', 'wraghstep_v2',
] as const;

/** Tracks that only play on certain stages: the creepy ones keep to creepy places. */
const ONLY_ON: Partial<Record<string, string[]>> = { frankenstein: ['wood'] };
/** Tracks kept out of the rotation until their stage exists (No Time waits for Pinocchio). */
const SHELVED = new Set<string>(['no_time']);

const pretty = (slug: string) =>
  slug.replace(/^\d+_/, '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

export const MUSIC_TRACKS: MusicTrack[] = [
  {
    id: 'fairy_on_fire',
    title: 'Fairy on Fire',
    role: 'opening',
    group: 'opening',
    path: 'audio/music/opening/fairy_on_fire.ogg',
    loop: false,
    credit: 'TUD & HitCTRL',
  },
  {
    id: 'trouble',
    title: 'Trouble (Boss Intro)',
    role: 'boss',
    group: 'boss',
    path: 'audio/music/boss/trouble.ogg',
    loop: false,
  },
  {
    id: 'time_flies',
    title: 'Time Flies (Boss)',
    role: 'boss',
    group: 'boss',
    path: 'audio/music/boss/time_flies.ogg',
    loop: true,
    credit: 'Of Far Different Nature (CC-BY)',
  },
  {
    id: 'bossfight',
    title: 'Bossfight',
    role: 'fight',
    group: 'fight',
    path: 'audio/music/fight/bossfight.ogg',
    loop: false,
  },
  {
    id: 'fairy_boss_battles_bpm185',
    title: 'Fairy Boss Battles (185 BPM)',
    role: 'fight',
    group: 'fight',
    path: 'audio/music/fight/fairy_boss_battles_bpm185.ogg',
    loop: false,
  },
  {
    id: 'whrghahstep',
    title: 'Whrghahstep',
    role: 'fight',
    group: 'fight',
    path: 'audio/music/fight/whrghahstep.ogg',
    loop: false,
    credit: 'Of Far Different Nature (CC-BY)',
  },
  ...LOOP_PACK_2_NAMES.map((slug): MusicTrack => ({
    id: `lp2_${slug}`,
    title: pretty(slug),
    role: 'fight',
    group: 'loop_pack_2',
    path: `audio/music/fight/loop_pack_2/${slug}.ogg`,
    loop: true,
    credit: 'Of Far Different Nature (CC-BY)',
    stages: ONLY_ON[slug],
    shelved: SHELVED.has(slug) || undefined,
  })),
];

export const SFX_METAL: AudioEntry[] = [
  'metal_button_press1', 'metal_button_press2', 'metal_interaction1', 'metal_interaction2', 'metal_swing1',
].map((id) => ({ id, label: pretty(id), group: 'metal', path: `audio/sfx/metal/${id}.ogg` }));

export const SFX_FLESHY: AudioEntry[] = [
  'gun_1a', 'gun_1b', 'guns_arm_2a', 'guns_arm_2b',
  'hammer_1a', 'hammer_1b', 'hammer_arm_2a', 'hammer_arm_2b',
  'piercing_1a', 'piercing_1b', 'piercing_arm_2a', 'piercing_arm_2b',
  'punch_1a', 'punch_1b', 'punch_alt_2a', 'punch_alt_2b',
  'sword_1a', 'sword_1b', 'sword_arm_2a', 'sword_arm_2b',
].map((id) => ({ id, label: pretty(id), group: 'fleshy', path: `audio/sfx/fleshy/${id}.ogg` }));

export const SFX_HITS: AudioEntry[] = Array.from({ length: 37 }, (_, i) => {
  const id = `hit${String(i + 1).padStart(2, '0')}`;
  return { id, label: `Hit ${i + 1}`, group: 'hits', path: `audio/sfx/hits/${id}.ogg` };
});

export const ALL_SFX: AudioEntry[] = [...SFX_METAL, ...SFX_FLESHY, ...SFX_HITS];

const ANNOUNCER_SLUGS = [
  '01_thats_gotta_hurt', '02_somebody_call_a_doctor', '03_how_embarrassing', '04_cleanup_on_aisle_4',
  '05_that_definitely_shouldnt_bend_that_way', '06_thats_gonna_leave_a_mark', '07_insurance_for_that_face',
  '08_what_a_beating', '09_are_you_not_entertained', '10_one_way_ticket_to_the_nursing_home',
  '11_i_felt_that_one', '12_human_anatomy_101', '13_viewer_discretion_is_advised',
  '14_thats_unfortunate', '16_do_something', '17_the_feeding_tube', '18_why_i_love_my_job',
  '19_that_looks_painful', '20_instant_vegetable', '22_fist_and_face',
  '23_a_raise_for_the_cleanup_crew', '24_stick_and_stones_and_fists', '25_resistant_tissue',
];

export const ANNOUNCER_LINES: AudioEntry[] = ANNOUNCER_SLUGS.map((id) => ({
  id,
  label: pretty(id),
  group: 'announcer',
  path: `audio/announcer/${id}.ogg`,
}));

// ---------- WebAudio state ----------
const STORAGE_KEY = 'brawl.audio';
const volumes: VolumeState = (() => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { master: 0.9, music: 0.55, sfx: 0.75, announcer: 0.85, voices: 0.9, ...JSON.parse(raw) };
  } catch { /* ignore */ }
  return { master: 0.9, music: 0.55, sfx: 0.75, announcer: 0.85, voices: 0.9 };
})();

let ctx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let musicBus: GainNode | null = null;
let sfxBus: GainNode | null = null;
let announcerBus: GainNode | null = null;
let voiceBus: GainNode | null = null;
let voiceLimiter: DynamicsCompressorNode | null = null;

function ensureCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    masterGain = ctx.createGain();
    musicBus = ctx.createGain();
    sfxBus = ctx.createGain();
    announcerBus = ctx.createGain();
    voiceBus = ctx.createGain();
    voiceLimiter = ctx.createDynamicsCompressor();
    voiceLimiter.threshold.value = -12;
    voiceLimiter.knee.value = 12;
    voiceLimiter.ratio.value = 6;
    voiceLimiter.attack.value = 0.003;
    voiceLimiter.release.value = 0.15;
    musicBus.connect(masterGain);
    sfxBus.connect(masterGain);
    announcerBus.connect(masterGain);
    voiceBus.connect(voiceLimiter).connect(masterGain);
    masterGain.connect(ctx.destination);
    applyVolumes();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

const isSpeaking = () => activeVoice.size > 0 || activeAnnouncer !== null;

function applyVolumes() {
  if (!ctx || !masterGain || !musicBus || !sfxBus || !announcerBus || !voiceBus) return;
  const t = ctx.currentTime;
  const duck = activeAnnouncer !== null ? 0.42 : isSpeaking() ? 0.58 : 1;
  masterGain.gain.setTargetAtTime(volumes.master, t, 0.02);
  musicBus.gain.setTargetAtTime(volumes.music * duck, t, 0.06);
  sfxBus.gain.setTargetAtTime(volumes.sfx, t, 0.02);
  announcerBus.gain.setTargetAtTime(volumes.announcer * 2.6, t, 0.02);   // over the music and the hits
  voiceBus.gain.setTargetAtTime(volumes.voices * 2.4, t, 0.02);
}

export function getVolumes(): VolumeState {
  return { ...volumes };
}

export function setVolumes(patch: Partial<VolumeState>) {
  Object.assign(volumes, patch);
  applyVolumes();
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(volumes)); } catch { /* ignore */ }
  notify();
}

// ---------- buffer cache ----------
const buffers = new Map<string, AudioBuffer>();
const pending = new Map<string, Promise<AudioBuffer | null>>();

export function loadBuffer(path: string): Promise<AudioBuffer | null> {
  const cached = buffers.get(path);
  if (cached) return Promise.resolve(cached);
  const inflight = pending.get(path);
  if (inflight) return inflight;
  const audioCtx = ensureCtx();
  if (!audioCtx) return Promise.resolve(null);
  const p = fetch(asset(path))
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${r.status}`))))
    .then((buf) => audioCtx.decodeAudioData(buf))
    .then((decoded) => {
      buffers.set(path, decoded);
      pending.delete(path);
      return decoded;
    })
    .catch(() => {
      pending.delete(path);
      return null;
    });
  pending.set(path, p);
  return p;
}

let preloaded = false;
export function preloadSfx() {
  if (preloaded) return;
  preloaded = true;
  for (const entry of ALL_SFX) void loadBuffer(entry.path);
}

// ---------- SFX & Announcer playback ----------
const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)]!;

export function playSfxFile(path: string, gain = 1, rate = 1): boolean {
  const audioCtx = ensureCtx();
  if (!audioCtx || !sfxBus) return false;
  const buf = buffers.get(path);
  if (!buf) {
    void loadBuffer(path).then((b) => {
      if (b && ctx && sfxBus) {
        const src = ctx.createBufferSource();
        const g = ctx.createGain();
        g.gain.value = gain;
        src.buffer = b;
        src.playbackRate.value = rate;
        src.connect(g).connect(sfxBus);
        src.start();
      }
    });
    return false;
  }
  const src = audioCtx.createBufferSource();
  const g = audioCtx.createGain();
  g.gain.value = gain;
  src.buffer = buf;
  src.playbackRate.value = rate;
  src.connect(g).connect(sfxBus);
  src.start();
  return true;
}

/** A low thump felt under a big blow: a quick sine falling away, so heavies land in the chest, not just the ears. */
function thump(level: number, from: number) {
  const audioCtx = ensureCtx();
  if (!audioCtx || !sfxBus) return;
  const osc = audioCtx.createOscillator(), g = audioCtx.createGain(), now = audioCtx.currentTime;
  osc.type = 'sine';
  osc.frequency.setValueAtTime(from, now);
  osc.frequency.exponentialRampToValueAtTime(38, now + 0.22);
  g.gain.setValueAtTime(level, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
  osc.connect(g).connect(sfxBus);
  osc.start(now);
  osc.stop(now + 0.27);
}

const lastSfx: Record<string, string> = {};

/** Filtered noise, swept in pitch: the air a fist or a foot moves. */
function whoosh([length, from, to, level]: [number, number, number, number]) {
  const audioCtx = ensureCtx();
  if (!audioCtx || !sfxBus) return;
  const now = audioCtx.currentTime, size = Math.ceil(audioCtx.sampleRate * length);
  const buffer = audioCtx.createBuffer(1, size, audioCtx.sampleRate), data = buffer.getChannelData(0);
  for (let i = 0; i < size; i++) { const t = i / size; data[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * Math.pow(t, 0.7)); }
  const src = audioCtx.createBufferSource(), filter = audioCtx.createBiquadFilter(), g = audioCtx.createGain();
  src.buffer = buffer;
  filter.type = 'bandpass';
  filter.Q.value = 0.9;
  filter.frequency.setValueAtTime(from, now);
  filter.frequency.exponentialRampToValueAtTime(to, now + length);
  g.gain.value = level * 0.5;
  src.connect(filter).connect(g).connect(sfxBus);
  src.start(now);
}

/** A tone with a quick fall, for wood (a knock) or fur and feather (a soft pat). */
function layer(kind: 'knock' | 'pat', level: number) {
  const audioCtx = ensureCtx();
  if (!audioCtx || !sfxBus) return;
  const now = audioCtx.currentTime, osc = audioCtx.createOscillator(), g = audioCtx.createGain();
  osc.type = kind === 'knock' ? 'triangle' : 'sine';
  osc.frequency.setValueAtTime(kind === 'knock' ? 420 : 150, now);
  osc.frequency.exponentialRampToValueAtTime(kind === 'knock' ? 190 : 70, now + 0.07);
  g.gain.setValueAtTime(level, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + (kind === 'knock' ? 0.09 : 0.14));
  osc.connect(g).connect(sfxBus);
  osc.start(now);
  osc.stop(now + 0.16);
}

/** One sound of a fight, as `char` makes it: its own bank of samples, pitch and weight (see sfxbanks.ts). */
export function playSfx(kind: SfxKind, char?: string): boolean {
  preloadSfx();
  const voice = voiceOf(char);
  if (kind === 'swing' && MATERIAL[char ?? ''] !== 'metal' && char) { whoosh(voice.whoosh); return true; }
  const pool = sfxFiles(kind, char);
  const key = `${char ?? ''}:${kind}`;
  let path = pick(pool);
  if (path === lastSfx[key] && pool.length > 1) path = pick(pool.filter((q) => q !== path));    // never the same one twice running
  if (!buffers.has(path)) {
    void loadBuffer(path);
    return false;
  }
  lastSfx[key] = path;
  // a little spread in pitch so a flurry doesn't sound like one sample on repeat; each fighter sits at their own weight
  const rate = voice.rate[0] + Math.random() * (voice.rate[1] - voice.rate[0]) - (kind === 'heavy' || kind === 'big' || kind === 'super' ? 0.05 : 0);
  const weight = voice.thump[kind];
  if (weight) thump(weight, kind === 'big' || kind === 'super' ? 80 : 95);
  if (voice.layer && kind !== 'swing' && kind !== 'block') layer(voice.layer.kind, voice.layer.level);
  return playSfxFile(path, kind === 'swing' ? 0.55 : kind === 'block' ? 0.75 : 0.9, rate);
}

export type AnnouncerContext = 'ko' | 'counter' | 'sweet' | 'low';

const ANNOUNCER_POOLS: Record<AnnouncerContext, string[]> = {
  ko: [
    '01_thats_gotta_hurt', '02_somebody_call_a_doctor', '04_cleanup_on_aisle_4',
    '08_what_a_beating', '10_one_way_ticket_to_the_nursing_home', '13_viewer_discretion_is_advised',
    '17_the_feeding_tube', '20_instant_vegetable', '23_a_raise_for_the_cleanup_crew',
  ],
  counter: [
    '03_how_embarrassing', '05_that_definitely_shouldnt_bend_that_way', '06_thats_gonna_leave_a_mark',
    '11_i_felt_that_one', '12_human_anatomy_101', '19_that_looks_painful',
    '22_fist_and_face',
  ],
  sweet: [
    '07_insurance_for_that_face', '09_are_you_not_entertained',
    '18_why_i_love_my_job', '24_stick_and_stones_and_fists',
  ],
  low: [
    '14_thats_unfortunate', '16_do_something', '25_resistant_tissue',
  ],
};

let activeAnnouncer: AudioBufferSourceNode | null = null;
let lastAnnouncerAt = 0;
const recentAnnouncer: string[] = [];

export function playAnnouncer(idOrContext?: string, cooldownMs = 12000): boolean {
  const now = performance.now();
  const isContext = idOrContext === 'ko' || idOrContext === 'counter' || idOrContext === 'sweet' || idOrContext === 'low';
  if ((!idOrContext || isContext) && now - lastAnnouncerAt < cooldownMs) return false;
  // Never talk over a character who is currently speaking
  if (cooldownMs > 0 && activeVoice.size > 0) return false;

  // never the same line twice running, nor one of the last several
  const fresh = (ids: string[]) => { const left = ids.filter((id) => !recentAnnouncer.includes(id)); return pick(left.length ? left : ids); };
  const named = !isContext && idOrContext ? ANNOUNCER_LINES.find((a) => a.id === idOrContext) : undefined;
  const id = named?.id ?? fresh(isContext ? ANNOUNCER_POOLS[idOrContext] : ANNOUNCER_SLUGS);
  const entry = ANNOUNCER_LINES.find((a) => a.id === id) ?? pick(ANNOUNCER_LINES);
  recentAnnouncer.push(entry.id);
  if (recentAnnouncer.length > 8) recentAnnouncer.shift();
  const audioCtx = ensureCtx();
  if (!audioCtx || !announcerBus) return false;
  lastAnnouncerAt = now;
  const playBuf = (buf: AudioBuffer | null) => {
    if (!buf || !ctx || !announcerBus) return;
    try { activeAnnouncer?.stop(); } catch { /* ignore */ }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(announcerBus);
    src.onended = () => {
      if (activeAnnouncer === src) activeAnnouncer = null;
      applyVolumes();
    };
    activeAnnouncer = src;
    applyVolumes();
    src.start();
  };
  const cached = buffers.get(entry.path);
  if (cached) { playBuf(cached); return true; }
  void loadBuffer(entry.path).then(playBuf);
  return true;
}

const activeVoice = new Map<string, AudioBufferSourceNode>();
const waitingVoice = new Set<string>();   // asked for, still loading
/** Whether this fighter is talking, or about to: their line is loading or still playing. */
export const speaking = (char: string) => waitingVoice.has(char) || activeVoice.has(char);
const lastVoiceAt = new Map<string, number>();
const lastPitch = new Map<string, number>();
const lastClip = new Map<string, string>();
const matchVoiceCounts = new Map<string, number>();

/** Start of a match: the count of spoken lines starts again, and both fighters' lines are fetched now, so a callout
 * plays on its move and not a moment later while it loads. */
export function resetMatchVoices(chars: string[] = []) {
  matchVoiceCounts.clear();
  for (const v of VOICE_CLIPS) if (chars.includes(v.char)) void loadBuffer(v.path);
}

let hushes = 0;
/** Cuts every fighter's line short, and any still loading never starts: the player skipped the talk. */
export function hushVoices() {
  hushes++;
  waitingVoice.clear();
  for (const src of activeVoice.values()) try { src.stop(); } catch { /* ignore */ }
  activeVoice.clear();
}

export function playVoiceFile(path: string, charKey = 'preview', playbackRate = 1, gain = 1): boolean {
  const audioCtx = ensureCtx();
  if (!audioCtx || !voiceBus) return false;
  const asked = hushes;
  const playBuf = (buf: AudioBuffer | null) => {
    waitingVoice.delete(charKey);
    if (asked !== hushes) return;
    if (!buf || !ctx || !voiceBus) return;
    try { activeVoice.get(charKey)?.stop(); } catch { /* ignore */ }
    const src = ctx.createBufferSource();
    const g = ctx.createGain();
    g.gain.value = gain;
    src.buffer = buf;
    src.playbackRate.value = playbackRate;
    src.connect(g).connect(voiceBus);
    src.onended = () => {
      if (activeVoice.get(charKey) === src) activeVoice.delete(charKey);
      applyVolumes();
    };
    activeVoice.set(charKey, src);
    applyVolumes();
    src.start();
  };
  const cached = buffers.get(path);
  if (cached) { playBuf(cached); return true; }
  waitingVoice.add(charKey);
  void loadBuffer(path).then(playBuf, () => waitingVoice.delete(charKey));
  return true;
}

function variedPitch(key: string, min: number, max: number): number {
  const prev = lastPitch.get(key) ?? 1;
  let rate = min + Math.random() * (max - min);
  if (Math.abs(rate - prev) < 0.03) rate = prev < (min + max) / 2 ? max - 0.01 : min + 0.01;
  lastPitch.set(key, rate);
  return rate;
}

/** One quack: a buzzy reed tone gliding down through two vowel-ish filters, a little sloppy in its pitch. */
function quack(at: number, pitch: number, length: number, level: number) {
  const audioCtx = ensureCtx();
  if (!audioCtx || !voiceBus) return;
  const osc = audioCtx.createOscillator(), osc2 = audioCtx.createOscillator(), g = audioCtx.createGain();
  const f1 = audioCtx.createBiquadFilter(), f2 = audioCtx.createBiquadFilter();
  osc.type = osc2.type = 'sawtooth';
  const wobble = 1 + (Math.random() - 0.5) * 0.08;
  osc.frequency.setValueAtTime(pitch * 1.25 * wobble, at);
  osc.frequency.exponentialRampToValueAtTime(pitch * 0.72 * wobble, at + length);
  osc2.frequency.setValueAtTime(pitch * 1.27 * wobble, at);                // a hair off: the rasp of a real bill
  osc2.frequency.exponentialRampToValueAtTime(pitch * 0.7 * wobble, at + length);
  f1.type = f2.type = 'bandpass';
  f1.frequency.setValueAtTime(900, at); f1.frequency.linearRampToValueAtTime(600, at + length); f1.Q.value = 4;
  f2.frequency.setValueAtTime(2100, at); f2.frequency.linearRampToValueAtTime(1500, at + length); f2.Q.value = 3;
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(level, at + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(f1); osc2.connect(f1); osc.connect(f2);
  const sum = audioCtx.createGain();
  f1.connect(sum); f2.connect(sum);
  sum.connect(g).connect(voiceBus);
  osc.start(at); osc2.start(at); osc.stop(at + length + 0.02); osc2.stop(at + length + 0.02);
}

/** The Ugly Duckling has no English: every line of his is quacks and honks, as many and as loud as the moment is. */
function duckVoice(slot: VoiceSlot): boolean {
  const audioCtx = ensureCtx();
  if (!audioCtx) return false;
  const t = audioCtx.currentTime + 0.02;
  const loud = slot === 'super' || slot === 'ultra' || slot === 'win';
  const hurt = slot === 'hurt' || slot === 'hurt_2' || slot === 'ko';
  const count = loud ? 3 : slot === 'taunt' || slot.startsWith('comedy') ? 2 : 1;
  for (let i = 0; i < count; i++) {
    const honk = !hurt && (slot.startsWith('special') || i === count - 1 && loud);
    quack(t + i * 0.27, hurt ? 520 : honk ? 330 : 480 + Math.random() * 90, hurt ? 0.3 : honk ? 0.34 : 0.17, loud ? 0.5 : 0.35);
  }
  return true;
}

export function playVoice(char: string, slot: VoiceSlot, cooldownMs = 1400): boolean {
  const now = performance.now();
  if (cooldownMs > 0 && now - (lastVoiceAt.get(char) ?? 0) < cooldownMs) return false;
  if (char === 'duckling') {
    if (activeAnnouncer !== null && slot !== 'win' && slot !== 'super' && slot !== 'ultra') return false;
    lastVoiceAt.set(char, now);
    return duckVoice(slot);
  }
  // Don't collide with the announcer during mid-fight chatter
  if (activeAnnouncer !== null && slot !== 'win' && slot !== 'super' && slot !== 'ultra') return false;

  // Spoken special/comedy lines play a few times per match; subsequent specials fall back to a grunt
  let effectiveSlot: VoiceSlot = slot;
  if (slot === 'special' || slot === 'comedy') {
    const key = `${char}:${slot}`;
    const used = matchVoiceCounts.get(key) ?? 0;
    const limit = slot === 'special' ? 3 : 2;
    if (used >= limit) {
      if (slot === 'comedy') return false;
      effectiveSlot = 'grunt';
    } else {
      matchVoiceCounts.set(key, used + 1);
    }
  }

  const poolSlots: VoiceSlot[] = effectiveSlot === 'grunt'
    ? ['grunt', 'grunt_2']
    : effectiveSlot === 'hurt'
      ? ['hurt', 'hurt_2']
      : effectiveSlot === 'special'
        ? ['special', 'special_2']
        : effectiveSlot === 'comedy'
          ? ['comedy', 'comedy_2']
          : [effectiveSlot];
  const candidates = VOICE_CLIPS.filter((v) => v.char === char && poolSlots.includes(v.slot));
  if (!candidates.length) return false;
  const prev = lastClip.get(`${char}:${effectiveSlot}`);
  const pool = candidates.length > 1 ? candidates.filter((c) => c.path !== prev) : candidates;
  const entry = pick(pool);
  lastClip.set(`${char}:${effectiveSlot}`, entry.path);
  lastVoiceAt.set(char, now);
  // Only grunts vary in pitch, and subtly
  const rate = effectiveSlot === 'grunt' ? variedPitch(`${char}:grunt`, 0.94, 1.06) : 1;
  // Boost finals (super/ultra) and win lines so they stand out
  const gain = effectiveSlot === 'super' || effectiveSlot === 'ultra' || effectiveSlot === 'win' ? 1.65 : 1;
  return playVoiceFile(entry.path, char, rate, gain);
}

/** Short death groan/oof on K.O. (no spoken losing sentence). */
export function playDeathAudio(char: string): boolean {
  if (char === 'duckling') return duckVoice('ko');
  const entry = VOICE_CLIPS.find((v) => v.char === char && v.slot === 'hurt')
    ?? VOICE_CLIPS.find((v) => v.char === char && v.slot === 'grunt');
  if (!entry) return false;
  lastVoiceAt.set(char, performance.now());
  return playVoiceFile(entry.path, char);   // at the voice's own pitch: slowed down it sounded like someone else
}

// ---------- Music player with smooth fade-in / fade-out ----------
interface ActiveMusic {
  track: MusicTrack;
  el: HTMLAudioElement;
  gain: GainNode;
  looping: boolean;
  fadingOut: boolean;
  tailTimer: number | null;
}

let current: ActiveMusic | null = null;
let wantMode: 'idle' | 'opening' | 'fight' | 'boss' = 'idle';
let pendingOpening = false;
const listeners = new Set<() => void>();

function notify() {
  for (const cb of listeners) cb();
}

export function onAudioChange(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export interface MusicSnapshot {
  track: MusicTrack | null;
  playing: boolean;
  looping: boolean;
  mode: 'idle' | 'opening' | 'fight' | 'boss';
}

export function getMusicState(): MusicSnapshot {
  return {
    track: current?.track ?? null,
    playing: Boolean(current && !current.el.paused && !current.fadingOut),
    looping: current?.looping ?? false,
    mode: wantMode,
  };
}

function stopActive(fadeSec = 1.0) {
  const active = current;
  if (!active) return;
  current = null;
  if (active.tailTimer !== null) clearTimeout(active.tailTimer);
  active.fadingOut = true;
  const audioCtx = ensureCtx();
  if (audioCtx && fadeSec > 0) {
    const t = audioCtx.currentTime;
    active.gain.gain.cancelScheduledValues(t);
    active.gain.gain.setValueAtTime(active.gain.gain.value, t);
    active.gain.gain.linearRampToValueAtTime(0, t + fadeSec);
    window.setTimeout(() => {
      active.el.pause();
      active.el.src = '';
    }, fadeSec * 1000 + 60);
  } else {
    active.el.pause();
    active.el.src = '';
  }
  notify();
}

/** The music bus, for music made live (the ballroom band) rather than played from a file. */
export function musicPort(): { ctx: AudioContext; bus: GainNode } | null {
  const c = ensureCtx();
  return c && musicBus ? { ctx: c, bus: musicBus } : null;
}

export function stopMusic(fadeSec = 1.0) {
  wantMode = 'idle';
  pendingOpening = false;
  stopActive(fadeSec);
}

export function playTrack(
  track: MusicTrack,
  opts: { fadeInSec?: number; fadeOutPrevSec?: number; loopOverride?: boolean; startAtSec?: number } = {},
) {
  const audioCtx = ensureCtx();
  if (!audioCtx || !musicBus) return;
  const fadeInSec = opts.fadeInSec ?? 1.2;
  const fadeOutPrevSec = opts.fadeOutPrevSec ?? 1.0;
  const looping = opts.loopOverride ?? track.loop;
  const startAt = opts.startAtSec ?? 0;

  stopActive(fadeOutPrevSec);

  const el = new Audio(asset(track.path));
  el.loop = looping;
  el.preload = 'auto';

  const src = audioCtx.createMediaElementSource(el);
  const gain = audioCtx.createGain();
  gain.gain.setValueAtTime(0, audioCtx.currentTime);
  src.connect(gain).connect(musicBus);

  const entry: ActiveMusic = { track, el, gain, looping, fadingOut: false, tailTimer: null };
  current = entry;

  const scheduleTailFade = () => {
    if (entry.looping || entry.fadingOut || !Number.isFinite(el.duration) || el.duration <= 3) return;
    const msUntilTail = Math.max(0, (el.duration - el.currentTime - 1.8) * 1000);
    if (entry.tailTimer !== null) clearTimeout(entry.tailTimer);
    entry.tailTimer = window.setTimeout(() => {
      if (current !== entry || entry.fadingOut || !ctx) return;
      const t = ctx.currentTime;
      entry.gain.gain.cancelScheduledValues(t);
      entry.gain.gain.setValueAtTime(entry.gain.gain.value, t);
      entry.gain.gain.linearRampToValueAtTime(0, t + 1.8);
    }, msUntilTail);
  };

  const seekAndSchedule = () => {
    if (startAt > 0 && Number.isFinite(el.duration) && el.currentTime < startAt - 0.25) {
      el.currentTime = Math.min(startAt, Math.max(0, el.duration - 2));
    }
    scheduleTailFade();
  };

  el.addEventListener('loadedmetadata', seekAndSchedule, { once: true });
  // a looping fight track goes round a few times, then is let run out (with its tail faded) instead of forever
  if (looping && track.role === 'fight') {
    let last = 0, rounds = 0;
    el.addEventListener('timeupdate', () => {
      if (el.currentTime + 1 < last && ++rounds >= FIGHT_LOOPS - 1 && entry.looping) {
        el.loop = entry.looping = false;
        scheduleTailFade();
      }
      last = el.currentTime;
    });
  }
  el.addEventListener('ended', () => {
    if (current !== entry) return;
    current = null;
    notify();
    if (wantMode !== 'fight') return;
    // after a fight track, a breath of quiet before the next; out of the opening tune, straight in
    if (track.role !== 'fight') return playRandomFight(track.id);
    const wait = QUIET_MS[0] + Math.random() * (QUIET_MS[1] - QUIET_MS[0]);
    window.setTimeout(() => { if (wantMode === 'fight' && !current) playRandomFight(track.id); }, wait);
  });

  void el.play().then(() => {
    if (current !== entry || !ctx) return;
    if (startAt > 0 && el.readyState >= 1 && el.currentTime < startAt - 0.25) {
      el.currentTime = Math.min(startAt, Math.max(0, el.duration - 2));
    }
    const t = ctx.currentTime;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(1, t + fadeInSec);
    scheduleTailFade();
    notify();
  }).catch(() => {
    if (track.id === 'fairy_on_fire' && wantMode === 'opening') pendingOpening = true;
  });

  notify();
}

/** A boss walks in: Time Flies swells up out of silence and keeps looping under the fight. */
export function playBossMusic() {
  wantMode = 'boss';
  const boss = MUSIC_TRACKS.find((t) => t.id === 'time_flies')!;
  if (current?.track === boss && !current.el.paused && !current.fadingOut) return;
  playTrack(boss, { fadeInSec: 4, fadeOutPrevSec: 0.6 });
}

export function playOpeningMusic() {
  wantMode = 'opening';
  if (current?.track.id === 'fairy_on_fire' && !current.el.paused && !current.fadingOut) return;
  const opening = MUSIC_TRACKS.find((t) => t.id === 'fairy_on_fire')!;
  playTrack(opening, { fadeInSec: 1.5, fadeOutPrevSec: 0.8, startAtSec: 10 });
}

/** How many times a looping fight track goes round before it ends, and the quiet after a fight track, in ms. */
const FIGHT_LOOPS = 3, QUIET_MS = [5000, 9000] as const;
let fightStage: string | undefined;
/** The fight tracks that may play on a stage. */
export function fightPool(stage = fightStage) {
  return MUSIC_TRACKS.filter((t) => t.role === 'fight' && !t.shelved && (!t.stages || (!!stage && t.stages.includes(stage))));
}

export function playRandomFight(excludeId?: string) {
  wantMode = 'fight';
  const all = fightPool();
  const pool = all.filter((t) => t.id !== excludeId);
  const chosen = pick(pool.length ? pool : all);
  playTrack(chosen, { fadeInSec: 1.0, fadeOutPrevSec: 1.0 });
}

/** Called when a match begins: lets Fairy on Fire keep playing until it ends, then switches to fight music. */
export function onFightStart(stage?: string) {
  wantMode = 'fight';
  fightStage = stage;
  pendingOpening = false;
  if (current?.track.id === 'fairy_on_fire' && !current.el.paused && !current.fadingOut) {
    // Let Fairy on Fire finish naturally; its 'ended' handler will call playRandomFight() because wantMode === 'fight'.
    notify();
    return;
  }
  if (current?.track.role === 'fight' && !current.el.paused && !current.fadingOut && fightPool().includes(current.track)) return;
  playRandomFight();
}

export function unlockAudio() {
  ensureCtx();
  preloadSfx();
  if (pendingOpening && wantMode === 'opening') {
    pendingOpening = false;
    playOpeningMusic();
  }
}

if (typeof window !== 'undefined') {
  const wake = () => unlockAudio();
  window.addEventListener('pointerdown', wake, { passive: true });
  window.addEventListener('keydown', wake, { passive: true });
}
