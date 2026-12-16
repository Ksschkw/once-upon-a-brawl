"""Generate the game's 2D art with agy's image tool.
python tools/art/generate.py [name ...]     -> assets/art/raw/<name>.png (skips ones already there)
Then tools/art/key.py removes the backgrounds and writes public/art/.
"""
import shutil, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "assets" / "art" / "raw"

STYLE = ("Hand painted 2D game art in a gritty street-graffiti comic style: thick rough black ink outlines, flat cel shading, "
         "spray paint texture, grain and paint drips. Dark vigilante fairy tale. No text, no letters, no watermark, no signature, no frame or border.")
MAGENTA = "Background: perfectly flat solid pure magenta #ff00ff, no shadow, no gradient, nothing else behind it. Use no pink or purple in the subject."
GREEN = "Background: perfectly flat solid pure green screen #00ff00, no shadow, no gradient, nothing else behind it. Use no green in the subject."
BLACK = "Pure white paint only, on a perfectly flat solid black #000000 background. No colour and no grey wash."
WIDE = "Wide 16:9 landscape composition that fills the whole picture edge to edge."
STRIP = "Wide horizontal side view for a 2D fighting game layer. Everything stands on one level ground line at the very bottom of the picture."
FLOOR = "A flat ground texture seen exactly from directly above, filling the whole square edge to edge, evenly lit, seamless tiling, no objects standing up, no perspective."

# ---- cut-outs thrown around in the super scenes
CUTS = {
    "bowl": f"One steaming bowl of porridge, orange-brown wooden bowl, curls of white steam, front view slightly from above. {MAGENTA}",
    "spoon": f"One large wooden porridge spoon, standing perfectly vertical, round bowl at the top, handle pointing straight down. {MAGENTA}",
    "apple": f"One glossy blood-red poisoned apple with a stalk and one leaf, sickly green poison dripping from it. {MAGENTA}",
    "coffin": f"Snow White's glass coffin seen exactly from the front, standing upright, six sided coffin shape, ornate dented gold frame, the glass panes painted solid pale icy blue with two white glints. Empty. {GREEN}",
    "star": f"One chunky five pointed golden yellow star, spray painted. {MAGENTA}",
    "zzz": f"Three snoring letters 'Z Z Z' as fat lavender graffiti bubble letters rising diagonally from small to large (these three Z letters are the only letters allowed). {GREEN}",
    "thorn": f"One tall vertical twisting bramble vine with long sharp thorns and two small red roses, growing from the bottom to the top of the picture. {MAGENTA}",
    "wolf": f"A snarling black wolf head seen exactly from the front, glowing yellow eyes, bared fangs, ragged fur. {MAGENTA}",
    "jaw_top": f"The upper jaw of a giant wolf seen from the front: one wide row of huge ivory fangs pointing DOWN from a dark gum ridge that runs along the top edge. Only the upper teeth. {GREEN}",
    "jaw_bottom": f"The lower jaw of a giant wolf seen from the front: one wide row of huge ivory fangs pointing UP from a dark gum ridge that runs along the bottom edge. Only the lower teeth. {GREEN}",
    "slash": f"Three parallel diagonal claw slash marks, fast tapered brush strokes from upper right to lower left. {BLACK}",
    "blob": f"One explosive round splatter of spray paint with flying drops. {BLACK}",
    "splat_burst": f"A real aerosol spray paint splatter: a dense wet core with long thin runs dripping straight down, and a wide halo of fine misted speckles and flung droplets. Street graffiti, very detailed ragged edges. {BLACK}",
    "splat_throw": f"Paint flung hard from a bucket, hitting a wall at an angle: a long streaking smear with many tapered spikes, trailing droplets of every size, broken ragged edges. {BLACK}",
    "splat_mist": f"A soft aerosol can burst held too long in one spot: grainy overspray cloud of thousands of fine dots, a few fat drips running down from the middle. {BLACK}",
    "splat_swipe": f"One rough horizontal swipe of a paint roller loaded with too much paint, dry bristle streaks at the ends, spatter above and drips below. {BLACK}",
    "fleuron": f"One wide, low, symmetrical ornamental page divider: black ink curling thorny vines with small red leaves and a gold rosebud in the middle. {MAGENTA}",
    "initial": f"A square illuminated manuscript frame for a drop capital: thick gilded gold square border with knotwork corners around a deep red painted field, the middle empty. {GREEN}",
    "hud_crest": f"A fighting game timer badge: a ragged spiky black graffiti crest with a gold rimmed shield in the middle, the centre of the shield empty dark plum. Symmetrical, front view. {GREEN}",
    "chain": f"One straight horizontal length of heavy cartoon steel chain, pale cream links with thick black ink outline, spanning the whole width. {GREEN}",
    "tape": f"One horizontal strip of worn beige masking tape with torn ragged ends. {MAGENTA}",
    "spark_hit": f"A fighting game hit spark: a white hot centre with long uneven jagged orange spikes and flying chips, hand painted anime impact with dark red ink edge. {GREEN}",
    "spark_sweet": f"A fighting game critical hit spark: a huge white centre with many sharp golden yellow spikes and little stars flung out, hand painted anime impact. {GREEN}",
    "spark_cold": f"A fighting game freezing hit spark: a white centre with sharp ice blue crystal spikes and frost chips, hand painted anime impact with deep navy ink edge. {MAGENTA}",
    "guard": f"A fighting game guard shield seen from the front: a tall glowing pale blue hexagonal barrier made of honeycomb cells with a hard bright white rim. {MAGENTA}",
    "swoosh": f"One thin curved crescent sword swoosh, a single horizontal fast dry brush stroke, pointed at both ends, very wide and low. {BLACK}",
    "feather": f"One white bird feather with a pale blue shaft, tilted diagonally. {MAGENTA}",
    "heart": f"One fat red graffiti heart with a white glint and a paint drip. {GREEN}",
    "shard": f"One long jagged shard of broken ice-blue glass, pointed at both ends, vertical. {MAGENTA}",
    "scythe": f"One grim reaper's scythe, lying horizontal: a long crooked black wooden shaft running left to right with a huge notched steel blade at the right end curving downward, a red glint on the edge. Side view. {GREEN}",
    "crown": f"One small three-pointed crown drawn in a single quick graffiti spray paint tag, with drips. {BLACK}",
}

