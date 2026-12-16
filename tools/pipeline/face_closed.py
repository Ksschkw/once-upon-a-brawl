"""Expression shapes for a model whose mouth is modelled shut: the lip line is cut so it can open onto a
dark inside with teeth. Called from mixamo_rig.py when a fighter's config has "faceClosed".
Shapes: open, smile, smirk, frown, angry, wide, hurt, blink, kiss.
"""
import bpy, bmesh, math, colorsys
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree


def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def colours(me):
    img = next(n.image for n in me.materials[0].node_tree.nodes if n.type == "TEX_IMAGE")
    w, h = img.size
    px = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    uvs = me.uv_layers.active.data
    out = [None] * len(me.vertices)
    for loop in me.loops:
        if out[loop.vertex_index] is None:
            uv = uvs[loop.index].uv.copy()
            i = (int((uv.y % 1) * (h - 1)) * w + int((uv.x % 1) * (w - 1))) * 4
            out[loop.vertex_index] = (colorsys.rgb_to_hsv(float(px[i]), float(px[i + 1]), float(px[i + 2])), uv)
    return out


def cut_lips(me, F):
    """Split the surface along the lip line. Returns the indices that belong to the lower lip's edge."""
    seam, hw = F["seamZ"], F["mouthHalfWidth"]
    bm = bmesh.new()
    bm.from_mesh(me)
    faces = [f for f in bm.faces
             if all(abs(v.co.x) < hw + 0.008 and seam - 0.018 < v.co.z < seam + 0.018 and v.co.y < F["lipBack"] for v in f.verts)]
    geom = set(faces)
    for f in faces:
        geom |= set(f.edges) | set(f.verts)
    cut = bmesh.ops.bisect_plane(bm, geom=list(geom), plane_co=(0, 0, seam), plane_no=(0, 0, 1), dist=1e-6)["geom_cut"]
    edges = [e for e in cut if isinstance(e, bmesh.types.BMEdge) and all(abs(v.co.x) < hw for v in e.verts)]
    bmesh.ops.split_edges(bm, edges=edges)
    bm.verts.index_update()
    lower = {v.index for v in bm.verts if abs(v.co.z - seam) < 2e-5 and v.link_faces
             and sum(f.calc_center_median().z for f in v.link_faces) / len(v.link_faces) < seam}
    bm.to_mesh(me)
    bm.free()
    me.update()
    print(f"[face] lip line cut: {len(edges)} edges, {len(lower)} lower-edge vertices", flush=True)
    return lower


def add_inside(mesh, F, tone):
    """A dark pocket and a strip of teeth behind the lips, painted with texels borrowed from her own texture."""
    me = mesh.data
    dark = min((c for c in tone if c), key=lambda c: c[0][2])[1]
    white = min((c for c in tone if c), key=lambda c: abs(c[0][2] - 0.84) + c[0][1])[1]        # off-white, not paper
    seam, hw, front = F["seamZ"], F["mouthHalfWidth"], F["lipY"]
    bm = bmesh.new()
    bm.from_mesh(me)
    uv = bm.loops.layers.uv.active
    deform = bm.verts.layers.deform.verify()
    head = mesh.vertex_groups["Head"].index
    def quad(points, colour):
        verts = [bm.verts.new(p) for p in points]
        for v in verts:
            v[deform][head] = 1.0
        for loop in bm.faces.new(verts).loops:
            loop[uv].uv = colour
    skin = [v.co.copy() for v in me.vertices]
    def surface(x):                                  # how far forward the lips are at this point across
        near = [p.y for p in skin if abs(p.x - x) < 0.004 and abs(p.z - seam) < 0.004 and p.y < F["lipBack"]]
        return min(near) if near else front + 0.012
    def strip(reach, near, far, z0, z1, colour, closed):
        xs = [-reach + 2 * reach * k / 10 for k in range(11)]
        ys = [surface(x) for x in xs]
        bow = lambda x: math.sqrt(max(0.0, 1 - 0.85 * (x / reach) ** 2))       # rounded towards the corners
        low = lambda x: z1 - (z1 - z0) * bow(x)
        for (xa, ya), (xb, yb) in zip(zip(xs, ys), zip(xs[1:], ys[1:])):
            at = lambda x, y, z: Vector((x, y, z))
            quad([at(xa, ya + far, low(xa)), at(xb, yb + far, low(xb)), at(xb, yb + far, z1), at(xa, ya + far, z1)], colour)
            if closed:                                # floor and roof of the pocket
                for za, zb in ((low(xa), low(xb)), (z1, z1)):
                    quad([at(xa, ya + near, za), at(xb, yb + near, zb), at(xb, yb + far, zb), at(xa, ya + far, za)], colour)
    strip(hw * 0.78, 0.007, 0.017, seam - 0.011, seam + 0.002, dark, True)
    strip(hw * 0.42, 0.0066, 0.0066, seam - 0.0022, seam + 0.0006, white, False)
    bm.to_mesh(me)
    bm.free()
    me.update()


