"""Step 2: skeleton (with fingers), skin weights and skirt bones.
blender -b --factory-startup -P rig.py -- characters/<name>.json   -> assets/work/<name>/rigged.blend
Bone names follow Mixamo (without prefix) so outside clips can be retargeted if wanted.
"""
import bpy, json, sys, math, colorsys, time
import numpy as np
from pathlib import Path
from mathutils import Vector

cfg = json.loads(Path(sys.argv[sys.argv.index("--") + 1]).read_text())
ROOT = Path(__file__).resolve().parents[2]
work = ROOT / "assets" / "work" / cfg["name"]
LIVE = not bpy.app.background          # also runs inside an open Blender so it can be watched
T0 = time.time()
def log(msg):
    print(f"[rig {time.time() - T0:6.1f}s] {msg}", flush=True)

if LIVE:
    for name in ("body", "rig"):                      # only what this pipeline created
        if name in bpy.data.objects:
            bpy.data.objects.remove(bpy.data.objects[name])
    bpy.ops.outliner.orphans_purge(do_recursive=True)
    with bpy.data.libraries.load(str(work / "prepared.blend")) as (src_data, dst_data):
        dst_data.objects = ["body"]
    obj = dst_data.objects[0]
    bpy.context.scene.collection.objects.link(obj)
else:
    bpy.ops.wm.open_mainfile(filepath=str(work / "prepared.blend"))
    obj = bpy.data.objects["body"]
log("mesh loaded")
me = obj.data
co = [v.co.copy() for v in me.vertices]
J = cfg["joints"]
FINGERS = ["thumb", "index", "middle", "ring", "pinky"]

def depth_at(x, z, r):
    """Middle of the mesh cross-section around (x, z)."""
    while True:
        ys = [p.y for p in co if (p.x - x) ** 2 + (p.z - z) ** 2 <= r * r]
        if len(ys) >= 6:
            return (min(ys) + max(ys)) / 2
        r *= 1.4

def pt(x, z, r=0.025, name=None):
    y = cfg.get("depth", {}).get(name)
    return Vector((x, depth_at(x, z, r) if y is None else y, z))

P = {k: pt(*J[k], r=0.03, name=k) for k in ["hips", "spine", "chest", "upperChest", "neck", "head", "headTop"]}
for side, sx in (("L", 1), ("R", -1)):
    S = J["L"]
    q = lambda k, r: pt(sx * S[k][0], S[k][1], r)
    for k, r in (("clavicle", .03), ("shoulder", .03), ("elbow", .02), ("wrist", .014), ("hip", .03), ("knee", .025), ("ankle", .025)):
        P[k + side] = q(k, r)
    # feet point forward (-Y)
    toe_x = sx * S["toe"][0]
    front = min(p.y for p in co if abs(p.x - toe_x) < 0.04 and p.z < 0.08)
    P["ball" + side] = Vector((toe_x, front + 0.07, 0.035))
    P["toeTip" + side] = Vector((toe_x, front + 0.01, 0.035))
    for f in FINGERS:
        P[f + side] = [pt(sx * x, z, 0.006) for x, z in S[f]]

# ---------- armature ----------
arm = bpy.data.armatures.new("rig")
rig = bpy.data.objects.new("rig", arm)
bpy.context.scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="EDIT")

def bone(name, head, tail, parent=None, deform=True):
    b = arm.edit_bones.new(name)
    b.head, b.tail = head, tail
    if parent:
        b.parent = arm.edit_bones[parent]
    b.use_deform = deform
    return b

bone("Hips", P["hips"], P["spine"])
bone("Spine", P["spine"], P["chest"], "Hips")
bone("Spine1", P["chest"], P["upperChest"], "Spine")
bone("Spine2", P["upperChest"], P["neck"], "Spine1")
bone("Neck", P["neck"], P["head"], "Spine2")
bone("Head", P["head"], P["headTop"], "Neck")
for side, full in (("L", "Left"), ("R", "Right")):
    bone(full + "Shoulder", P["clavicle" + side], P["shoulder" + side], "Spine2")
    bone(full + "Arm", P["shoulder" + side], P["elbow" + side], full + "Shoulder")
    bone(full + "ForeArm", P["elbow" + side], P["wrist" + side], full + "Arm")
    bone(full + "Hand", P["wrist" + side], P["middle" + side][0], full + "ForeArm")
    # twist helpers: a roll of the shoulder or wrist is spread along the limb instead of pinching one ring
    bone(full + "ArmRoll", P["shoulder" + side], P["elbow" + side], full + "Shoulder")
    bone(full + "ArmRoll2", P["shoulder" + side], P["elbow" + side], full + "Shoulder")
    for i in (1, 2, 3):
        bone(f"{full}ForeArmTwist{i}", P["elbow" + side], P["wrist" + side], full + "ForeArm")
    for f in FINGERS:
        parent = full + "Hand"
        for i in range(3):
            n = f"{full}Hand{f.title()}{i+1}"
            bone(n, P[f + side][i], P[f + side][i + 1], parent)
            parent = n
    bone(full + "UpLeg", P["hip" + side], P["knee" + side], "Hips")
    bone(full + "Leg", P["knee" + side], P["ankle" + side], full + "UpLeg")
    bone(full + "Foot", P["ankle" + side], P["ball" + side], full + "Leg")
    bone(full + "ToeBase", P["ball" + side], P["toeTip" + side], full + "Foot")
