"""Face rig: bend the model's own painted eyes and mouth into expressions, 2D-puppet style.
python tools/faces/rig.py name ...        (after tools/faces/plate.py)
  -> public/faces/<name>_eyes.webp, <name>_mouth.webp, <name>.json ; assets/work/<name>/face_preview.png

Every feature is a painted LAYER between a top and a bottom curve. An expression fills in the skin behind it and
lays the same paint down again between new curves, so nothing is redrawn in a different hand.
Curves are [x, y] points on a 2x zoom of the plate (the grids these were read from): plate = point / 2 + (212, 250).
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import sparse
from scipy.interpolate import PchipInterpolator
from scipy.sparse.linalg import splu

ROOT = Path(__file__).resolve().parents[2]
EYES = (84, 252, 900, 532)           # plate rectangles the two layers cover: wide enough for every painted corner
MOUTH = (248, 532, 776, 892)
INK = np.array([38, 12, 14], float)


def plate_points(points):
    return np.array([[x / 2 + 212, y / 2 + 250] for x, y in points], float)


class Curve:
    def __init__(self, points, plate=False):
        p = np.array(points, float) if plate else plate_points(points)
        self.x0, self.x1 = p[0, 0], p[-1, 0]
        self.f = PchipInterpolator(p[:, 0], p[:, 1])

    def __call__(self, x):
        return self.f(np.clip(x, self.x0, self.x1))


def sample(img, x, y):
    """Bilinear."""
    h, w = img.shape[:2]
    x, y = np.clip(x, 0, w - 1.001), np.clip(y, 0, h - 1.001)
    ix, iy = x.astype(int), y.astype(int)
    fx, fy = (x - ix)[..., None], (y - iy)[..., None]
    return (img[iy, ix] * (1 - fx) * (1 - fy) + img[iy, ix + 1] * fx * (1 - fy)
            + img[iy + 1, ix] * (1 - fx) * fy + img[iy + 1, ix + 1] * fx * fy)


def window(x0, x1, y0, y1):
    """A pixel rectangle inside the plate, as slices and its coordinate grids."""
    xa, xb = max(0, int(np.floor(x0)) - 3), min(1024, int(np.ceil(x1)) + 4)
    ya, yb = max(0, int(np.floor(y0)) - 3), min(1024, int(np.ceil(y1)) + 4)
    yy, xx = np.mgrid[ya:yb, xa:xb].astype(float)
    return (slice(ya, yb), slice(xa, xb)), yy, xx


def band_mask(x0, x1, top, bottom, grow=0.0, soft=1.2):
    """Coverage 0..1 of the region between two curves."""
    xs = np.linspace(x0, x1, 200)
    at, yy, xx = window(x0 - grow - soft, x1 + grow + soft, float(top(xs).min()) - grow - soft, float(bottom(xs).max()) + grow + soft)
    a, b = top(xx) - grow, bottom(xx) + grow
    inside = np.minimum(yy - a, b - yy)
    side = np.minimum(xx - (x0 - grow), (x1 + grow) - xx)
    out = np.zeros((1024, 1024))
    out[at] = np.clip(np.minimum(inside, side) / soft + 0.5, 0, 1)
    return out


FILLS = {}                           # the same patch of skin is wanted by many expressions
WARM = lambda r, g, b: (r > 222) & (g > 164) & (r > g + 20) & (g > b - 4)
PALE = lambda r, g, b: (r > 226) & (g > 204) & (r >= g + 4) & (r >= b - 3)
SKIN = [WARM]


def inpaint(img, mask):
    """Fill the masked skin smoothly from the skin around it (Laplace)."""
    key = (hash(img.tobytes()), hash(mask.tobytes()))
    if key in FILLS:
        return FILLS[key].copy()
    ys, xs = np.nonzero(mask > 0.02)
    n = len(ys)
    index = -np.ones(mask.shape, int)
    index[ys, xs] = np.arange(n)
    rows, cols, vals, rhs = [], [], [], np.zeros((n, 3))
    # only skin may pour colour in: not ink, hair or teeth
    r, g, b = img[..., 0], img[..., 1], img[..., 2]
    skin = SKIN[0](r, g, b)
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        ny, nx = np.clip(ys + dy, 0, mask.shape[0] - 1), np.clip(xs + dx, 0, mask.shape[1] - 1)
        j = index[ny, nx]
        inner = j >= 0
        outer = ~inner & skin[ny, nx]
        rows.append(np.nonzero(inner)[0]); cols.append(j[inner]); vals.append(-np.ones(inner.sum()))
        rows.append(np.nonzero(inner | outer)[0]); cols.append(np.nonzero(inner | outer)[0]); vals.append(np.ones((inner | outer).sum()))
        rhs[outer] += img[ny[outer], nx[outer]]
    matrix = sparse.csr_matrix((np.concatenate(vals), (np.concatenate(rows), np.concatenate(cols))), shape=(n, n))
    matrix = matrix + sparse.identity(n) * 1e-6
    out = img.copy()
    out[ys, xs] = splu(matrix.tocsc()).solve(rhs)
    a = mask[..., None]
    FILLS[key] = img * (1 - a) + out * a
    return FILLS[key].copy()


class Face:
    def __init__(self, src):
        self.src = src                  # the painted plate, float RGB
        self.img = src.copy()
        self.touched = np.zeros(src.shape[:2])

    def fork(self):
        f = Face(self.src)
        f.img, f.touched = self.img.copy(), self.touched.copy()
        return f

    def mark(self, mask):
        self.touched = np.maximum(self.touched, np.clip(mask, 0, 1))

    def erase(self, x0, x1, top, bottom, grow=5):
        m = band_mask(x0, x1, top, bottom, grow, 3)
        self.img = inpaint(self.img, m)
        self.mark(m)

    def lay(self, src_span, src_top, src_bottom, dst_span, dst_top, dst_bottom, paint=None, edge=1.4, source=None):
        """Lay the paint found between the source curves down between the destination curves."""
        source = self.src if source is None else source
        xs = np.linspace(*dst_span, 200)
        at, yy, xx = window(dst_span[0] - edge, dst_span[1] + edge, float(dst_top(xs).min()) - edge, float(dst_bottom(xs).max()) + edge)
        u = (xx - dst_span[0]) / (dst_span[1] - dst_span[0])
        x = src_span[0] + np.clip(u, 0, 1) * (src_span[1] - src_span[0])
        a, b = dst_top(xx), dst_bottom(xx)
        t = (yy - a) / np.maximum(b - a, 1e-3)
        y = src_top(x) + np.clip(t, 0, 1) * (src_bottom(x) - src_top(x))
        alpha = np.clip(np.minimum(yy - a, b - yy) / edge + 0.5, 0, 1) * np.clip(np.minimum(xx - dst_span[0], dst_span[1] - xx) / edge + 0.5, 0, 1)
        alpha *= np.clip((b - a) / 1.5, 0, 1)
        colour = sample(source, x, y)
        if paint:
            colour = paint(colour)
        self.img[at] = self.img[at] * (1 - alpha[..., None]) + colour * alpha[..., None]
        self.touched[at] = np.maximum(self.touched[at], alpha)

    def polygon(self, points, draw):
        """Antialiased coverage of something drawn with PIL, at 4x, over just the area it needs."""
        p = np.array(points, float)
        xa, ya = np.maximum(p.min(0).astype(int) - 24, 0)
        xb, yb = np.minimum(p.max(0).astype(int) + 24, 1024)
        layer = Image.new("L", (int(xb - xa) * 4, int(yb - ya) * 4), 0)
        draw(ImageDraw.Draw(layer), (p - [xa, ya]) * 4)
        return (slice(ya, yb), slice(xa, xb)), np.array(layer.resize((int(xb - xa), int(yb - ya)), Image.LANCZOS), float) / 255

    def over(self, at, a, colour):
        self.img[at] = self.img[at] * (1 - a[..., None]) + np.array(colour, float) * a[..., None]
        self.touched[at] = np.maximum(self.touched[at], a)

    def stroke(self, points, width, colour=INK, taper=True):
        """A brush line through plate points, thick in the middle and thinning to nothing."""
        p = np.array(points, float)
        if np.all(np.diff(p[:, 0]) > 0):
            xs = np.linspace(p[0, 0], p[-1, 0], 220)
            p = np.stack([xs, PchipInterpolator(p[:, 0], p[:, 1])(xs)], 1)

        def draw(d, q):
            for i in range(len(q) - 1):
                t = (i + 0.5) / (len(q) - 1)
                w = width * 4 * (0.25 + 0.75 * np.sin(np.pi * t) ** 0.6 if taper else 1)
                d.line([tuple(q[i]), tuple(q[i + 1])], fill=255, width=max(1, int(w)))
                for x, y in (q[i], q[i + 1]):
                    d.ellipse([x - w / 2, y - w / 2, x + w / 2, y + w / 2], fill=255)
        self.over(*self.polygon(p, draw), colour)

    def shape(self, points, fill, line=0.0):
        self.over(*self.polygon(points, lambda d, q: d.polygon([tuple(v) for v in q], fill=255)), fill)
        if line:
            self.stroke(list(points) + [points[0]], line, taper=False)


def shift(curve, fn):
    """The same curve moved down by fn(x)."""
    xs = np.linspace(curve.x0, curve.x1, 24)
    return Curve(np.stack([xs, curve(xs) + fn(xs)], 1), plate=True)


# ============================================================================== eyes
class Eye:
    """top: upper edge of the lash line; lid: its lower edge (where the white starts); low: the lower edge of the eye."""

    def __init__(self, top, lid, low, inner):
        self.top, self.lid, self.low, self.inner = Curve(top), Curve(lid), Curve(low), inner      # inner: +1 if the nose is at larger x
        self.span = (self.top.x0, self.top.x1)
        self.mid = (self.lid.x0 + self.lid.x1) / 2
        self.open = float(self.low(self.mid) - self.lid(self.mid))

    def toward_nose(self, x):
        u = (x - self.span[0]) / (self.span[1] - self.span[0])
        return np.clip(u if self.inner > 0 else 1 - u, 0, 1)

    def lower_lid(self, face, outer, inner):
        """Bring the upper lid down (positive) by these fractions of the eye's height at its two corners."""
        ends = lambda x: np.clip(np.sin(np.pi * np.clip((x - self.span[0]) / (self.span[1] - self.span[0]), 0, 1)) * 1.6, 0, 1)
        drop = lambda x: (outer + (inner - outer) * self.toward_nose(x)) * self.open * ends(x)
        crease = shift(self.top, lambda x: -34 * ends(x) - 2)
        new_top, new_lid = shift(self.top, drop), shift(self.lid, drop)
        # the skin of the lid stretches, the lashes ride down on it unchanged
        face.lay(self.span, crease, self.top, self.span, crease, new_top)
        face.lay(self.span, self.top, self.lid, self.span, new_top, new_lid)

    def close(self, face, sag=0.72, weight=0.7):
        """Shut: skin over the eye, and the painted lash line laid where the lids meet."""
        face.erase(*self.span, self.top, shift(self.low, lambda x: 14 + 0 * x), grow=11)
        u = lambda x: np.clip((x - self.span[0]) / (self.span[1] - self.span[0]), 0, 1)
        left, right = float(self.lid(self.span[0])), float(self.lid(self.span[1]))
        deep = float(self.lid(self.mid)) + self.open * sag
        xs = np.linspace(*self.span, 24)
        arc = left + (right - left) * u(xs) + (deep - (left + right) / 2) * np.sin(np.pi * u(xs)) ** 0.85
        seam = Curve(np.stack([xs, arc], 1), plate=True)
        thick = lambda x: (self.lid(x) - self.top(x)) * weight
        face.lay(self.span, self.top, self.lid, self.span, shift(seam, lambda x: -thick(x)), seam)
        for at, out, down, width in ((0.04, 13, 3, 5.5), (0.16, 9, 11, 4.5), (0.3, 4, 13, 3.6)):     # lashes off the outer corner
            x = self.span[0] + (self.span[1] - self.span[0]) * (at if self.inner > 0 else 1 - at)
            y = float(seam(x)) - 3
            face.stroke([(x, y), (x - self.inner * out * 0.55, y + down * 0.45), (x - self.inner * out, y + down)][:: -int(self.inner)], width, taper=False)

    def squeeze(self, face):
        """Screwed up in pain: a tight wince using the painted lash line."""
        face.erase(*self.span, self.top, shift(self.low, lambda x: 14 + 0 * x), grow=11)
        y = float(self.lid(self.mid)) + self.open * 0.44
        w = (self.span[1] - self.span[0]) * 0.30
        tip, tail = self.mid + self.inner * w, self.mid - self.inner * w
        # Soft tapered lash strokes in dark ink-brown instead of harsh stick chevrons
        lash_ink = np.array([46, 18, 20], float)
        for dy, width in ((-self.open * 0.30, 8.5), (self.open * 0.24, 6.5)):
            face.stroke([(tail, y + dy), (self.mid, y + dy * 0.28), (tip, y)][:: int(self.inner)], width, lash_ink)