# ---- full backdrops behind the super scenes
SKIES = {
    "porridge": "Explosive backdrop of molten orange and golden porridge splashing outwards from the centre, dark brown shadows, comic speed rays.",
    "cold": "Freezing deep blue backdrop, icy cyan spray paint bursting from the lower left, frost crystals, cold drips running down from the top.",
    "gold": "Blazing golden sunburst backdrop with comic speed rays from the centre, splashes of red and cyan spray paint at the edges.",
    "poison": "Sickly backdrop of bubbling toxic green and violet smoke, poison drips from the top, near-black corners.",
    "frost": "Pale white and ice blue backdrop with sharp frost rays from the centre and blue-violet spray paint in two corners.",
    "night": "Deep navy night sky with a huge pale moon at upper right, scattered stars, teal and blue spray paint clouds.",
    "blood": "Huge red moon in a blood crimson sky over black jagged pine tree silhouettes, red paint dripping from the top.",
    "forest": "Dark crimson forest at dusk: black pine silhouettes along the bottom, red light rays from the middle.",
    "dream": "Dreamy indigo sky with soft violet, pink and cyan spray paint clouds, fluffy cloud banks along the bottom, little stars.",
    "thorn": "Midnight purple backdrop wrapped in black thorny bramble vines curling in from all the edges, the middle left open.",
    "white": "Stark cream-white impact frame with black comic speed lines radiating from an empty centre.",
    "ink": "Violent crimson red impact frame with black ink speed lines radiating from a yellow paint burst in the empty centre.",
}

