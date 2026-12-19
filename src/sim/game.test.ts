import { summon } from './assists';
import { describe, expect, it } from 'vitest';
import { createGame, Game, MAX_HP, save, step } from './game';
import { CHAINS, ROSTER } from './moves';
import { CHARGE, DOWN, H, HOLD, L, LEFT, RIGHT, S, pressesFor, specialFor, UP } from './input';

const run = (g: Game, frames: number, a = 0, b = 0) => {
  for (let i = 0; i < frames; i++) step(g, [a, b]);
  return g;
};

/** Stand the fighters next to each other. */
const close = () => {
  const g = createGame(false);
  g.f[0].x = -300;
  g.f[1].x = 300;
  return g;
};

describe('commands', () => {
  it('reads taps before a plain direction', () => {
    expect(specialFor([5, 6, 5, 6])).toBe('236S');
    expect(specialFor([5, 4, 5, 6])).toBe('63214S');
    expect(specialFor([5, 2, 5, 2])).toBe('22H');
    expect(specialFor([5, 4, 5, 4])).toBe('22S');
    expect(specialFor([5, 5, 6])).toBe('6S');
    expect(specialFor([5, 4])).toBe('4S');
    expect(specialFor([5, 2])).toBe('2S');
    expect(specialFor([5, 5])).toBe('5S');
  });

  it('each fighter has commands of their own', () => {
    expect(specialFor([5, 6, 5, 4], 'snowwhite')).toBe('63214S');
    expect(specialFor([5, 4], 'snowwhite')).toBe('5S');
    expect(specialFor([5, 5], 'snowwhite')).toBe('');             // waits to see whether L is held
    expect(specialFor([5, 2, 5, 4], 'pan')).toBe('63214S');
    expect(specialFor([5, 4, 5, 6], 'redhood')).toBe('63214S');
    expect(specialFor([5, 6], 'redhood', true)).toBe('236S');
    expect(specialFor([5, 6, 5, 6], 'redhood')).toBe('6S');
    expect(specialFor([5, 2, 5, 2], 'star')).toBe('5S');
    expect(specialFor([5, 6, 5, 4], 'star')).toBe('63214S');
    expect(specialFor([5, 5], 'star')).toBe('');
  });

  it('Red stores a charge by holding back', () => {
    const g = createGame(false, 'redhood', 'goldilocks');
    for (let i = 0; i < CHARGE + 2; i++) step(g, [LEFT, 0]);
    step(g, [RIGHT | S, 0]);
    expect(g.f[0].move).toBe('236S');
    const h = createGame(false, 'redhood', 'goldilocks');
    for (let i = 0; i < 5; i++) step(h, [LEFT, 0]);
    step(h, [RIGHT | S, 0]);
    expect(h.f[0].move).toBe('63214S');                         // too short a hold: the suplex
  });

  it('Sleeping Beauty winds up the pillow and lets it go', () => {
    const g = createGame(false, 'star', 'goldilocks');
    g.f[0].x = -1300; g.f[1].x = 1300;
    for (let i = 0; i < HOLD + 2; i++) step(g, [S, 0]);
    expect(g.f[0].move).toBe('');
    step(g, [0, 0]);
    expect(g.f[0].move).toBe('236S');
    const h = createGame(false, 'star', 'goldilocks');
    step(h, [S, 0]); step(h, [0, 0]);
    expect(h.f[0].state).not.toBe('attack');                  // a tap is nothing
  });

  it('Snow White taps L to shove and holds it for the mirror', () => {
    const g = createGame(false, 'snowwhite', 'goldilocks');
    step(g, [S, 0]); step(g, [0, 0]);
    expect(g.f[0].move).toBe('5S');
  });

  it('Peter Pan swoops and dashes in the air', () => {
    const g = createGame(false, 'pan', 'goldilocks');
    for (let i = 0; i < 8; i++) step(g, [UP, 0]);
    step(g, [S, 0]);
    expect(g.f[0].move).toBe('jS');
  });
});