bpy.ops.object.mode_set(mode="OBJECT")

# ---------- skin weights ----------
# Nearest-bone assignment, then smoothing along the mesh surface. Fast and predictable
# (Blender's automatic heat weights stalled on this mesh).
obj.parent = rig
mod = obj.modifiers.new("Armature", "ARMATURE")
mod.object = rig
log("skeleton built")

def seg(p, a, b):
    ab = b - a
    t = max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared))
    return (p - (a + ab * t)).length, t

def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)

def mix(old, new, t):
    keys = set(old) | set(new)
    return {k: old.get(k, 0) * (1 - t) + new.get(k, 0) * t for k in keys}

BODY = {"Hips": .13, "Spine": .12, "Spine1": .13, "Spine2": .13, "Neck": .045, "Head": .12}
for full in ("Left", "Right"):
    BODY.update({full + "Shoulder": .07, full + "Arm": .055, full + "ForeArm": .036, full + "Hand": .04,
                 full + "UpLeg": .078, full + "Leg": .056, full + "Foot": .06, full + "ToeBase": .05})
SEG = {b.name: (b.head_local.copy(), b.tail_local.copy()) for b in arm.bones}
ARM_PARTS = ("Arm", "ForeArm", "Hand")

neighbours = [[] for _ in co]
for e in me.edges:
    a, b = e.vertices
    neighbours[a].append(b)
    neighbours[b].append(a)

arm_verts = {}
for side in "LR":
    shoulder, elbow, wrist = P["shoulder" + side], P["elbow" + side], P["wrist" + side]
    tubes = [(shoulder, elbow, 0.075), (elbow, wrist, 0.05)]
    tubes += [(wrist, P[f + side][0], 0.055) for f in FINGERS]
    tubes += [(P[f + side][k], P[f + side][k + 1], 0.03) for f in FINGERS for k in range(3)]
    along = (elbow - shoulder).normalized()
    def inside(i):
        p = co[i]
        return (p - shoulder).dot(along) > 0 and any(seg(p, a, b)[0] < r for a, b, r in tubes)
    seed = min(range(len(co)), key=lambda i: (co[i] - P["middle" + side][3]).length)
    found, todo = {seed}, [seed]
    while todo:
        for j in neighbours[todo.pop()]:
            if j not in found and inside(j):
                found.add(j)
                todo.append(j)
    arm_verts[side] = found
    log(f"arm {side}: {len(found)} verts")
all_arm = arm_verts["L"] | arm_verts["R"]

def best_bone(i):
    p = co[i]
    if i in all_arm:
        full = "Left" if i in arm_verts["L"] else "Right"
        names = [full + part for part in ARM_PARTS]
    else:
        names = [n for n in BODY if not n.endswith(ARM_PARTS)
                 and not (n.startswith("Left") and p.x < 0) and not (n.startswith("Right") and p.x > 0)]
    return min(names, key=lambda n: seg(p, *SEG[n])[0] / BODY[n])

W = [{best_bone(i): 1.0} for i in range(len(co))]
log("nearest bone assigned")

n_verts = len(co)
E = np.empty(len(me.edges) * 2, dtype=np.int32)
me.edges.foreach_get("vertices", E)
E = E.reshape(-1, 2)
src = np.concatenate([E[:, 0], E[:, 1]])
dst = np.concatenate([E[:, 1], E[:, 0]])
degree = np.maximum(np.bincount(dst, minlength=n_verts), 1)

