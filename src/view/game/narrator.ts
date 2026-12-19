// The Wolf reads the book aloud, in his kindest voice. Each opening of the book has its own lines: turn the page and the old
// one fades out and the new one starts, turn back and he reads that page again, and he never reads a page that isn't open.
import { fadeVoice, loadBuffer, playVoiceFile, speaking } from '../audio';

const LEVEL = 0.6;                     // he reads under the music's level, not over it
const TURN = 1.1;                      // seconds he leaves a finished page open before it turns
const WHO = 'narrator', path = (id: string) => `audio/voices/narrator/${id}.ogg`;
/** What he reads on each opening of the story. The shut book is silent. */
const PAGES: Record<number, string[]> = { 1: ['n2', 'n3'], 2: ['n4', 'n5'], 3: ['n6', 'n7'] };
/** The menu page is the reader's turn: he clears his throat, and does it once more, louder, if they dawdle. */
const MENU = 4, NUDGE = 25;

export class Narrator {
  private queue: string[] = [];
  private wait = 0;                    // seconds until the next line: the leaf lands first, and he breathes between lines
  private spread: number | null = 0;
  private heard = 0;                   // how long he has been heard on this page: a page nobody read never turns itself
  private rest = 0;
  private visits = 0;
  private nudged = false;

  /** The story's lines are fetched early, so he starts as the page lands. */
  load() { for (const ids of [['n1'], ...Object.values(PAGES), ['m1', 'm2', 'm3']]) for (const id of ids) void loadBuffer(path(id)); }

  /** Stops what he is saying and reads these instead. */
  tell(ids: string[], wait = 0.5) {
    if (this.queue.length || speaking(WHO)) fadeVoice(WHO);
    this.queue = [...ids];
    this.wait = wait;
    this.heard = this.rest = 0;
  }

  /** Every frame: which opening of the book is showing (null away from the book). True once, when he has read all of it: time to turn. */
  page(spread: number | null, dt: number): boolean {
    if (spread !== this.spread) {
      const opened = this.spread === 0 && spread === 1, was = this.spread;
      this.spread = spread;
      if (spread === MENU) this.tell(was !== null || !this.visits ? [this.visits++ % 2 ? 'm3' : 'm1'] : [], 0.7);      // coming back from a fight, he lets the menu speak for itself
      else if (spread !== null) this.tell(opened ? ['n1', ...PAGES[1]!] : PAGES[spread] ?? [], opened ? 0.3 : 0.6);
      else if (was !== null && !this.queue.length) fadeVoice(WHO);
    }
    if (speaking(WHO)) { this.heard += dt; return false; }
    if (!this.queue.length) {
      if (spread === null || this.heard < 1 || (spread !== MENU && !PAGES[spread])) return false;
      this.rest += dt;
      if (spread === MENU) {
        if (this.rest > NUDGE && !this.nudged) { this.tell(['m2'], 0); this.nudged = true; }
        return false;
      }
      if (this.rest < TURN) return false;
      this.heard = 0;
      return true;
    }
    this.wait -= dt;
    if (this.wait > 0) return false;
    playVoiceFile(path(this.queue.shift()!), WHO, 1, LEVEL);
    this.wait = 0.45;
    return false;
  }
}
export const narrator = new Narrator();
