# Presentation

Targets: Guilty Gear (cel look, supers) and Street Fighter V (HUD clarity, hit feedback).

- Toon ramp shading + outline (inverted hull), rim light per stage.
- Camera: side view that zooms with distance; cuts to a cinematic angle only on supers and KO.
- Super: screen freeze, portrait flash, background darkens.
- Counter hit: bigger hitstop, callout, slight zoom.
- HUD: two health bars with trailing damage, timer, 3-bar meter, combo counter with damage.
- Round intro lines, win poses, storybook page-turn transitions between screens.
- Character select shows all 9, with unfinished fighters locked.
- Stages in 3D: e.g. Grandma's cottage, Beanstalk top, Mirror hall (not decided).

Every effect must stay readable: the two fighters are always the clearest thing on screen.

## UI direction (14 December 2026)
Flat parchment, sharp slanted shapes, huge lettering for callouts, in the manner of the Guilty Gear HUD.
The current storybook styling (gradients, gold borders, round portraits) was judged ugly; UI work is paused.

## Art and lettering
- Look: storybook defaced with spray paint.
- No 2D picture drawn from canvas shapes. Cut-outs come from `tools/art/` or from free, public-domain sources.
- The book cover takes no generated art (author, 14 December 2026).
- Lettering goes through roles in `src/view/fonts.ts`; font licences are in `public/fonts/`.