# ============================================================================== mouths
class Mouth:
    """Upper lip between u0 and u1, lower lip between l1 and l0 (both drawn wide open in the original)."""

    def __init__(self, u0, u1, l1, l0):
        self.u0, self.u1, self.l1, self.l0 = map(Curve, (u0, u1, l1, l0))
        self.span = (self.u0.x0, self.u0.x1)
        self.cx = (self.span[0] + self.span[1]) / 2

    def erase(self, face):
        face.erase(*self.span, self.u0, shift(self.l0, lambda x: 7 + 0 * x), grow=9)

    def seam(self, y, corners, middle=0.0, right=0.0, width=1.0):
        """The line the lips meet on: height y, corner lift (negative = up), bow in the middle, a smirking corner."""
        half = (self.span[1] - self.span[0]) / 2 * width
        xs = np.linspace(self.cx - half, self.cx + half, 17)
        u = (xs - self.cx) / half
        ys = y + corners * u ** 2 + middle * (1 - u ** 2) + right * np.clip(u, 0, 1) ** 2
        return Curve(np.stack([xs, ys], 1), plate=True)

    def lips(self, face, seam, gap=None, upper=1.0, lower=1.0, paint=None, rim=None):
        """Put both painted lips down against a seam; `gap(x)` holds them apart. Returns the two inner edges."""
        span = (seam.x0, seam.x1)
        to_src = lambda x: self.span[0] + (x - span[0]) / (span[1] - span[0]) * (self.span[1] - self.span[0])
        fade = lambda x: np.clip(np.sin(np.pi * np.clip((x - span[0]) / (span[1] - span[0]), 0, 1)) * 3, 0, 1)
        g = gap or (lambda x: 0 * x)
        upper_edge, lower_edge = shift(seam, lambda x: -g(x) * 0.4), shift(seam, lambda x: g(x) * 0.6)
        up = shift(upper_edge, lambda x: -(self.u1(to_src(x)) - self.u0(to_src(x))) * upper * fade(x) - 1)
        down = shift(lower_edge, lambda x: (self.l0(to_src(x)) - self.l1(to_src(x))) * lower * fade(x) + 1)
        face.lay(self.span, self.l1, self.l0, span, lower_edge, down, paint)
        face.lay(self.span, self.u0, self.u1, span, up, upper_edge, paint)
        if rim is not None:
            xs = np.linspace(span[0] + 2, span[1] - 2, 23)
            face.stroke(list(zip(xs, up(xs) + 0.5)), 3.0, rim, taper=False)
            face.stroke(list(zip(xs, down(xs) - 0.5)), 3.4, rim)
        return upper_edge, lower_edge

    def closed(self, face, y, corners, middle=0.0, right=0.0, width=1.0, upper=1.0, lower=1.0, paint=None, line=4.5, ink=INK, rim=None):
        self.erase(face)
        seam = self.seam(y, corners, middle, right, width)
        self.lips(face, seam, upper=upper, lower=lower, paint=paint, rim=ink if rim is None else rim)
        xs = np.linspace(seam.x0, seam.x1, 11)
        face.stroke(list(zip(xs, seam(xs))), line, ink)

    def clenched(self, face, y, corners, opening, width=1.0, paint=None, ink=INK):
        """Lips drawn back off shut teeth."""
        self.erase(face)
        seam = self.seam(y, corners, 0, 0, width)
        half = (seam.x1 - seam.x0) / 2
        gap = lambda x: opening * np.clip(1 - ((x - self.cx) / half) ** 2, 0, 1) ** 0.45
        xs = np.linspace(seam.x0, seam.x1, 25)
        top, bottom = seam(xs) - gap(xs) * 0.35, seam(xs) + gap(xs) * 0.55
        inner = slice(2, -2)
        tx, ttop, tbot = xs[inner], top[inner], bottom[inner]
        face.shape(list(zip(tx, ttop)) + list(zip(tx[::-1], tbot[::-1])), (244, 238, 232))
        # Subtle upper-lip shadow and gentle bite line (no harsh grid bars)
        face.shape(list(zip(tx, ttop)) + list(zip(tx[::-1], (ttop + gap(tx) * 0.18)[::-1])), (218, 206, 202))
        bite = seam(tx) + gap(tx) * 0.10
        face.stroke(list(zip(tx[1:-1], bite[1:-1])), 1.8, np.array([175, 148, 148], float))
        self.lips(face, seam, gap=gap, upper=0.72, lower=0.68, paint=paint, rim=None)
        face.stroke(list(zip(tx, ttop)), 2.2, ink)
        face.stroke(list(zip(tx, tbot)), 2.2, ink)


