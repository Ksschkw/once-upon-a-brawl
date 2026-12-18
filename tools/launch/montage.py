"""python tools/launch/montage.py dir out.jpg   all covers in a folder on one sheet"""
import sys
from pathlib import Path
from PIL import Image
fs = sorted(f for f in Path(sys.argv[1]).glob("*.*") if f.suffix in (".png", ".jpg")); H = 430; rows, row, x = [], [], 0
for f in fs:
    im = Image.open(f).convert("RGB"); im = im.resize((round(im.width * H / im.height), H), Image.LANCZOS)
    if x + im.width > 1600 and row: rows.append(row); row, x = [], 0
    row.append((x, im)); x += im.width + 8
rows.append(row)
out = Image.new("RGB", (1600, len(rows) * (H + 8)), "#222")
for j, r in enumerate(rows):
    for x, im in r: out.paste(im, (x, j * (H + 8)))
out.save(sys.argv[2], quality=88)
