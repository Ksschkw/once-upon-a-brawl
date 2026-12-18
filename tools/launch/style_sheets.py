"""python tools/launch/style_sheets.py out_dir [covers_dir]

One sheet per group of covers: a row for each cover, its own finish first, then the same cover in every other style.
"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw

out, root = Path(sys.argv[1]), Path(sys.argv[2] if len(sys.argv) > 2 else "launch/covers")
out.mkdir(parents=True, exist_ok=True)
covers = sorted((root / "titled").glob("*.png"))
W, H, PER = 400, 225, 4
for start in range(0, len(covers), PER):
    group = covers[start:start + PER]
    rows = []
    for c in group:
        shots = [c, *sorted((root / "styles/titled" / c.stem).glob("*.jpg"))]
        rows += [shots[i:i + 4] for i in range(0, len(shots), 4)]
    sheet = Image.new("RGB", (4 * (W + 6), len(rows) * (H + 6)), "#222")
    draw = ImageDraw.Draw(sheet)
    for j, row in enumerate(rows):
        for i, f in enumerate(row):
            im = Image.open(f)
            im.draft("RGB", (W * 2, H * 2))
            im = im.convert("RGB")
            im.thumbnail((W, H), Image.LANCZOS)
            x, y = i * (W + 6), j * (H + 6)
            sheet.paste(im, (x + (W - im.width) // 2, y))
            draw.text((x + 5, y + 4), f.stem.split("__")[-1], fill="white", stroke_width=2, stroke_fill="black")
    name = out / f"styles_{group[0].stem[:2]}-{group[-1].stem[:2]}.jpg"
    sheet.save(name, quality=85)
    print(name)
