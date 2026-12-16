"""Sleeping Beauty's pillow: a squashable prop on her rig, and the way every clip holds it.

Bones: "Pillow" (squash and stretch) with "PillowEndL"/"PillowEndR" (the two ends, which the game lets flop).
Run by itself it writes the thrown pillow:  blender -b --factory-startup -P pillow.py -- characters/<name>-mixamo.json
"""
import bpy, json, math, sys
from pathlib import Path
from mathutils import Vector, Matrix, Quaternion

ROOT = Path(__file__).resolve().parents[2]
BONES = ("Pillow", "PillowEndL", "PillowEndR")
ARM = ("Arm", "ForeArm", "Hand")
CENTRE = Vector((0, -0.225, -0.13))        # where it rests against her, from the Spine2 joint
TILT = 12
# the hug: where each wrist sits on the pillow (sideways, depth, height) and which way the fingers lie
HOLD = {"Left": (Vector((0.205, -0.132, 0.0)), Vector((-1, -0.14, 0.12))), "Right": (Vector((-0.2, -0.132, -0.07)), Vector((1, -0.14, 0.06)))}
POLE = (1.0, 0.35, -0.45)                 # elbows out to the sides, so the forearms come round the edges, not through them
ARM_RADIUS, HAND_RADIUS = 0.036, 0.03
CURL = {"Index": (14, 22, 14), "Middle": (18, 26, 16), "Ring": (20, 28, 18), "Pinky": (22, 30, 18), "Thumb": (4, 12, 14)}      # resting on the cloth: a tight fist dives into it


def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def elbow(root, target, a, b, pole):
    d = target - root
    dist = max(abs(a - b) + 1e-3, min(a + b - 1e-3, d.length))
    along = d.normalized()
    cos_a = max(-1.0, min(1.0, (a * a + dist * dist - b * b) / (2 * a * dist)))
    n = (pole - along * pole.dot(along)).normalized()
    return root + along * (a * cos_a) + n * (a * math.sqrt(1 - cos_a * cos_a))


def stuff(mesh, width):
    """Re-inflate the cushion to a bed pillow: deep soft belly, sides drawn in, corners left sticking out."""
    co = [v.co for v in mesh.data.vertices]
    half_w, half_h = width / 2, max(abs(p.z) for p in co)
    N = 12
    deep = {}
    cell = lambda p: (min(N - 1, int(abs(p.x) / half_w * N)), min(N - 1, int(abs(p.z) / half_h * N)), p.y < 0)
    for p in co:
        deep[cell(p)] = max(deep.get(cell(p), 0), abs(p.y))
    for p in co:
        u, w = min(1.0, abs(p.x) / half_w), min(1.0, abs(p.z) / half_h)
        fill = max(0.0, 1 - u ** 2.6) ** 0.5 * max(0.0, 1 - w ** 2.6) ** 0.5
        want = (0.135 if p.y < 0 else 0.085) * width / 0.52 * (0.1 + 0.9 * fill)
        p.y *= want / max(deep[cell(p)], 0.012)
    return half_h


def puff(mesh, width):
    """Stuffed full: fat in the middle, pinched at the seams, flatter where it lies on her, creased at the corners."""
    co = [v.co for v in mesh.data.vertices]
    half_w, half_h = width / 2, max(abs(p.z) for p in co)
    for p in co:
        u, w = min(1.0, abs(p.x) / half_w), min(1.0, abs(p.z) / half_h)
        fill = max(0.0, 1 - u ** 3) ** 0.55 * max(0.0, 1 - w ** 3) ** 0.55
        rim = smooth(0.45, 0.95, max(u, w))                       # folds running in from the seams
        around = math.atan2(p.z / half_h, p.x / half_w)
        p.y *= 1 + 0.16 * rim * (1 - rim * 0.5) * math.sin(around * 11 + 1.3 * math.sin(around * 3))
        p.x *= 1 - 0.13 * max(0.0, 1 - w * w) * u * u              # the sides pull in between the corners
        p.z *= 1 - 0.17 * max(0.0, 1 - u * u) * w * w


