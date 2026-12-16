"""Long hair: find it by colour, spreading out from the crown, and hang jointed chains in it for the game to swing."""
import colorsys, math
import numpy as np
from mathutils import Vector


def colours(mesh):
    """Each vertex's base colour as (hue, saturation, value)."""
    me = mesh.data
    img = next(n.image for n in me.materials[0].node_tree.nodes if n.type == "TEX_IMAGE")
    w, h = img.size
    px = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    uvs = me.uv_layers.active.data
    hsv = [None] * len(me.vertices)
    for loop in me.loops:
        if hsv[loop.vertex_index] is None:
            u, v = uvs[loop.index].uv
            i = (int((v % 1) * (h - 1)) * w + int((u % 1) * (w - 1))) * 4
            hsv[loop.vertex_index] = colorsys.rgb_to_hsv(float(px[i]), float(px[i + 1]), float(px[i + 2]))
    return hsv


def select(mesh, hair):
    """Vertices of hair: hair-coloured and joined to the crown through hair-coloured vertices.
    "face" [frontY, halfWidth, topZ, bottomZ] is a box that is never hair."""
    me = mesh.data
    co = [v.co.copy() for v in me.vertices]
    hsv = colours(mesh)
    lo, hi, sat, value = hair["hue"]
    face = hair.get("face")

    def fits(i):
        p, (h, s, v) = co[i], hsv[i]
        if p.z < hair["floor"] or not (lo <= h <= hi and s >= sat and v <= value):
            return False
        return not (face and p.y < face[0] and abs(p.x) < face[1] and face[3] < p.z < face[2])

    near = [[] for _ in co]
    for e in me.edges:
        a, b = e.vertices
        near[a].append(b)
        near[b].append(a)
    crown = max(p.z for p in co) - 0.08
    found = {i for i, p in enumerate(co) if p.z > crown and fits(i)}
    front = list(found)
    while front:
        step = []
        for i in front:
            for j in near[i]:
                if j not in found and fits(j):
                    found.add(j)
                    step.append(j)
        front = step
    # close the pinholes: dark creases inside the locks belong to them
    for _ in range(hair.get("close", 2)):
        found |= {j for i in found for j in near[i]
                  if j not in found and sum(k in found for k in near[j]) * 2 >= len(near[j]) and co[j].z >= hair["floor"]}
    return found


def soften(mesh, weights, co, top, rings=8, rounds=30):
    """Where hair is fused to the body, spread the change of weights over several triangles instead of one."""
    me = mesh.data
    near = [[] for _ in co]
    for e in me.edges:
        a, b = e.vertices
        near[a].append(b)
        near[b].append(a)
    outside, front = set(), set(weights)
    for _ in range(rings):
        front = {j for i in front for j in near[i] if j not in weights and j not in outside and co[j].z < top}
        outside |= front
    names = [g.name for g in mesh.vertex_groups]
    now = dict(weights)
    for j in outside:
        now[j] = {names[g.group]: g.weight for g in me.vertices[j].groups}
    seam = [i for i in now if co[i].z < top and any((k in outside) != (i in outside) for k in near[i])]
    for _ in range(rings - 1):
        seam = list(set(seam) | {j for i in seam for j in near[i] if j in now and co[j].z < top})
    for _ in range(rounds):
        step = {}
        for i in seam:
            around = [now[j] for j in near[i] if j in now] or [now[i]]
            mix = {n: v * 0.5 for n, v in now[i].items()}
            for w in around:
                for n, v in w.items():
                    mix[n] = mix.get(n, 0) + v * 0.5 / len(around)
            step[i] = dict(sorted(mix.items(), key=lambda kv: -kv[1])[:4])
        now.update(step)
    return now


def chains(mesh, rig, hair, locks):
    """Bones HairLong<chain>_<joint> around the head, each chain running down through hair["levels"], and their weights."""
    me = mesh.data
    co = [v.co.copy() for v in me.vertices]
    cx, cy = hair["centre"]
    count, levels = hair["chains"], hair["levels"]
    joints = len(levels) - 1

    def angle(p):                                   # 0 = front, counter-clockwise from above
        return math.atan2(p.x - cx, -(p.y - cy)) % (2 * math.pi)

    around = [(angle(co[i]), co[i]) for i in locks]
    def point(c, z):
        """The middle of the hair at this height in this direction."""
        a = 2 * math.pi * c / count
        ring = [p for t, p in around if abs(p.z - z) < 0.05 and abs((t - a + math.pi) % (2 * math.pi) - math.pi) < math.pi / count]
        if not ring:
            return Vector((cx + math.sin(a) * 0.07, cy - math.cos(a) * 0.07, z))
        r = sorted(math.hypot(p.x - cx, p.y - cy) for p in ring)[len(ring) // 2]
        return Vector((cx + math.sin(a) * r, cy - math.cos(a) * r, z))

    bpy = __import__("bpy")
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    for c in range(count):
        # hung from the chest, not the head: long hair rests on the back, and a tilted head must not swing its ends away
        parent = rig.data.edit_bones["Spine2"]
        for j in range(joints):
            b = rig.data.edit_bones.new(f"HairLong{c}_{j}")
            b.head, b.tail, b.parent = point(c, levels[j]), point(c, levels[j + 1]), parent
            parent = b
    bpy.ops.object.mode_set(mode="OBJECT")

    group = lambda n: mesh.vertex_groups.get(n) or mesh.vertex_groups.new(name=n)
    ease = lambda t: (lambda u: u * u * (3 - 2 * u))(max(0.0, min(1.0, t)))
    stops = [levels[0]] + [(levels[j] + levels[j + 1]) / 2 for j in range(joints)]     # downwards
    names = [g.name for g in mesh.vertex_groups]
    original = {i: {names[g.group]: g.weight for g in me.vertices[i].groups} for i in locks}
    weights = {}
    for i in locks:
        p = co[i]
        k = 0                                        # which pair of stops it lies between
        while k < joints and p.z < stops[k + 1]:
            k += 1
        t = ease((stops[k] - p.z) / (stops[k] - stops[k + 1])) if k < joints else 0.0
        along = {k: 1 - t, k + 1: t} if k < joints else {joints: 1.0}      # 0 = the head itself
        f = angle(p) / (2 * math.pi) * count
        c0, s = int(f) % count, f - int(f)
        w = {}
        # lying on the back it goes where the back goes; only part of it swings free, or it tears away from the body
        stuck = 0.55 * ease((levels[0] - p.z) / (levels[0] - levels[1])) + 0.3 * ease((levels[1] - p.z) / (levels[1] - levels[2]))
        for n, v in original[i].items():
            n = "Spine2" if n in ("Head", "Neck") else n
            w[n] = w.get(n, 0) + v * stuck
        along = {level: share * (1 - stuck) if level else share for level, share in along.items()}
        for level, share in along.items():
            if level == 0:
                w["Head"] = w.get("Head", 0) + share
                continue
            for c, part in ((c0, 1 - s), ((c0 + 1) % count, s)):
                name = f"HairLong{c}_{level - 1}"
                w[name] = w.get(name, 0) + share * part
        weights[i] = dict(sorted(w.items(), key=lambda kv: -kv[1])[:4])
    weights = soften(mesh, weights, co, stops[0])
    for g in mesh.vertex_groups:
        g.remove(list(weights))
    for i, w in weights.items():
        total = sum(w.values()) or 1
        for n, v in w.items():
            if v / total > 0.002:
                group(n).add([i], v / total, "REPLACE")
    return len(weights)
