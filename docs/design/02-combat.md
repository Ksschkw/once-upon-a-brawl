# Combat system

All numbers are starting values to tune in training mode.

## Combo routes
`L > L > H` chain → cancel into special → cancel into super.
- Crouch H launches. Launched opponents can be **juggled**.
- Jump-in H → ground chain is the basic "bread and butter".

## MAX mode (Alpha 3 custom combo + KOF MAX)
- Press M with at least 2 bars. About 5 seconds (300 frames) of timer.
- Any normal or special cancels into any other on hit or block.
- Supers can end it, spending the remaining timer.
- Extra damage scaling while active, so it is for creativity, not one-touch kills.

## Meter
- 3 bars. Gain on hitting, being hit, blocking.
- H+S: EX special (1 bar). 236236+S or M+S: super (2 bars).

## Stopping infinites
- Damage scaling: -10% per hit after the 2nd, floor 20%.
- Juggle points: each air hit spends from a budget of 10.
- Hitstun shrinks as a combo gets longer.
- A given move can launch or wall-bounce only once per combo.

## Frame data template (60 FPS)
| Move type | Startup | Active | Recovery | On block |
|---|---|---|---|---|
| L | 4-6 | 2-3 | 8-10 | +1 to +2 |
| H | 10-14 | 4 | 18-22 | -4 to -6 |
| Special | 12-18 | varies | 20-30 | punishable unless spaced |
| Anti-air | 4-6, upper body invulnerable | 6 | 28+ | very punishable |
| Super | 1 freeze + 5 | varies | 35+ | very punishable |

Every move has startup, active and recovery, a distinct **whiff** and **block** look and sound,
and every hit needs a victim reaction plus a return to idle. Budget animation time for those.

## Feel
Hitstop 8 frames (light) to 14 (heavy). Smears and held key poses over smooth in-betweens.