def dent(mesh, rig):
    """Press the hugging arms into the stuffing, so they sink into it and never come out the other side."""
    head = {b.name: b.head_local.copy() for b in rig.data.bones}
    turn = Matrix.Rotation(math.radians(TILT), 3, "Y")
    back = turn.inverted()
    limbs = []
    for side, s in (("Left", 1), ("Right", -1)):
        wrist, fingers = HOLD[side]
        shoulder = back @ (head[side + "Arm"] - head["Spine2"] - CENTRE)
        a = (head[side + "ForeArm"] - head[side + "Arm"]).length
        b = (head[side + "Hand"] - head[side + "ForeArm"]).length
        joint = elbow(shoulder, wrist, a, b, back @ Vector((s * POLE[0], POLE[1], POLE[2])))
        limbs.append((joint, wrist, ARM_RADIUS))
        limbs.append((wrist, wrist + fingers.normalized() * 0.15, HAND_RADIUS))
    pressed = 0
    for v in mesh.data.vertices:
        p = v.co
        for a, b, r in limbs:
            ab = b - a
            t = max(0.0, min(1.0, ((p.x - a.x) * ab.x + (p.z - a.z) * ab.z) / max(ab.x * ab.x + ab.z * ab.z, 1e-8)))
            at = a + ab * t
            d = math.hypot(p.x - at.x, p.z - at.z)
            if d > r * 3.2:
                continue
            if at.y < 0.02 and p.y < 0:                            # the arm lies across the front
                if d < r * 1.9:
                    floor = min(-0.012, at.y + r * 1.05)
                    if p.y < floor:
                        p.y += (floor - p.y) * (1 - smooth(r * 0.9, r * 1.9, d))
                        pressed += 1
                else:                                              # what was pushed aside swells up beside it
                    p.y -= 0.016 * math.sin(math.pi * (d / r - 1.9) / 1.3)
    print(f"[pillow] arms pressed into {pressed} vertices", flush=True)




