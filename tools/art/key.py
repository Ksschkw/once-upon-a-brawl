"""Remove the backgrounds from the generated art and lay it out for the game.
python tools/art/key.py [name ...]     assets/art/raw/<name>.png -> public/art/...
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "assets" / "art" / "raw"
OUT = ROOT / "public" / "art"
CANVAS = 512

# Where each cut-out sits on its square, in 1/256ths: the framing the super scenes are choreographed around.
BOXES = {
    "bowl": (30, 20, 226, 250), "spoon": (60, 4, 196, 252), "apple": (22, 16, 234, 244), "coffin": (24, 4, 232, 252),
    "star": (14, 12, 242, 244), "zzz": (16, 16, 240, 240), "thorn": (40, 4, 216, 254), "wolf": (2, 6, 254, 252),
    "jaw_top": (0, 0, 256, 232), "jaw_bottom": (0, 24, 256, 256), "slash": (26, 6, 236, 250), "blob": (8, 8, 248, 248),
    "feather": (22, 12, 234, 244), "heart": (22, 24, 234, 236), "shard": (60, 4, 200, 252), "crown": (6, 30, 250, 226),
    "splat_burst": (4, 4, 252, 252), "splat_throw": (4, 4, 252, 252), "splat_mist": (4, 4, 252, 252), "splat_swipe": (4, 4, 252, 252),
    "spark_hit": (2, 2, 254, 254), "spark_sweet": (2, 2, 254, 254), "spark_cold": (2, 2, 254, 254), "guard": (48, 4, 208, 252),
}
PAPER_WHITE = {"slash", "blob", "crown", "swoosh", "splat_burst", "splat_throw", "splat_mist", "splat_swipe"}          # white on black: the brightness is the paint
LONG = {"scythe": 1024, "fleuron": 1024, "chain": 1024, "tape": 512, "initial": 512, "hud_crest": 512, "swoosh": 512}                          # trimmed only, as wide as this
STRIPS = {"cottage_mid", "cottage_near", "hall_mid", "hall_near", "lagoon_mid", "lagoon_near", "wood_mid", "wood_near"}
BACKS = {"cottage_back", "hall_back", "lagoon_back", "wood_back", "wall"}
FLOORS = {"cottage_floor", "hall_floor", "lagoon_floor", "wood_floor"}


def load(name):
    return np.array(Image.open(RAW / f"{name}.png").convert("RGB"), float)


def chroma(rgb):
    """RGBA from a flat magenta or green backdrop, whichever the corners are."""
    edge = np.concatenate([rgb[:6].reshape(-1, 3), rgb[-6:].reshape(-1, 3), rgb[:, :6].reshape(-1, 3), rgb[:, -6:].reshape(-1, 3)])
    green = np.mean((edge[:, 1] > 150) & (edge[:, 0] < 120)) > np.mean((edge[:, 0] > 150) & (edge[:, 1] < 110))
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    key = g - np.maximum(r, b) if green else np.minimum(r, b) - g      # how much of the screen is in the pixel
    screen = key > (90 if green else 110)
    backdrop = np.median(key[screen]) if screen.any() else 200.0
    alpha = np.clip(1 - (key - 24) / (backdrop * 0.82 - 24), 0, 1)
    # only the rim of the screen is half see-through: colours deep inside the subject stay solid
    near = ndimage.binary_dilation(alpha < 0.06, iterations=3)
    alpha = np.where(near, alpha, 1.0)
    out = rgb.copy()
    spill = np.clip(key, 0, None) * ndimage.binary_dilation(alpha < 0.98, iterations=3)      # take the screen's colour off the edges
    if green:
        out[..., 1] -= spill
    else:
        out[..., 0] -= spill
        out[..., 2] -= spill
    return np.dstack([np.clip(out, 0, 255), alpha * 255])


def luminance(rgb):
    light = rgb @ np.array([0.3, 0.59, 0.11])
    alpha = np.clip((light - 26) / 190, 0, 1)
    return np.dstack([np.full(rgb.shape, 255.0), alpha * 255])


def trim(rgba):
    """Crop to what can be seen, ignoring stray specks."""
    solid = rgba[..., 3] > 60
    labels, n = ndimage.label(solid)
    if n:
        sizes = ndimage.sum(solid, labels, range(1, n + 1))
        solid = np.isin(labels, 1 + np.nonzero(sizes > 30)[0])
    ys, xs = np.nonzero(solid)
    rgba = rgba.copy()
    rgba[..., 3] *= ndimage.binary_dilation(solid, iterations=4)
    return Image.fromarray(np.uint8(rgba[ys.min():ys.max() + 1, xs.min():xs.max() + 1]), "RGBA")


def save(image, path, quality=90):
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path, quality=quality, method=6)
    print(path.relative_to(ROOT), image.size)


def make(name):
    if name in BOXES:
        rgb = load(name)
        piece = trim(luminance(rgb) if name in PAPER_WHITE else chroma(rgb))
        x0, y0, x1, y1 = [v * CANVAS // 256 for v in BOXES[name]]
        scale = min((x1 - x0) / piece.width, (y1 - y0) / piece.height)
        w, h = round(piece.width * scale), round(piece.height * scale)
        if name.startswith("jaw"):                # a mouthful reaches both sides of the screen
            w, h = x1 - x0, min(y1 - y0, round(h * (x1 - x0) / w * 1.1))
        sheet = Image.new("RGBA", (CANVAS, CANVAS))
        y = y0 if name == "jaw_top" else y1 - h if name == "jaw_bottom" else (y0 + y1 - h) // 2
        small = piece.resize((w, h), Image.LANCZOS)
        if name == "coffin":                      # let whoever is inside show through the panes
            a = np.array(small, float)
            pane = (a[..., 2] > a[..., 0] + 12) & (a[..., 2] > 115)
            a[..., 3] = np.where(pane, a[..., 3] * 0.42, a[..., 3])
            small = Image.fromarray(np.uint8(a), "RGBA")
        sheet.paste(small, ((x0 + x1 - w) // 2, y))
        if name == "spoon":                       # also the skin of the spoon she holds: just the wood, edge to edge
            a = np.array(piece, float)
            wood = ndimage.binary_erosion(a[..., 3] > 240, iterations=9)
            near = ndimage.distance_transform_edt(~wood, return_distances=False, return_indices=True)
            save(Image.fromarray(np.uint8(a[..., :3][near[0], near[1]])).resize((192, 768), Image.LANCZOS), OUT / "cut" / "spoon_skin.webp", 92)
        save(sheet, OUT / "cut" / f"{name}.webp")
    elif name in LONG:
        piece = trim(luminance(load(name)) if name in PAPER_WHITE else chroma(load(name)))
        save(piece.resize((LONG[name], round(piece.height * LONG[name] / piece.width)), Image.LANCZOS), OUT / "cut" / f"{name}.webp")
    elif name.startswith("book_"):
        image = Image.open(RAW / f"{name}.png").convert("RGB")
        w, h = image.size
        want = 1024 / 1400
        if w / h > want:
            cut = round(w - h * want)
            image = image.crop((cut // 2, 0, w - (cut - cut // 2), h))
        save(image.resize((1024, 1400), Image.LANCZOS), OUT / "book" / f"{name.removeprefix('book_')}.webp", 86)
    elif name in STRIPS:
        rgba = chroma(load(name))
        rows = np.nonzero((rgba[..., 3] > 120).sum(1) > 8)[0]
        rgba = rgba[rows.min():rows.max() + 1]                                   # the full width, standing on its own bottom
        save(Image.fromarray(np.uint8(rgba), "RGBA"), OUT / "stage" / f"{name}.webp")
    elif name in BACKS or name.startswith("sky_"):
        image = Image.open(RAW / f"{name}.png").convert("RGB")
        w, h = image.size
        if w / h < 16 / 9:
            cut = round(h - w * 9 / 16)
            image = image.crop((0, cut // 2, w, h - (cut - cut // 2)))
        image = image.resize((1600, round(1600 * image.height / image.width)), Image.LANCZOS)
        save(image, OUT / ("sky" if name.startswith("sky_") else "stage") / f"{name.removeprefix('sky_')}.webp", 84)
    elif name in FLOORS:
        # mirrored into four, so it repeats without a seam
        tile = Image.open(RAW / f"{name}.png").convert("RGB").resize((512, 512), Image.LANCZOS)
        four = Image.new("RGB", (1024, 1024))
        for i, flip in enumerate((tile, tile.transpose(Image.FLIP_LEFT_RIGHT), tile.transpose(Image.FLIP_TOP_BOTTOM), tile.transpose(Image.ROTATE_180))):
            four.paste(flip, ((i % 2) * 512, (i // 2) * 512))
        save(four, OUT / "stage" / f"{name}.webp", 86)
    else:
        raise SystemExit(f"no layout for {name}")


if __name__ == "__main__":
    for name in sys.argv[1:] or sorted(p.stem for p in RAW.glob("*.png")):
        make(name)
