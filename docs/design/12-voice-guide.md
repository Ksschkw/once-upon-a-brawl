# Voice & Audio Generation Guide (ElevenLabs)

This guide defines the voice direction, ElevenLabs generation setup, taunts, special move callouts, and combat grunts/SFX for every fighter and assist in **Once Upon a Brawl**, including characters not yet implemented in `src/sim/moves.ts`.

---

## 1. ElevenLabs Generation Workflow

### Per-Character Asset Checklist
Generate and export pre-rendered audio files ahead of time (per `09-jam.md`):
- **Intro / Round Start** (1–2 lines)
- **Taunts** (2–3 lines)
- **Special Move Callouts** (mapped to `src/sim/moves.ts` and `03-roster.md`)
- **Super & Ultra Callouts** (cinematic freeze-frame lines)
- **Combat Grunts & Vocalizations**:
  - Light effort (`5L`, `2L`, `jL`) — 3–4 short variations
  - Heavy effort (`5H`, `2H`, `jH`) — 3–4 forceful variations
  - Hurt / Hitstun — 3–4 variations
  - Guard / Block — 2 short variations
  - KO / Knockdown — 1–2 longer variations
- **Win Pose** (1–2 lines)

### ElevenLabs Model & Settings Tips
- **Voice Design / Selection**: Use **Eleven v3** (or **Multilingual v2** for strong accents like Russian and British) for expressive dialogue, and **ElevenLabs Sound Effects** for creature/animal vocals (Bears, Ugly Duckling, Sleeping Beauty snores).
- **Stability vs. Style**:
  - *Expressive / Fluid characters* (Wolf, Goldilocks, Peter Pan): Stability `0.35–0.50`, Style `0.40–0.65`.
  - *Calm / Controlled characters* (Snow White, Red Riding Hood): Stability `0.55–0.70`, Style `0.20–0.35`.
  - *Flat / Monotone characters* (Pinocchio, Jack): Stability `0.85–0.95`, Style `0.00–0.10`.
- **Prompting & Punctuation**:
  - Use `...` for drowsiness or pauses, `—` for sudden cutoffs, and `!` for sharp bursts.
  - Keep combat callouts **under 1.2 seconds** so they never bleed past move recovery.
  - Generate 3–4 takes per grunt/callout and pick the punchiest take.

---

## 2. Implemented Fighters (`src/sim/moves.ts`)

### Goldilocks (`goldilocks`)
- **Voice Direction**: Canadian happy girl. Bright, cheerful, bubbly, polite-but-scrappy. Upward inflections, friendly warmth even while hitting people with a giant spoon.
- **Taunts**:
  - `"Oh, sorry! Did that hurt, eh?"`
  - `"Not too hot now!"`
  - `"Come on, let's have a good scrap!"`
- **Specials / Super / Ultra**:
  - `5S` Spoon Poke: `"Boop!"` / `"Excuse me!"`
  - `6S` Porridge Lunge: `"Coming through!"`
  - `4S` Too Cold: `"Ooh, chilly!"` / `"Too cold!"`
  - `2S` Spoon Flip: `"Ups-a-daisy!"`
  - `236S` Just Right Swing: `"Right on the nose!"`
  - `63214S` Papa Ride: `"Papa! Mush!"` / `"Watch out, big guy coming!"`
  - `22S` Mama Bear: `"Mama, get 'em!"`
  - `22H` Baby Bear: `"Your turn, little guy!"`
  - `jD` Spoon Dive / `runH` Bowl Over: `"Incoming!"` / `"Soup's on!"`
  - `super` **Porridge Storm**: `"Hope you're hungry!"`
  - `ultra` **Just Right**: `"Gotta do it Just Right!"`
- **Grunts & Effort**:
  - Light: `"Hup!"`, `"Yah!"`, `"Bop!"`
  - Heavy: `"Hiii-yah!"`, `"Whoa-up!"`
  - Hurt: `"Ow! Hey!"`, `"Ooh!"`, `"Sorry—ow!"`
  - KO: `"Oh nooo, my porridge...!"`
- **Win**: `"Oh boy, I'm starving!"`
- **Comedy Lines & Puns (Event-Triggered)**:
  - *Round Start*: `"I brought a spoon to a fistfight?!"`
  - *Landing Just Right Swing*: `"Oof! Hope that wasn't too *bear*-able for ya!"`
  - *Calling Bear Assist*: `"Don't worry, my friends only bite... a little, eh!"`
  - *Blocking / Guard*: `"Whoa, easy!"` and `"You're stirring the pot now!"`
  - *Comeback / Low HP*: `"Okay, no more Ms. Nice Bowl!"`
  - *Match Win*: `"Hahah, guess I did it right this time!"`