def smooth_weights(weights, iterations, frozen=None):
    names = sorted({k for w in weights for k in w})
    col = {k: i for i, k in enumerate(names)}
    M = np.zeros((n_verts, len(names)), dtype=np.float32)
    for i, w in enumerate(weights):
        for k, v in w.items():
            M[i, col[k]] = v
    for _ in range(iterations):
        avg = np.empty_like(M)
        for c in range(M.shape[1]):
            avg[:, c] = np.bincount(dst, weights=M[src, c], minlength=n_verts) / degree
        new = 0.5 * M + 0.5 * avg
        if frozen is not None:
            new[frozen] = M[frozen]
        M = new
    M /= np.maximum(M.sum(axis=1, keepdims=True), 1e-8)
    out = []
    for row in M:
        idx = np.nonzero(row > 1e-3)[0]
        out.append({names[j]: float(row[j]) for j in idx})
    return out

W = smooth_weights(W, 14)
log("smoothed")

# base-colour sample per vertex, to tell cloth from skin, shorts and hair
img = next(n.image for n in me.materials[0].node_tree.nodes if n.type == "TEX_IMAGE")
iw, ih = img.size
px = np.empty(iw * ih * 4, dtype=np.float32)
img.pixels.foreach_get(px)
uvs = me.uv_layers.active.data
color = [None] * len(co)
for loop in me.loops:
    if color[loop.vertex_index] is None:
        u, v = uvs[loop.index].uv
        i = (int((v % 1) * (ih - 1)) * iw + int((u % 1) * (iw - 1))) * 4
        color[loop.vertex_index] = colorsys.rgb_to_hsv(float(px[i]), float(px[i + 1]), float(px[i + 2]))

reg = cfg["regions"]
# hands: assign each vertex to the finger chain it is closest to
for side, full in (("L", "Left"), ("R", "Right")):
    wrist, elbow = P["wrist" + side], P["elbow" + side]
    axis = (wrist - elbow).normalized()
    for i in arm_verts[side]:
        p = co[i]
        along = (p - wrist).dot(axis)
        if along < -0.02:
            continue
        best = None
        for f in FINGERS:
            c = P[f + side]
            for k in range(3):
                d, t = seg(p, c[k], c[k + 1])
                if best is None or d < best[0]:
                    best = (d, f, k, t)
        d, f, k, t = best
        chain = P[f + side]
        root_dir = (chain[1] - chain[0]).normalized()
        into = (p - chain[0]).dot(root_dir)          # distance past the knuckle
        base = f"{full}Hand{f.title()}"
        hand = {full + "Hand": 1.0}
        if d > 0.03 or into < -0.012:
            w = hand
        else:
            if k == 0:
                w = {base + "1": 1.0} if t < 0.75 else mix({base + "1": 1}, {base + "2": 1}, smooth(.75, 1.25, t) )
            elif k == 1:
                w = mix({base + "1": 1}, {base + "2": 1}, smooth(-.25, .25, t)) if t < .75 else mix({base + "2": 1}, {base + "3": 1}, smooth(.75, 1.25, t))
            else:
                w = mix({base + "2": 1}, {base + "3": 1}, smooth(-.25, .25, t))
            w = mix(hand, w, smooth(-0.012, 0.008, into))
        # blend into the forearm across the wrist
        W[i] = mix({full + "ForeArm": 1.0}, w, smooth(-0.02, 0.015, along))

# arms: weights follow distance along the bone, so only the elbow bends and nothing smears
def along_chain(names, k):
    """Blend between neighbouring bones of a chain, k in 0..1."""
    x = max(0.0, min(1.0, k)) * (len(names) - 1)
    i = min(int(x), len(names) - 2)
    t = x - i
    return {names[i]: 1 - t, names[i + 1]: t}

rigid = []
for side, full in (("L", "Left"), ("R", "Right")):
    shoulder, elbow, wrist = P["shoulder" + side], P["elbow" + side], P["wrist" + side]
    upper, lower = (elbow - shoulder).length, (wrist - elbow).length
    fore_axis = (wrist - elbow).normalized()
    upper_chain = [full + "ArmRoll", full + "ArmRoll2", full + "Arm"]
    fore_chain = [full + "ForeArm"] + [f"{full}ForeArmTwist{i}" for i in (1, 2, 3)]
    for i in arm_verts[side]:
        p = co[i]
        if (p - wrist).dot(fore_axis) >= -0.02:             # hand and wrist stay as the finger pass left them
            if full + "ForeArm" in W[i]:
                W[i][full + "ForeArmTwist3"] = W[i].pop(full + "ForeArm")
            continue
        du, tu = seg(p, shoulder, elbow)
        dl, tl = seg(p, elbow, wrist)
        s = tu * upper if du <= dl else upper + tl * lower
        if du <= dl and tu <= 0:
            s = (p - shoulder).dot((elbow - shoulder).normalized())
        bend = smooth(upper - 0.035, upper + 0.035, s)
        w = mix(along_chain(upper_chain, s / upper), along_chain(fore_chain, (s - upper) / lower), bend)
        root = smooth(-0.025, 0.07, s)                        # the sleeve hands over to the torso
        if root < 1:
            torso = {full + "Shoulder": 0.6, "Spine2": 0.4}
            w = mix(torso, w, root)
        else:
            rigid.append(i)
        W[i] = w