describe('fighting', () => {
  it('a jab hurts', () => {
    const g = close();
    step(g, [L, 0]);
    run(g, 20);
    expect(g.f[1].hp).toBeLessThan(MAX_HP);
  });

  it('holding back blocks it', () => {
    const g = close();
    run(g, 2, 0, RIGHT);
    step(g, [L, RIGHT]);
    run(g, 20, 0, RIGHT);
    expect(g.f[1].hp).toBe(MAX_HP);
  });

  it('standing block loses to a low', () => {
    const g = close();
    run(g, 2, DOWN, RIGHT);
    step(g, [DOWN | L, RIGHT]);
    run(g, 20, DOWN, RIGHT);
    expect(g.f[1].hp).toBeLessThan(MAX_HP);
  });

  it('jab, jab, heavy, special is one combo', () => {
    const g = close();
    let best = 0;
    const press = (input: number, frames: number) => {
      for (let i = 0; i < frames; i++) {
        step(g, [i === 0 ? input : input & (DOWN | LEFT | RIGHT), 0]);
        best = Math.max(best, g.f[1].combo);
      }
    };
    press(L, 14);
    press(L, 14);
    press(H, 22);
    press(S, 60);
    expect(best).toBeGreaterThanOrEqual(3);
  });

  it('is deterministic, including after a rollback', () => {
    const script = (i: number): [number, number] => [[RIGHT, L, 0, H, DOWN | S][i % 5], [LEFT, 0, H, L][(i >> 2) % 4]];
    const a = createGame(false), b = createGame(false);
    for (let i = 0; i < 300; i++) step(a, script(i));
    for (let i = 0; i < 150; i++) step(b, script(i));
    const snapshot = save(b);
    for (let i = 150; i < 170; i++) step(b, [0, 0]);      // wrong prediction
    const c = save(snapshot);
    for (let i = 150; i < 300; i++) step(c, script(i));
    expect(c).toEqual(a);
  });
});

describe('Snow White', () => {
  /** Snow White on the left, Goldilocks on the right, already in reach. */
  const duel = () => {
    const g = createGame(false, 'snowwhite', 'goldilocks');
    g.f[0].x = -300;
    g.f[1].x = 300;
    return g;
  };
  const seen: string[] = [];
  const play = (g: Game, frames: number, a = 0, b = 0) => {
    for (let i = 0; i < frames; i++) {
      step(g, [a, b]);
      seen.push(...g.events.map((e) => e.tag ?? e.type));
    }
  };

  it('Seven Crush grabs through a block', () => {
    const g = duel();
    play(g, 2, 0, RIGHT);                        // P2 holds back
    play(g, 1, RIGHT, RIGHT);
    play(g, 1, LEFT | S, RIGHT);
    expect(g.f[0].move).toBe('63214S');
    play(g, 40, 0, RIGHT);
    expect(g.f[1].hp).toBeLessThan(MAX_HP);
  });

  it('Gauntlet Charge walks through one hit', () => {
    const g = duel();
    g.f[1].x = 1100;
    play(g, 1, RIGHT | S, 0);
    expect(g.f[0].move).toBe('6S');
    seen.length = 0;
    play(g, 6);
    play(g, 1, 0, L);
    play(g, 60);
    expect(seen).toContain('armor');
    expect(g.f[1].hp).toBeLessThan(MAX_HP);      // and still lands
  });

  it('Mirror Guard turns a jab back on the attacker', () => {
    const g = duel();
    play(g, HOLD, S, 0);
    expect(g.f[0].move).toBe('4S');
    play(g, 1, 0, 0);
    seen.length = 0;
    g.f[0].x = -300;
    g.f[1].x = 300;
    play(g, 1, 0, L);
    play(g, 30);
    expect(seen).toContain('counter');
    expect(g.f[0].hp).toBe(MAX_HP);
    expect(g.f[1].hp).toBeLessThan(MAX_HP);
  });

  it('the apple bites whoever steps on it', () => {
    const g = duel();
    g.f[0].x = -1000;
    g.f[1].x = 1000;
    play(g, 1, DOWN, 0);
    play(g, 1, 0, 0);
    play(g, 1, DOWN | S, 0);
    expect(g.f[0].move).toBe('22S');
    play(g, 45);
    expect(g.apples).toHaveLength(1);
    play(g, 60, 0, LEFT);                        // she walks forward onto it
    expect(g.apples).toHaveLength(0);
    expect(g.f[1].hp).toBeLessThan(MAX_HP);
  });

  it('hitting a move that is still starting is a counter hit', () => {
    const g = duel();
    seen.length = 0;
    play(g, 1, 0, H);                            // Goldilocks' slow swing
    play(g, 1, L, 0);                            // the jab gets there first
    play(g, 20);
    expect(seen).toContain('COUNTER');
  });
});