# ============================================================================== the fighters
def redhood(src):
    """Uses her own painted lips bent into each expression, keeping her painterly look."""
    eyes = [Eye([(0, 185), (60, 150), (140, 132), (220, 135), (300, 170), (360, 235), (392, 302)],
                [(45, 225), (110, 188), (200, 180), (280, 202), (340, 252), (380, 306)],
                [(45, 245), (100, 335), (180, 385), (270, 383), (340, 345), (380, 310)], 1),
            Eye([(768, 302), (800, 235), (860, 170), (950, 140), (1040, 145), (1120, 172), (1195, 178)],
                [(788, 306), (830, 248), (900, 202), (980, 190), (1060, 197), (1124, 232)],
                [(788, 312), (845, 365), (920, 387), (1000, 378), (1080, 335), (1124, 240)], -1)]
    # Sample her own painted upper and lower lips from face_plate.png (plate coords -> 2x grid coords)
    # l0 extends to 1148 (y=824) so erase() removes the entire painted lower lip & chin shadow (no 3rd lip!)
    mouth = Mouth([(320, 818), (410, 778), (505, 760), (582, 774), (660, 760), (755, 778), (844, 818)],
                  [(320, 822), (430, 814), (582, 810), (735, 814), (844, 822)],
                  [(320, 968), (430, 998), (582, 1008), (735, 998), (844, 968)],
                  [(320, 974), (420, 1086), (520, 1138), (582, 1148), (645, 1138), (745, 1086), (844, 974)])
    y = 706
    ink = np.array([72, 16, 22], float)
    closed = lambda f, corners, middle=0.0, **more: mouth.closed(f, y, corners, middle, ink=ink, rim=None, line=3.6, **more)

    def parted(f):
        """Lips apart over a dark mouth, a line of upper teeth showing."""
        mouth.erase(f)
        seam = mouth.seam(y - 4, 4, 0, 0, 0.92)
        gap = lambda x: 38 * np.clip(1 - ((x - mouth.cx) / ((seam.x1 - seam.x0) / 2)) ** 2, 0, 1) ** 0.6
        xs = np.linspace(seam.x0, seam.x1, 25)
        top, bottom = seam(xs) - gap(xs) * 0.4, seam(xs) + gap(xs) * 0.6
        f.shape(list(zip(xs, top)) + list(zip(xs[::-1], bottom[::-1])), (68, 16, 24))
        inner = slice(5, -5)
        f.shape(list(zip(xs[inner], top[inner] + 1)) + list(zip(xs[inner][::-1], (top + gap(xs) * 0.28)[inner][::-1])), (244, 234, 230))
        mouth.lips(f, seam, gap=gap, upper=0.95, lower=0.95, rim=None)
        f.stroke(list(zip(xs, top)), 2.4, ink)
        f.stroke(list(zip(xs, bottom)), 2.4, ink)

    mouths = {
        "base": lambda f: closed(f, 0, 0, width=0.92, upper=0.82, lower=0.62),
        "smile": lambda f: closed(f, -14, 4, width=0.98, upper=0.80, lower=0.62),
        "smirk": lambda f: closed(f, 2, 0, right=-18, width=0.92, upper=0.80, lower=0.62),
        "grit": lambda f: mouth.clenched(f, y, 6, 30, 0.92, ink=ink),
        "open": None,
        "frown": lambda f: closed(f, 16, -2, width=0.88, upper=0.80, lower=0.62),
        "hurt": lambda f: mouth.clenched(f, y + 2, 18, 38, 0.88, ink=ink),
        "kiss": lambda f: closed(f, 0, 0, width=0.56, upper=0.95, lower=0.72),
    }
    looks = {
        "base": lambda f: [e.lower_lid(f, -0.02, 0.14) for e in eyes],
        "shut": lambda f: [e.close(f) for e in eyes],
        "angry": lambda f: [e.lower_lid(f, -0.04, 0.40) for e in eyes],
        "wide": None,
        "squeeze": lambda f: [e.squeeze(f) for e in eyes],
    }
    return looks, mouths, []