# the visible eye: its upper and lower edge and the line the lids meet on, as (x, z) in metres
UPPER = [(-0.070, 1.6235), (-0.060, 1.626), (-0.048, 1.627), (-0.036, 1.625), (-0.026, 1.619), (-0.019, 1.612)]
LOWER = [(-0.070, 1.623), (-0.060, 1.609), (-0.050, 1.6026), (-0.038, 1.6026), (-0.030, 1.605), (-0.019, 1.612)]
SHUT = [(-0.070, 1.6135), (-0.050, 1.6065), (-0.035, 1.606), (-0.019, 1.6115)]
COLUMNS, ROWS = 16, 5


def along(line, x):
    if x <= line[0][0]:
        return line[0][1]
    for (x0, z0), (x1, z1) in zip(line, line[1:]):
        if x <= x1:
            return z0 + (z1 - z0) * (x - x0) / (x1 - x0)
    return line[-1][1]


def add_lids(mesh, F, tone):
    """Two skin flaps and a lash line, kept tucked inside the head. Returns a function that gives, for how
    far the eye is shut (0..1), where each of their vertices must go."""
    me = mesh.data
    original = [v.co.copy() for v in me.vertices]
    tree = BVHTree.FromPolygons(original, [tuple(p.vertices) for p in me.polygons])

    def surface(x, z):
        hit = tree.ray_cast(Vector((x, -1.0, z)), Vector((0, 1, 0)))[0]
        return hit.y if hit else F["lipY"]

    def texel(x, z):
        i = min((i for i, c in enumerate(tone) if c and original[i].y < -0.03),
                key=lambda i: (original[i].x - x) ** 2 + (original[i].z - z) ** 2)
        return tone[i][1]
    dark = min((c for c in tone if c), key=lambda c: c[0][2])[1]
    bm = bmesh.new()
    bm.from_mesh(me)
    uv = bm.loops.layers.uv.active
    deform = bm.verts.layers.deform.verify()
    head = mesh.vertex_groups["Head"].index
    xs = [-0.071 + 0.053 * k / (COLUMNS - 1) for k in range(COLUMNS)]
    patches = []                                      # (first index, rows, where(x, row, shut) -> (x, z, lift))

    def patch(rows, colour, where):
        grid = []
        for row in range(rows):
            line = []
            for x in xs:
                px, z, _ = where(x, row / (rows - 1), 0.0)
                v = bm.verts.new((px, surface(px, z) + 0.004, z))         # tucked away until a shape calls it
                v[deform][head] = 1.0
                line.append(v)
            grid.append(line)
        for top, bottom in zip(grid, grid[1:]):
            for k in range(COLUMNS - 1):
                face = bm.faces.new([top[k], bottom[k], bottom[k + 1], top[k + 1]])
                face.smooth = True
                for loop in face.loops:
                    loop[uv].uv = colour
        patches.append((rows, where))

    edge_u = lambda x, shut: along(UPPER, x) + 0.0015 + (along(SHUT, x) - along(UPPER, x) - 0.0015) * shut
    edge_l = lambda x, shut: along(LOWER, x) - 0.0015 + (along(SHUT, x) - along(LOWER, x) + 0.0015) * shut * shut * 0.9
    patch(ROWS, texel(-0.044, 1.630), lambda x, t, shut: (x, (along(UPPER, x) + 0.0022) * (1 - t) + edge_u(x, shut) * t, 0.0013))
    patch(ROWS, texel(-0.044, 1.598), lambda x, t, shut: (x, (along(LOWER, x) - 0.0022) * (1 - t) + edge_l(x, shut) * t, 0.0012))

    def lash(x, t, shut):
        thick = 0.0011 + 0.0012 * max(0.0, (-0.040 - x) / 0.031)          # heavier at the outer corner
        lift = 0.004 * max(0.0, (-0.062 - x) / 0.009)                     # and a small wing
        return x - lift * 0.8, edge_u(x, shut) + thick * (0.5 - t) + lift, 0.0019
    patch(2, dark, lash)

    bm.verts.index_update()
    total = sum(rows * COLUMNS for rows, _ in patches)
    first = len(bm.verts) - total
    bm.to_mesh(me)
    bm.free()
    me.update()

    def shut_by(amount):
        out, i = {}, first
        for rows, where in patches:
            for row in range(rows):
                for x in xs:
                    px, z, lift = where(x, row / (rows - 1), amount)
                    out[i] = Vector((px, surface(px, z) - lift, z))
                    i += 1
        return out
    return shut_by