describe('knockdown momentum', () => {
  it('a launched loser bounces once and keeps travelling', () => {
    const g = createGame(false, 'snowwhite', 'goldilocks');
    g.f[0].x = -300;
    g.f[1].x = 300;
    g.f[1].hp = 1;
    let bounces = 0, landedAt: number | undefined;
    for (let i = 0; i < 220; i++) {
      step(g, [i === 0 ? H : 0, 0]);
      bounces += g.events.filter((e) => e.type === 'bounce').length;
      if (g.f[1].state === 'ko') landedAt ??= g.f[1].x;
    }
    expect(bounces).toBe(1);
    expect(g.f[1].x).toBeGreaterThan(landedAt!);
  });
});

describe('helpers, dashes and dives', () => {
  const apart = (p1: 'goldilocks' | 'snowwhite' | 'pan', gap = 1000) => {
    const g = createGame(false, p1, 'goldilocks');
    g.f[0].x = -gap;
    g.f[1].x = gap;
    return g;
  };
  const taps = (g: Game, ...inputs: number[]) => inputs.forEach((i) => step(g, [i, 0]));

  it.each([
    ['goldilocks', 'mama', [LEFT, 0, LEFT | S]],
    ['goldilocks', 'baby', [DOWN, 0, DOWN | S]],
    ['snowwhite', 'miner', [DOWN, 0, DOWN | H]],
    ['pan', 'pixie', [DOWN, LEFT, LEFT | S]],
  ] as const)('%s calls %s and it lands', (who, kind, inputs) => {
    const g = apart(who);
    taps(g, ...inputs);
    let seen = false;
    for (let i = 0; i < 160; i++) {
      step(g, [0, 0]);
      seen ||= g.assists.some((a) => a.kind === kind);
    }
    expect(seen).toBe(true);
    expect(g.f[1].hp).toBeLessThan(MAX_HP);
    expect(g.assists).toHaveLength(0);
  });

  it('Goldilocks rides Papa Bear into them', () => {
    const g = apart('goldilocks', 2200);
    taps(g, LEFT, RIGHT | S);
    expect(g.f[0].move).toBe('63214S');
    run(g, 90);
    expect(g.f[0].x).toBeGreaterThan(0);
    expect(g.f[1].hp).toBeLessThan(MAX_HP);
  });

  it('the Hunter rides through and takes a third of a health bar', () => {
    const g = apart('goldilocks', 2600);
    g.assists.push(summon(0, 'hunter', g.f[0], g.f[1]));
    run(g, 420);
    expect(MAX_HP - g.f[1].hp).toBeGreaterThan(250);
    expect(g.assists.length).toBe(0);
  });

  it('a tapped dash covers more than a metre', () => {
    const g = apart('goldilocks', 3000);
    taps(g, RIGHT, 0, RIGHT);
    run(g, 20);
    expect(g.f[0].x).toBeGreaterThan(-3000 + 1500);
  });

  it('down + K in the air dives', () => {
    const g = apart('pan', 1500);
    run(g, 12, UP);
    run(g, 6);
    taps(g, DOWN | H);
    expect(g.f[0].move).toBe('jD');
    run(g, 12);
    expect(g.f[0].vx).toBeGreaterThan(0);
  });
});