class Grin:
    """A mouth painted wide open: inked top line `top`, bottom line `bottom`, upper teeth `teeth` px below the top."""

    def __init__(self, top, bottom, y, teeth=(9, 41)):
        self.outline, self.under, self.y, self.teeth = Curve(top), Curve(bottom), y, teeth
        self.span = (self.outline.x0, self.outline.x1)
        self.cx = (self.span[0] + self.span[1]) / 2
        self.line_top, self.line_bottom = shift(self.outline, lambda x: -4 + 0 * x), shift(self.outline, lambda x: 9 + 0 * x)

    def erase(self, f):
        f.erase(*self.span, shift(self.outline, lambda x: -2 + 0 * x), shift(self.under, lambda x: 14 + 0 * x), grow=15)

    def line(self, f, corners, middle, right=0.0, width=1.0, y=None):
        """Mouth shut: the painted upper lip line, bent."""
        self.erase(f)
        half = (self.span[1] - self.span[0]) / 2 * width
        xs = np.linspace(self.cx - half, self.cx + half, 15)
        u = (xs - self.cx) / half
        curve = Curve(np.stack([xs, (y or self.y) + corners * u ** 2 + middle * (1 - u ** 2) + right * np.clip(u, 0, 1) ** 2], 1), plate=True)
        thick = lambda x: np.clip(np.sin(np.pi * np.clip((x - curve.x0) / (curve.x1 - curve.x0), 0, 1)) * 2.2, 0.15, 1)
        f.lay(self.span, self.line_top, self.line_bottom, (curve.x0, curve.x1), shift(curve, lambda x: -8 * thick(x)), shift(curve, lambda x: 8 * thick(x)))
        return curve

    def stretched(self, f, down, width=1.0):
        """The painted mouth itself, pulled taller or narrower."""
        self.erase(f)
        outline, under, span = self.outline, self.under, self.span
        half = (span[1] - span[0]) / 2 * width
        new = (self.cx - half, self.cx + half)
        to_src = lambda x: span[0] + (x - new[0]) / (2 * half) * (span[1] - span[0])
        xs = np.linspace(*new, 24)
        top = Curve(np.stack([xs, outline(to_src(xs)) - 4], 1), plate=True)
        bottom = Curve(np.stack([xs, outline(to_src(xs)) + (under(to_src(xs)) - outline(to_src(xs))) * down + 6], 1), plate=True)
        f.lay(span, shift(outline, lambda x: -4 + 0 * x), shift(under, lambda x: 6 + 0 * x), new, top, bottom)

    def grit(self, f, corners, depth, width=0.86):
        """Teeth shut: the painted upper row, and its own mirror for the lower, framed cleanly."""
        self.erase(f)
        half = (self.span[1] - self.span[0]) / 2 * width
        xs = np.linspace(self.cx - half, self.cx + half, 25)
        u = (xs - self.cx) / half
        mid = self.y + 4 + corners * u ** 2
        gape = depth * np.clip(1 - u ** 2, 0, 1) ** 0.45
        up, down = Curve(np.stack([xs, mid - gape * 0.5], 1), plate=True), Curve(np.stack([xs, mid + gape * 0.5], 1), plate=True)
        centre = Curve(np.stack([xs, mid], 1), plate=True)
        first, last = shift(self.outline, lambda x: self.teeth[0] + 0 * x), shift(self.outline, lambda x: self.teeth[1] + 0 * x)
        at = (self.cx - half, self.cx + half)
        f.lay(self.span, first, last, at, up, centre)
        f.lay(self.span, last, first, at, centre, down)
        # Subtle bite line without harsh black vertical prison bars
        f.stroke(list(zip(xs[2:-2], mid[2:-2])), 2.2, np.array([150, 128, 128], float))
        f.stroke(list(zip(xs, up(xs))), 4.0, np.array([48, 18, 20], float))
        f.stroke(list(zip(xs, down(xs))), 4.0, np.array([48, 18, 20], float))

    def small_o(self, f, y):
        self.erase(f)
        # Soft lip-toned ring around a small pursed opening instead of a flat black dot
        f.shape([(self.cx + 22 * np.cos(a), y + 18 * np.sin(a)) for a in np.linspace(0, 2 * np.pi, 24, endpoint=False)], (210, 132, 122))
        f.shape([(self.cx + 10 * np.cos(a), y + 10 * np.sin(a)) for a in np.linspace(0, 2 * np.pi, 24, endpoint=False)], (64, 18, 22), line=2.4)

    def smirk(self, f, y):
        curve = self.line(f, -2, 8, right=-34, width=0.74, y=y)
        x = curve.x1
        f.stroke([(x - 4, float(curve(x)) - 12), (x + 4, float(curve(x))), (x + 2, float(curve(x)) + 12)], 5)        # dimple


