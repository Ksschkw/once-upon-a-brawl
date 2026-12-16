"""Step 3: facial expression blend shapes. The source model has an open mouth with teeth and tongue.
blender -b --factory-startup -P face.py -- characters/<name>.json   (edits assets/work/<name>/rigged.blend)
Shapes: closed, smile, frown, angry, hurt, blink. All are offsets from the rest face, 0..1.
"""
import bpy, json, sys, math, colorsys
import numpy as np
from pathlib import Path
from mathutils import Vector, Matrix

cfg = json.loads(Path(sys.argv[sys.argv.index("--") + 1]).read_text())
ROOT = Path(__file__).resolve().parents[2]
blend = ROOT / "assets" / "work" / cfg["name"] / "rigged.blend"
bpy.ops.wm.open_mainfile(filepath=str(blend))
obj = bpy.data.objects["body"]
me = obj.data
F = cfg["face"]
co = [v.co.copy() for v in me.vertices]
CX = F["center"]

img = next(n.image for n in me.materials[0].node_tree.nodes if n.type == "TEX_IMAGE")
iw, ih = img.size
px = np.empty(iw * ih * 4, dtype=np.float32)
img.pixels.foreach_get(px)
uvs = me.uv_layers.active.data
hsv = [None] * len(co)
for loop in me.loops:
    if hsv[loop.vertex_index] is None:
        u, v = uvs[loop.index].uv
        i = (int((v % 1) * (ih - 1)) * iw + int((u % 1) * (iw - 1))) * 4
        hsv[loop.vertex_index] = colorsys.rgb_to_hsv(float(px[i]), float(px[i + 1]), float(px[i + 2]))

def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)

def is_hair(i):
    h, s, v = hsv[i]
    return s > 0.55 and 0.08 < h < 0.17

face = [i for i, p in enumerate(co)
        if p.y < F["maxFaceDepth"] and abs(p.x - CX) < 0.09 and F["chin"] - 0.03 < p.z < 1.57 and not is_hair(i)]

HW, CORNER = F["mouthHalfWidth"], F["cornerZ"]

# The mouth is modelled wide open. Closing it: the lips travel to a shared seam line, and
# everything between them (teeth, tongue) tucks in behind.
L0, D0, CHIN = F["upperLip"], F["lowerLip"], F["chin"]

def upper_edge(dx):
    return L0 + (CORNER - L0) * min(1.0, (dx / HW) ** 2)

def lower_edge(dx):
    return D0 + (CORNER - D0) * min(1.0, (dx / HW) ** 2.2)

def seam(dx):
    return upper_edge(dx) - F["seamDrop"] * max(0.0, 1 - (dx / HW) ** 2)

def jaw(amount):
    out = {}
    for i in face:
        p = co[i]
        dx = abs(p.x - CX)
        up, low, meet = upper_edge(dx), lower_edge(dx), seam(dx)
        d = Vector((0, 0, 0))
        if dx < HW and low - 0.0005 <= p.z <= up + 0.0005 and p.y > F["lipFront"]:      # inside the mouth
            d.z = (meet - p.z) * amount
            d.y = F["tuck"] * amount * (1 - smooth(HW * 0.8, HW, dx))
        elif p.z > up:                                                                  # upper lip comes down a little
            side = 1 - smooth(HW * 0.8, HW * 1.25, dx)
            d.z = (meet - up) * amount * side * (1 - smooth(up, up + 0.018, p.z))
        else:                                                                           # lower lip and chin come up
            lip = (meet - low) * (1 - smooth(HW * 0.9, HW * 1.1, dx))
            chin = F["chinLift"] * (1 - smooth(HW * 0.7, 0.078, dx)) * smooth(CHIN - 0.028, CHIN - 0.002, p.z)
            t = smooth(low - 0.004, low - 0.024, p.z)
            d.z = (lip * (1 - t) + chin * t) * amount
            d.y = -0.010 * amount * chin / max(F["chinLift"], 1e-6) * 0.5 * t
        if d.length > 1e-6:
            out[i] = d
    return out

def bump(p, x, z, rx, rz):
    """Soft elliptical region of influence, 1 at the centre."""
    d = math.hypot((p.x - x) / rx, (p.z - z) / rz)
    return 1 - smooth(0.35, 1.0, d)