def apply(mesh, F):
    me = mesh.data
    lower_edge = cut_lips(me, F)
    tone = colours(me)
    skin_count = len(me.vertices)
    add_inside(mesh, F, tone)
    shut_by = add_lids(mesh, F, tone)
    co = [v.co.copy() for v in me.vertices]
    seam, hw, chin = F["seamZ"], F["mouthHalfWidth"], F["chinZ"]
    ex, ez = F["eye"]
    bx, bz = F["brow"]
    lower = lambda i: i in lower_edge or co[i].z < seam - 2e-5
    face = [i for i in range(skin_count)
            if co[i].y < -0.02 and -0.078 < co[i].x < 0.05 and chin - 0.02 < co[i].z < bz + 0.02]

    def bump(p, x, z, rx, rz):
        return 1 - smooth(0.35, 1.0, math.hypot((p.x - x) / rx, (p.z - z) / rz))

    def move(out, x, z, rx, rz, offset):
        for i in face:
            w = bump(co[i], x, z, rx, rz)
            if w > 0:
                out[i] = out.get(i, Vector((0, 0, 0))) + Vector(offset) * w

    def opening(out, amount):
        for i in face:
            p = co[i]
            arch = math.sqrt(max(0.0, 1 - (p.x / hw) ** 2))                 # widest gap in the middle
            if lower(i):                                                     # lower lip and chin drop together
                near = smooth(seam - 0.014, seam - 0.002, p.z)               # at the lips the gap is an oval
                across = (1 - smooth(hw * 0.55, hw * 1.55, abs(p.x))) * (1 - near) + arch * near
                w = across * smooth(chin - 0.016, chin + 0.004, p.z)
                if w > 0:
                    out[i] = out.get(i, Vector((0, 0, 0))) + Vector((0, 0.002 * w, -amount * w))
            elif p.z < seam + 0.008:                                         # the upper lip lifts a little
                w = arch * (1 - smooth(seam, seam + 0.008, p.z))
                if w > 0:
                    out[i] = out.get(i, Vector((0, 0, 0))) + Vector((0, 0, amount * 0.14 * w))

    def corners(out, side, dz, spread):                                      # side -1 is her right, the visible one
        move(out, side * hw, seam, 0.017, 0.017, (side * spread, 0, dz))

    def lids(out, close, stretch=0.0):
        """Draw the lids over the eye; `stretch` opens it wider instead."""
        if close:
            for i, where in shut_by(close).items():
                out[i] = out.get(i, Vector((0, 0, 0))) + (where - co[i])
        if not stretch:
            return
        top, bottom = ez + 0.0095, ez - 0.0088
        for i in face:
            p = co[i]
            across = 1 - smooth(0.022, 0.037, abs(p.x - ex))
            if across <= 0 or p.z >= bz - 0.003 or p.z <= bottom - 0.01:
                continue
            if p.z >= top:
                dz = (top - ez) * stretch * (1 - smooth(top, bz - 0.003, p.z))
            elif p.z > bottom:
                dz = (p.z - ez) * stretch
            else:
                dz = -0.003 * stretch * smooth(bottom - 0.01, bottom, p.z)
            out[i] = out.get(i, Vector((0, 0, 0))) + Vector((0, 0, dz)) * across

    def brow(out, inner, outer):
        move(out, bx + 0.02, bz - 0.003, 0.024, 0.016, (0, 0, inner))
        move(out, bx - 0.02, bz + 0.003, 0.024, 0.016, (0, 0, outer))

    def shape(*steps):
        out = {}
        for step in steps:
            step(out)
        return out

    def kiss(out):
        move(out, 0, seam, 0.03, 0.02, (0, -0.0055, 0))
        for side in (-1, 1):
            corners(out, side, 0, -0.0065)

    SHAPES = {
        "open": shape(lambda o: opening(o, 0.0098)),
        "smile": shape(lambda o: corners(o, -1, 0.0048, 0.0028), lambda o: corners(o, 1, 0.0048, 0.0028), lambda o: lids(o, 0.14)),
        "smirk": shape(lambda o: corners(o, -1, 0.007, 0.0032), lambda o: corners(o, 1, -0.0008, 0), lambda o: brow(o, -0.001, 0.0035), lambda o: lids(o, 0.2)),
        "frown": shape(lambda o: corners(o, -1, -0.0055, 0), lambda o: corners(o, 1, -0.0055, 0), lambda o: brow(o, 0.005, -0.001)),
        "angry": shape(lambda o: brow(o, -0.0085, 0.0025), lambda o: lids(o, 0.3), lambda o: corners(o, -1, -0.003, 0.001), lambda o: corners(o, 1, -0.003, 0.001)),
        "wide": shape(lambda o: lids(o, 0.0, 0.42), lambda o: brow(o, 0.007, 0.0065)),
        "hurt": shape(lambda o: lids(o, 0.95), lambda o: brow(o, 0.006, -0.0035), lambda o: corners(o, -1, -0.004, 0.002), lambda o: corners(o, 1, -0.004, 0.002)),
        "blink": shape(lambda o: lids(o, 1.0)),
        "kiss": shape(kiss),
    }
    if me.shape_keys:
        mesh.shape_key_clear()
    mesh.shape_key_add(name="Basis", from_mix=False)
    for name, offsets in SHAPES.items():
        key = mesh.shape_key_add(name=name, from_mix=False)
        for i, d in offsets.items():
            key.data[i].co = co[i] + d
        print(f"[face] {name}: {len(offsets)} verts, largest move {max(d.length for d in offsets.values()) * 1000:.1f} mm", flush=True)