describe('cinematic supers', () => {
  const rich = () => {
    const g = close();
    g.f[0].meter = 3000;
    return g;
  };

  it('a super that connects plays as a scene and pays at the end', () => {
    const g = rich();
    g.f[0].meter = 2000;
    step(g, [S | H, 0]);
    for (let i = 0; i < 200 && !g.cinema; i++) step(g, [0, 0]);
    const length = ROSTER.goldilocks.moves.super.cinema!;
    expect(g.cinema?.length).toBe(length);
    expect(g.f[1].hp).toBe(MAX_HP);
    run(g, length + 10);
    expect(g.cinema).toBeNull();
    expect(g.f[1].hp).toBeLessThan(MAX_HP - 200);
    expect(g.f[1].state === 'airHit' || g.f[1].state === 'down').toBe(true);
  });

  it('the gauge fills slower once a super has landed, and only then', () => {
    const far = rich();
    far.f[0].meter = 2000;
    step(far, [S | H, RIGHT]);                                   // they hold away: it is blocked
    run(far, 200, 0, RIGHT);
    expect(far.f[0].meter).toBeLessThan(2000);
    expect(far.f[0].told).toBe(false);
    const g = rich();
    g.f[0].meter = 2000;
    step(g, [S | H, 0]);
    run(g, ROSTER.goldilocks.moves.super.cinema! + 200);
    expect(g.f[0].told).toBe(true);
    expect(g.f[1].told).toBe(false);
    const earned = (told: boolean) => {
      const s = close();
      s.f[0].told = told;
      step(s, [L, 0]);
      run(s, 20);
      return s.f[0].meter;
    };
    expect(earned(true)).toBeGreaterThan(0);
    expect(earned(true)).toBeLessThan(earned(false) * 0.7);
  });

  it('the same L + K with all three bars is the second, longer super', () => {
    const g = rich();
    step(g, [S | H, 0]);
    expect(g.f[0].move).toBe('ultra');
    expect(g.f[0].meter).toBe(0);
    for (let i = 0; i < 200 && !g.cinema; i++) step(g, [0, 0]);
    expect(g.cinema?.length).toBe(ROSTER.goldilocks.moves.ultra.cinema);
    expect(g.cinema!.length).toBeGreaterThan(ROSTER.goldilocks.moves.super.cinema!);
  });

  it('a guarded super never opens its scene, and a guarded flurry ends with the guard', () => {
    const g = rich();
    run(g, 3, 0, RIGHT);
    step(g, [S | H, RIGHT]);
    for (let i = 0; i < 160; i++) { step(g, [0, RIGHT]); expect(g.cinema).toBeNull(); }
    for (const { char, id } of Object.entries(ROSTER).flatMap(([char, { moves }]) => Object.values(moves).filter((m) => m.rehit && !m.air && m.level !== 'low').map((m) => ({ char: char as keyof typeof ROSTER, id: m.id })))) {
      const s = createGame(false, char, 'snowwhite');
      s.f[0].x = -300; s.f[1].x = 300;
      run(s, 3, 0, RIGHT);
      Object.assign(s.f[0], { state: 'attack', move: id, frame: 0, moveHit: false, struck: 0 });
      let guarded = 0;
      for (let i = 0; i < 120; i++) {
        step(s, [0, RIGHT]);
        guarded += s.events.filter((e) => e.type === 'block').length;
        expect(s.events.some((e) => e.type === 'hit'), `${char} ${id}`).toBe(false);
      }
      expect(guarded, `${char} ${id}`).toBe(1);
    }
  });

  it('with less than three bars it is the ordinary super', () => {
    const g = close();
    g.f[0].meter = 2000;
    step(g, [DOWN, 0]);
    step(g, [DOWN | S | H, 0]);
    expect(g.f[0].move).toBe('super');
  });

  it('blocking it stops the scene', () => {
    const g = rich();
    step(g, [S | H, RIGHT]);
    run(g, 150, 0, RIGHT);
    expect(g.cinema).toBeNull();
  });
});

const BUTTON: Record<string, number> = { j: L, d: DOWN | L, k: H, J: L, K: H, L: S };
/** Press one link of a chain, then wait until the move it started has hit (or give up). */
const link = (g: Game, input: number) => {
  const was = g.f[0].route;
  step(g, [input, 0]);
  for (let i = 0; i < 40 && !(g.f[0].route !== was && g.f[0].moveHit); i++) step(g, [input & DOWN, 0]);
  step(g, [0, 0]);
};
/** Lands a fighter's own chain, link by link, and presses its finisher. */
const playChain = (g: Game, [chain, finish]: [string, string]) => {
  for (const c of chain) link(g, BUTTON[c]);
  const before = g.f[0].move;
  step(g, [BUTTON[finish], 0]);
  for (let i = 0; i < 30 && g.f[0].move === before && g.f[0].frame > 1; i++) step(g, [0, 0]);
};
const landed = (g: Game) => {
  let blows = 0;
  for (let i = 0; i < 120 && (g.f[0].state === 'attack' || g.hitstop > 0); i++) {
    step(g, [0, 0]);
    for (const e of g.events) if (e.type === 'hit' && e.who === 1) blows++;
  }
  return blows;
};
const chars = ['goldilocks', 'snowwhite', 'pan', 'redhood', 'star', 'wolf', 'pinocchio', 'santa', 'jack', 'duckling'] as const;