def move(out, x, z, rx, rz, offset):
    off = Vector(offset)
    for i in face:
        w = bump(co[i], x, z, rx, rz)
        if w > 0:
            out[i] = out.get(i, Vector((0, 0, 0))) + off * w

def corners(out, dz, spread):
    for s in (-1, 1):
        x = CX + s * HW
        move(out, x, CORNER, 0.022, 0.024, (s * spread, 0, dz))

def eyes(out, close, lift_lower=0.0):
    """Squash each eye towards its lower lid line."""
    ex, ez = F["eyeRadius"]
    for key in ("eyeL", "eyeR"):
        x, z = F[key]
        line = z - ez * 0.35
        for i in face:
            p = co[i]
            w = bump(p, x, z + 0.002, ex * 1.25, ez * 1.9)
            w = min(1.0, w * 1.6)
            if w > 0:
                d = Vector((0, 0, (line - p.z) * 0.88 * close * w))
                if p.z < z:
                    d.z += lift_lower * w
                out[i] = out.get(i, Vector((0, 0, 0))) + d

def brows(out, inner, outer):
    for key, s in (("browL", 1), ("browR", -1)):
        x, z = F[key]
        move(out, x - s * 0.022, z, 0.028, 0.020, (0, 0, inner))
        move(out, x + s * 0.022, z, 0.028, 0.020, (0, 0, outer))

def shape_closed():
    return jaw(1.0)

def shape_smile():
    out = jaw(1.0)
    corners(out, 0.006, 0.003)
    eyes(out, 0.0, lift_lower=0.0025)
    return out

def shape_frown():
    out = jaw(0.95)
    corners(out, -0.007, -0.001)
    brows(out, 0.007, -0.002)
    return out

def shape_angry():
    out = jaw(0.55)
    corners(out, -0.008, 0.002)
    brows(out, -0.011, 0.004)
    eyes(out, 0.22)
    return out

def shape_hurt():
    out = jaw(0.45)
    corners(out, -0.007, 0.004)
    brows(out, 0.006, -0.004)
    eyes(out, 0.95)
    return out

def shape_browsangry():
    out = {}
    brows(out, -0.012, 0.004)
    eyes(out, 0.2)
    return out

def shape_blink():
    out = {}
    eyes(out, 1.0)
    return out

# Smooth the movement around the mouth corners and chin so nothing zig-zags; the centre of
# the lips is left exact so they still meet.
nbrs = [[] for _ in co]
for e in me.edges:
    a, b = e.vertices
    nbrs[a].append(b)
    nbrs[b].append(a)

def soft_amount(i):
    p = co[i]
    if not (CHIN - 0.04 < p.z < 1.480 and p.y < F["maxFaceDepth"] + 0.01 and abs(p.x - CX) < 0.1) or is_hair(i):
        return 0.0
    dx = abs(p.x - CX)
    return max(smooth(HW * 0.55, HW * 0.9, dx), smooth(lower_edge(dx) - 0.008, lower_edge(dx) - 0.025, p.z))

SOFT = [(i, a) for i, a in ((i, soft_amount(i)) for i in range(len(co))) if a > 0]

def relax(offsets, iterations=14):
    zero = Vector((0, 0, 0))
    cur = dict(offsets)
    for _ in range(iterations):
        new = {}
        for i, amount in SOFT:
            avg = sum((cur.get(j, zero) for j in nbrs[i]), Vector((0, 0, 0))) / max(len(nbrs[i]), 1)
            new[i] = cur.get(i, zero).lerp(avg, 0.6 * amount)
        cur.update(new)
    return {i: d for i, d in cur.items() if d.length > 1e-6}

SHAPES = {"closed": shape_closed, "smile": shape_smile, "frown": shape_frown,
          "angry": shape_angry, "browsangry": shape_browsangry,
          "hurt": shape_hurt, "blink": shape_blink}

if me.shape_keys:
    obj.shape_key_clear()
obj.shape_key_add(name="Basis", from_mix=False)
for name, make in SHAPES.items():
    key = obj.shape_key_add(name=name, from_mix=False)
    offsets = make() if name in ("blink", "browsangry") else relax(make())
    for i, d in offsets.items():
        key.data[i].co = co[i] + d
    print(f"[face] {name}: {len(offsets)} verts, largest move {max(d.length for d in offsets.values()) * 1000:.1f} mm")
bpy.ops.wm.save_as_mainfile(filepath=str(blend), compress=True)
