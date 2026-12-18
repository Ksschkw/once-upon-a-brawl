import { describe, expect, it } from 'vitest';
import { MATERIAL, VOICES, sfxFiles, type SfxKind } from './sfxbanks';

const KINDS: SfxKind[] = ['swing', 'hit', 'block', 'big', 'heavy', 'super'];
const RINGING = /metal|sword|piercing|guns?_|punch_1/;

describe('what each fighter sounds like', () => {
  it('only the spoon and the gauntlets ring like metal', () => {
    for (const [char, material] of Object.entries(MATERIAL)) {
      const files = KINDS.flatMap((k) => sfxFiles(k, char));
      if (material === 'metal') expect(files.some((f) => RINGING.test(f))).toBe(true);
      else expect(files.filter((f) => RINGING.test(f))).toEqual([]);
    }
    expect(Object.keys(MATERIAL).filter((c) => MATERIAL[c] === 'metal').sort()).toEqual(['goldilocks', 'snowwhite']);
  });

  it('gives everyone a bank for every kind of blow but the swing, which the others make themselves', () => {
    for (const char of Object.keys(MATERIAL)) {
      for (const k of KINDS) if (k !== 'swing' || MATERIAL[char] === 'metal') expect(sfxFiles(k, char).length).toBeGreaterThan(0);
      expect(VOICES[char]).toBeDefined();
    }
    expect(sfxFiles('swing', 'pan')).toEqual([]);
  });

  it('the wolf, Santa and Jack hit lower and heavier than the quick ones', () => {
    const mean = (c: string) => (VOICES[c].rate[0] + VOICES[c].rate[1]) / 2;
    for (const heavy of ['wolf', 'santa', 'jack']) for (const quick of ['pan', 'duckling', 'pinocchio']) expect(mean(heavy)).toBeLessThan(mean(quick));
    expect(VOICES.wolf.thump.heavy!).toBeGreaterThan(VOICES.goldilocks.thump.heavy!);
  });

  it('the menus keep the sounds they always had', () => {
    expect(sfxFiles('swing').some((f) => f.includes('metal_swing1'))).toBe(true);
  });
});
