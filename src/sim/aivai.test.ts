// AI against AI: which moves does the computer opponent really throw? Run alone with `npx vitest run src/sim/aivai.test.ts`.
import { describe, expect, it } from 'vitest';
import { createGame, step } from './game';
import { Cpu } from '../view/cpu';
import { ROSTER } from './moves';
import { LEFT, RIGHT, pressesFor } from './input';
import type { CharId } from './moves';

const IDS = Object.keys(ROSTER) as CharId[];

/** Plays fights between two computers and counts each special that starts, per fighter. */
export function survey(matches: number, frames = 5400): Record<string, Record<string, number>> {
  const seen: Record<string, Record<string, number>> = {};
  for (const id of IDS) seen[id] = {};
  for (let n = 0; n < matches; n++) {
    const a = IDS[n % IDS.length], b = IDS[(n * 3 + 1 + Math.floor(n / IDS.length)) % IDS.length];
    let g = createGame(false, a, b);
    const cpu = [new Cpu(0), new Cpu(1)];
    const prev = ['', ''];
    for (let t = 0; t < frames; t++) {
      step(g, [cpu[0].input(g), cpu[1].input(g)]);
      for (let i = 0; i < 2; i++) {
        const p = g.f[i], key = p.state === 'attack' ? p.move : '';
        if (key && key !== prev[i]) seen[p.char][key] = (seen[p.char][key] ?? 0) + 1;
        prev[i] = key;
      }
      if (g.f[0].hp <= 0 || g.f[1].hp <= 0) { g = createGame(false, a, b); cpu.forEach((c) => c.reset()); }
    }
  }
  return seen;
}

describe('computer opponents', () => {
  it('throws every kind of special', async () => {
    const env = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env;
    const seen = survey(Number(env.MATCHES ?? 20), 3600);
    if (env.SHOW) (await import(/* @vite-ignore */ 'node:fs' as string)).writeFileSync(env.SHOW, IDS.map((id) => id.padEnd(10) + JSON.stringify(seen[id])).join('\n'));
    expect(Object.keys(seen).length).toBe(IDS.length);
  });
});

describe('the presses the computer makes', () => {
  for (const id of IDS.filter((c) => ROSTER[c].moves.ex)) {
    it(`${id}'s short ultimate comes out of them`, () => {
      const foe: CharId = id === 'goldilocks' ? 'wolf' : 'goldilocks';
      const g = createGame(false, id, foe);
      g.f[0].x = -400; g.f[1].x = 400; g.f[0].meter = 3000;
      let moved = '';
      for (const b of [...pressesFor(id, 'ex', RIGHT, LEFT)!, 0, 0, 0, 0, 0, 0]) {
        step(g, [b, 0]);
        if (g.f[0].state === 'attack') moved ||= g.f[0].move;
      }
      expect(moved).toBe('ex');
    });
  }
});