# ---- the four stages, each in layers for parallax
STAGES = {
    "cottage_back": f"Storybook countryside at golden late afternoon: warm sky with painted clouds, rolling hills, a distant pine forest. Calm, low contrast, nothing large in the middle. {WIDE}",
    "cottage_mid": f"The Three Bears' crooked timber cottage with a fat thatched roof, glowing windows and a smoking chimney, slightly right of centre, with a few tall pine trees to the far left and far right. {STRIP} {MAGENTA}",
    "cottage_near": f"A low battered wooden picket fence with yellow and red wild flowers and grass tufts, with a wide empty gap in the middle. Very low and very wide. {STRIP} {MAGENTA}",
    "cottage_floor": f"Trampled meadow grass with a dirt path running left to right across the middle. {FLOOR}",
    "hall_back": f"Interior back wall of the Evil Queen's throne hall at night: dark violet stone blocks, tall gothic arched windows showing a starry night, torn crimson banners, graffiti scratches. Low contrast. {WIDE}",
    "hall_mid": f"A huge ornate oval golden magic mirror with pale blue glass and a crown on top, standing in the centre, and two heavy grey stone pillars at the far left and two at the far right. {STRIP} {GREEN}",
    "hall_near": f"Two tall brass candle stands with lit candles at the far left and two at the far right, the whole middle empty. {STRIP} {GREEN}",
    "hall_floor": f"Scuffed dark purple and lavender chequered marble floor tiles. {FLOOR}",
    "lagoon_back": f"Neverland lagoon at night: starry navy sky, a huge pale yellow moon at right, the sea to the horizon, a distant island with jagged peaks and a skull-shaped rock at left. Low contrast. {WIDE}",
    "lagoon_mid": f"A ragged pirate ship at anchor on the left side with patched cream sails and glowing portholes, sitting on a band of painted teal waves that runs along the whole bottom. {STRIP} {MAGENTA}",
    "lagoon_near": f"Old wooden mooring posts joined by sagging rope, two at the far left and two at the far right, the whole middle empty. {STRIP} {MAGENTA}",
    "lagoon_floor": f"Weathered wooden jetty planks running left to right, nail heads, water stains. {FLOOR}",
    "wood_back": f"The Wolfwood at blood-red dusk: an enormous red moon at upper left over layer after layer of black pine forest. {WIDE}",
    "wood_mid": f"Five huge twisted leafless black-brown trees, spread across the width with open gaps between them and a wide empty gap in the middle, pairs of glowing yellow eyes in the hollows. {STRIP} {MAGENTA}",
    "wood_near": f"Dark maroon thorny bushes and a couple of red white-spotted toadstools at the far left and far right, the whole middle empty. Very low and very wide. {STRIP} {GREEN}",
    "wood_floor": f"Fallen red and orange autumn leaves on dark earth. {FLOOR}",
}

PROMPTS = {
    **{k: f"{v} {STYLE}" for k, v in CUTS.items()},
    **{f"sky_{k}": f"{v} {WIDE} {STYLE}" for k, v in SKIES.items()},
    **{k: f"{v} {STYLE}" for k, v in STAGES.items()},
}


def make(name):
    with tempfile.TemporaryDirectory(prefix="art-") as work:
        ask = ("Use your image generation tool to create ONE image and save it as out.png in the current directory. "
               f"Do not do anything else. The image: {PROMPTS[name]}")
        run = subprocess.run([shutil.which("agy") or "agy", "-p", ask, "--mode", "accept-edits", "--print-timeout", "8m"],
                             cwd=work, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=540, stdin=subprocess.DEVNULL)
        out = Path(work) / "out.png"
        if not out.exists():
            raise RuntimeError((run.stdout + run.stderr)[-500:])
        shutil.copy(out, RAW / f"{name}.png")
    return name


if __name__ == "__main__":
    RAW.mkdir(parents=True, exist_ok=True)
    wanted = sys.argv[1:] or list(PROMPTS)
    todo = [n for n in wanted if not (RAW / f"{n}.png").exists()]
    print(f"{len(todo)} to make", flush=True)
    failed = []
    with ThreadPoolExecutor(6) as pool:
        jobs = {pool.submit(make, n): n for n in todo}
        for job in as_completed(jobs):
            try:
                print("made", job.result(), flush=True)
            except Exception as e:
                failed.append(jobs[job])
                print("FAILED", jobs[job], str(e)[-300:], flush=True)
    print("done; failed:", failed, flush=True)
