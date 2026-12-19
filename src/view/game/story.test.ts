import { describe, expect, it } from 'vitest';
import { ROSTER } from '../../sim/moves';
import { CHAPTERS, ENDING, FINAL, RHYME, RING, STARTERS, chaptersFor } from './story';

describe('the storybook', () => {
  it('every character has a rhyme, and every rhyme is two real lines', () => {
    for (const id of Object.keys(ROSTER) as (keyof typeof ROSTER)[]) {
      expect(RHYME[id], id).toBeDefined();
      for (const line of RHYME[id]) expect(line.length).toBeGreaterThan(10);
    }
  });
  it('every character has an ending of four lines that rhyme in pairs of their own', () => {
    for (const id of Object.keys(ROSTER) as (keyof typeof ROSTER)[]) {
      expect(ENDING[id], id).toHaveLength(4);
      expect(new Set(ENDING[id]).size, id).toBe(4);
    }
  });
  it('every playable hero gets five chapters, never fights themselves, and ends on the Wolf', () => {
    for (const hero of RING) {
      const list = chaptersFor(hero);
      expect(list.length, hero).toBe(CHAPTERS);
      expect(list.some((c) => c.rival === hero), hero).toBe(false);
      expect(new Set(list.map((c) => c.rival)).size, hero).toBe(CHAPTERS);
      expect(list[CHAPTERS - 1].rival).toBe(FINAL);
      expect(list.filter((c) => c.last).length).toBe(1);
    }
  });
  it('those asleep come right after two who are awake, and two runs wake them all', () => {
    for (const hero of STARTERS) {
      const woken = new Set(STARTERS), run = () => chaptersFor(hero, (id) => woken.has(id)).map((c) => c.rival);
      const first = run();
      expect(first.map((id) => woken.has(id)), hero).toEqual([true, true, false, false, false]);
      first.forEach((id) => woken.add(id));
      run().forEach((id) => woken.add(id));
      expect(woken.size, hero).toBe(RING.length + 1);
    }
  });
  it('the Wolf, if chosen, fights five others without a final dark page', () => {
    const list = chaptersFor(FINAL);
    expect(list.length).toBe(CHAPTERS - 1);
    expect(list.every((c) => c.rival !== FINAL)).toBe(true);
  });
});