---

### Snow White (`snowwhite`)
- **Voice Direction**: Unmistakably posh British RP accent (Andrea Williams, `dcWyhLms5IOM9o93xsQu`). Crisp, haughty, aristocratic poise with dry wit—and sharp regal venom on big hits.
- **Taunts**:
  - `"Mind your manners, darling. That footwork is dreadfully uncivilised."`
  - `"Do try to keep up."`
  - `"I have two iron gauntlets. You have... enthusiasm."`
- **Specials / Super / Ultra**:
  - `5S` Gauntlet Shove / `special`: `"Step back, love! Mind the iron."`
  - `6S` Gauntlet Charge: `"Out of my way."` / `"Coming through!"`
  - `4S` Mirror Guard / `riposte` Mirrored: `"Look closely."` -> (on counter) `"How unbecoming!"`
  - `2S` Sky Clap: `"Silence!"`
  - `236S` Iron Palm: `"Steel yourself."`
  - `63214S` Seven Crush (command grab): `"Hold still!"` / `"Sevenfold!"`
  - `22S` Drop the Apple: `"A little gift."`
  - `22H` Heigh Ho! (Dwarf/Miner assist): `"Heigh-ho, boys!"`
  - `jD` Heel Drop / `runH` Shoulder Dive: `"Down you go."`
  - `super` **Poisoned Apple**: `"One tiny bite, darling... and it's curtains!"`
  - `ultra` **Glass Coffin**: `"Right then. Rest in pieces!"`
- **Grunts & Effort**:
  - Light: `"Hah."`, `"Tch."`, `"Hmph."`
  - Heavy: `"Haaah!"`, `"Break!"`
  - Hurt: `"Ngh!"`, `"How dare—"`, `"Ugh!"`
  - KO: `"Bloody hell—!"`
- **Win**: `"Clean, efficient, and utterly composed. Cheerio, darling."`
- **Comedy Lines & Puns (Event-Triggered)**:
  - *Counter / Riposte*: `"Good grief, you fight like a damp crumpet. Off to tea with you!"`
  - *Round Start*: `"Fairest of them all, and heaviest of them too."`
  - *Landing Mirror Guard Riposte*: `"Reflect on *that* mistake."`
  - *Dropping Poisoned Apple*: `"An apple a day keeps *you* away."`
  - *Low HP*: `"I have survived worse."`
  - *Match Win*: `"Do let the dwarfs know I'll be late for tea."`

---

### Sleeping Beauty (`star`)
- **Voice Direction**: Barely talks. When she does, it is a drowsy, half-asleep normal American accent. Heavy eyelids, slow cadence, soft mumbles, yawns, and constant snores. Only snaps into brief grumpy alertness when taking heavy damage or on `Startled Wake`.
- **Taunts**:
  - *"[long yawn]... five more minutes..."*
  - `"Zzz... huh? Oh... still fighting... zzz..."`
  - `"...comfy..."`
- **Specials / Super / Ultra**:
  - `5S` Power Nap (counter): `"Zzz..."` -> (on counter) `"Hey! Don't wake me!"`
  - `6S` Stumble Headbutt: `"Mmm... bonk..."`
  - `4S` Lean Away: `"...nope..."`
  - `2S` Startled Wake: `"WHAT?! I'M AWAKE!"`
  - `236S` Pillow Toss: `"...catch..."`
  - `63214S` Nightmare Hug: `"Don't leave... zzz..."`
  - `jD` Pillow Plunge / `runH` Sleep Charge: `"Mmmph..."` / `"Zzz-zoom..."`
  - `super` **Sweet Dreams**: *"[yawn]... Sweet Dreams..."*
  - `ultra` **Hundred-Year Sleep**: `"Goodnight... for a hundred years..."`
- **Snores, Grunts & Effort**:
  - Idle/Block/Guard: Soft rhythmic snores (`"Hrrr... phew..."`, `"Zzz... mmm..."`)
  - Light: `"Mmf..."`, `"Huh..."`
  - Heavy: `"Hnghh..."`, `"Ugh..."`
  - Hurt: `"Ow... hey..."`, `"Mmmgh!"`, (heavy hit) `"Stop shaking me!"`
  - KO: `"...finally... bedtime..."`