describe('combo finishers', () => {
  it('every fighter has a chain of their own', () => {
    const seen = new Set(chars.map((c) => CHAINS[c].combo.join('+')));
    expect(seen.size).toBe(chars.length);
    for (const c of chars) expect(CHAINS[c].combo[0]).not.toBe(CHAINS[c].LLLH[0]);
  });
  for (const who of chars) it(`${who}: ${CHAINS[who].combo.join(' then ')} on hit plays the whole combo`, () => {
    const g = createGame(false, who, 'goldilocks');
    g.f[0].x = -300; g.f[1].x = 300;
    playChain(g, CHAINS[who].combo);
    expect(g.f[0].move).toBe('combo');
    const move = ROSTER[who].moves.combo;
    let blows = 0, last = 0;
    for (let i = 0; i < 120 && (g.f[0].state === 'attack' || g.hitstop > 0); i++) {
      step(g, [0, 0]);
      for (const e of g.events) if (e.type === 'hit' && e.who === 1) { blows++; last = e.damage ?? 0; }
    }
    expect(blows).toBe((move.rehit?.length ?? 0) + 1);
    expect(g.f[1].state === 'airHit' || g.f[1].state === 'down').toBe(true);
    expect(last).toBeGreaterThan(30);
  });

  it('a string still links when the next press comes a moment after the last jab recovered', () => {
    const g = createGame(false, 'goldilocks', 'goldilocks');
    g.f[0].x = -300; g.f[1].x = 300;
    const late = (input: number) => {                   // press, then wait until the blow is over and a few frames more
      step(g, [input, 0]);
      for (let i = 0; i < 60 && g.f[0].state === 'attack'; i++) step(g, [0, 0]);
      run(g, 4);
    };
    late(L); late(L);
    step(g, [H, 0]);
    for (let i = 0; i < 20 && g.f[0].move === '5L'; i++) step(g, [0, 0]);
    expect(g.f[0].move).toBe('LLLH');
    const slow = createGame(false, 'goldilocks', 'goldilocks');     // far too late, and it is a plain heavy again
    slow.f[0].x = -300; slow.f[1].x = 300;
    for (const b of [L, L]) { step(slow, [b, 0]); for (let i = 0; i < 60 && slow.f[0].state === 'attack'; i++) step(slow, [0, 0]); run(slow, 30); }
    step(slow, [H, 0]);
    run(slow, 2);
    expect(slow.f[0].move).toBe('5H');
  });

  it('only the chain that hits, with no direction, makes it', () => {
    const g = createGame(false, 'goldilocks', 'goldilocks');
    g.f[0].x = -300; g.f[1].x = 300;
    link(g, L); link(g, H);
    step(g, [RIGHT | S, 0]);
    for (let i = 0; i < 30 && g.f[0].move === '5H'; i++) step(g, [RIGHT, 0]);
    expect(g.f[0].move).toBe('6S');
    const w = createGame(false, 'goldilocks', 'goldilocks');
    w.f[0].x = -3000; w.f[1].x = 3000;                    // whiffed: no combo
    step(w, [L, 0]); run(w, 6);
    step(w, [H, 0]); run(w, 14);
    step(w, [S, 0]);
    expect(w.f[0].move).not.toBe('combo');
  });
});

