"""Warm up skin that the model maker left chalk white (Snow White's thighs).

Config: "paint": {"z": [lowest, highest], "xmax": half width, "face": [x, z]} - the skin inside that slab is
pulled toward the colour of the cheek at "face". Only warm pale pixels change, so white and blue cloth stays.
"""
import numpy as np


def mouth(mesh, cfg):
    """Repaint a modelled-open mouth by position on the face: clean teeth, tongue, dark throat and tidy lips.
    Config: "mouth": {"centre": [x, z], "width": half width, "up": height, "down": height} in metres."""
    me = mesh.data
    img = next(n.image for n in me.materials[0].node_tree.nodes if n.type == "TEX_IMAGE")
    w, h = img.size
    px = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    px = px.reshape(h, w, 4)
    uvs = me.uv_layers.active.data
    co = np.array([v.co for v in me.vertices])
    (cx, cz), hw, up, down = cfg["centre"], cfg["width"], cfg["up"], cfg["down"]
    where = np.full((h, w, 3), np.nan, dtype=np.float32)              # the 3D point under each texel
    for poly in me.polygons:
        pts = co[list(poly.vertices)]
        c = pts.mean(0)
        if c[1] > -0.02 or abs(c[0] - cx) > hw * 2 or not cz - down * 2 < c[2] < cz + up * 2:
            continue
        uv = np.array([uvs[i].uv for i in poly.loop_indices]) % 1.0 * [w - 1, h - 1]
        for k in range(1, len(uv) - 1):
            t, q = uv[[0, k, k + 1]], pts[[0, k, k + 1]]
            lo = np.clip(np.floor(t.min(0)).astype(int) - 1, 0, [w - 1, h - 1])
            hi = np.clip(np.ceil(t.max(0)).astype(int) + 1, 0, [w - 1, h - 1])
            xs, ys = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1))
            a, b, d_ = t
            d = (b[1] - d_[1]) * (a[0] - d_[0]) + (d_[0] - b[0]) * (a[1] - d_[1])
            if abs(d) < 1e-9:
                continue
            l1 = ((b[1] - d_[1]) * (xs - d_[0]) + (d_[0] - b[0]) * (ys - d_[1])) / d
            l2 = ((d_[1] - a[1]) * (xs - d_[0]) + (a[0] - d_[0]) * (ys - d_[1])) / d
            l3 = 1 - l1 - l2
            inside = (l1 >= -0.08) & (l2 >= -0.08) & (l3 >= -0.08)
            where[ys[inside], xs[inside]] = (l1[..., None] * q[0] + l2[..., None] * q[1] + l3[..., None] * q[2])[inside]
    x, z = where[..., 0] - cx, where[..., 2] - cz
    seen = ~np.isnan(x)
    u = np.where(seen, x / hw, 9)
    z = np.where(seen, z, 9)
    arch = np.sqrt(np.clip(1 - u * u, 0, 1))
    top, bottom = up * (0.35 + 0.65 * arch), -down * arch
    inner = (np.abs(u) < 1) & (z <= top) & (z >= bottom)
    rgb = px[..., :3]
    lips = ((u / 1.18) ** 2 + (z / np.where(z > 0, up * 1.5, down * 1.22)) ** 2 < 1) & ~inner
    red = (rgb[..., 0] - rgb[..., 1] > 0.14) & (rgb[..., 0] < 0.75)
    lip = np.median(rgb[lips & red], axis=0)
    speck = lips & (rgb[..., 1] > 0.55) & ((u / 0.95) ** 2 + (z / (down * 1.1)) ** 2 < 1)       # white flecks on the lips
    rgb[speck & (z < 0)] = lip
    set_ = lambda mask, colour: rgb.__setitem__(mask, colour)
    set_(inner, (0.27, 0.07, 0.08))                                                 # throat
    tongue = inner & ((x / (hw * 0.66)) ** 2 + ((z - bottom * 0.62) / (down * 0.45)) ** 2 < 1)
    set_(tongue, (0.74, 0.34, 0.36))
    set_(tongue & (np.abs(x) < hw * 0.035), (0.62, 0.25, 0.28))
    upper = inner & (top - z < up * 0.8 * (1 - 0.4 * u * u)) & (np.abs(u) < 0.86)
    set_(upper, (0.96, 0.94, 0.90))
    set_(upper & (top - z < up * 0.1), (0.78, 0.72, 0.70))                          # shade under the lip
    set_(inner & (z - bottom < down * 0.17) & (np.abs(u) < 0.55), (0.86, 0.83, 0.80))
    set_(inner & (((z > top - 0.0007) | (z < bottom + 0.0007)) | (np.abs(u) > 0.93)), (0.20, 0.04, 0.05))
    img.pixels.foreach_set(px.ravel())
    img.pack()
    print(f"[paint] mouth: {int(inner.sum())} inner and {int(speck.sum())} lip pixels", flush=True)


def paint(mesh, cfg):
    if "mouth" in cfg:
        mouth(mesh, cfg["mouth"])
    if "z" not in cfg:
        return
    me = mesh.data
    img = next(n.image for n in me.materials[0].node_tree.nodes if n.type == "TEX_IMAGE")
    w, h = img.size
    px = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    px = px.reshape(h, w, 4)
    uvs = me.uv_layers.active.data
    co = np.array([v.co for v in me.vertices])

    def raster(mask, uv):
        p = uv * np.array([w - 1, h - 1])
        lo, hi = np.floor(p.min(0)).astype(int) - 1, np.ceil(p.max(0)).astype(int) + 1
        lo, hi = np.clip(lo, 0, [w - 1, h - 1]), np.clip(hi, 0, [w - 1, h - 1])
        xs, ys = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1))
        a, b, c = p
        d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(d) < 1e-9:
            return
        l1 = ((b[1] - c[1]) * (xs - c[0]) + (c[0] - b[0]) * (ys - c[1])) / d
        l2 = ((c[1] - a[1]) * (xs - c[0]) + (a[0] - c[0]) * (ys - c[1])) / d
        inside = (l1 >= -0.08) & (l2 >= -0.08) & (l1 + l2 <= 1.08)       # a little over, to cover the seams
        mask[ys[inside], xs[inside]] = True

    legs, cheek = np.zeros((h, w), bool), np.zeros((h, w), bool)
    low, high = cfg["z"]
    fx, fz = cfg["face"]
    for poly in me.polygons:
        centre = co[list(poly.vertices)].mean(0)
        uv = np.array([uvs[i].uv for i in poly.loop_indices]) % 1.0
        if low <= centre[2] <= high and abs(centre[0]) <= cfg["xmax"]:
            target = legs
        elif abs(centre[0] - fx) < 0.018 and abs(centre[2] - fz) < 0.015 and centre[1] < -0.04:
            target = cheek
        else:
            continue
        for k in range(1, len(uv) - 1):
            raster(target, uv[[0, k, k + 1]])

    rgb = px[..., :3]
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    skin = (r > 0.62) & (r >= g) & (r >= b + 0.004) & (r - np.minimum(g, b) < 0.32)        # warm and pale
    face = np.median(rgb[cheek & skin], axis=0)
    here = legs & skin
    have = np.median(rgb[here], axis=0)
    rgb[here] = np.clip(rgb[here] * (face / have), 0, 1)
    img.pixels.foreach_set(px.ravel())
    img.pack()
    print(f"[paint] {int(here.sum())} skin pixels {np.round(have, 3)} -> {np.round(face, 3)}", flush=True)
