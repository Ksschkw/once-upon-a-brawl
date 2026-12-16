"""The model's own painted mouth, as a mask on one cell of the mouth sheet: python tools/faces/own.py image.png name

image.png is the head's texture laid out in face space over the mouth rect (as the shader's uFaceMatrix sees it),
the cell's size; tools/faces/own/<name>.png gets the mouth part of it. trim.py keeps at least that much of every
painted expression, so the model's own lips never show through round a new one.
"""
import sys
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter


def own(image, name):
    im = np.array(Image.open(image).convert("RGBA"), float)
    rgb = np.array(Image.fromarray(np.uint8(im[..., :3])).filter(ImageFilter.GaussianBlur(1.5)), float)
    solid = im[..., 3] > 0
    skin = np.median(rgb[solid], axis=0)
    mark = solid & (np.abs(rgb - skin).sum(-1) > 70)
    H, W = mark.shape
    lab, comps = np.zeros((H, W), int), []
    for y in range(H):
        for x in range(W):
            if mark[y, x] and not lab[y, x]:
                k = len(comps) + 1
                q, pts = deque([(y, x)]), []
                lab[y, x] = k
                while q:
                    a, b = q.popleft()
                    pts.append((a, b))
                    for c, d in ((a + 1, b), (a - 1, b), (a, b + 1), (a, b - 1)):
                        if 0 <= c < H and 0 <= d < W and mark[c, d] and not lab[c, d]:
                            lab[c, d] = k
                            q.append((c, d))
                comps.append(np.array(pts))
    # the mouth: the biggest mark in the middle of the cell that touches none of its edges (a scarf or a jaw line does)
    best = None
    for i, p in enumerate(comps):
        cy, cx = p.mean(0)
        edge = p[:, 0].min() == 0 or p[:, 0].max() == H - 1 or p[:, 1].min() == 0 or p[:, 1].max() == W - 1
        if len(p) < 200 or edge or abs(cx - W / 2) > W * 0.2 or not H * 0.15 < cy < H * 0.8:
            continue
        if best is None or len(p) > len(comps[best]):
            best = i
    mouth = lab == best + 1
    # fill it in: teeth and tongue inside the lips are mouth too
    out, q = np.zeros((H, W), bool), deque([(0, 0)])
    out[0, 0] = True
    while q:
        a, b = q.popleft()
        for c, d in ((a + 1, b), (a - 1, b), (a, b + 1), (a, b - 1)):
            if 0 <= c < H and 0 <= d < W and not out[c, d] and not mouth[c, d]:
                out[c, d] = True
                q.append((c, d))
    Image.fromarray(np.uint8(~out) * 255).convert("1").save(Path(__file__).parent / "own" / f"{name}.png", optimize=True)
    print(name, int((~out).sum()), "px of mouth")


if __name__ == "__main__":
    own(sys.argv[1], sys.argv[2])