def pan(src):
    """His own painted grin is the resting face; the lids come down for the sly, pleased-with-himself look."""
    eyes = [Eye([(0, 130), (60, 70), (140, 38), (220, 42), (300, 90), (345, 150), (375, 215)],
                [(8, 165), (60, 112), (140, 82), (220, 85), (290, 130), (340, 185), (368, 222)],
                [(8, 190), (70, 255), (150, 290), (240, 295), (320, 275), (368, 232)], 1),
            Eye([(820, 215), (850, 155), (900, 90), (980, 42), (1060, 38), (1140, 70), (1200, 130)],
                [(826, 222), (855, 185), (910, 128), (980, 85), (1060, 82), (1140, 112), (1192, 165)],
                [(826, 232), (875, 275), (955, 295), (1045, 290), (1130, 255), (1192, 190)], -1)]
    grin = Grin([(196, 792), (260, 766), (380, 748), (500, 740), (600, 738), (700, 742), (820, 750), (940, 768), (1004, 794)],
                [(196, 800), (260, 902), (350, 988), (450, 1042), (600, 1064), (750, 1046), (850, 992), (940, 892), (1004, 798)], 664)
    mouths = {
        "base": lambda f: grin.line(f, -8, 6, right=-14, width=0.76, y=664),
        "smile": None,
        "smirk": lambda f: grin.smirk(f, 664),
        "shut": lambda f: grin.line(f, -8, 10, width=0.7, y=664),
        "grit": lambda f: grin.grit(f, -8, 56, 0.8),
        "open": lambda f: grin.stretched(f, 1.18, 0.94),
        "frown": lambda f: grin.line(f, 22, -6, width=0.6, y=668),
        "hurt": lambda f: grin.grit(f, 20, 52, 0.8),
        "kiss": lambda f: grin.small_o(f, 668),
    }
    looks = {
        "base": lambda f: [e.lower_lid(f, 0.02, 0.10) for e in eyes],
        "shut": lambda f: [e.close(f, 0.8, 0.8) for e in eyes],
        "angry": lambda f: [e.lower_lid(f, 0.04, 0.36) for e in eyes],
        "wide": None,
        "squeeze": lambda f: [e.squeeze(f) for e in eyes],
    }
    return looks, mouths, []


