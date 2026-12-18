"""Paints the cover studio's brush marks: dry-brush strokes, swooshes, a slash of many strokes, a burst and spatter.

Each is a white PNG whose alpha is the paint, saved in dev/brush/ and tinted by the studio.
    python tools/launch/brushes.py [name ...]
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, gaussian_filter1d, map_coordinates

OUT = Path(__file__).resolve().parents[2] / 'dev' / 'brush'
F = np.float32


def noise(rng, shape, blur):
    """Smooth noise spread evenly over 0 to 1."""
    n = gaussian_filter(rng.random(shape, dtype=F), blur, mode='wrap')
    return np.argsort(np.argsort(n, axis=None)).reshape(shape).astype(F) / n.size


class Brush:
    """One loaded brush: what each bristle leaves behind along the length of the stroke.

    `paint(s, v)` takes the place along (0 to 1) and across (-1 to 1) and gives the ink there.
    """

    def __init__(self, seed, dry=0.5, ragged=0.12, bristles=420, start=0.04):
        r = np.random.default_rng(seed)
        L, B = 1400, bristles
        self.L, self.B = L, B
        streak = 0.62 * noise(r, (B, L), (0.8, 70)) + 0.38 * noise(r, (B, L), (2.6, 26))
        clumps = gaussian_filter1d(r.random(B).astype(F), 5, mode='wrap'); clumps = (clumps - clumps.min()) / np.ptp(clumps)
        s = np.linspace(0, 1, L, dtype=F)[None]
        v = np.linspace(-1, 1, B, dtype=F)[:, None]
        # the paint a bristle holds runs out along the stroke, sooner at the edges and where the brush is thin
        load = 1.22 - dry * (0.35 + 1.15 * s ** 1.5) - 0.42 * dry * clumps[:, None] * (0.4 + s) - 0.5 * np.abs(v) ** 5
        # every bristle lands and lifts at its own place
        lift = gaussian_filter1d(r.random(B).astype(F), 1.1, mode='wrap'); lift = (lift - lift.mean()) / lift.std()
        long = gaussian_filter1d(r.random(B).astype(F), 9, mode='wrap'); long = (long - long.mean()) / long.std()
        first = np.clip(start + 0.012 * lift + 0.018 * long, 0.002, 0.3)[:, None]
        last = np.clip(1 - 0.10 - 0.055 * lift - 0.07 * long - 0.10 * np.abs(v[:, 0]), 0.3, 0.995)[:, None]
        ends = np.clip((s - first) / 0.012, 0, 1) * np.clip((last - s) / 0.05, 0, 1)
        self.ink = (np.clip((load - streak) / 0.07, 0, 1) * ends).astype(F)
        wob = gaussian_filter1d(r.random((2, L)).astype(F), 55, axis=1, mode='nearest')
        self.wob = (wob - 0.5) * ragged * 9

    def paint(self, s, v):
        i = np.clip(s, 0, 1) * (self.L - 1)
        top, low = (np.interp(i.ravel(), np.arange(self.L), w).reshape(i.shape).astype(F) for w in self.wob)
        v = (v + (top + low) / 2) / (1 + (low - top) / 2)
        got = map_coordinates(self.ink, [(v + 1) / 2 * (self.B - 1), i], order=1, mode='constant')
        return got * (np.abs(v) < 1) * (s > 0) * (s < 1)


def grain(rng, a, amount=0.5):
    """Paper tooth: the paint breaks up wherever it is thin."""
    tooth = noise(rng, a.shape, 1.1) * 0.7 + noise(rng, a.shape, 3.5) * 0.3
    return np.clip((a - amount * tooth * (1.35 - a)) / 0.22, 0, 1)


def field(w, h):
    y, x = np.mgrid[0:h, 0:w].astype(F)
    return x, y


def line(canvas, a, b, width, brush, bend=0.0):
    """A stroke from a to b, its middle pushed sideways by `bend` widths. Laid over what is there."""
    h, w = canvas.shape
    a, b = np.array(a, F), np.array(b, F); d = b - a; long = float(np.hypot(*d)); u = d / long; n = np.array([-u[1], u[0]])
    pad = width * (0.8 + abs(bend))
    x0, x1 = int(max(0, min(a[0], b[0]) - pad)), int(min(w, max(a[0], b[0]) + pad)); y0, y1 = int(max(0, min(a[1], b[1]) - pad)), int(min(h, max(a[1], b[1]) + pad))
    if x1 <= x0 or y1 <= y0:
        return
    y, x = np.mgrid[y0:y1, x0:x1].astype(F)
    s = ((x - a[0]) * u[0] + (y - a[1]) * u[1]) / long
    v = ((x - a[0]) * n[0] + (y - a[1]) * n[1]) / (width / 2) - bend * 4 * s * (1 - s)
    part = canvas[y0:y1, x0:x1]; np.maximum(part, brush.paint(s, v), out=part)


def drops(canvas, rng, n, where, way, size, stretch=2.5, spread=0.35):
    """Thrown paint: many specks and a few fat drops, drawn out along the way they flew."""
    h, w = canvas.shape
    for _ in range(n):
        x, y = where(); r = size * (0.05 + 0.95 * rng.random() ** 7); a = way(x, y) + rng.normal() * spread
        k = 1 + (stretch - 1) * rng.random() ** 2; R = int(r * k * 1.5 + 3); cx, cy = int(x), int(y)
        x0, x1, y0, y1 = max(0, cx - R), min(w, cx + R), max(0, cy - R), min(h, cy + R)
        if x1 <= x0 or y1 <= y0:
            continue
        yy, xx = np.mgrid[y0:y1, x0:x1].astype(F); dx, dy = xx - x, yy - y
        p, q = dx * np.cos(a) + dy * np.sin(a), -dx * np.sin(a) + dy * np.cos(a)
        t = np.arctan2(q, p); lump = 1 + 0.06 * np.sin(2 * t + rng.random() * 6) + 0.035 * np.sin(3 * t + rng.random() * 6)
        # blunt in front, a thin tail behind
        tail = np.where(p < 0, 1 / k, 1.0)
        d = np.hypot(p * tail, q * (1 + np.where(p < 0, -p / (r * k) * 0.7, 0))) / (r * lump)
        part = canvas[y0:y1, x0:x1]; np.maximum(part, np.clip((1 - d) * r / 1.2, 0, 1), out=part)


def splash(canvas, rng, x, y, R, fingers=26):
    """A blot thrown flat on the page: an uneven body, thin fingers and the drops they let go."""
    h, w = canvas.shape; X, Y = field(w, h); dx, dy = X - x, Y - y; t = np.arctan2(dy, dx); d = np.hypot(dx, dy)
    edge = np.full(1440, 0.52, F); th = np.linspace(-np.pi, np.pi, 1440, endpoint=False)
    for k in range(2, 9):
        edge += 0.3 / k * rng.random() * np.sin(k * th + rng.random() * 6.3)
    for _ in range(fingers):
        a, long, wide = rng.uniform(-np.pi, np.pi), 0.06 + 0.95 * rng.random() ** 4, rng.uniform(0.03, 0.12)
        edge += long * np.exp(-(np.abs((th - a + np.pi) % (2 * np.pi) - np.pi) / wide) ** 1.1)
    reach = np.interp(t.ravel(), th, edge, period=2 * np.pi).reshape(t.shape) * R
    np.maximum(canvas, np.clip((reach - d) / 2, 0, 1), out=canvas)

    def where():
        a, q = rng.uniform(-np.pi, np.pi), R * (0.6 + 1.1 * rng.random() ** 1.4)
        return x + np.cos(a) * q, y + np.sin(a) * q
    drops(canvas, rng, 260, where, lambda px, py: np.arctan2(py - y, px - x), R * 0.085, 3.2, 0.12)


# ---- the marks ----
def stroke(seed, dry, w=2400, h=640):
    """One pull of a wide brush, left to right."""
    r = np.random.default_rng(seed); c = np.zeros((h, w), F)
    line(c, (50, h * 0.5), (w - 40, h * 0.5), h * 0.56, Brush(seed, dry), r.uniform(-0.08, 0.08))
    for _ in range(9):                                            # stray hairs outside the body
        y = h * 0.5 + r.choice([-1, 1]) * h * r.uniform(0.25, 0.36); x = r.uniform(0.05, 0.6) * w
        line(c, (x, y), (x + w * r.uniform(0.12, 0.38), y + r.uniform(-14, 14)), r.uniform(8, 26), Brush(int(r.integers(1e6)), 0.8, bristles=40))
    c = grain(r, c)
    drops(c, r, 150, lambda: (w * (0.35 + 0.64 * r.random() ** 0.6), h * (0.5 + r.normal() * 0.19)), lambda x, y: 0.0, 15, 4, 0.08)
    return c


def swoosh(seed, dry, span, inner=0.56, size=1900):
    """The brush swung round: a curved ribbon of paint with spatter flung off its outside."""
    r = np.random.default_rng(seed); x, y = field(size, size); m = size / 2
    d, t = np.hypot(x - m, y - m) / m, (np.arctan2(y - m, x - m) + np.pi) / (2 * np.pi)
    c = np.zeros((size, size), F); mid, half = (inner + 0.86) / 2, (0.86 - inner) / 2
    s = t / span
    shape = np.clip(np.sin(np.clip(s, 0, 1) ** 0.75 * np.pi), 0, 1) ** 0.45 * 0.75 + 0.3       # thin in, fat, thin out
    c = np.maximum(c, Brush(seed, dry, 0.05).paint(s, (d - mid) / (half * shape)))
    for _ in range(10):
        q, f = r.uniform(inner - 0.07, 0.93), r.uniform(0, 0.5)
        c = np.maximum(c, Brush(int(r.integers(1e6)), 0.75, bristles=50).paint((s - f) / r.uniform(0.25, 0.5), (d - q) / r.uniform(0.006, 0.02)))
    c = grain(r, c)

    def where():
        a, q = (r.random() ** 0.7 * span * 2 - 1) * np.pi, r.uniform(0.6, 1.0) * m
        return m + np.cos(a) * q, m + np.sin(a) * q
    drops(c, r, 260, where, lambda px, py: np.arctan2(py - m, px - m) + np.pi / 2 - 0.4, 24, 3.4, 0.2)
    return c


def slash(seed, w=2600, h=1700, n=44):
    """Many hard strokes thrown the same way, rising to the right, with thrown paint round them."""
    r = np.random.default_rng(seed); c = np.zeros((h, w), F); a = -0.56; u = np.array([np.cos(a), np.sin(a)]); nrm = np.array([-u[1], u[0]])
    for i in range(n):
        off = r.normal() * 0.17 if i > 9 else (i - 4.5) * 0.06
        long = w * (r.uniform(0.7, 0.98) if i <= 9 else r.uniform(0.2, 0.75)); wide = h * (r.uniform(0.09, 0.17) if i <= 9 else r.uniform(0.012, 0.06))
        mid = np.array([w / 2, h / 2]) + nrm * off * h * 1.25 + u * r.normal() * w * 0.13
        line(c, mid - u * long / 2, mid + u * long / 2, wide, Brush(int(r.integers(1e6)), r.uniform(0.35, 0.85), bristles=max(40, int(wide * 1.4))), r.uniform(-0.1, 0.1))
    c = grain(r, c, 0.55)
    for _ in range(3):
        k, q = r.uniform(-0.36, 0.4), r.choice([-1, 1]) * r.uniform(0.2, 0.3)
        p = np.array([w / 2, h / 2]) + u * k * w + nrm * q * h; splash(c, r, p[0], p[1], h * r.uniform(0.045, 0.085), 18)

    def where():
        p = np.array([w / 2, h / 2]) + u * r.normal() * w * 0.3 + nrm * r.normal() * h * 0.26
        return p[0], p[1]
    drops(c, r, 520, where, lambda x, y: a, 26, 3.6, 0.2)
    return c


def burst(seed, w=2600, h=1500, at=(0.16, 0.42)):
    """Dry strokes flung out of one point: the thick end is at the point, the tips tear away."""
    r = np.random.default_rng(seed); c = np.zeros((h, w), F); o = np.array([w * at[0], h * at[1]]); far = np.hypot(w, h)
    for i in range(150):
        a = i / 150 * 2 * np.pi + r.normal() * 0.05; u = np.array([np.cos(a), np.sin(a)])
        long = far * r.uniform(0.22, 0.95); near = h * r.uniform(0.0, 0.16) if i % 3 else far * r.uniform(0.15, 0.4)
        wide = 14 + 90 * r.random() ** 3
        line(c, o + u * near, o + u * (near + long), wide, Brush(int(r.integers(1e6)), r.uniform(0.45, 0.95), 0.05, max(30, int(wide * 1.5)), 0.03), r.uniform(-0.06, 0.06))
    splash(c, r, o[0], o[1], h * 0.2, 60)
    c = grain(r, c, 0.5)

    def where():
        a, q = r.uniform(-np.pi, np.pi), far * 0.6 * r.random() ** 1.3 + h * 0.08
        return o[0] + np.cos(a) * q, o[1] + np.sin(a) * q
    drops(c, r, 600, where, lambda x, y: np.arctan2(y - o[1], x - o[0]), 22, 5, 0.06)
    return c


def blot(seed, size=1200):
    r = np.random.default_rng(seed); c = np.zeros((size, size), F); splash(c, r, size / 2, size / 2, size * 0.27, 30); return c


MARKS = {
    'stroke1': lambda: stroke(3, 0.55), 'stroke2': lambda: stroke(8, 0.8), 'stroke3': lambda: stroke(21, 0.35),
    'swoosh1': lambda: swoosh(5, 0.6, 0.62), 'swoosh2': lambda: swoosh(12, 0.8, 0.5, 0.66), 'swoosh3': lambda: swoosh(31, 0.45, 0.45, 0.48),
    'slash1': lambda: slash(4), 'slash2': lambda: slash(17, n=30), 'burst1': lambda: burst(6),
    'blot1': lambda: blot(2), 'blot2': lambda: blot(9), 'blot3': lambda: blot(14),
}

if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    for name in sys.argv[1:] or MARKS:
        a = np.clip(MARKS[name](), 0, 1); im = np.full((*a.shape, 2), 255, np.uint8); im[..., 1] = (a * 255).astype(np.uint8)
        Image.fromarray(im, 'LA').save(OUT / f'{name}.png', optimize=True)
        print(name, a.shape[::-1], f'{a.mean():.0%} covered', f'{(OUT / f"{name}.png").stat().st_size // 1024} KB', flush=True)