# head and hair move with the head bone
for i, p in enumerate(co):
    t = smooth(reg["headAbove"] - 0.02, reg["headAbove"] + 0.015, p.z)
    if t > 0:
        W[i] = mix(W[i], {"Head": 1.0}, t)

# skirt: ring of two-bone chains hanging from the hips
sk = reg["skirt"]
skirt = [i for i, p in enumerate(co)
         if sk["bottom"] < p.z < sk["top"] and i not in all_arm
         and (p.z > 0.84 or (color[i][2] > 0.22 and
              min(seg(p, *SEG[s + "UpLeg"])[0] for s in ("Left", "Right")) > 0.085))]
cy = P["hips"].y
n = sk["chains"]
mid_z = (sk["top"] + sk["bottom"]) / 2 + 0.03
rings = []
for c in range(n):
    a = 2 * math.pi * c / n                        # 0 = front (-Y), counter-clockwise from above
    d = Vector((math.sin(a), -math.cos(a), 0))
    def radius(z):
        r = [(Vector((co[i].x, co[i].y - cy, 0))).length for i in skirt
             if abs(co[i].z - z) < 0.035 and Vector((co[i].x, co[i].y - cy, 0)).normalized().dot(d) > 0.92]
        return sorted(r)[int(len(r) * 0.8)] if r else 0.15
    rings.append([Vector((0, cy, z)) + d * (radius(z) * 0.9) for z in (sk["top"] - 0.02, mid_z, sk["bottom"] + 0.05)])

bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="EDIT")
for c, (a, b, e) in enumerate(rings):
    bone(f"Skirt{c}a", a, b, "Hips")
    bone(f"Skirt{c}b", b, e, f"Skirt{c}a")
bpy.ops.object.mode_set(mode="OBJECT")

for i in skirt:
    p = co[i]
    a = math.atan2(p.x, -(p.y - cy)) % (2 * math.pi)
    f = a / (2 * math.pi) * n
    c0, t = int(f) % n, f - int(f)
    c1 = (c0 + 1) % n
    lower = 1 - smooth(mid_z - 0.05, mid_z + 0.05, p.z)
    w = {f"Skirt{c0}a": (1 - t) * (1 - lower), f"Skirt{c1}a": t * (1 - lower),
         f"Skirt{c0}b": (1 - t) * lower, f"Skirt{c1}b": t * lower}
    waist = smooth(sk["top"] - 0.06, sk["top"], p.z)   # stays with the body at the waistband
    W[i] = mix(w, W[i], waist)
print("skirt verts", len(skirt))

# soften the seams left by the explicit passes; fingers stay as assigned
hand_bones = [i for i, w in enumerate(W) if any("Hand" in k and k[-1].isdigit() and v > 0.05 for k, v in w.items())]
W = smooth_weights(W, 3, frozen=np.array(sorted(set(hand_bones) | set(rigid)), dtype=np.int64))
log("regions done")

# Write in batches: Blender scans the whole mesh on every add() call.
batches = {}
for i, w in enumerate(W):
    top = sorted(w.items(), key=lambda kv: -kv[1])[:4]     # WebGL skinning limit
    total = sum(v for _, v in top) or 1
    for name, v in top:
        q = round(v / total * 100)
        if q > 0:
            batches.setdefault(name, {}).setdefault(q, []).append(i)
obj.vertex_groups.clear()
groups = {}
for name, by_weight in batches.items():
    groups[name] = obj.vertex_groups.new(name=name)
    for q, verts in by_weight.items():
        groups[name].add(verts, q / 100, "REPLACE")
log(f"bones {len(arm.bones)} groups {len(groups)}")
bpy.ops.wm.save_as_mainfile(filepath=str(work / "rigged.blend"), compress=True, copy=LIVE)
log("saved")