def goldilocks(src):
    """Their face is right as painted: only the other expressions are made."""
    grid = lambda pts: [(x - 200, y - 240) for x, y in pts]            # read from the wider grid over the eyes
    up = lambda pts: [(x, y - 240) for x, y in pts]
    eyes = [Eye(grid([(0, 290), (60, 248), (120, 215), (200, 204), (300, 226), (400, 272), (478, 388)]),
                grid([(20, 330), (120, 298), (200, 258), (260, 254), (340, 274), (420, 312), (478, 392)]),
                grid([(20, 352), (130, 462), (220, 496), (300, 494), (380, 468), (440, 442), (480, 398)]), 1),
            Eye(up([(762, 360), (800, 270), (880, 200), (960, 184), (1050, 190), (1120, 228), (1200, 300)]),
                up([(765, 368), (820, 290), (890, 236), (950, 228), (1050, 238), (1110, 272), (1180, 330)]),
                up([(765, 388), (820, 442), (900, 472), (980, 478), (1060, 458), (1120, 422), (1180, 335)]), -1)]
    grin = Grin([(130, 702), (230, 690), (330, 668), (470, 654), (590, 650), (700, 660), (820, 672), (975, 690)],
                [(136, 735), (220, 872), (320, 1000), (430, 1060), (560, 1072), (700, 1048), (800, 985), (900, 850), (968, 705)], 626, teeth=(14, 40))
    mouths = {
        "base": lambda f: grin.line(f, -10, 8, width=0.72, y=626),
        "smile": None,
        "smirk": lambda f: grin.smirk(f, 626),
        "shut": lambda f: grin.line(f, -12, 10, width=0.68, y=628),
        "grit": lambda f: grin.grit(f, -6, 54, 0.78),
        "open": lambda f: grin.stretched(f, 1.08, 0.88),
        "frown": lambda f: grin.line(f, 22, -6, width=0.58, y=630),
        "hurt": lambda f: grin.grit(f, 20, 50, 0.78),
        "kiss": lambda f: grin.small_o(f, 632),
    }
    looks = {
        "base": None,
        "shut": lambda f: [e.close(f, 0.62, 0.62) for e in eyes],
        "angry": lambda f: [e.lower_lid(f, 0.02, 0.36) for e in eyes],
        "wide": None,
        "squeeze": lambda f: [e.squeeze(f) for e in eyes],
    }
    return looks, mouths, []


