# Once Upon a Brawl (working title)

A web fighting game where fairy tale characters fight. Hackathon entry aiming for AAA-feeling presentation.

## Pillars
1. **Combos are the heart.** Finding them, getting consistent, learning how to set them up.
2. **Easy to start, deep to master.** One special button; motions add moves, not a wall.
3. **Looks like an anime fighter.** Cel-shaded 3D, cinematic supers.
4. **Loads fast.** It is a web game.

## Decisions (2026-12-13)
| Topic | Decision |
|---|---|
| Time | Jam closes 18 December ([details](09-jam.md)). Still aiming for all 9 |
| Renderer | Three.js, 3D models on a 2D fighting plane, 3D backgrounds |
| Art | Anime cel shading (Guilty Gear style). Models generated with Meshy later |
| System | Alpha 3 style custom combo, air blocking, juggles, plus KOF short hops, run, MAX mode |
| Controls | Special button + direction or taps (no quarter circles) |
| Opponents | Local versus + CPU. Logic deterministic so rollback online can be added |

## Docs
- [Controls](01-controls.md)
- [Combat system](02-combat.md)
- [Roster](03-roster.md)
- [Tech](04-tech.md)
- [Presentation](05-presentation.md)
- [Research notes](06-research.md)
- [Reference frames](07-references.md)
- [Animation and hit reactions](08-animation-and-hits.md)
- [Jam](09-jam.md)
- [Helpers](10-helpers-and-assists.md)
- [Animation pipeline](11-animation-pipeline.md)
- [Voice guide](12-voice-guide.md)
- [Fight choreography, animation skills & no-GPU pipeline](13-fight-choreography-and-animation-guide.md)
- [Progress log](../progress.md)

## Open questions
- Stages and story/arcade mode
- Do we want a combo breaker or a roll?
