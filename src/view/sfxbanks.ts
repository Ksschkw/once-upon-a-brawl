// Who sounds like what when they swing and land. Only the spoon and the gauntlets ring like metal; everyone else
// is fists and feet: flesh, wood (Pinocchio), fur and feather (the Wolf, the Duckling) or a dull, heavy thump
// (Santa, Jack). Kept free of the audio engine, so it can be checked on its own.
export type SfxKind = 'swing' | 'hit' | 'block' | 'big' | 'heavy' | 'super';
export type Material = 'metal' | 'flesh' | 'wood' | 'fur' | 'dull';

export const MATERIAL: Record<string, Material> = {
  goldilocks: 'metal', snowwhite: 'metal',          // a spoon and a pair of gauntlets
  pan: 'flesh', redhood: 'flesh', star: 'flesh',
  pinocchio: 'wood',
  wolf: 'fur', duckling: 'fur',
  santa: 'dull', jack: 'dull',
};

const hit = (...n: number[]) => n.map((i) => `audio/sfx/hits/hit${String(i).padStart(2, '0')}.ogg`);
const fleshy = (...ids: string[]) => ids.map((id) => `audio/sfx/fleshy/${id}.ogg`);
const metal = (...ids: string[]) => ids.map((id) => `audio/sfx/metal/${id}.ogg`);
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

// the bright files (the swords, the piercing, the guns, the punch_1s) ring; these are the ones that thud
const THUDS_LIGHT = [...hit(2, 3, 7, 8), ...fleshy('punch_alt_2a', 'punch_alt_2b')];
const THUDS_HEAVY = hit(...range(19, 30));
const THUDS_BIG = [...hit(...range(33, 37)), ...fleshy('hammer_arm_2a', 'hammer_arm_2b')];

/** Sample files for a kind of sound, as one fighter makes it. Nothing for `swing` on a non-metal fighter: that is made. */
export function sfxFiles(kind: SfxKind, char?: string): string[] {
  const material = char ? MATERIAL[char] ?? 'flesh' : 'metal';       // no one in particular: the menus, as they always sounded
  if (material === 'metal') {
    return {
      swing: [...metal('metal_swing1'), ...fleshy('sword_1a', 'sword_1b')],
      block: metal('metal_interaction1', 'metal_interaction2', 'metal_button_press1', 'metal_button_press2'),
      hit: [...hit(...range(1, 15)), ...fleshy('punch_1a', 'punch_1b')],
      heavy: [...hit(...range(16, 30)), ...fleshy('punch_alt_2a', 'punch_alt_2b', 'hammer_1a', 'hammer_1b')],
      big: [...hit(...range(31, 37)), ...fleshy('hammer_arm_2a', 'hammer_arm_2b', 'piercing_1a', 'piercing_1b')],
      super: fleshy('sword_arm_2a', 'sword_arm_2b', 'guns_arm_2a', 'guns_arm_2b'),
    }[kind];
  }
  switch (kind) {
    case 'swing': return [];
    case 'block': return fleshy('hammer_1a', 'hammer_1b');      // a wooden knock, not a ring
    case 'hit': return THUDS_LIGHT;
    case 'heavy': return [...THUDS_HEAVY, ...THUDS_LIGHT.slice(-2)];
    case 'big': return THUDS_BIG;
    case 'super': return [...THUDS_BIG, ...THUDS_HEAVY.slice(-4)];
  }
}

export interface Voice {
  /** Pitch the samples are played at: lower is heavier. */
  rate: [number, number];
  /** Extra low thump under the blow, per kind of blow. */
  thump: Partial<Record<SfxKind, number>>;
  /** What is made on top of the sample, and how loud: a wooden knock, a soft fur pat, nothing. */
  layer?: { kind: 'knock' | 'pat'; level: number };
  /** The whoosh of a swing: [length in s, start pitch, end pitch, loudness]. */
  whoosh: [number, number, number, number];
}

export const VOICES: Record<string, Voice> = {
  goldilocks: { rate: [0.96, 1.06], thump: { heavy: 0.28, big: 0.4 }, whoosh: [0.12, 900, 500, 0.5] },
  snowwhite: { rate: [0.9, 1.0], thump: { hit: 0.1, heavy: 0.34, big: 0.46 }, whoosh: [0.14, 700, 380, 0.55] },
  pan: { rate: [1.02, 1.14], thump: { heavy: 0.2, big: 0.34 }, whoosh: [0.09, 1600, 800, 0.45] },
  redhood: { rate: [0.94, 1.04], thump: { heavy: 0.3, big: 0.42 }, whoosh: [0.11, 1100, 560, 0.5] },
  star: { rate: [0.96, 1.06], thump: { heavy: 0.24, big: 0.36 }, whoosh: [0.13, 800, 420, 0.4] },
  wolf: { rate: [0.74, 0.86], thump: { hit: 0.16, heavy: 0.5, big: 0.62, super: 0.6 }, layer: { kind: 'pat', level: 0.3 }, whoosh: [0.16, 520, 260, 0.6] },
  pinocchio: { rate: [1.0, 1.12], thump: { heavy: 0.2, big: 0.32 }, layer: { kind: 'knock', level: 0.35 }, whoosh: [0.09, 1500, 900, 0.4] },
  santa: { rate: [0.78, 0.88], thump: { hit: 0.2, heavy: 0.46, big: 0.58, super: 0.56 }, whoosh: [0.15, 560, 280, 0.55] },
  jack: { rate: [0.8, 0.9], thump: { hit: 0.18, heavy: 0.44, big: 0.56, super: 0.54 }, whoosh: [0.14, 620, 320, 0.5] },
  duckling: { rate: [1.04, 1.16], thump: { heavy: 0.16, big: 0.3 }, layer: { kind: 'pat', level: 0.25 }, whoosh: [0.1, 1300, 700, 0.35] },
};
export const voiceOf = (char?: string): Voice => VOICES[char ?? ''] ?? VOICES.goldilocks;