- **Win**: `"Zzz... wait, did I win? Cool... zzz..."`
- **Comedy Lines & Puns (Event-Triggered)**:
  - *Round Start*: `"...can we reschedule this fight for... next century?"`
  - *Landing Pillow Toss*: `"Here... take a nap... you look tired..."`
  - *Landing Power Nap Counter*: `"Ugh... you ruined my sleep cycle..."`
  - *Startled Wake*: `"I wasn't sleeping! ...I was...nevermind..."`
  - *Recovering from Knockdown*: `"...five more minutes... okay, fine, round two..."`
  - *Match Win*: `"I literally beat you in my sleep... zzz..."`

---

### Peter Pan (`pan`)
- **Voice Direction**: Excited boy in his late teens or early twenties. Energetic, cocky, breathless, playful, always moving. Sounds like he's having the time of his life.
- **Taunts**:
  - `"Too slow! Catch me if you can!"`
  - `"Oh, come on, you're fighting like a grown-up!"`
  - `"Up here! No, over here!"`
- **Specials / Super / Ultra**:
  - `5S` Dagger Flick: `"Gotcha!"`
  - `6S` Dagger Swoop: `"Coming in hot!"`
  - `4S` Float Back: `"Missed me!"`
  - `2S` Crow Spiral: `"Going up!"`
  - `236S` Shadow Dash: `"Race you!"`
  - `63214S` Pixie Toss: `"Go get 'em, Tink!"` / `"Say hi!"`
  - `22S` Crow!: `"Cock-a-doodle-doo!"` (or sharp crowing yell)
  - `22H` Rooster Stomp: `"Heads up!"`
  - `jD` Swoop Kick / `runH` Cannonball: `"Cannonball!"` / `"Yee-haw!"`
  - `super` **Never Grow Up**: `"Forget the rules—Never Grow Up!"`
  - `ultra` **Second Star to the Right**: `"Straight on 'til morning!"`
- **Grunts & Effort**:
  - Light: `"Hah!"`, `"Zip!"`, `"Hup!"`
  - Heavy: `"Yeah!"`, `"Bam!"`, `"Whoo!"`
  - Hurt: `"Whoa!"`, `"Ack!"`, `"Hey, no fair!"`
  - KO: `"Wait—I wasn't ready—!"`
- **Win**: `"Haha! Now THAT was a game! Rematch?"`
- **Comedy Lines & Puns (Event-Triggered)**:
  - *Round Start*: `"No bedtime, no taxes, and no way you're catching me!"`
  - *Dodging with Float Back*: `"Whoa, almost grazed my shadow!"`
  - *Landing Pixie Toss*: `"Careful, Tinker Bell's got a worse temper than I do!"`
  - *Air Combo*: `"Gravity's just a suggestion, pal!"`
  - *Low HP*: `"I don't grow up and I don't stay down! That's my ninja way?"`
  - *Match Win*: `"You're Never-Never-NEVER beating me!"`

---

### Red Riding Hood (`redhood`)
- **Voice Direction**: Deep, husky, thick Russian female accent (Núria, `8OkSxYl0qQH1Kg3Qzxu2`, pitched down ~1.5 semitones in post for extra chesty weight). Grounded, tough, intimidating close-range brawler who hits like a falling tree.
- **Taunts**:
  - `"Da, you talk very loud. Come closer, we fix that."`
  - `"Big teeth, small talk. Come closer."`
  - `"I walked through the woods alone. You do not scare me."`
- **Specials / Super / Ultra**:
  - `5S` Elbow Crack / `special`: `"Da! Out of my way!"`
  - `6S` Granny Butt: `"Move."`
  - `4S` Cloak Step: `"Too slow."`
  - `2S` Rising Shock: `"Up!"`
  - `236S` Crimson Rush: `"Here I come!"`
  - `63214S` Wolf Suplex: `"Down with you!"` / `"Sit!"`
  - `22S` Thunder Clap: `"Quiet!"`
  - `22H` Hood Splitter: `"Split!"`
  - `jD` Dropkick / `runH` Shoulder Charge: `"Out of the way!"`
  - `super` **The Hunter**: `"Hunter! Tear them apart!"`
  - `ultra` **What Big Teeth**: `"Look closer, little rabbit... What big teeth I have!"`
- **Grunts & Effort**:
  - Light / Heavy: `"Da! Hmph! Break!"`
  - Hurt: `"Ghh! Tch—hit harder!"`
  - KO: `"Nyet... not finished..."`
