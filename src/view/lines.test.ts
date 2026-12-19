import { describe, expect, it } from 'vitest';
import { ROSTER, type CharId } from '../sim/moves';
import { LINES, clipOf, fitting, opening, turn, winning, type Line } from './lines';

/** The recordings on disk, by the path the game asks for them. */
const FILES = new Set(Object.keys(import.meta.glob('/public/audio/voices/*/*.ogg')).map((f) => f.replace('/public/', '')));
const CHARS = Object.keys(LINES) as CharId[];

describe('what they say', () => {
  it('every line that claims a recording has one, and no recording is left unused', () => {
    for (const char of CHARS) {
      const used = new Set(LINES[char].flatMap((l) => clipOf(char, l) ?? []));
      for (const path of used) expect(FILES.has(path), path).toBe(true);
      const there = [...FILES].filter((f) => f.startsWith(`audio/voices/${char}/`));
      expect(there.filter((f) => !used.has(f))).toEqual([]);
    }
  });

  it('a callout names a special its fighter really has', () => {
    for (const char of CHARS) for (const l of LINES[char]) for (const id of l.moves ?? []) expect(ROSTER[char].moves[id]?.special, `${char} ${id}`).toBe(true);
  });

  it('rivals answer each other, and everyone can open, win, be hurt and go down out loud', () => {
    for (const a of CHARS) {
      for (const l of LINES[a].filter((x) => x.when === 'to')) expect(LINES[l.vs!].some((x) => x.when === 'to' && x.vs === a), `${l.vs} to ${a}`).toBe(true);
      for (const when of ['open', 'win', 'special', 'comedy', 'super', 'ultra', 'hurt', 'ko'] as const) {
        const lines = LINES[a].filter((l) => l.when === when);
        if (lines.length && lines.every((l) => l.unrecorded)) continue;                        // written, still to be recorded
        expect(lines.length, `${a} ${when}`).toBeGreaterThan(0);
      }
    }
  });

  it('says every line once before any comes back, and never the same one twice running', () => {
    const lines = LINES.wolf.filter((l) => l.when === 'open');
    const said = Array.from({ length: lines.length * 4 }, () => turn('wolf', lines)!);
    expect(new Set(said.slice(0, lines.length)).size).toBe(lines.length);
    said.forEach((l, i) => i && expect(l).not.toBe(said[i - 1]));
  });

  it('a line about one move is kept for that move', () => {
    expect(fitting('wolf', 'special', '63214S').map((l) => l.id)).toEqual(['w16']);
    expect(fitting('wolf', 'special', '5S')).toEqual([]);
    expect(fitting('snowwhite', 'special', '5S').map((l) => l.id)).toEqual(['q2']);
  });

  it('picks the words written for this rival', () => {
    expect(opening('jack', 'wolf').map((l: Line) => l.id)).toEqual(['j10', 'w12']);
    expect(winning('wolf', 'redhood').id).toBe('w13');
    expect(winning('wolf', 'pan').when).toBe('win');
  });
});

describe('the narrator', () => {
  it('has every page of the book, every rhyme and every ending recorded', () => {
    const ids = [...Array.from({ length: 8 }, (_, i) => `n${i + 1}`), 'm1', 'm2', 'm3', ...CHARS.flatMap((c) => [`rhyme_${c}`, `ending_${c}`])];
    for (const id of ids) expect(FILES.has(`audio/voices/narrator/${id}.ogg`), id).toBe(true);
  });
});
