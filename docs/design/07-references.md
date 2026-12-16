# Reference frames

Files live in `references/gameplay/` (never committed or shipped). Named `<youtubeId>_..._<time>.png`.
For study only: copy the ideas (timing, layout, readability), never the art.

| Frames | Shows | Take from it |
|---|---|---|
| `SDCzh4nwrbQ_08`, `_09` | Third Strike, Ryu vs Makoto | Strong poses, simple readable HUD |
| `SDCzh4nwrbQ_19`, `_anim5_06` | Guilty Gear heavy attack | Smoke and smear shapes that sell weight |
| `SDCzh4nwrbQ_20` | Tekken cinematic | Lighting for intros |
| `xnymxhfyCmE_06` | Training grid, afterimages | Training mode and dash trails |
| `_07`, `_10`, `_11` | Street Fighter V | HUD, meter placement, 3D stage depth |
| `_15` | Dragon Ball FighterZ | Hit effect shapes, combo counter |
| `_16` | Alpha-series match (Rolento vs Sakura) | Juggle and hit counter |
| `_17`, `_18`, `anim_05` | Guilty Gear Xrd | Cel shading, super close-up |
| `anim5_03` | Akuma super | Extreme foreshortening of a limb |
| `anim5_04` | Killer Instinct air combo | Juggle spacing frame by frame |
| `anim5_05` | SFV Kage vs Laura | Kick frames with motion blur |
| `anim_01`, `anim_04` | Street Fighter IV | Big body scale (useful for Wolf) |

## Added 2026-12-13 (from 480p clips)
| Frames | Shows | Take from it |
|---|---|---|
| `46mw-b8VDc0_*` | Eddventure examples | Air grab, long-reach zoning, super impact, counter, round intro |
| `IonwdeqFuJ8_*`, `kb9Tckz_tZs_*` | KOF XV | MAX mode juggles, cancel callouts, hit counter, KO card |
| `HUBGgiEY6cs_*` | Alpha 3 V-ism | Custom combo shadow trail, juggling a launched body |
| `7vf7tECBofI_*`, `R98a4XygvrI_*` | Guilty Gear Strive | "Duel / Let's Rock", counter callout, super close-ups, PERFECT card |
| `zcSxdTALmb4_*` | Street Fighter 6 | Throw poses, hard knockdown label |

## Sequences (`gameplay/sequences/`, one image every 4 game frames)
| Folder | What happens | For our game |
|---|---|---|
| `kof_maxmode_opener` | Run, hop, jump-in hit, ground follow-up, MAX activation | The short hop is low and quick; activation tints the fighter |
| `command_grab` | Grab, lift, flip, slam, victim gets up | Victim follows the attacker's hands; get-up gives the attacker time to reposition |
| `strive_counter_hit` | Counter callout, spark, long freeze, release | Hold the pose for many frames; big arc trail keeps it alive |
| `alpha3_custom_combo` | Launch, then repeated hits on the airborne body | Shadow copy shows the mode is on; victim floats at a steady height |

The source clips were kept in a temporary folder and may be cleaned up.