def load(cfg):
    """The Meshy pillow, centred on the origin, upright, facing -Y, `width` metres across."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(ROOT / cfg["source"]))
    new = set(bpy.data.objects) - before
    mesh = next(o for o in new if o.type == "MESH")
    mesh.data.transform(mesh.matrix_world)
    mesh.parent = None
    mesh.matrix_world = Matrix.Identity(4)
    for o in new - {mesh}:
        bpy.data.objects.remove(o)
    mesh.name = mesh.data.name = "pillow"
    import bmesh                                                # enough vertices for soft dents and folds
    bm = bmesh.new()
    bm.from_mesh(mesh.data)
    while len(bm.faces) < 5000:
        bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=1, use_grid_fill=True)
    bm.to_mesh(mesh.data)
    bm.free()
    co = [v.co for v in mesh.data.vertices]
    lo = Vector([min(p[i] for p in co) for i in range(3)])
    hi = Vector([max(p[i] for p in co) for i in range(3)])
    scale = cfg["width"] / (hi.x - lo.x)
    mesh.data.transform(Matrix.Scale(scale, 4) @ Matrix.Translation(-(lo + hi) / 2))
    stuff(mesh, cfg["width"])
    puff(mesh, cfg["width"])
    for poly in mesh.data.polygons:
        poly.use_smooth = True
    tex = next(n.image for n in mesh.data.materials[0].node_tree.nodes if n.type == "TEX_IMAGE")
    if tex.size[0] > cfg.get("textureSize", 512):
        tex.scale(cfg.get("textureSize", 512), cfg.get("textureSize", 512))
    px = list(tex.pixels)                                       # warm the cloth: the toon shade turns plain white grey
    for i in range(0, len(px), 4):
        r, g, b = px[i], px[i + 1], px[i + 2]
        if r > 0.3 and abs(r - b) < 0.17 and abs(r - g) < 0.12:      # the grey cloth becomes clean cream
            px[i], px[i + 1], px[i + 2] = 1 - (1 - r) * 0.2, 1 - (1 - g) * 0.24, 1 - (1 - b) * 0.36
    tex.pixels = px
    tex.pack()
    return mesh


def attach(rig, cfg):
    """Put the pillow and its bones on her rig, resting against her chest."""
    mesh = load(cfg)
    half = cfg["width"] / 2
    spine = rig.data.bones["Spine2"].head_local.copy()
    centre = spine + CENTRE
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    edit = rig.data.edit_bones
    main = edit.new("Pillow")
    main.head, main.tail, main.parent = centre, centre + Vector((0, 0, 0.12)), edit["Hips"]
    for name, side in (("PillowEndL", 1), ("PillowEndR", -1)):
        b = edit.new(name)
        b.head, b.tail, b.parent = centre + Vector((side * half * 0.25, 0, 0)), centre + Vector((side * half * 0.85, 0, 0)), main
    bpy.ops.object.mode_set(mode="OBJECT")
    groups = {n: mesh.vertex_groups.new(name=n) for n in BONES}
    ease = lambda t: (lambda u: u * u * (3 - 2 * u))(max(0.0, min(1.0, t)))
    for v in mesh.data.vertices:
        w = ease((abs(v.co.x) - half * 0.2) / (half * 0.65))
        groups["Pillow"].add([v.index], 1 - w, "REPLACE")
        if w > 0.002:
            groups["PillowEndL" if v.co.x > 0 else "PillowEndR"].add([v.index], w, "REPLACE")
    dent(mesh, rig)
    mesh.data.transform(Matrix.Translation(centre))
    mesh.parent = rig
    mesh.modifiers.new("Armature", "ARMATURE").object = rig
    return mesh


# ---------------------------------------------------------------- how each clip holds it
RAISED = ("block", "crouchBlock")
TUCKED = ("5L", "2L", "jL", "6S", "2H", "2S", "throw", "63214S", "runH")
SWUNG = ("5H", "jH", "jD", "super")
THROWN = ("236S",)
# How her head hangs, slot by slot: (nod forward, roll to her right) in degrees, and how much of the mocap to keep.
NOD = {
    "idle": (-14, 17, 0.15), "walkF": (16, 12, 0.2), "walkB": (-16, 12, 0.2), "run": (20, -12, 0.2), "backdash": (-24, 10, 0.2),
    "crouch": (22, 22, 0.15), "block": (18, 18, 0.2), "crouchBlock": (22, 20, 0.2), "jump": (-24, 8, 0.25), "airborne": (-20, 14, 0.25),
    "land": (24, 10, 0.25), "hit": (-30, -16, 0.45), "hitHeavy": (-36, 18, 0.45), "airHit": (-32, 14, 0.45), "ko": (-22, 24, 0.4),
    "down": (-12, 30, 0.3), "getup": (24, 16, 0.4), "intro": (20, 16, 0.3), "superIntro": (-26, 12, 0.1), "super": (-30, 20, 0.2),
    "win": (-6, 30, 0.15), "taunt": (-18, -20, 0.2), "5S": (-28, 8, 0.15),
}
STRIKE = (6, 15, 0.3)


class Holder:
    """Edits a clip's frames so she holds the pillow, and says where the pillow is in each one."""
    def __init__(self, head, parent, rest, joints, two_bone, frame_from, moves):
        self.head, self.parent, self.rest = head, parent, rest
        self.joints, self.two_bone, self.frame_from, self.moves = joints, two_bone, frame_from, moves
        self.grip, self.curl = {}, {}
        for side in ("Left", "Right"):
            wrist = head[side + "Hand"]
            fingers = head[side + "HandMiddle1"] - wrist
            # which face is the palm follows from which hand it is (she rests in an A pose, so "down" says nothing)
            palm = fingers.cross(head[side + "HandIndex1"] - head[side + "HandPinky1"]).normalized() * (1 if side == "Left" else -1)
            self.grip[side] = frame_from(fingers, palm)
            self.curl[side] = fingers.cross(palm).normalized()

    def reach(self, local, hips, side, target, pole, fingers, palm):
        """Two-bone reach for one arm, hand laid with `fingers` and `palm` as given; writes local rotations."""
        R, pos = self.joints(local, hips)
        chain = [side + n for n in ARM]
        root = pos[chain[0]]
        a, b = (self.head[chain[1]] - self.head[chain[0]]).length, (self.head[chain[2]] - self.head[chain[1]]).length
        joint, end = self.two_bone(root, target, a, b, pole)
        base = R[self.parent[chain[0]]]
        for name, child, want in ((chain[0], chain[1], joint - root), (chain[1], chain[2], end - joint)):
            have = (base @ (self.head[child] - self.head[name])).normalized()
            turned = have.rotation_difference(want.normalized()).to_matrix() @ base
            local[name] = R[self.parent[name]].inverted() @ turned if name == chain[0] else base.inverted() @ turned
            base = turned
        hand = self.frame_from(fingers, palm) @ self.grip[side].inverted()
        local[chain[2]] = base.inverted() @ hand

    def clench(self, local, side, amount=1.0):
        """Fingers curled into the stuffing."""
        for finger, bends in CURL.items():
            for joint, bend in enumerate(bends, 1):
                name = f"{side}Hand{finger}{joint}"
                if name in local:
                    local[name] = Matrix.Rotation(math.radians(bend * amount), 3, self.curl[side])

    def against_chest(self, local, hips, lift=0.0, forward=0.0, aside=0.0):
        R, pos = self.joints(local, hips)
        chest = R["Spine2"]
        centre = pos["Spine2"] + chest @ (CENTRE + Vector((aside, -forward, lift)))
        return chest, centre

    def hug(self, local, hips, lift=0.0, forward=0.0, tilt=TILT):
        chest, centre = self.against_chest(local, hips, lift, forward)
        turn = chest @ Matrix.Rotation(math.radians(tilt), 3, "Y")
        for side, s in (("Left", 1), ("Right", -1)):
            wrist, fingers = HOLD[side]
            self.reach(local, hips, side, centre + turn @ wrist, chest @ Vector((s * POLE[0], POLE[1], POLE[2])), turn @ fingers, turn @ Vector((0, 1, 0)))
            self.clench(local, side)
        return centre, turn

    def tuck(self, local, hips, side):
        """Clutched under one arm, leaving the other to strike."""
        s = 1 if side == "Left" else -1
        chest, centre = self.against_chest(local, hips, lift=-0.04, forward=-0.04, aside=s * 0.17)
        turn = chest @ Matrix.Rotation(math.radians(-s * 25), 3, "Z")
        target = centre + turn @ Vector((-s * 0.05, -0.19, -0.05))
        self.reach(local, hips, side, target, chest @ Vector((s, 0.2, -0.5)), turn @ Vector((-s, 0.15, 0)), turn @ Vector((0, 1, 0)))
        self.clench(local, side)
        return centre, turn

    def in_hand(self, local, hips, side):
        """Gripped by one end and swung: the pillow trails straight out from the forearm."""
        R, pos = self.joints(local, hips)
        along = (pos[side + "Hand"] - pos[side + "ForeArm"]).normalized()
        other = "Left" if side == "Right" else "Right"
        hand = pos[side + "Hand"]
        if (pos[other + "Hand"] - hand).length < 0.4:           # both hands together: hold it between them
            hand = hand.lerp(pos[other + "Hand"], 0.5)
        up = Vector((0, 0, 1)) if abs(along.z) < 0.9 else Vector((0, -1, 0))
        z = (up - along * up.dot(along)).normalized()
        turn = Matrix((along, z.cross(along), z)).transposed()
        self.clench(local, side, 1.6)                           # a fist round the seam
        return hand + along * 0.31, turn

    def striker(self, frames, at):
        """Which hand does the hitting: the one stretched further toward the foe when the blow lands."""
        local, hips = frames[min(at, len(frames) - 1)][0:2]
        _, pos = self.joints(local, hips)
        return "Left" if pos["LeftHand"].y < pos["RightHand"].y else "Right"

    def doze(self, local, slot, f, total, startup, breath):
        """Fast asleep: the head lolls on its own weight, whatever the body underneath is doing."""
        nod, roll, keep = NOD.get(slot, STRIKE)
        u = f / max(total, 1)
        nod += 3 * breath
        if slot == "idle":                                    # nods off, sinks, then catches herself with a start
            sink = smooth(0.35, 0.86, u) * (1 - smooth(0.9, 0.97, u))
            nod += 40 * sink - 6 * math.sin(math.pi * smooth(0.9, 1.0, u))
            roll -= 10 * sink
        elif slot not in NOD:                                 # thrown back as she winds up, flops after the blow
            swing = smooth(0.0, 1.0, f / max(startup, 1))
            nod += -26 * swing + 46 * smooth(1.0, 1.7, f / max(startup, 1))
        for bone, share in (("Neck", 0.4), ("Head", 0.6)):
            loose = Matrix.Identity(3).to_quaternion().slerp(local[bone].to_quaternion(), keep).to_matrix()
            local[bone] = Matrix.Rotation(math.radians(nod * share), 3, "X") @ Matrix.Rotation(math.radians(roll * share), 3, Vector((0, -1, 0))) @ loose

    def apply(self, name, clip, frames):
        """Returns [(location, local rotation, scale)] for the "Pillow" bone, one per frame."""
        slot = name.split("~")[0]
        total = len(frames) - 1
        startup, active = (self.moves[slot][0], self.moves[slot][1]) if slot in self.moves else (total // 3, 4)
        striking = self.striker(frames, startup) if slot in TUCKED + SWUNG + THROWN else "Right"
        other = "Left" if striking == "Right" else "Right"
        track, last = [], None
        for f, frame in enumerate(frames):
            local, hips = frame[0], frame[1]
            breath = math.sin(2 * math.pi * f / max(total, 1) * (3 if slot == "idle" else 1))
            scale = Vector((1.0, 1.0, 1.0))                     # across, tall, deep
            visible = 1.0
            self.doze(local, slot, f, total, startup, breath)
            if slot in SWUNG:
                centre, turn = self.in_hand(local, hips, striking)
            elif slot in THROWN and f <= startup:
                centre, turn = self.in_hand(local, hips, striking)
            elif slot in THROWN and f < total - 9:              # it has left her hand
                centre, turn = self.against_chest(local, hips)[1], Matrix.Identity(3)
                visible = 0.0
            elif slot in THROWN:                                # dreamt back into her arms
                centre, turn = self.hug(local, hips)
                pop = (f - (total - 9)) / 9
                visible = pop * (1.0 + 0.6 * math.sin(math.pi * pop))
            elif slot in TUCKED:
                centre, turn = self.tuck(local, hips, other)
                scale = Vector((0.92, 1.06, 0.85))
            elif slot in RAISED:
                centre, turn = self.hug(local, hips, lift=0.17, forward=0.05, tilt=4)
                if f < 8:                                       # takes the blow
                    k = math.sin(math.pi * f / 8)
                    scale = Vector((1 + 0.3 * k, 1 + 0.22 * k, 1 - 0.45 * k))
            else:
                centre, turn = self.hug(local, hips)
                squeeze = 0.84 + 0.05 * breath
                if slot in ("hit", "hitHeavy", "airHit"):
                    squeeze = 0.62 + 0.25 * min(1.0, f / max(total * 0.6, 1))      # she clutches it tight
                scale = Vector((1 + (1 - squeeze) * 0.5, 1 + (1 - squeeze) * 0.5, squeeze))
            if slot in SWUNG or (slot in THROWN and f <= startup):
                speed = (centre - last).length if last is not None else 0.0
                k = 1 + min(0.45, speed * 3.5)                  # stretches with speed ...
                if slot in SWUNG and startup <= f < startup + active + 2:
                    k = 0.68 + 0.12 * (f - startup)             # ... and squashes flat where it lands
                    k = min(1.0, k)
                    scale = Vector((k, 1 / math.sqrt(k) * 1.08, 1 / math.sqrt(k) * 1.08))
                else:
                    scale = Vector((k, 1 / math.sqrt(k), 1 / math.sqrt(k)))
            last = centre.copy()
            centre = Vector((centre.x, centre.y, max(centre.z, 0.12)))
            R, pos = self.joints(local, hips)
            base = R["Hips"]
            follow = pos["Hips"] + base @ (self.head["Pillow"] - self.head["Hips"])
            location = self.rest["Pillow"].inverted() @ (base.inverted() @ (centre - follow))
            local["Pillow"] = base.inverted() @ turn
            track.append((location, scale * visible))
        return track


def thrown(cfg):
    """The pillow on its own, standing on the floor, for when she lets go of it."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mesh = load(cfg)
    low = min(v.co.z for v in mesh.data.vertices)
    mesh.data.transform(Matrix.Translation((0, 0, -low)))
    out = ROOT / "public" / "assists" / "pillow.glb"
    bpy.ops.export_scene.gltf(filepath=str(out), export_format="GLB", export_image_format="WEBP", export_animations=False)
    print(f"[pillow] {out.name} {out.stat().st_size / 1e3:.0f} kB")


if __name__ == "__main__" and "--" in sys.argv:
    thrown(json.loads(Path(sys.argv[sys.argv.index("--") + 1]).read_text())["pillow"])
