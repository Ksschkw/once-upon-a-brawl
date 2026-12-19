"""Goldilocks's shorts, second coat. repaint_shorts.py judged cloth by its distance from the leg bones and missed what
hangs on the skirt's bones: a bare patch on the seat, a pale strip and a tan spot at the hip. Here cloth is whatever can be
seen from below inside the outline of the shorts, and every face that moves with the thighs above the hem.
python shorts_under.py <mesh.json> <texture in> <texture out.png>   (mesh.json: standing positions, uv, index, dominant bone)"""
import json, sys, numpy as np
from PIL import Image
d = json.load(open(sys.argv[1])); P = np.c_[np.array(d['pos']), np.ones(len(d['pos']))]
M = np.array([np.array(w).reshape(4, 4).T @ np.array(i).reshape(4, 4).T for w, i in zip(d['world'], d['inv'])])
J = np.array(d['j']).astype(int); W = np.array(d['w']); W = W / W.sum(1, keepdims=True)
V = np.einsum('vk,vkab,vb->va', W, M[J], P)[:, :3]; V = V - [0, V[:, 1].min(), 0]
dom = np.array(d['joints'])[J[np.arange(len(J)), W.argmax(1)]]
uv = np.array(d['uv']); F = np.array(d['index']).reshape(-1, 3)
T = np.asarray(Image.open(sys.argv[2]).convert('RGB')).astype(float) / 255; h, w = T.shape[:2]
HEM = 0.712
C = V[F].mean(1); leg = (np.isin(dom, ['LeftUpLeg', 'RightUpLeg', 'Hips'])[F].sum(1) >= 2) & (C[:, 1] > HEM)
near = (C[:, 1] > 0.5) & (C[:, 1] < 1.0) & (np.abs(C[:, 0]) < 0.4)


def spans(pts, H, Wd):
    """Every pixel of a triangle with its three weights."""
    x, y = pts[:, 0], pts[:, 1]
    x0, x1, y0, y1 = max(0, int(np.floor(x.min()))), min(Wd - 1, int(np.ceil(x.max()))), max(0, int(np.floor(y.min()))), min(H - 1, int(np.ceil(y.max())))
    D = (y[1] - y[2]) * (x[0] - x[2]) + (x[2] - x[1]) * (y[0] - y[2])
    if abs(D) < 1e-9 or x1 < x0 or y1 < y0: return None
    gx, gy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
    u = ((y[1] - y[2]) * (gx - x[2]) + (x[2] - x[1]) * (gy - y[2])) / D; v = ((y[2] - y[0]) * (gx - x[2]) + (x[0] - x[2]) * (gy - y[2])) / D
    m = (u >= -.02) & (v >= -.02) & (u + v <= 1.02)
    return gx[m], gy[m], np.c_[u[m], v[m], 1 - u[m] - v[m]]


# from below, leaving out the bare legs so they hide nothing
N = 1100; depth = np.full((N, N), 9.0); who = np.full((N, N), -1)
bare = np.isin(dom, ['LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg'])[F].any(1) & (C[:, 1] < HEM)
for f in np.flatnonzero(near & ~bare):
    s = spans(np.c_[V[F[f], 0], V[F[f], 2]] / 0.8 * N + N / 2, N, N)
    if not s: continue
    X, Y, B = s; z = B @ V[F[f], 1]; ok = z < depth[Y, X]
    depth[Y[ok], X[ok]] = z[ok]; who[Y[ok], X[ok]] = f