def snowwhite(src):
    """Also right as painted; one eye is all her hair leaves showing."""
    eyes = [Eye([(0, 152), (60, 124), (140, 116), (200, 128), (300, 168), (360, 228), (420, 274)],
                [(0, 204), (60, 188), (140, 166), (230, 176), (300, 212), (360, 250), (410, 278)],
                [(0, 292), (60, 348), (140, 380), (220, 374), (290, 346), (340, 310), (410, 282)], 1)]
    mouth = Mouth([(335, 940), (420, 910), (520, 866), (600, 890), (660, 864), (760, 902), (870, 935)],
                  [(335, 942), (450, 952), (600, 962), (700, 954), (800, 946), (870, 937)],
                  [(335, 943), (450, 958), (600, 974), (750, 956), (870, 938)],
                  [(335, 945), (420, 1012), (500, 1082), (600, 1100), (700, 1082), (780, 1012), (870, 940)])
    y = 722
    soft = dict(ink=np.array([70, 26, 34], float), upper=1.0, lower=1.0)
    closed = lambda f, corners, middle=0.0, **more: mouth.closed(f, y, corners, middle, **{**soft, **more})

    def parted(f):
        """Lips apart over a dark mouth, a line of upper teeth showing."""
        mouth.erase(f)
        seam = mouth.seam(y - 6, 4, 0, 0, 0.9)
        gap = lambda x: 40 * np.clip(1 - ((x - mouth.cx) / ((seam.x1 - seam.x0) / 2)) ** 2, 0, 1) ** 0.6
        xs = np.linspace(seam.x0, seam.x1, 25)
        top, bottom = seam(xs) - gap(xs) * 0.4, seam(xs) + gap(xs) * 0.6
        f.shape(list(zip(xs, top)) + list(zip(xs[::-1], bottom[::-1])), (74, 20, 30))
        inner = slice(5, -5)
        f.shape(list(zip(xs[inner], top[inner] + 1)) + list(zip(xs[inner][::-1], (top + gap(xs) * 0.26)[inner][::-1])), (246, 236, 232))
        mouth.lips(f, seam, gap=gap, upper=1.0, lower=1.0, rim=soft["ink"])

    mouths = {
        "base": None,
        "smile": lambda f: closed(f, -13, 5),
        "smirk": lambda f: closed(f, 2, 0, right=-20),
        "shut": None,
        "grit": lambda f: mouth.clenched(f, y - 2, 6, 30, 0.9, ink=soft["ink"]),
        "open": parted,
        "frown": lambda f: closed(f, 16, -3, width=0.92),
        "hurt": lambda f: mouth.clenched(f, y + 2, 20, 40, 0.86, ink=soft["ink"]),
        "kiss": lambda f: closed(f, 0, 0, width=0.6, upper=1.15, lower=1.1),
    }
    # her painted art shows one eye, the model shows two: a painted blink or squint shut only one of them and read
    # as a wink, so her eyes stay as modelled
    looks = {
        "base": None,
        "shut": None,
        "angry": None,
        "wide": None,
        "squeeze": None,
    }
    return looks, mouths, []


def star(src):
    """Asleep: eyes shut and lips closed. They only open when something wakes her."""
    eyes = [Eye([(0, 232), (60, 200), (150, 186), (250, 194), (330, 226), (368, 262), (390, 322)],
                [(0, 268), (80, 254), (130, 262), (210, 262), (290, 256), (345, 292), (382, 324)],
                [(0, 292), (80, 346), (150, 372), (250, 370), (320, 348), (382, 328)], 1),
            Eye([(766, 330), (800, 256), (870, 194), (960, 188), (1050, 198), (1125, 228), (1200, 244)],
                [(782, 326), (832, 268), (880, 262), (965, 256), (1060, 258), (1140, 272), (1188, 290)],
                [(782, 332), (832, 352), (905, 374), (1000, 374), (1085, 346), (1188, 298)], -1)]
    mouth = Mouth([(270, 895), (345, 890), (430, 872), (515, 862), (580, 870), (660, 858), (750, 876), (830, 902), (884, 893)],
                  [(270, 899), (380, 930), (500, 910), (580, 906), (680, 910), (780, 928), (884, 897)],
                  [(270, 900), (380, 956), (500, 966), (600, 968), (700, 962), (800, 944), (884, 898)],
                  [(270, 902), (340, 975), (430, 1062), (520, 1097), (620, 1102), (720, 1082), (800, 1022), (884, 900)])
    y = 710
    soft = dict(ink=np.array([112, 44, 44], float), width=0.78, upper=0.9, lower=0.82)
    closed = lambda f, corners, middle=0.0, **more: mouth.closed(f, y, corners, middle, **{**soft, **more})
    mouths = {
        "base": lambda f: closed(f, -2, 2),
        "smile": lambda f: closed(f, -12, 5, width=0.88),
        "smirk": lambda f: closed(f, 0, 0, right=-16),
        "grit": lambda f: mouth.clenched(f, y, 4, 30, 0.82, ink=soft["ink"]),
        "open": None,
        "frown": lambda f: closed(f, 15, -3),
        "hurt": lambda f: mouth.clenched(f, y + 2, 18, 40, 0.8, ink=soft["ink"]),
        "kiss": lambda f: closed(f, 0, 0, width=0.42, upper=1.2, lower=1.2),        # a little sleeping "o"
    }
    looks = {
        "base": lambda f: [e.close(f, 0.74, 0.46) for e in eyes],
        "shut": lambda f: [e.close(f, 0.74, 0.46) for e in eyes],
        "angry": lambda f: [e.lower_lid(f, 0.16, 0.38) for e in eyes],
        "wide": None,
        "squeeze": lambda f: [e.squeeze(f) for e in eyes],
    }

    def spot(f):
        """Flecks the model maker left on her nose."""
        yy, xx = np.mgrid[0:1024, 0:1024]
        dots = ((xx - 481) ** 2 + (yy - 489) ** 2 < 19 ** 2) | ((xx - 508) ** 2 + (yy - 545) ** 2 < 12 ** 2) | ((xx - 464) ** 2 + (yy - 670) ** 2 < 15 ** 2)
        blob = np.array(Image.fromarray(np.uint8(dots * 255)).filter(ImageFilter.GaussianBlur(3)), float) / 255
        f.img = inpaint(f.img, blob)
        f.mark(blob)

    return looks, mouths, [spot]


