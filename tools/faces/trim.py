"""Trim a mouth sheet to the mouth: python tools/faces/trim.py name ...   (rig.py runs it on what it writes)

rig.py lays each expression on a patch of skin the size of the whole lower face, painted one flat colour. Over the
model that patch shows as a pale, smoothed-over chin, longer than the real one where it covers the shadow under the
jaw. Here every cell keeps only the band round where any expression paints (lips, teeth, lines) plus a margin wide
enough to hide the model's own mouth, feathered out; the rest goes clear and the model's own skin shows.
Colours under the clear part are set to the skin colour, so the blurred samples the shader takes stay skin.
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[2]


def whiten(c, skin):
    """Teeth painted cream-pink sit too near the skin: under warm light and the poster look they read as skin. Take
    them to a cool white that keeps their own shading, and darken the rim round them so the mouth reads as open."""
    rgb = c[..., :3]
    lum, sat = rgb.mean(-1), rgb.max(-1) - rgb.min(-1)
    teeth = (c[..., 3] > 200) & (lum > 165) & (sat < 70) & (np.abs(rgb - skin).sum(-1) > 25) & (lum > skin.mean() - 5)
    if teeth.sum() < 30:
        return
    # only what lips or a dark line close round: a bright patch of skin in the open is not teeth
    near = np.array(Image.fromarray(np.uint8((c[..., 3] > 200) & (np.abs(rgb - skin).sum(-1) > 90) & ~teeth) * 255)
                    .filter(ImageFilter.MaxFilter(9)), bool)
    teeth &= near
    # a shine on the lips is a thin streak; teeth are a band: open the mask so only bands stay
    k = max(5, int(c.shape[1] * 0.014)) | 1
    teeth = np.array(Image.fromarray(np.uint8(teeth) * 255).filter(ImageFilter.MinFilter(k)).filter(ImageFilter.MaxFilter(k)), bool) & teeth
    if teeth.sum() < 30:
        return
    shade = np.clip((lum[teeth] - 150) / 100, 0.55, 1.0)[:, None]
    rgb[teeth] = shade * np.array([250.0, 250.0, 252.0])
    rim = np.array(Image.fromarray(np.uint8(teeth) * 255).filter(ImageFilter.MaxFilter(5)), bool) & ~teeth & (c[..., 3] > 200)
    rgb[rim] = rgb[rim] * 0.55


def trim(name, margin=0.022, feather=0.02):
    out = ROOT / "public" / "faces"
    info = json.loads((out / f"{name}.json").read_text())["mouth"]
    path = out / f"{name}_mouth.webp"
    img = np.array(Image.open(path).convert("RGBA"), float)
    cols, rows = info["columns"], info["rows"]
    h, w = img.shape[0] // rows, img.shape[1] // cols
    cells = [img[r * h:(r + 1) * h, c * w:(c + 1) * w] for r in range(rows) for c in range(cols)]
    used = [c for c in cells if c[..., 3].max() > 0]
    # the patch's own skin: the commonest opaque colour, read per cell
    skins, marks = [], []
    for c in used:
        solid = c[..., 3] > 250
        skin = np.median(c[solid][:, :3], axis=0)
        skins.append(skin)
        marks.append(solid & (np.abs(c[..., :3] - skin).sum(-1) > 60))
    # every cell also keeps the model's own painted mouth covered (tools/faces/own.py), or it shows round the new one
    mine = Path(__file__).parent / "own" / f"{name}.png"
    own = np.array(Image.open(mine).convert("L").resize((w, h)), float) > 127 if mine.exists() else marks[0]
    size = int(round(margin * w)) | 1
    kept = []
    for c, skin, mark in zip(used, skins, marks):
        grown = Image.fromarray(np.uint8(mark | own) * 255).filter(ImageFilter.MaxFilter(size)).filter(ImageFilter.MaxFilter(size))
        keep = np.array(grown.filter(ImageFilter.GaussianBlur(feather * w)), float) / 255
        keep = np.clip((keep - 0.15) / 0.6, 0, 1)
        kept.append(keep.mean())
        c[..., 3] *= keep
        whiten(c, skin)
        clear = c[..., 3] < 1
        c[clear, :3] = skin
    sheet = np.zeros_like(img)
    for i, c in enumerate(cells):
        r, k = divmod(i, cols)
        sheet[r * h:(r + 1) * h, k * w:(k + 1) * w] = c
    Image.fromarray(np.uint8(np.clip(sheet, 0, 255))).save(path, quality=92, method=6, exact=True)
    print(name, "kept", round(float(np.mean(kept)), 3), "of each cell")


if __name__ == "__main__":
    for name in sys.argv[1:]:
        trim(name)
