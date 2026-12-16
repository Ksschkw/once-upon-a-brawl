"""Draw world x/z grid lines on a landmarks_render image. Usage: python grid.py image.png step"""
import sys, json, math
from pathlib import Path
from PIL import Image, ImageDraw
p = Path(sys.argv[1]); step = float(sys.argv[2])
x0, z0, w = json.loads(p.with_suffix(".json").read_text())
im = Image.open(p).convert("RGB"); d = ImageDraw.Draw(im); n = im.width
for i in range(math.ceil((x0 - w/2)/step), math.floor((x0 + w/2)/step) + 1):
    px = (i*step - (x0 - w/2)) / w * n
    d.line([(px, 0), (px, n)], fill=(0, 200, 255) if i else (255, 0, 0), width=1)
    d.text((px + 2, 4), f"{i*step:.2f}", fill=(255, 255, 255))
for i in range(math.ceil((z0 - w/2)/step), math.floor((z0 + w/2)/step) + 1):
    pz = ((z0 + w/2) - i*step) / w * n
    d.line([(0, pz), (n, pz)], fill=(0, 200, 255), width=1)
    d.text((4, pz - 12), f"{i*step:.2f}", fill=(255, 255, 0))
im.save(p.with_name(p.stem + "_grid.png"))
