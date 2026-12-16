"""Mesh side of a drawn face (the game inks mouth and lids in a shader, see src/view/faces.ts).
Here the modelled-open mouth is closed and the brows are made to move. Called from mixamo_rig.py when a
fighter's config has "drawnFace".

Config: "drawnFace": {
  "mouth": {"x", "seam", "upper", "lower", "half", "front"}   optional: only for a mouth modelled as a hole
  "brows": {"x": [left, right], "z", "front", "base": [innerDz, outerDz, rightExtra]}
}
Shapes (brows only): angry, hurt, wide, smirk.
"""
from mathutils import Vector


def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def close_mouth(me, m):
    """Lips travel to one seam line and whatever was inside the hole is pulled flush behind them."""
    x0, seam, up, low, half, front = m["x"], m["seam"], m["upper"], m["lower"], m["half"], m["front"]
    moved = 0
    for v in me.vertices:
        p = v.co
        dx = abs(p.x - x0)
        if p.y > 0.0 or dx > half * 1.7 or not (low - 0.022 < p.z < up + 0.012):
            continue
        across = 1 - smooth(half * 0.85, half * 1.6, dx)
        d = Vector((0, 0, 0))
        if low - 0.001 <= p.z <= up + 0.001 and p.y > front and dx < half:      # inside the hole
            d.z = seam - p.z
            d.y = (front + 0.003 - p.y) * (1 - smooth(half * 0.75, half, dx))
        elif p.z >= seam:                                                        # upper lip comes down a little
            d.z = (seam - up) * across * (1 - smooth(up, up + 0.012, p.z))
        else:                                                                    # lower lip and chin come up
            d.z = (seam - low) * across * smooth(low - 0.022, low - 0.002, p.z)
        if d.length > 1e-6:
            v.co = p + d
            moved += 1
    print(f"[face] mouth closed: {moved} vertices", flush=True)


def brow_offsets(co, b, inner, outer, right_extra=0.0):
    out = {}
    z, front = b["z"], b["front"]
    for side, cx in ((1, b["x"][0]), (-1, b["x"][1])):          # +1 his left (screen right), -1 his right
        for i, p in enumerate(co):
            if p.y > front:
                continue
            dx = (p.x - cx) * side                                # positive toward the outer end
            dz = p.z - z
            w = (1 - smooth(0.018, 0.032, abs(dx))) * (1 - smooth(0.006, 0.016, abs(dz)))
            if w <= 0:
                continue
            t = smooth(-0.018, 0.018, dx)
            lift = inner * (1 - t) + outer * t + (right_extra if side < 0 else 0.0)
            out[i] = out.get(i, Vector((0, 0, 0))) + Vector((0, 0, lift * w))
    return out


def apply(mesh, cfg):
    me = mesh.data
    if me.shape_keys:
        mesh.shape_key_clear()
    if "mouth" in cfg:
        close_mouth(me, cfg["mouth"])
    b = cfg["brows"]
    co = [v.co.copy() for v in me.vertices]
    for i, d in brow_offsets(co, b, *b.get("base", [0, 0])).items():     # the resting brow
        me.vertices[i].co = co[i] + d
    co = [v.co.copy() for v in me.vertices]
    shapes = {
        "angry": brow_offsets(co, b, -0.0075, 0.0025),
        "hurt": brow_offsets(co, b, 0.0070, -0.0035),
        "wide": brow_offsets(co, b, 0.0060, 0.0060),
        "smirk": brow_offsets(co, b, -0.0015, 0.0010, 0.0050),
    }
    mesh.shape_key_add(name="Basis", from_mix=False)
    for name, offsets in shapes.items():
        key = mesh.shape_key_add(name=name, from_mix=False)
        for i, d in offsets.items():
            key.data[i].co = co[i] + d
        print(f"[face] brow {name}: {len(offsets)} vertices", flush=True)