FIGHTERS = {"redhood": redhood, "pan": pan, "star": star, "goldilocks": goldilocks, "snowwhite": snowwhite}
# Shape keys the game may still bend for a painted fighter (None = all of them: brow shapes only).
KEEP = {"goldilocks": ["browsangry"], "snowwhite": []}


def crop(face, rect):
    """The rectangle as RGBA: solid where paint was changed, clear elsewhere so the model's own shows."""
    x0, y0, x1, y1 = rect
    alpha = Image.fromarray(np.uint8(face.touched[y0:y1, x0:x1] * 255)).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(1.6))
    rgb = Image.fromarray(np.uint8(np.clip(face.img[y0:y1, x0:x1], 0, 255)))
    rgb.putalpha(alpha)
    return rgb


def build(name):
    work = ROOT / "assets" / "work" / name
    info = json.loads((work / "face_plate.json").read_text())
    plate = np.array(Image.open(work / "face_plate.png").convert("RGBA"), float)
    src = plate[..., :3]
    looks, mouths, fixes = FIGHTERS[name](src)
    base = Face(src)
    for fix in fixes:
        fix(base)
    out = ROOT / "public" / "faces"
    out.mkdir(parents=True, exist_ok=True)
    data, previews = {}, {}
    for part, rect, sheet_of, columns in (("eyes", EYES, looks, 1), ("mouth", MOUTH, mouths, 2)):
        w, h = rect[2] - rect[0], rect[3] - rect[1]
        made, cells = [], {}
        for key, fn in sheet_of.items():
            face = base.fork()
            if fn:
                fn(face)
            previews[(part, key)] = face
            if not face.touched.any():
                cells[key] = -1
                continue
            cells[key] = len(made)
            made.append(crop(face, rect))
        rows = -(-len(made) // columns)
        sheet = Image.new("RGBA", (w * columns, h * rows), (0, 0, 0, 0))
        for i, im in enumerate(made):
            sheet.paste(im, ((i % columns) * w, (i // columns) * h))
        sheet.save(out / f"{name}_{part}.webp", quality=92, method=6, exact=True)
        unit = info["size"] / info["px"]
        head_x = lambda u: round((u - info["px"] / 2) * unit, 5)
        head_y = lambda v: round(info["lift"] + (info["px"] / 2 - v) * unit, 5)
        data[part] = {"rect": [head_x(rect[0]), head_y(rect[3]), head_x(rect[2]), head_y(rect[1])], "columns": columns, "rows": rows, "cells": cells}
    data["keep"] = KEEP.get(name)
    (out / f"{name}.json").write_text(json.dumps(data))
    # cut the mouth's skin plate back to the lips and whiten the teeth (see trim.py)
    sys.path.insert(0, str(Path(__file__).parent))
    from trim import trim
    trim(name)

    # one picture of every expression, to look at
    view = (232, 252, 792, 879)
    keys = list(mouths)
    sheet = Image.new("RGB", (5 * 400, 2 * 448), (130, 130, 140))
    mood = {"base": "base", "smile": "base", "smirk": "base", "shut": "base", "grit": "angry", "open": "wide", "frown": "shut", "hurt": "squeeze", "kiss": "shut"}
    for i, key in enumerate(keys):
        eyes, mouth_face = previews[("eyes", mood[key])], previews[("mouth", key)]
        img = base.img.copy()
        for face, rect in ((eyes, EYES), (mouth_face, MOUTH)):
            x0, y0, x1, y1 = rect
            patch = np.array(crop(face, rect), float)
            a = patch[..., 3:] / 255
            img[y0:y1, x0:x1] = img[y0:y1, x0:x1] * (1 - a) + patch[..., :3] * a
        tile = Image.fromarray(np.uint8(np.clip(img, 0, 255))).crop(view).resize((400, 448), Image.LANCZOS)
        ImageDraw.Draw(tile).text((8, 8), f"{key} / {mood[key]}", fill=(0, 0, 0))
        sheet.paste(tile, ((i % 5) * 400, (i // 5) * 448))
    sheet.save(work / "face_preview.png")
    print(name, {k: data[k]["cells"] for k in ("eyes", "mouth")})


for name in sys.argv[1:]:
    FILLS.clear()
    SKIN[0] = PALE if name == "snowwhite" else WARM
    build(name)