describe('named moves', () => {
  for (const who of chars) it(`${who}: ${CHAINS[who].LLLH.join(' then ')} on hit ends in the string`, () => {
    const g = createGame(false, who, 'goldilocks');
    g.f[0].x = -300; g.f[1].x = 300;
    playChain(g, CHAINS[who].LLLH);
    expect(g.f[0].move).toBe('LLLH');
    expect(landed(g)).toBe((ROSTER[who].moves.LLLH.rehit?.length ?? 0) + 1);
    expect(g.f[1].state === 'airHit' || g.f[1].state === 'down' || g.f[1].state === 'hit').toBe(true);
  });
  for (const who of chars) it(`${who}: their own motion and J is their own move and it hits`, () => {
    const g = createGame(false, who, 'goldilocks');
    g.f[0].x = -350; g.f[1].x = 350;
    for (const input of pressesFor(who, '22L', RIGHT, LEFT)!) step(g, [input, 0]);
    expect(g.f[0].move).toBe('22L');
    expect(landed(g)).toBeGreaterThan(0);
  });
  it('two jabs then K is still the plain heavy where that is no chain', () => {
    const g = createGame(false, 'redhood', 'goldilocks');
    g.f[0].x = -300; g.f[1].x = 300;
    link(g, L); link(g, L);
    step(g, [H, 0]);
    for (let i = 0; i < 12 && g.f[0].move === '5L'; i++) step(g, [0, 0]);
    expect(g.f[0].move).toBe('5H');
  });
});

describe('training', () => {
  it('never lets health run out, so nobody is knocked out', () => {
    const g = createGame(true, 'redhood', 'goldilocks');
    g.f[0].x = -300; g.f[1].x = 300;
    g.f[1].hp = 5;
    for (let n = 0; n < 6; n++) { run(g, 2, H); run(g, 40); g.f[1].hp = 5; }
    run(g, 2, H); run(g, 30);
    expect(g.f[1].hp).toBeGreaterThan(0);
    expect(g.f[1].state).not.toBe('ko');
    expect(g.over).toBe(0);
  });
});

describe('pairs pressed in quick succession', () => {
  it('L then K a few frames apart is the super, as if pressed together', () => {
    const g = close();
    g.f[0].meter = 2000;
    step(g, [S, 0]); run(g, 3); step(g, [H, 0]);
    run(g, 2);
    expect(g.f[0].move).toBe('super');
  });
  it('J then K a few frames apart is a throw', () => {
    const g = close();
    step(g, [L, 0]); run(g, 2); step(g, [H, 0]);
    run(g, 2);
    expect(g.f[0].move).toBe('throw');
  });
  it('K straight after the third jab of a chain is the string, not a throw', () => {
    const g = close();
    for (let n = 0; n < 2; n++) { step(g, [L, RIGHT]); run(g, 13, 0, RIGHT); }   // two jabs into their guard, in rhythm
    expect(g.f[0].lights).toBe(2);
    step(g, [L, RIGHT]); run(g, 3, 0, RIGHT); step(g, [H, RIGHT]);
    const seen: string[] = [];
    for (let i = 0; i < 30; i++) { step(g, [0, RIGHT]); seen.push(g.f[0].move); }
    expect(seen).not.toContain('throw');
  });
  it('presses far apart stay separate', () => {
    const g = close();
    step(g, [L, 0]); run(g, 12); step(g, [H, 0]);
    run(g, 2);
    expect(g.f[0].move).not.toBe('throw');
  });
});

describe('MAX mode', () => {
  it('ends when a clean hit lands on you, but not when you block', () => {
    const g = close();
    g.f[1].maxTimer = 300;
    let blocked = false;
    step(g, [L, RIGHT]);                                         // they hold away: a block keeps MAX going
    for (let i = 0; i < 20; i++) { step(g, [0, RIGHT]); blocked ||= g.f[1].state === 'block'; }
    expect(blocked).toBe(true);
    expect(g.f[1].maxTimer).toBeGreaterThan(0);
    const h = close();
    h.f[1].maxTimer = 300;
    step(h, [L, 0]);
    run(h, 20);
    expect(h.f[1].maxTimer).toBe(0);
  });
});

