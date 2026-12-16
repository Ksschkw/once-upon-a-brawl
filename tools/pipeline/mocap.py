"""Carry a Meshy motion (Mixamo-named skeleton) onto our rig.

Meshy drives the body only. Fingers, skirt, weapon and face stay ours, so hands and
expressions are chosen per clip, independently of the motion.

A clip that uses a motion is a dict (see `mocap()` in clips/<name>.py):
  mocap    file name (without .glb) in assets/source/<character>/meshy/
  warp     [(game frame, motion frame), ...] - puts the strike on the right game frame
  spoon    [(game frame, (s, f, u) direction, scale), ...]; omit to let the hand steer it
  squash   [(game frame, factor), ...]
  push     exaggeration: 1 = as recorded, 1.3 = 30% further from her idle pose
  blend    (frames to ease in from idle, frames to ease out to idle)
  loop     frames cross-faded into the first pose
  pin      "feet" (stand on the floor) | "body" (never sink through it) | "air" (sim moves her)
  yaw      degrees added to the whole motion
"""
import bpy, math
from mathutils import Vector, Matrix, Quaternion

SAME = ("Hips", "Spine", "Spine1", "Spine2", "Neck", "Head", "LeftShoulder", "RightShoulder",
        "LeftFoot", "RightFoot", "LeftToeBase", "RightToeBase")
AIM = {}                                  # limbs: also match the direction of the bone, not just its change
for side in ("Left", "Right"):
    AIM[side + "Arm"] = side + "ForeArm"
    AIM[side + "ForeArm"] = side + "Hand"
    AIM[side + "Hand"] = side + "HandMiddle1"
    AIM[side + "UpLeg"] = side + "Leg"
    AIM[side + "Leg"] = side + "Foot"
BODY = SAME + tuple(AIM)
FLOOR = 0.035                             # height of the toe joints when standing


def at(keys, frame):
    """Piecewise-linear lookup in [(frame, value...), ...]."""
    if frame <= keys[0][0]:
        return keys[0][1:]
    for a, b in zip(keys, keys[1:]):
        if a[0] <= frame <= b[0]:
            t = (frame - a[0]) / max(b[0] - a[0], 1e-6)
            return tuple((Vector(x).lerp(Vector(y), t) if isinstance(x, tuple) else x + (y - x) * t) for x, y in zip(a[1:], b[1:]))
    return keys[-1][1:]