- **Win**: `"Poka, little wolf. Next time, stay on the path."`
- **Comedy Lines & Puns (Event-Triggered)**:
  - *Counter / Punish*: `"Bozhe moi... In my village, babushka hits harder than you!"`
  - *Round Start*: `"In my village, we wrestle bears before breakfast. You are warmup."`
  - *Landing Wolf Suplex*: `"You are not my grandmother, and you are not staying upright."`
  - *Landing Basket / Heavy*: `"Special delivery! Sign here with your face."`
  - *Blocking*: `"My cloak is red with the blood of my enemies."`
  - *Summoning The Hunter*: `"Hunter, time to pay back my favour."`
  - *Match Win*: `"Even Grandmother hits harder than you."`

---

## 3. Planned Fighters & Assists (Not Yet in `src/sim/moves.ts`)

### Pinocchio
- **Voice Direction**: Robotic voice and **very flat, completely emotionless** delivery in **ALL** that he says. Zero pitch variation, synthetic cadence, and a **robotic echo** (post-process ElevenLabs output with a short metallic delay / ring-mod or vocoder tail).
- **Taunts**:
  - `"Statement. You are losing."`
  - `"Query. Is that your maximum output?"`
  - `"Observation. My nose is not growing."`
- **Specials** (from `03-roster.md`):
  - Rocket Fist: `"Launching. Rocket fist."`
  - Kick on a String: `"Extending. Lower limb."`
  - Springboard Uppercut: `"Vertical. Strike."`
  - **Nose Lance**: `"Deception. Engaged."` / `"Nose. Lance."`
  - Puppet Reel: `"Retrieving. Target."`
  - Recall Limbs (`22S`): `"Recalling. Components."`
- **Grunts & Effort** (flat, synthesized, echoed):
  - Light: `"Hit."`, `"Tap."`
  - Heavy: `"Impact."`, `"Force."`
  - Hurt: `"Damage. Registered."`, `"Error."`
  - KO: `"System. Shutting. Down."`
- **Win**: `"Analysis complete. I am a real fighter."`
- **Comedy Lines & Puns (Event-Triggered)**:
  - *Round Start*: `"Greetings. I am 100 percent real boy."`
  - *Landing Nose Lance*: `"Statement. I never lie."`
  - *Recalling Limbs*: `"Detaching arm was tactical."`
  - *Taking Heavy Hit*: `"Alert. Woodpecker protocol initiated."`
  - *Blocking*: `"Hardwood density: maximum. Your knuckles: suboptimal."`
  - *Match Win*: `"No strings attached to my victory."`

---

### Jack
- **Voice Direction**: Caveman talk—short, blunt, broken sentences. **Mostly emotionless and oblivious**, delivered in a plain, matter-of-fact tone, though he can show sudden flashes of simple emotion (mild surprise, confusion, or a raw grunt of effort).
- **Taunts**:
  - `"Jack hit hard. You fall down."`
  - `"Why you move so much? Stand still."`
  - `"Jack have big bean. Look."`
- **Specials** (from `03-roster.md`):
  - Axe-hand Barge: `"Jack push."`
  - Toss Bean: `"Catch bean."`
  - Stalk Burst: `"Plant go boom."`
  - Plant Bean: `"Bean go in ground."`
  - Giant's Stomp (from the sky): `"Big foot coming."`
  - Giant's Fist (`22S`): `"Big hand! ...Oh, loud."`
- **Grunts & Effort**:
  - Light: `"Huh."`, `"Bap."`
  - Heavy: `"Ghh!"`, `"SMASH!"` (rare flash of emotion)
  - Hurt: `"Ow."`, `"Hey."`, `"Whoa!"`
  - KO: `"Jack... sleepy now..."`
- **Win**: `"Jack win. Now Jack climb back up."`
- **Comedy Lines & Puns (Event-Triggered)**:
  - *Round Start*: `"Jack trade cow for magic beans. Cow no help in fight. Beans good."`
  - *Planting Bean*: `"Jack put bean in dirt and wait. ...Still waiting."`
  - *Landing Giant's Stomp*: `"Big guy upstairs say hello. With shoe."`
  - *Taking Heavy Hit*: `"Ow. That hurt more than falling off tall plant."`
  - *Landing Heavy*: `"Jack not smart, but Jack hit very, very hard."`
  - *Match Win*: `"Fee-fi-fo-done. Jack count gold goose eggs now."`

---