describe('short ultimates', () => {
  const WAY: Record<string, number[]> = { fb: [RIGHT, 0, LEFT], bf: [LEFT, 0, RIGHT], ff: [RIGHT, 0, RIGHT], bb: [LEFT, 0, LEFT], db: [DOWN, LEFT], df: [DOWN, RIGHT] };
  const own = { goldilocks: 'fb', pan: 'bf', redhood: 'ff', wolf: 'bb', pinocchio: 'db', jack: 'df', duckling: 'charge' } as const;
  /** The motion, then L + K on its last direction, from player one on the left facing right. */
  const press = (g: Game, way: number[]) => {
    for (const d of way.slice(0, -1)) { step(g, [d, 0]); step(g, [d, 0]); }
    const last = way[way.length - 1];
    step(g, [last | S | H, 0]);
  };
  it('only some fighters have one, each on a motion of their own', () => {
    const have = chars.filter((c) => ROSTER[c].moves.ex);
    expect(have.length).toBeGreaterThan(0);
    expect(have.length).toBeLessThan(chars.length);
    expect(new Set(have.map((c) => own[c as keyof typeof own])).size).toBe(have.length);
  });
  for (const who of ['goldilocks', 'pan', 'redhood', 'wolf', 'pinocchio', 'jack'] as const) {
    it(`${who}: the trigger lands and every blow follows, for one bar`, () => {
      const g = createGame(false, who, 'goldilocks');
      g.f[0].x = -300; g.f[1].x = 300; g.f[0].meter = 1000;
      press(g, WAY[own[who]]);
      for (let i = 0; i < 4 && g.f[0].move !== 'ex'; i++) step(g, [0, 0]);
      expect(g.f[0].move).toBe('ex');
      expect(g.f[0].meter).toBe(0);
      const blows = landed(g);
      expect(blows).toBe((ROSTER[who].moves.ex.rehit?.length ?? 0) + 1);
      expect(g.f[1].state === 'airHit' || g.f[1].state === 'down').toBe(true);
    });
    it(`${who}: a missed trigger plays nothing more and ends soon`, () => {
      const g = createGame(false, who, 'goldilocks');
      g.f[0].x = -3000; g.f[1].x = 3000; g.f[0].meter = 1000;
      press(g, WAY[own[who]]);
      for (let i = 0; i < 4 && g.f[0].move !== 'ex'; i++) step(g, [0, 0]);
      expect(g.f[0].move).toBe('ex');
      let frames = 0;
      for (; frames < 200 && (g.f[0].state === 'attack' || g.hitstop > 0); frames++) step(g, [0, 0]);
      const move = ROSTER[who].moves.ex;
      expect(frames).toBeLessThan(move.startup + move.active + move.recovery);
      expect(g.f[1].hp).toBe(MAX_HP);
    });
  }
  it('without the meter, or without the motion, it is the usual super or nothing', () => {
    const g = createGame(false, 'goldilocks', 'goldilocks');
    g.f[0].x = -300; g.f[1].x = 300;
    press(g, WAY.fb);
    run(g, 3);
    expect(g.f[0].move).not.toBe('ex');
    const s = createGame(false, 'snowwhite', 'goldilocks');
    s.f[0].x = -300; s.f[1].x = 300; s.f[0].meter = 2000;
    press(s, WAY.fb);
    for (let i = 0; i < 4 && s.f[0].move !== 'super'; i++) step(s, [0, 0]);
    expect(s.f[0].move).toBe('super');
  });
});

describe('strings are easier to land', () => {
  it('says which button carries a chain on, and which ends it', async () => {
    const { nextBlows } = await import('./moves');
    expect(nextBlows('goldilocks', 'j')).toEqual(['K', 'J']);                    // her combo goes J, K, L; her second string J, J, K
    expect(nextBlows('snowwhite', 'd')).toEqual(['J']);                          // her other string starts low: down + J, then J
    expect(nextBlows('goldilocks', 'jk')).toEqual(['L']);
    expect(nextBlows('snowwhite', 'j')).toEqual(['J']);                          // her march goes J, J, K
    expect(nextBlows('goldilocks', '')).toEqual([]);
  });

  it('keeps a link open for 12 idle frames after a blow recovers', () => {
    const g = close();
    g.f[0].x = -250; g.f[1].x = 250;
    step(g, [L, 0]);
    for (let i = 0; i < 60 && !(g.f[0].moveHit); i++) step(g, [0, 0]);
    expect(g.f[0].moveHit).toBe(true);
    while (g.f[0].state === 'attack') step(g, [0, 0]);
    run(g, 12);
    step(g, [H, 0]);
    expect(g.f[0].prev).toBe('5L');                                              // still counted as the previous link
  });
});
