"""Goldilocks's shorts: the model maker left pale patches on the seat and painted the crotch and inner seat as skin,
so from below or in a high kick they read as a thong. Everything close to the hip and thigh bones between the hem
and the skirt is shorts (measured: the shorts lie within 13 cm of those bones, the skirt flares from 14 cm out), so
that layer is painted one dark cloth, taken from the shorts' own dark texels.
blender -b --factory-startup -P repaint_shorts.py -- <export.glb> <out.png> [hem z] [top z] [reach m]
"""
import bpy, sys
import numpy as np

argv = sys.argv[sys.argv.index("--") + 1:]
src, out = argv[0], argv[1]
hem, top, reach = (float(x) for x in (argv[2:5] if len(argv) >= 5 else (0.70, 0.84, 0.135)))
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
body = bpy.data.objects["body"]
me = body.data
rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
img = next(n.image for n in me.materials[0].node_tree.nodes if n.type == "TEX_IMAGE")
w, h = img.size
px = np.empty(w * h * 4, np.float32)
img.pixels.foreach_get(px)
px = px.reshape(h, w, 4)
uvs = me.uv_layers.active.data
mw = np.array(body.matrix_world)
co = np.array([v.co for v in me.vertices]) @ mw[:3, :3].T + mw[:3, 3]
R = np.array(rig.matrix_world)
segs = []
for name in ("LeftUpLeg", "RightUpLeg", "Hips"):
    b = rig.data.bones[name]
    segs.append((R[:3, :3] @ np.array(b.head_local) + R[:3, 3], R[:3, :3] @ np.array(b.tail_local) + R[:3, 3]))


def near(p):
    """Distance from points (n, 3) to the nearest of the hip and thigh bones."""
    best = np.full(len(p), 9.0)
    for a, c in segs:
        t = np.clip(((p - a) @ (c - a)) / np.dot(c - a, c - a), 0, 1)
        best = np.minimum(best, np.linalg.norm(p - (a + t[:, None] * (c - a)), axis=1))
    return best


# Each texel is judged by its own point on the body, so the hem is a crisp level line, not the edge of whatever
# faces cross it. Below the skirt's hem nothing else hangs there, so the seat and inner thighs are reached too.
SKIRT_HEM, LOW_REACH = 0.77, 0.2
mask = np.zeros((h, w), bool)
faces = 0
for poly in me.polygons:
    corners = co[list(poly.vertices)]
    if corners[:, 2].max() < hem or corners[:, 2].min() > top or near(corners.mean(0)[None])[0] > LOW_REACH + 0.05:
        continue
    uv = np.array([uvs[i].uv for i in poly.loop_indices]) % 1.0
    for k in range(1, len(uv) - 1):
        tri, pts = uv[[0, k, k + 1]] * np.array([w - 1, h - 1]), corners[[0, k, k + 1]]
        lo = np.clip(np.floor(tri.min(0)).astype(int), 0, [w - 1, h - 1])
        hi = np.clip(np.ceil(tri.max(0)).astype(int), 0, [w - 1, h - 1])
        xs, ys = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1))
        A, B, C = tri
        d = (B[1] - C[1]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[1] - C[1])
        if abs(d) < 1e-9:
            continue
        l1 = ((B[1] - C[1]) * (xs - C[0]) + (C[0] - B[0]) * (ys - C[1])) / d
        l2 = ((C[1] - A[1]) * (xs - C[0]) + (A[0] - C[0]) * (ys - C[1])) / d
        l3 = 1 - l1 - l2
        inside = (l1 >= -0.02) & (l2 >= -0.02) & (l3 >= -0.02)
        if not inside.any():
            continue
        where = l1[inside, None] * pts[0] + l2[inside, None] * pts[1] + l3[inside, None] * pts[2]
        z = where[:, 2]
        keep = (z >= hem) & (z <= top) & (near(where) <= np.where(z < SKIRT_HEM, LOW_REACH, reach))
        mask[ys[inside][keep], xs[inside][keep]] = True
    faces += 1

rgb = px[..., :3]
dark = mask & (rgb.max(-1) < 0.18)
cloth = np.median(rgb[dark], axis=0)
# keep the cloth's own folds where it was already dark; repaint the rest flat in its colour with a little grain
grain = 1 + 0.08 * (np.random.default_rng(7).random((h, w, 1)) - 0.5)
fix = mask & ~dark
rgb[fix] = np.clip(cloth * grain[fix], 0, 1)
px[..., :3] = rgb
# a fresh image saves to disk as plain values (the glTF's own image is packed and would save into the pack)
done = bpy.data.images.new("shorts", w, h, alpha=True)
done.pixels.foreach_set(px.ravel())
done.filepath_raw = out
done.file_format = "PNG"
done.save()
print(f"[shorts] {faces} faces, {int(fix.sum())} texels repainted to {np.round(cloth, 3)}", flush=True)
