// The Storybook: five chapters, one fight each. The hero is whoever the player picked; each chapter's rival is the next
// tale round the ring, and the last page is always the Wolf, who stays black on the select screen until it is read.
import type { CharId } from '../../sim/moves';

/** The order the tales sit in the book. A hero's rivals are the next ones round the ring. */
export const RING: CharId[] = ['goldilocks', 'pinocchio', 'redhood', 'santa', 'snowwhite', 'jack', 'pan', 'duckling', 'star'];
/** Open from the start. The rest join once beaten in the Storybook; the Wolf, once it is read to the end. */
export const STARTERS: CharId[] = ['goldilocks', 'redhood', 'snowwhite', 'pan', 'star'];
export const FINAL: CharId = 'wolf';
export const CHAPTERS = 5;

export interface Chapter { rival: CharId; lines: [string, string]; last: boolean }

/** Two lines of rhyme for whoever stands in the way. */
export const RHYME: Record<CharId, [string, string]> = {
  goldilocks: ['She tried the porridge, then the chair,', 'and now she is trying you. Beware.'],
  redhood: ['Her hood is red, her basket is bare,', 'and the woods have taught her not to care.'],
  snowwhite: ['Fairest of them all, they said.', 'She would rather knock you off your head.'],
  pan: ['The boy who never would grow old', 'is far too quick, and far too bold.'],
  star: ['She slept a hundred years and a day,', 'and woke up with a score to pay.'],
  pinocchio: ['A puppet cut from a pine tree\'s bark:', 'he lies, he swings, he leaves a mark.'],
  santa: ['He knows who is naughty, knows who is nice.', 'Tonight you are naughty. Pay the price.'],
  jack: ['He climbed the stalk and robbed a giant,', 'and now he is rather less compliant.'],
  duckling: ['He was ugly, so they said.', 'Now he is a swan with a bite instead.'],
  wolf: ['The last page turns, the lamp burns low.', 'Something in the dark says: "Hello."'],
};

/** How it ends for each hero who reads the book to its last page. */
export const ENDING: Record<CharId, [string, string, string, string]> = {
  goldilocks: ['The throne was too high, the crown was too tight.', 'She bent them both till they sat just right.', 'Now porridge is served at a quarter to nine,', 'and nobody says that the bowl isn\u2019t mine.'],
  redhood: ['She hung up the crown on a nail by the door,', 'and went back to the woods, as she did before.', 'The path is safe now, by night and by day.', 'The wolves have all learned to go the long way.'],
  snowwhite: ['\u201cMirror, who wears it the best of them all?\u201d', 'The mirror said \u201cYou,\u201d and stayed on the wall.', 'The Queen\u2019s great hall has gone quiet and cold,', 'and everyone does exactly as told.'],
  pan: ['His first royal law was the end of all clocks.', 'His second, no bedtimes, no vegetables, no socks.', 'The kingdom has never been louder, they say,', 'and nobody\u2019s grown by an inch since that day.'],
  star: ['She put on the crown and she let out a yawn,', 'and slept on the throne until Saturday\u2019s dawn.', 'So hush in the hall, and walk soft on the floor.', 'You saw what she did when they woke her before.'],
  pinocchio: ['\u201cI won it all fairly,\u201d he said, and it\u2019s true:', 'for once in his life, not an inch of it grew.', 'A king made of pine on a chair made of gold,', 'with nobody pulling the strings that he\u2019d hold.'],
  santa: ['He wrote a new list, and he read it out loud.', 'A hush settled over the whole of the crowd.', 'It\u2019s Christmas each morning from now on, they say.', 'Be good. He is watching. He\u2019s not far away.'],
  jack: ['He planted a bean in the midst of the hall.', 'It took out the roof and a good bit of wall.', 'He sits at the top with the crown on his knee,', 'and waves at the giants he now can just see.'],
  duckling: ['They called him a duckling, they called him a fright.', 'Now swans hold his train on coronation night.', 'He made one long speech, and they carved it in black:', 'it opens with \u201cHonk\u201d and it closes with \u201cQuack.\u201d'],
  wolf: ['He huffed at the door and he puffed at the wall,', 'and nobody\u2019s left now to live in the hall.', 'So close the book softly, and turn down the light.', 'The last one to read it was eaten that night.'],
};

/** The chapters of one run: two fighters already awake, the next ones round the ring after the hero; then those still asleep,
 *  who join once beaten; then the Wolf. With nobody left asleep it is simply the next four round the ring. */
export function chaptersFor(hero: CharId, awake: (id: CharId) => boolean = unlocked): Chapter[] {
  const at = Math.max(0, RING.indexOf(hero)), after = RING.map((_, i) => RING[(at + 1 + i) % RING.length]!).filter((id) => id !== hero);
  const open = after.filter(awake), asleep = after.filter((id) => !awake(id));
  const rivals = [...open.slice(0, 2), ...asleep, ...open.slice(2)].slice(0, CHAPTERS - 1);
  if (hero !== FINAL) rivals.push(FINAL);
  return rivals.map((rival, i) => ({ rival, lines: RHYME[rival], last: i === rivals.length - 1 }));
}

const KEY = 'oub.story';
/** Whether the book has been read to the end once (it lifts the Wolf's black cut-out). */
export const finished = () => { try { return localStorage.getItem(KEY) === 'done'; } catch { return false; } };
export const markFinished = () => { try { localStorage.setItem(KEY, 'done'); } catch { /* not kept */ } };

const WOKEN = 'oub.unlocked';
const woken = (): string[] => { try { const list = JSON.parse(localStorage.getItem(WOKEN) ?? '[]'); return Array.isArray(list) ? list : []; } catch { return []; } };
/** Whether this fighter can be chosen yet on this browser. */
export const unlocked = (id: CharId) => STARTERS.includes(id) || (id === FINAL ? finished() : woken().includes(id));
/** Beaten in the Storybook: they join the fighters. True only the first time. */
export function wake(id: CharId): boolean {
  if (id === FINAL || unlocked(id)) return false;
  try { localStorage.setItem(WOKEN, JSON.stringify([...woken(), id])); } catch { return false; }
  return true;
}

export const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];
