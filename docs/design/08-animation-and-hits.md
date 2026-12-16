# Animation and hit reactions (3D)

## Boxes
Every frame has three kinds:
- **Hitbox:** attacks, live only on active frames.
- **Hurtbox:** where a fighter can be hit. It moves with the pose: reaching limbs extend it (whiff punish), low hops shrink it.
- **Pushbox:** stops fighters overlapping and drives corner pressure.

Both hitboxes connecting on one frame is a **trade**.

**Our rule:** boxes are integer 2D rectangles in the sim, stored per move per frame. We do not read them
live from Three.js bones, because floating-point bone maths would break rollback. A build tool may
*bake* boxes from bone positions, which are then checked by hand.

## Attacks carry data, victims share reactions
An attack defines damage, hitstun, blockstun, hitstop, pushback, launch velocity and height
(high / mid / low / overhead). The defender picks a standard state from that, so any move works on any fighter.

Shared reaction set every fighter needs:
- Idle, walk, crouch, run, short hop, jump, backdash
- Block: standing, crouching, air
- Light hit, heavy hit (high and low)
- Air juggle, knockdown (soft, hard), wall bounce, ground bounce, get up
- Grabbed, lifted, slammed
- KO, win pose

A fighter's state machine allows one state at a time, with frame-based transitions.

## Matching animation to frames
- Hitstun length comes from data. The clip is stretched, or holds its peak recoil, to end exactly when control returns.
- Stepped keys and hard pose snaps on startup and active frames. No floaty easing.
- Cancel windows are frame ranges in move data. Inputs buffer 3-5 frames, including during hitstop.
- Launches and juggles use fixed velocity and gravity, never a physics engine.

## View-only polish (never affects gameplay)
- Additive flinch bend toward the hit direction
- Spark at the contact point
- Smear meshes, temporary fist or foot scaling, camera shake and zoom
- Spring bones for hair, hoods, chains, skirts
- IK so grabbing hands touch the victim
- Ragdoll only after KO

## Rigs and throws
- One shared humanoid skeleton and reaction library for Red, Snow White, Goldilocks, Pan, Jack, Pinocchio and Sleeping Beauty, retargeted by size.
- Wolf and Duckling have different legs, wings and tails, so they need their own reaction clips. Budget for it.
- Throws: the victim's pelvis follows a socket on the attacker. Victims use generic grabbed and slammed clips.

## Sources to study
Meshy animation presets (includes hit reactions), "How 2D Fighter Games are Animated" (Video Game
Animation Study), Andrea "Jens" Demetrio on fighting game collision (Medium), Gnomon Workshop.
These came from an AI summary you pasted; check claims before relying on them.