### Big Bad Wolf
- **Voice Direction**: **Nice, elderly, deep, kind-sounding wise voice**—warm, grandfatherly, and **fluid** (never flat, with a rich storytelling cadence). Yet there is a subtle, **almost evil-sounding** edge underneath his **kind, curious tone** (like a polite predator genuinely fascinated by his prey). *Note: wears glasses and holds a book in intro, taunt, and win pose.*
- **Taunts**:
  - *"[gentle chuckle] Now, now... what chapter were we on?"*
  - `"Oh my, aren't you a curious little thing?"`
  - `"Let me put on my reading glasses..."`
- **Specials** (from `03-roster.md`):
  - Pounce: `"Excuse me, dear!"`
  - Huff (pushback): `"Oh, do step back..."`
  - Jaw Snap: `"Just a nibble!"`
  - Puff (wind blast): `"And a gentle breeze..."`
  - Big Bite (grab): `"Come closer, let me see you..."`
  - Blow the House Down (`22S`): `"My, my... what a fragile little house!"`
- **Grunts & Effort**:
  - Light: `"Mmm."`, `"Hup."`, `"Easy now."`
  - Heavy: `"Haaah!"`, `"My word!"`
  - Hurt: `"Oh, my!"`, `"Goodness!"`, `"Hmph!"`
  - KO: `"Oh dear... my glasses..."`
- **Win**: `"A lovely story, truly. Same time tomorrow?"`
- **Comedy Lines & Puns (Event-Triggered)**:
  - *Round Start*: `"This won't take long—just a chapter or two."`
  - *Landing Huff / Puff*: `"Oh, leave the huffing and puffing to the professionals."`
  - *Landing Big Bite*: `"My, what tough armor you have! All the better to chew through."`
  - *Taunt / Adjusting Glasses*: [histerical laughter towards the end]`"You're as week as a house made of straw"`
  - *Low HP*: [histerical laughter towards the end] `"Goodness, you've ruffled my fur!!"`
  - *Match Win*: `"A howling success, wouldn't you say? [chuckle]"`

---

### Ugly Duckling
- **Voice Direction**: **Deep, horror-like goose squawks**. Non-verbal, guttural, unsettling, low-pitched honks, raspy screeches, and distorted waterfowl hisses. Generate via ElevenLabs Sound Effects and layer/pitch-shift down for an eerie, monstrous weight.
- **Taunts**:
  - Deep, reverberating low-pitched goose honk followed by a wet, rattling hiss.
  - Slow, menacing triple-squawk that drops in pitch.
- **Specials** (from `03-roster.md`):
  - Talon Dive: Sharp, booming downward screech-honk.
  - Wing Guard: Muffled, resonant wing-thump + low warning hiss.
  - Wing Uppercut: Ascending, distorted horror-squawk.
  - Feather Storm: Rapid, overlapping chittering honks.
  - Chain Drag: Heavy, rasping guttural growl-honk.
  - Second Wing Beat (air S): Crisp double wing-snap + sharp bark-honk.
- **Grunts & Effort**:
  - Light: Short, low-pitched `"Hnk!"`
  - Heavy: Deep, echoing `"HROOOONK!"`
  - Hurt: Distorted, startled squawk-gasp.
  - KO: Long, fading, cavernously deep honk trailing into silence.
- **Win**: `"Slow, chilling, triumphant low-octave goose honk."`
- **Comedy Lines & Puns (Event-Triggered)** *(non-verbal horror-comedy audio cues)*:
  - *Round Start*: Slow, menacing honk that cuts off into an awkward tiny squeak, then resumes a deep horror-honk.
  - *Landing Feather Storm*: Chaotic burst of overlapping furious goose honks (sounds like an angry flock).
  - *Blocking*: Defiant, muffled `"Hnk."` like an annoyed park goose refusing to move.
  - *Landing Heavy*: Deep, echoing cathedral-reverb `"HROOOONK!"` followed by a single falling feather sound.
  - *Match Win*: Deep horror-honk that briefly tries to sound like a swan song, fails, and ends in an unapologetic bass-boosted honk.

---

### The Bears (Goldilocks' Assists — `src/sim/assists.ts` & `Papa Ride`)
Pure bear vocalizations (no human speech). Generate via ElevenLabs Sound Effects so each bear reads clearly by size and temperament:

1. **Papa Bear** (`63214S` Papa Ride):
   - Deep, chesty grizzly roars, heavy stomping huffs, and a low rumbling growl on impact.
2. **Mama Bear** (`22S` Mama Bear assist):
   - Fierce, protective mid-deep bear snarls and sharp charging huffs as she rushes across the stage.
3. **Baby Bear** (`22H` Baby Bear assist):
   - High-pitched, scrappy cub yips, squeaky snarls, and a tiny angry growl as he rolls along the floor.
