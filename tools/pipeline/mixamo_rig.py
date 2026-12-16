"""Give her Mixamo's skeleton and skin weights, and measure every downloaded motion.
blender -b --factory-startup -P mixamo_rig.py -- characters/<name>-mixamo.json

Starts from the base fighter's rigged.blend, so the face shape keys, fingers, skirt and hair stay ours.
Mixamo decides where the body joints sit and how the body skin follows them.
  -> assets/work/<name>/rigged.blend
  -> <motions>/analysis.json   positions of hips, head, hands and feet in every frame of every motion
"""
import bpy, json, sys, math, colorsys
import numpy as np
from pathlib import Path
from mathutils import Vector
from mathutils.kdtree import KDTree

cfg = json.loads(Path(sys.argv[sys.argv.index("--") + 1]).read_text())
ROOT = Path(__file__).resolve().parents[2]
work = ROOT / "assets" / "work" / cfg["name"]
work.mkdir(parents=True, exist_ok=True)
motions = ROOT / cfg["motions"]
short = lambda name: name.split(":")[-1]
def add_springs(mesh, rig, cfg):
    """Bones that the game swings at run time: "Jiggle" on the chest, "Hair" chains around the head."""
    me = mesh.data
    co = [v.co.copy() for v in me.vertices]
    chest, hair = cfg.get("chest"), cfg["hair"]
    if hair.get("long"):                 # hair past the shoulders needs jointed chains
        sys.path.insert(0, str(Path(__file__).resolve().parent))
        import hair as long_hair
        locks = long_hair.select(mesh, hair)
        long_hair.chains(mesh, rig, hair, locks)
        print(f"[mixamo] long hair: {len(locks)} verts on {hair['chains']} chains of {len(hair['levels']) - 1}", flush=True)
        return
    cx, cy = hair["centre"]
    prefix, spiky = hair.get("prefix", "Hair"), hair.get("spiky")
    chains = hair["chains"]
    head_of = {"Spine2": rig.data.bones["Spine2"].head_local, "Head": rig.data.bones["Head"].head_local}

    img = next(n.image for n in me.materials[0].node_tree.nodes if n.type == "TEX_IMAGE")
    w, h = img.size
    px = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    uvs = me.uv_layers.active.data
    hsv = [None] * len(co)
    for loop in me.loops:
        if hsv[loop.vertex_index] is None:
            u, v = uvs[loop.index].uv
            i = (int((v % 1) * (h - 1)) * w + int((u % 1) * (w - 1))) * 4
            hsv[loop.vertex_index] = colorsys.rgb_to_hsv(float(px[i]), float(px[i + 1]), float(px[i + 2]))

    def place(p):                        # not her open eye and brow, not the stand-up collar
        if p.z < hair["floor"]:
            return False
        if hue:                          # everything of that colour above the floor, the face excepted
            face = hair.get("face")
            return not (face and p.y < face[0] and abs(p.x) < face[1] and p.z < face[2])
        if p.y < -0.03 and -0.07 < p.x < 0.012 and 1.50 < p.z < 1.62:
            return False
        return not (p.y > 0.05 and math.hypot(p.x - cx, p.y - cy) > 0.13 and p.z < 1.60)
    hue = hair.get("hue")                # [from, to, least saturation]: hair told apart by its colour
    def is_hair(i):
        if hue:
            return hue[0] <= hsv[i][0] <= hue[1] and hsv[i][1] >= hue[2]
        return hsv[i][2] < 0.33
    locks = {i for i, p in enumerate(co) if place(p) and is_hair(i)}
    near = [[] for _ in co]
    for e in me.edges:
        a, b = e.vertices
        near[a].append(b)
        near[b].append(a)
    for _ in range(0 if hue else 4):     # grow into the blue highlights
        locks |= {j for i in locks for j in near[i]
                  if place(co[j]) and 0.55 < hsv[j][0] < 0.72 and hsv[j][1] > 0.3 and hsv[j][2] < 0.8}

    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    def bone(name, head, tail, parent):
        b = rig.data.edit_bones.new(name)
        b.head, b.tail, b.parent = head, tail, rig.data.edit_bones[parent]
    sides = (("L", 1), ("R", -1))
    mirrored = lambda t, sx: Vector((sx * t[0], t[1], t[2]))
    if not chest:
        sides = ()
    for side, sx in sides:
        bone("Jiggle" + side, mirrored(chest["root"], sx), mirrored(chest["apex"], sx), "Spine2")
    for c in range(chains):
        a = 2 * math.pi * c / chains                  # 0 = front, counter-clockwise from above
        d = Vector((math.sin(a), -math.cos(a), 0))
        ring = [p for p in (co[i] for i in locks) if Vector((p.x - cx, p.y - cy, 0)).normalized().dot(d) > 0.8]
        radius = lambda z: sorted(math.hypot(p.x - cx, p.y - cy) for p in ring if abs(p.z - z) < 0.04) or [0.09]
        r0, r1 = radius(hair["top"]), radius(hair["tips"])
        bone(f"{prefix}{c}", Vector((cx, cy, hair["top"])) + d * r0[len(r0) // 2] * 0.8,
             Vector((cx, cy, hair["tips"])) + d * r1[len(r1) // 2], "Head")
    bpy.ops.object.mode_set(mode="OBJECT")

    group = lambda n: mesh.vertex_groups.get(n) or mesh.vertex_groups.new(name=n)
    names = [g.name for g in mesh.vertex_groups]
    ease = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(max(0.0, min(1.0, (x - a) / (b - a))))
    weights = [{names[g.group]: g.weight for g in v.groups} for v in me.vertices]
    changed, soft = {}, 0
    for i, p in enumerate(co):
        if i in locks:
            low = ease(hair["top"], hair["tips"], p.z)
            if spiky:                    # short spikes stick out sideways: the further from the head, the looser
                low = max(low * 0.6, ease(spiky[0], spiky[1], math.hypot(p.x - cx, p.y - cy)))
            low *= hair["weight"]
            f = (math.atan2(p.x - cx, -(p.y - cy)) % (2 * math.pi)) / (2 * math.pi) * chains
            c0, t = int(f) % chains, f - int(f)
            changed[i] = {"Head": 1 - low, f"{prefix}{c0}": low * (1 - t), f"{prefix}{(c0 + 1) % chains}": low * t}
            continue
        for side, sx in sides:
            d = (p - mirrored(chest["apex"], sx)).length
            torso = sum(v for n, v in weights[i].items() if n.startswith("Spine"))
            if d < chest["outer"] and torso > 0.5:
                k = chest["weight"] * ease(chest["outer"], chest["inner"], d)
                if k > 0.01:
                    top = sorted(weights[i].items(), key=lambda kv: -kv[1])[:3]      # keep to four bones
                    total = sum(v for _, v in top) or 1
                    changed[i] = {n: v / total * (1 - k) for n, v in top}
                    changed[i]["Jiggle" + side] = k
                    soft += 1
    for g in mesh.vertex_groups:
        g.remove(list(changed))
    for i, w in changed.items():
        for n, v in w.items():
            if v > 0.002:
                group(n).add([i], v, "REPLACE")
    print(f"[mixamo] springs: {len(locks)} hair verts on {chains} chains, {soft} chest verts", flush=True)


def direct():
    """A fighter with no hand-made rig: Mixamo's skeleton and weights exactly as delivered."""
    bpy.ops.wm.open_mainfile(filepath=str(ROOT / "assets" / "work" / cfg["base"] / "prepared.blend"))
    mesh = bpy.data.objects["body"]
    before = set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=str(motions / "_character.fbx"))
    new = set(bpy.data.objects) - before
    their_rig = next(o for o in new if o.type == "ARMATURE")
    their_body = next(o for o in new if o.type == "MESH")

    tip = lambda n: n.endswith("4") and "Hand" in n                 # fingertip bones move nothing of their own
    name_of = lambda n: n[:-1] + "3" if tip(n) else n
    bones = [(short(b.name), short(b.parent.name) if b.parent else None, their_rig.matrix_world @ b.head_local)
             for b in their_rig.data.bones]
    heads = {n: h for n, _, h in bones}
    kids = {}
    for n, parent, _ in bones:
        kids.setdefault(parent, []).append(n)
    arm = bpy.data.armatures.new("rig")
    rig = bpy.data.objects.new("rig", arm)
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    for n, parent, head in bones:
        if tip(n):
            continue
        b = arm.edit_bones.new(n)
        b.head = head
        main = n + "Middle1" if n.endswith("Hand") else "Spine" if n == "Hips" else "Neck" if n == "Spine2" else None
        child = main or (kids.get(n) or [None])[0]
        b.tail = heads[child] if child in heads and (heads[child] - head).length > 1e-4 else head + Vector((0, 0, 0.03))
        if parent:
            b.parent = arm.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")

    tree = KDTree(len(their_body.data.vertices))
    for v in their_body.data.vertices:
        tree.insert(their_body.matrix_world @ v.co, v.index)
    tree.balance()
    names = [short(g.name) for g in their_body.vertex_groups]
    mesh.vertex_groups.clear()
    batches, far = {}, 0.0
    for v in mesh.data.vertices:
        _, index, dist = tree.find(mesh.matrix_world @ v.co)
        far = max(far, dist)
        weights = {}
        for g in their_body.data.vertices[index].groups:
            n = name_of(names[g.group])
            weights[n] = weights.get(n, 0) + g.weight
        top = sorted(weights.items(), key=lambda kv: -kv[1])[:4]     # WebGL skinning limit
        total = sum(w for _, w in top) or 1
        for n, w in top:
            if w / total > 0.002:
                batches.setdefault((n, round(w / total, 3)), []).append(v.index)
    for (n, w), verts in batches.items():
        (mesh.vertex_groups.get(n) or mesh.vertex_groups.new(name=n)).add(verts, w, "REPLACE")
    mesh.parent = rig
    mesh.modifiers.new("Armature", "ARMATURE").object = rig
    for o in new:
        bpy.data.objects.remove(o)
    for a in list(bpy.data.actions):
        bpy.data.actions.remove(a)
    if "paint" in cfg:
        sys.path.insert(0, str(Path(__file__).resolve().parent))
        import paint
        paint.paint(mesh, cfg["paint"])
    if "springs" in cfg:
        add_springs(mesh, rig, cfg["springs"])
    if "drawnFace" in cfg:
        sys.path.insert(0, str(Path(__file__).resolve().parent))
        import drawn_face
        drawn_face.apply(mesh, cfg["drawnFace"])
    if "faceClosed" in cfg:
        sys.path.insert(0, str(Path(__file__).resolve().parent))
        import face_closed
        face_closed.apply(mesh, cfg["faceClosed"])
    bpy.ops.wm.save_as_mainfile(filepath=str(work / "rigged.blend"), compress=True)
    print(f"[mixamo] direct rig: {len(arm.bones)} bones, worst match {far * 1000:.1f} mm", flush=True)


def transfer():
    """A fighter we already rigged: keep our face, fingers, skirt and hair; take Mixamo's joints and body skin."""
    bpy.ops.wm.open_mainfile(filepath=str(ROOT / "assets" / "work" / cfg["base"] / "rigged.blend"))
    body, rig = bpy.data.objects["body"], bpy.data.objects["rig"]
    short = lambda name: name.split(":")[-1]

    before = set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=str(motions / "_character.fbx"))
    new = set(bpy.data.objects) - before
    their_rig = next(o for o in new if o.type == "ARMATURE")
    their_body = next(o for o in new if o.type == "MESH")

    # ---------- skin weights ----------
    tree = KDTree(len(their_body.data.vertices))
    for v in their_body.data.vertices:
        tree.insert(their_body.matrix_world @ v.co, v.index)
    tree.balance()
    their_names = [short(g.name) for g in their_body.vertex_groups]
    their_weights = [{their_names[g.group]: g.weight for g in v.groups if g.weight > 0} for v in their_body.data.vertices]

    our_names = [g.name for g in body.vertex_groups]
    FINGER = ("Thumb", "Index", "Middle", "Ring", "Pinky")
    ours_only = lambda n: n.startswith("Skirt") or ("Hand" in n and any(f in n for f in FINGER))
    into_hand = lambda n: n.split("Hand")[0] + "Hand" if "Hand" in n else n      # their finger weights fold into the hand
    head_line = cfg["regions"]["headAbove"]

    result, far, kept_head = [], 0.0, 0
    for v in body.data.vertices:
        mine = {our_names[g.group]: g.weight for g in v.groups if g.weight > 0}
        total = sum(mine.values()) or 1.0
        mine = {n: w / total for n, w in mine.items()}
        _, index, dist = tree.find(body.matrix_world @ v.co)
        far = max(far, dist)
        if mine.get("Head", 0) > 0.99 and v.co.z > head_line:      # hair and face stay rigid on the head
            result.append(mine)
            kept_head += 1
            continue
        keep = {n: w for n, w in mine.items() if ours_only(n)}
        kept = sum(keep.values())
        theirs = {}
        for n, w in their_weights[index].items():
            n = into_hand(n)
            theirs[n] = theirs.get(n, 0) + w
        scale = max(0.0, 1.0 - kept) / (sum(theirs.values()) or 1.0)
        for n, w in theirs.items():
            keep[n] = keep.get(n, 0) + w * scale
        result.append(keep)

    for g in body.vertex_groups:
        g.remove(range(len(body.data.vertices)))
    batches = {}
    for i, weights in enumerate(result):
        for n, w in weights.items():
            if w > 0.001:
                batches.setdefault((n, round(w, 3)), []).append(i)
    for (n, w), verts in batches.items():
        (body.vertex_groups.get(n) or body.vertex_groups.new(name=n)).add(verts, w, "REPLACE")

    # ---------- joints ----------
    joint = {short(b.name): their_rig.matrix_world @ b.head_local for b in their_rig.data.bones}
    MOVE = ["Hips", "Spine", "Spine1", "Spine2", "Neck", "Head"]
    for side in ("Left", "Right"):
        MOVE += [side + n for n in ("Shoulder", "Arm", "ForeArm", "Hand", "UpLeg", "Leg", "Foot", "ToeBase")]
    CHILD = {"Hips": "Spine", "Spine": "Spine1", "Spine1": "Spine2", "Spine2": "Neck", "Neck": "Head", "Head": "HeadTop_End"}
    for side in ("Left", "Right"):
        for a, b in (("Shoulder", "Arm"), ("Arm", "ForeArm"), ("ForeArm", "Hand"), ("UpLeg", "Leg"), ("Leg", "Foot"), ("Foot", "ToeBase"), ("ToeBase", "Toe_End")):
            CHILD[side + a] = side + b

    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    edit = rig.data.edit_bones
    offset = {n: joint[n] - edit[n].head for n in MOVE}
    for n in MOVE:
        reach = edit[n].tail - edit[n].head
        edit[n].head = joint[n]
        child = CHILD.get(n)
        edit[n].tail = joint[child] if child in joint else joint[n] + reach
    for side in ("Left", "Right"):
        for n, like in (("ArmRoll", "Arm"), ("ArmRoll2", "Arm"), ("ForeArmTwist1", "ForeArm"), ("ForeArmTwist2", "ForeArm"), ("ForeArmTwist3", "ForeArm")):
            edit[side + n].head, edit[side + n].tail = edit[side + like].head, edit[side + like].tail
    bpy.ops.object.mode_set(mode="OBJECT")

    for o in new:
        bpy.data.objects.remove(o)
    for a in list(bpy.data.actions):
        bpy.data.actions.remove(a)
    bpy.ops.wm.save_as_mainfile(filepath=str(work / "rigged.blend"), compress=True)
    moved = max(offset.values(), key=lambda o: o.length).length
    print(f"[mixamo] weights transferred: {len(result)} verts, worst match {far * 1000:.1f} mm, {kept_head} hair/face kept; joints moved up to {moved * 100:.1f} cm", flush=True)

(direct if cfg.get("direct") else transfer)()
rig = bpy.data.objects["rig"]

# ---------- measure the motions ----------
TRACK = ["Hips", "Head", "LeftHand", "RightHand", "LeftFoot", "RightFoot"]
analysis = {}
for path in sorted(motions.glob("*.fbx")):
    if path.stem.startswith("_"):
        continue
    objects, actions = set(bpy.data.objects), set(bpy.data.actions)
    bpy.ops.import_scene.fbx(filepath=str(path))
    src = next(o for o in set(bpy.data.objects) - objects if o.type == "ARMATURE")
    full = {short(b.name): b.name for b in src.data.bones}
    start, end = (int(round(x)) for x in src.animation_data.action.frame_range)
    scale = rig.data.bones["Hips"].head_local.z / (src.matrix_world @ src.data.bones[full["Hips"]].head_local).z
    frames = []
    for f in range(start, end + 1):
        bpy.context.scene.frame_set(f)
        frames.append([[round(x * scale, 4) for x in src.matrix_world @ src.pose.bones[full[n]].head] for n in TRACK])
    analysis[path.stem] = frames
    for o in set(bpy.data.objects) - objects:
        bpy.data.objects.remove(o)
    for a in set(bpy.data.actions) - actions:
        bpy.data.actions.remove(a)
(motions / "analysis.json").write_text(json.dumps({"track": TRACK, "motions": analysis}))
print(f"[mixamo] measured {len(analysis)} motions", flush=True)