class Retargeter:
    def __init__(self, folder, head, parent, order, bones, frame_from, rest_grip, solve, base):
        self.folder, self.head, self.parent, self.order = folder, head, parent, order
        self.tail = {b.name: b.tail_local - b.head_local for b in bones}
        self.frame_from, self.rest_grip, self.solve, self.base = frame_from, rest_grip, solve, base
        self.cache = {}
        self.reference = None             # first idle frame, set once idle is built

    # ---------- reading a motion ----------
    def load(self, name):
        if name in self.cache:
            return self.cache[name]
        objects, actions = set(bpy.data.objects), set(bpy.data.actions)
        fps = bpy.context.scene.render.fps
        if (self.folder / f"{name}.fbx").exists():          # Mixamo download; the importer changes the scene rate
            bpy.ops.import_scene.fbx(filepath=str(self.folder / f"{name}.fbx"))
        else:
            bpy.ops.import_scene.gltf(filepath=str(self.folder / f"{name}.glb"))
        new = set(bpy.data.objects) - objects
        src = next(o for o in new if o.type == "ARMATURE")
        full = {b.name.split(":")[-1]: b.name for b in src.data.bones}
        rest = {n: (src.matrix_world @ src.data.bones[full[n]].matrix_local) for n in full}
        align = {}
        for n in BODY:
            align[n] = Matrix.Identity(3)
            child = AIM.get(n)
            if child and child in full:
                theirs = rest[child].translation - rest[n].translation
                ours = self.head[child] - self.head[n]
                align[n] = ours.rotation_difference(theirs).to_matrix()
        start, end = (int(round(x)) for x in src.animation_data.action.frame_range)
        frames = []
        for f in range(start, end + 1):
            bpy.context.scene.frame_set(f)
            rot, hips = {}, None
            for n in BODY:
                m = src.matrix_world @ src.pose.bones[full[n]].matrix
                delta = m.to_3x3().normalized() @ rest[n].to_3x3().normalized().inverted()
                rot[n] = (delta @ align[n]).to_quaternion()
                if n == "Hips":
                    hips = m.translation.copy()
            frames.append((rot, hips))
        bpy.context.scene.render.fps = fps
        for o in new:
            bpy.data.objects.remove(o)
        for a in set(bpy.data.actions) - actions:
            bpy.data.actions.remove(a)
        scale = self.head["Hips"].z / rest["Hips"].translation.z
        print(f"[mocap] {name}: {len(frames)} frames", flush=True)
        self.cache[name] = (frames, scale)
        return self.cache[name]

    # ---------- building a clip ----------
    def clip(self, c):
        motion, scale = self.load(c["mocap"])
        warp, total = c["warp"], c["frames"]
        first, last = int(warp[0][1]), int(warp[-1][1])
        h0, h1 = motion[first][1], motion[min(last, len(motion) - 1)][1]
        yaw = Quaternion((0, 0, 1), math.radians(c.get("yaw", 0)))
        out = []
        for frame in range(total + 1):
            s = max(0.0, min(len(motion) - 1.0, at(warp, frame)[0]))
            i, t = int(s), s - int(s)
            j = min(i + 1, len(motion) - 1)
            given = {n: (yaw @ motion[i][0][n].slerp(motion[j][0][n], t)).to_matrix() for n in BODY}
            pos = motion[i][1].lerp(motion[j][1], t)
            trend = h0.lerp(h1, (s - first) / max(last - first, 1))        # stay on the spot: the sim does the travelling
            move = yaw @ Vector((pos.x - trend.x, pos.y - trend.y, 0)) * scale
            hips = Vector((self.head["Hips"].x, self.head["Hips"].y, pos.z * scale)) + move

            p = dict(self.base)
            p["lcurl"], p["rcurl"] = c.get("curl", (0.55, 0.9))
            p["flare"] = c.get("flare", 6)
            squash = at(c["squash"], frame)[0] if "squash" in c else 1.0
            spoonscale = 1.0
            if "spoon" in c:
                direction, spoonscale = at(c["spoon"], frame)
                d = Vector(direction)
                aim = Vector((d.x, -d.y, d.z))
                forearm = given["RightForeArm"] @ (self.head["RightHand"] - self.head["RightForeArm"])
                given["RightHand"] = self.frame_from(aim, forearm) @ self.rest_grip.inverted()
            R, hips = self.solve(p, given, hips)
            local = {n: (R[self.parent[n]].inverted() @ R[n]) if self.parent[n] else R[n] for n in self.order}
            if c.get("flat"):
                self.flatten(local, hips, c["flat"])
            out.append([local, hips, squash, spoonscale])

        self.exaggerate(out, c.get("push", 1.0))
        self.blend(out, c)
        self.ground(out, c.get("pin", "feet"))
        if "hover" in c:
            self.hover(out, c["hover"])
        return out

    def flatten(self, local, hips, amount):
        """Level the soles, keeping which way each foot points: a heeled strut becomes a walk in flat boots."""
        R, _ = self.joints(local, hips)
        for side in ("Left", "Right"):
            foot = side + "Foot"
            now = R[foot].to_quaternion()
            level = Quaternion((0, 0, 1), now.to_euler("XYZ").z)
            local[foot] = R[self.parent[foot]].inverted() @ now.slerp(level, amount).to_matrix()
            if side + "ToeBase" in local:
                local[side + "ToeBase"] = Matrix.Identity(3)

    def hover(self, frames, h):
        """For a fighter who flies: lift, tip the whole body, and hang the legs (crossed or trailing)."""
        side = lambda a: Quaternion((1, 0, 0), math.radians(a)).to_matrix()      # + tips the head toward the foe
        roll = lambda a: Quaternion((0, 1, 0), math.radians(a)).to_matrix()      # + swings a foot toward her right
        lean = side(h.get("lean", 0))
        legs = h.get("legs")
        n = max(len(frames) - 1, 1)
        for i, f in enumerate(frames):
            beat = math.sin(2 * math.pi * i / n)
            f[0]["Hips"] = lean @ f[0]["Hips"]
            if legs:
                R, _ = self.joints(f[0], f[1])
                if legs == "cross":                  # ankles crossed, toes pointed, like lounging on the air
                    sway = 2.5 * beat
                    want = {"Left": (side(-9 + sway) @ roll(10), side(-9 + sway) @ roll(10)),
                            "Right": (side(sway) @ roll(-10), side(4 + sway) @ roll(-10))}
                else:                                # trailing behind as he flies
                    want = {"Left": (side(14 + 4 * beat), side(48 + 6 * beat)), "Right": (side(28 - 4 * beat), side(34 - 6 * beat))}
                for name, (thigh, shin) in want.items():
                    foot = shin @ side(-24)
                    f[0][name + "UpLeg"] = R["Hips"].inverted() @ (lean @ thigh)
                    f[0][name + "Leg"] = (lean @ thigh).inverted() @ (lean @ shin)
                    f[0][name + "Foot"] = (lean @ shin).inverted() @ (lean @ foot)
            f[1].z += h.get("lift", 0) + h.get("bob", 0) * beat
            need = h.get("clear", h.get("lift", 0) * 0.6)          # never through the floor, whatever the legs do
            low = self.lowest(*self.joints(f[0], f[1]))
            if low < need:
                f[1].z += need - low

    def exaggerate(self, frames, k):
        if k == 1.0 or not self.reference:
            return
        ref = self.reference[0]
        for f in frames:
            for n in ("Spine", "Spine1", "Spine2", "Head", "LeftArm", "LeftForeArm", "RightArm", "RightShoulder", "LeftShoulder"):
                a, b = ref[n].to_quaternion(), f[0][n].to_quaternion()
                rel = a.inverted() @ b
                if rel.w < 0:
                    rel.negate()
                axis, angle = rel.to_axis_angle()
                if angle > 1e-4:
                    f[0][n] = (a @ Quaternion(axis, min(angle * k, math.pi * 0.95))).to_matrix()

    def mix(self, frame, other, w):
        """Move `frame` towards `other` by w (0..1)."""
        for n in self.order:
            frame[0][n] = frame[0][n].to_quaternion().slerp(other[0][n].to_quaternion(), w).to_matrix()
        frame[1] = frame[1].lerp(other[1], w)
        frame[2] += (other[2] - frame[2]) * w
        frame[3] += (other[3] - frame[3]) * w

    def blend(self, frames, c):
        ease = lambda x: x * x * (3 - 2 * x)
        total = len(frames) - 1
        if c.get("loop") and "mocap" in c:
            n = max(1, min(c.get("fade", 12), total))        # a still pose is only a few frames long
            start = [dict(frames[0][0]), frames[0][1].copy(), frames[0][2], frames[0][3]]
            for f in range(total - n + 1, total + 1):
                self.mix(frames[f], start, ease((f - (total - n)) / n))
            return
        into, out = c.get("blend", (0, 0))
        for f in range(total + 1):
            if into and f < into:
                self.mix(frames[f], self.reference, 1 - ease(f / into))
            if out and f > total - out:
                self.mix(frames[f], self.reference, ease((f - (total - out)) / out))

    def joints(self, local, hips):
        R, pos = {}, {}
        for n in self.order:
            p = self.parent[n]
            pos[n] = hips if p is None else pos[p] + R[p] @ (self.head[n] - self.head[p])
            R[n] = local[n] if p is None else R[p] @ local[n]
        return R, pos

    def lowest(self, R, pos):
        """Height of the lowest part of the body, allowing for how thick it is."""
        lows = []
        for side in ("Left", "Right"):
            toe, ankle = side + "ToeBase", side + "Foot"
            lows += [pos[toe].z + (R[toe] @ self.tail[toe]).z - FLOOR, pos[toe].z - FLOOR, pos[ankle].z - self.head[ankle].z]
        for n, clear in (("Hips", 0.11), ("Head", 0.11), ("Spine2", 0.12), ("LeftHand", 0.05), ("RightHand", 0.05), ("LeftLeg", 0.07), ("RightLeg", 0.07)):
            lows.append(pos[n].z - clear)
        return min(lows)

    def floor(self, frames):
        """Keyed tumbles and lying poses: lift any frame that would dip through the floor."""
        for f in frames:
            low = self.lowest(*self.joints(f[0], f[1]))
            if low < 0:
                f[1].z -= low

    def ground(self, frames, mode):
        if mode == "air":
            for f in frames:
                f[1].z = self.head["Hips"].z
            return
        for f in frames:
            R, pos = self.joints(f[0], f[1])
            lows = []
            for side in ("Left", "Right"):
                toe, ankle = side + "ToeBase", side + "Foot"
                lows.append(pos[toe].z + (R[toe] @ self.tail[toe]).z - FLOOR)
                lows.append(pos[toe].z - FLOOR)
                lows.append(pos[ankle].z - self.head[ankle].z)
            low = min(lows)
            if mode == "body":
                for n, clear in (("Hips", 0.11), ("Head", 0.11), ("Spine2", 0.12), ("LeftHand", 0.05), ("RightHand", 0.05), ("LeftLeg", 0.07), ("RightLeg", 0.07)):
                    low = min(low, pos[n].z - clear)
                if low > 0 and pos["Hips"].z > 0.6:          # flying: leave her in the air
                    continue
            f[1].z -= low
