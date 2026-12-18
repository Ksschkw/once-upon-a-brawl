// Every typeface in the game and every place lettering is used. A place (a "role") holds one face;
// the type lab (dev/lab.html) swaps them and the pick is kept in this browser. CSS reads a role as
// var(--f-<role>), canvas code as face('<role>').
import { asset } from './assets';

export type Group = 'storybook' | 'street' | 'earlier';
export interface Face {
  id: string; name: string; file: string; group: Group;
  adjust?: number;          // percent: evens out how big faces draw at the same size
  skip?: string;            // characters the file has but draws as nothing (or as a picture): leave them to the fallback
  italic?: string;
}

const DIGITS_AND_MARKS = '!"#$%&\'()*+,-./0123456789:;<=>?@[\\]^_`{|}~';

export const FACES: Face[] = [
  { id: 'westral', name: 'Westral', file: 'westral.otf', group: 'storybook' },
  { id: 'wonderland', name: 'Beyond Wonderland', file: 'wonderland.ttf', group: 'storybook', adjust: 92, skip: '#*[\\]^`{|}~' },
  { id: 'anpad', name: 'Ampad Script', file: 'anpad.ttf', group: 'storybook', adjust: 76 },
  { id: 'oldenglish', name: 'Old English Five', file: 'oldenglish.ttf', group: 'storybook', adjust: 76 },
  { id: 'schlemihl', name: 'Peter Schlemihl', file: 'schlemihl.ttf', group: 'storybook', adjust: 98 },
  { id: 'atalon', name: 'Atalon', file: 'atalon.otf', group: 'storybook', adjust: 92 },
  { id: 'caliburn', name: 'Caliburn', file: 'caliburn.ttf', group: 'storybook', adjust: 108, skip: '0123456789' },
  { id: 'almendra', name: 'Almendra Display', file: 'almendra.ttf', group: 'storybook' },
  { id: 'against', name: 'Against Myself', file: 'against.ttf', group: 'street', adjust: 82, skip: DIGITS_AND_MARKS },
  { id: 'insertname', name: 'Insert Your Name Here', file: 'insertname.ttf', group: 'street', adjust: 82, skip: '"#$%&()*+/0123456789:;<=>?@[\\]^`{|}~' },
  { id: 'cyanide', name: 'Johnny Cyanide', file: 'cyanide.ttf', group: 'street', adjust: 76 },
  { id: 'helpme', name: 'Help Me', file: 'helpme.ttf', group: 'street', adjust: 80 },
  { id: 'edo', name: 'Edo SZ', file: 'edo.ttf', group: 'street', adjust: 106, skip: '#$*<>[\\]{|}' },
  { id: 'zona', name: 'Zona Armada', file: 'zona.ttf', group: 'street', adjust: 108, skip: '"#$%&()*+/:;<=>@[\\]^_`{|}~' },
  { id: 'pinkend', name: 'Pinkend', file: 'pinkend.otf', group: 'street', adjust: 104 },
  { id: 'scratchy', name: 'Scratchy', file: 'scratchy.ttf', group: 'street', adjust: 94 },
  { id: 'sorundown', name: 'So Run Down', file: 'sorundown.otf', group: 'street', adjust: 80 },
  { id: 'inlines', name: 'Inlines', file: 'inlines.ttf', group: 'street', skip: '"' },
  { id: 'donner', name: 'Donner', file: 'donner.ttf', group: 'street', adjust: 118 },
  { id: 'patrick', name: 'Patrick Hand', file: 'hand.woff2', group: 'earlier' },
  { id: 'uncial', name: 'Uncial Antiqua', file: 'uncial.woff2', group: 'earlier' },
  { id: 'fell', name: 'IM Fell English', file: 'fell.woff2', group: 'earlier', italic: 'fellitalic.woff2' },
  { id: 'fraktur', name: 'UnifrakturMaguntia', file: 'fraktur.woff2', group: 'earlier' },
  { id: 'marker', name: 'Permanent Marker', file: 'marker.woff2', group: 'earlier' },
  { id: 'tag', name: 'Sedgwick Ave Display', file: 'tag.woff2', group: 'earlier' },
  { id: 'wet', name: 'Rubik Wet Paint', file: 'wet.woff2', group: 'earlier' },
  { id: 'spray', name: 'Rubik Spray Paint', file: 'spray.woff2', group: 'earlier' },
  { id: 'anton', name: 'Anton', file: 'anton.woff2', group: 'earlier' },
  { id: 'alfa', name: 'Alfa Slab One', file: 'alfa.woff2', group: 'earlier' },
  { id: 'bangers', name: 'Bangers', file: 'bangers.woff2', group: 'earlier' },
  { id: 'comic', name: 'Comic Neue Bold', file: 'comic.woff2', group: 'earlier' },
];