seen = who >= 0; uvp = np.zeros((N, N, 2)); ys, xs = np.nonzero(seen); uvp[ys, xs] = uv[F[who[ys, xs]]].mean(1)
col = T[np.clip((uvp[..., 1] * h).astype(int), 0, h - 1), np.clip((uvp[..., 0] * w).astype(int), 0, w - 1)]
dark = seen & (col.max(-1) < 0.2)
# the outline: the solid middle of the dark cloth (thin drawn lines dropped), with notches and holes in its edge filled
from scipy import ndimage as nd
gx, gy = np.meshgrid(np.arange(N), np.arange(N)); disc = lambda r: np.hypot(*np.mgrid[-r:r + 1, -r:r + 1]) <= r
solid = nd.binary_opening(dark & (np.abs(gx - N / 2) < 300) & (np.abs(gy - N / 2) < 300), disc(9)); lab, n = nd.label(solid)
solid = np.isin(lab, 1 + np.flatnonzero(nd.sum(solid, lab, range(1, n + 1)) > 3000))          # front and back
from scipy.spatial import Delaunay                      # shorts bulge outwards all round, so their outline is the hull of what is dark
ys, xs = np.nonzero(solid); shape = (Delaunay(np.c_[xs, ys][::7]).find_simplex(np.c_[gx.ravel(), gy.ravel()]) >= 0).reshape(N, N); shape = nd.binary_dilation(shape, disc(2))
Image.fromarray(np.dstack([shape, solid, dark]).astype('uint8') * 255).save(sys.argv[3].replace('.png', '_outline.png'))
under = np.zeros(len(F), bool); got, count = np.unique(who[shape & seen], return_counts=True); under[got[count > 2]] = True
under &= C[:, 1] < 0.9
# the last two spots, at the turn of the hips, marked by hand on a picture taken 70 degrees from below: x, y in pixels
from PIL import ImageDraw
paint = np.zeros((h, w), bool)
SPOTS = [[(226, 246), (245, 240), (260, 250), (260, 296), (236, 301), (228, 280)], [(618, 124), (662, 146), (690, 184), (702, 230), (682, 226), (650, 166), (614, 142)], [(398, 109), (442, 114), (442, 124), (398, 122)]]
H, Wd = 640, 900; Q = (V - [0, 0.47 * V[:, 1].max(), 0]) / V[:, 1].max(); a = np.radians(70)
Q = np.c_[Q[:, 0], Q[:, 1] * np.cos(a) - Q[:, 2] * np.sin(a), Q[:, 1] * np.sin(a) + Q[:, 2] * np.cos(a)]
K = C / V[:, 1].max(); part = (K[:, 1] > .36) & (K[:, 1] < .60) & (np.abs(K[:, 0]) < .16); U = Q[np.unique(F[part])]; sc = (H - 20) / np.ptp(U[:, 1])
marks = Image.new('L', (Wd * 4, H * 4)); [ImageDraw.Draw(marks).polygon([(x * 4, y * 4) for x, y in q], fill=1) for q in SPOTS]; marks = np.asarray(marks) > 0
dep = np.full(marks.shape, -9.0); at = np.zeros(marks.shape + (2,))
for f in np.flatnonzero(part):
    s = spans(np.c_[Wd / 2 + Q[F[f], 0] * sc, H - 10 - (Q[F[f], 1] - U[:, 1].min()) * sc] * 4, H * 4, Wd * 4)
    if not s: continue
    X, Y, B = s; z = B @ Q[F[f], 2]; ok = z > dep[Y, X]; dep[Y[ok], X[ok]] = z[ok]; at[Y[ok], X[ok]] = (B @ uv[F[f]])[ok]
got = at[marks & (dep > -9)]; paint[np.clip((got[:, 1] * h).astype(int), 0, h - 1), np.clip((got[:, 0] * w).astype(int), 0, w - 1)] = True
paint = nd.binary_dilation(paint, disc(2))
others = np.zeros((h, w), bool)
for f in range(len(F)):
    s = spans(uv[F[f]] * [w, h] - 0.5, h, w)
    if not s: continue
    x, y, B = s
    if leg[f] or under[f]:
        p = B @ V[F[f]]; a, b = (np.clip((p[:, q] / 0.8 * N + N / 2).round().astype(int), 0, N - 1) for q in (0, 2))
        ok = (p[:, 1] > HEM) & (leg[f] | (shape[b, a] & (p[:, 1] < depth[b, a] + 0.02)))
        paint[y[ok], x[ok]] = True; others[y[~ok], x[~ok]] = True
    else: others[y, x] = True
grown = paint.copy()
for _ in range(6):                                     # and past the edge of its patch of texture, so no pale seam shows from afar
    g = grown.copy(); g[1:] |= grown[:-1]; g[:-1] |= grown[1:]; g[:, 1:] |= grown[:, :-1]; g[:, :-1] |= grown[:, 1:]; grown = g & (~others | paint)
fix = grown & (T.max(-1) > 0.16); cloth = np.median(T[paint & (T.max(-1) < 0.16)], axis=0)
T[fix] = np.clip(cloth * (1 + 0.1 * (np.random.default_rng(7).random((h, w, 1)) - 0.5))[fix], 0, 1)
Image.fromarray((T * 255).round().astype('uint8')).save(sys.argv[3]); print('texels painted', int(fix.sum()), 'cloth', (cloth * 255).round())