/** [role, what it letters, the face it wears] */
export const ROLES = [
  ['once', 'Cover: "Once Upon a"', 'wonderland'],
  ['brawl', 'Cover: "BRAWL"', 'against'],
  ['book', 'Book story and chapters', 'wonderland'],
  ['dropcap', 'Book drop capitals', 'oldenglish'],
  ['numeral', 'Chapter numerals', 'caliburn'],
  ['flourish', 'Small flourishes and subtitles', 'schlemihl'],
  ['folio', 'Page numbers', 'almendra'],
  ['scrawl', 'Vandal writing on the book', 'marker'],
  ['wall', 'Wall writing', 'sorundown'],
  ['margin', 'Scratched margin notes', 'donner'],
  ['name', 'Big fighter names', 'anton'],
  ['head', 'Screen headlines', 'bangers'],
  ['shout', 'Announcer', 'bangers'],
  ['ko', 'K.O., defeat, time', 'bangers'],
  ['combo', 'Combo counter', 'marker'],
  ['hud', 'Health plates and the clock', 'anton'],
  ['button', 'Buttons and keys', 'edo'],
  ['body', 'Running text', 'pinkend'],
  ['quote', 'Result quotes', 'atalon'],
  ['place', 'Stage name tag', 'inlines'],
  ['card', 'Lines in a super scene', 'marker'],
  ['speech', 'Speech balloons', 'comic'],
  ['hit', 'Words on a hit', 'bangers'],
  ['move-redhood', "Red Riding Hood's moves", 'anpad'],
  ['move-goldilocks', "Goldilocks' moves", 'atalon'],
  ['move-snowwhite', "Snow White's moves", 'oldenglish'],
  ['move-pan', "Peter Pan's moves", 'scratchy'],
  ['move-star', "Sleeping Beauty's moves", 'schlemihl'],
  ['move-wolf', "The Wolf's moves", 'cyanide'],
  ['move-pinocchio', "Pinocchio's moves", 'insertname'],
  ['move-santa', "Santa's moves", 'alfa'],
  ['move-jack', "Jack's moves", 'zona'],
  ['move-duckling', "The Duckling's moves", 'helpme'],
] as const;
export type Role = (typeof ROLES)[number][0];

const STORE = 'oub.fonts';
const picks: Partial<Record<Role, string>> = (() => {
  try { return JSON.parse(localStorage.getItem(STORE) ?? '{}'); } catch { return {}; }
})();
const listeners = new Set<() => void>();

const family = (id: string) => `oub-${id}`;
export const picked = (role: Role) => FACES.find((f) => f.id === picks[role]) ?? FACES.find((f) => f.id === ROLES.find((r) => r[0] === role)![2])!;
/** The role's face as a font-family list, for a canvas font string. */
export const face = (role: Role) => stack(picked(role).id);
export const stack = (id: string) => `'${family(id)}', 'oub-patrick', sans-serif`;

/** Everything a face draws, as the CSS unicode-range that leaves the skipped characters out. */
function range(skip: string) {
  const keep: string[] = [];
  let from = 0x20;
  for (let c = 0x21; c <= 0x7f; c++) {
    if (c < 0x7f && !skip.includes(String.fromCharCode(c))) continue;
    if (c > from) keep.push(c - 1 > from ? `U+${from.toString(16)}-${(c - 1).toString(16)}` : `U+${from.toString(16)}`);
    from = c + 1;
  }
  return [...keep, 'U+a0-24f', 'U+2000-206f'].join(',');
}

const rule = (f: Face, file: string, style: string) =>
  `@font-face{font-family:'${family(f.id)}';font-style:${style};font-display:swap;src:url('${asset(`fonts/${file}`)}');`
  + `${f.adjust ? `size-adjust:${f.adjust}%;` : ''}${f.skip ? `unicode-range:${range(f.skip)};` : ''}}`;

function dress() {
  for (const [role] of ROLES) document.documentElement.style.setProperty(`--f-${role}`, face(role));
}

const sheet = document.createElement('style');
sheet.textContent = FACES.flatMap((f) => [rule(f, f.file, 'normal'), ...(f.italic ? [rule(f, f.italic, 'italic')] : [])]).join('\n');
document.head.append(sheet);
dress();

// Loading words are lettered in the cover's own face, never a stand-in: they stay invisible (CSS: html:not(.lettered))
// until that face is in, with a short limit so a font that never arrives cannot hide them for good.
{
  const lettered = () => document.documentElement.classList.add('lettered');
  const ids = [...new Set((['once', 'book'] as Role[]).map((role) => picked(role).id))];
  void Promise.all(ids.map((id) => document.fonts.load(`44px '${family(id)}'`, 'Turning the page…').catch(() => []))).then(lettered);
  setTimeout(lettered, 4000);
}

export function setFace(role: Role, id: string | null) {
  if (id) picks[role] = id;
  else delete picks[role];
  localStorage.setItem(STORE, JSON.stringify(picks));
  dress();
  for (const fn of listeners) fn();
}
export const resetFaces = () => { for (const [role] of ROLES) delete picks[role]; setFace('once', null); };
export const onFaces = (fn: () => void) => void listeners.add(fn);
export const chosen = () => Object.fromEntries(ROLES.map(([role]) => [role, picked(role).id]));

/** Fetch the faces in use (or the ones asked for), so canvas lettering has them. */
export const loadFaces = (ids: string[] = ROLES.map(([role]) => picked(role).id)) =>
  Promise.all([...new Set([...ids, 'patrick'])].map((id) => document.fonts.load(`48px '${family(id)}'`).catch(() => [])));
