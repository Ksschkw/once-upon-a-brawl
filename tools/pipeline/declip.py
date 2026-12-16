"""Keep hands, forearms and the weapon from sinking into the fighter's own body.

The body is described once, from the rest mesh, as "how far out does she reach" per height and
direction around the hips, chest and head, plus capsules for the legs. Every frame of every clip
is then checked: a hand inside is pushed to the surface and the arm re-solved, and a weapon inside
is swung the smallest way that clears it. Corrections are eased over neighbouring frames.
"""
import math
from mathutils import Vector, Matrix, Quaternion

BINS_Z, BINS_A = 0.035, 24
REGIONS = {                      # anchor bone: (groups that make it up, extra clearance)
    "Hips": (("Hips", "Spine", "Spine1", "Skirt", "UpLeg"), 0.0),
    "Spine2": (("Spine1", "Spine2", "Neck", "Shoulder"), 0.0),
    "Head": (("Head",), -0.035),                      # hands may brush into hair
}
CAPSULES = (("UpLeg", "Leg", 0.072), ("Leg", "Foot", 0.052))


class Declip:
    def __init__(self, body, weapon, head, parent, order, tails):
        self.head, self.parent, self.order, self.tail = head, parent, order, tails
        names = [g.name for g in body.vertex_groups]
        owner = [names[max(v.groups, key=lambda g: g.weight).group] if v.groups else "Hips" for v in body.data.vertices]
        self.profile = {}
        for bone, (groups, pad) in REGIONS.items():
            pts = [v.co for v, o in zip(body.data.vertices, owner)
                   if any(g in o for g in groups) and not ("Arm" in o or "Hand" in o)]
            axis = Vector((0, sum(p.y for p in pts) / len(pts), 0))
            table = {}
            for p in pts:
                key = self.key(p, axis)
                table[key] = max(table.get(key, 0.0), math.hypot(p.x - axis.x, p.y - axis.y))
            self.profile[bone] = (table, axis, pad)
        self.weapon = None
        if weapon:
            grip = head["Weapon"]
            pts = [v.co.copy() for v in weapon.data.vertices]
            step = max(1, len(pts) // 140)
            self.weapon = [p for p in pts[::step] if (p - grip).length > 0.12]

    def key(self, p, axis):
        angle = math.atan2(p.y - axis.y, p.x - axis.x)
        return int(math.floor(p.z / BINS_Z)), int((angle + math.pi) / (2 * math.pi) * BINS_A) % BINS_A

    def joints(self, local, hips):
        R, pos = {}, {}
        for n in self.order:
            p = self.parent[n]
            pos[n] = hips if p is None else pos[p] + R[p] @ (self.head[n] - self.head[p])
            R[n] = local[n] if p is None else R[p] @ local[n]
        return R, pos

    def push(self, R, pos, point, clearance):
        """Vector that moves `point` out of the body, or None if it is already outside."""
        best = None
        for bone, (table, axis, pad) in self.profile.items():
            rest = R[bone].inverted() @ (point - pos[bone]) + self.head[bone]
            r = table.get(self.key(rest, axis))
            if r is None:
                continue
            d = Vector((rest.x - axis.x, rest.y - axis.y, 0))
            depth = r + pad + clearance - d.length
            if depth > 0:
                out = R[bone] @ ((d.normalized() if d.length > 1e-4 else Vector((0, -1, 0))) * depth)
                if best is None or out.length > best.length:
                    best = out
        for side in ("Left", "Right"):
            for a, b, radius in CAPSULES:
                p0, p1 = pos[side + a], pos[side + b]
                ab = p1 - p0
                t = max(0.0, min(1.0, (point - p0).dot(ab) / ab.length_squared))
                d = point - (p0 + ab * t)
                depth = radius + clearance - d.length
                if depth > 0 and d.length > 1e-4:
                    out = d.normalized() * depth
                    if best is None or out.length > best.length:
                        best = out
        return best

    # ---------- arms ----------
    def arm_points(self, R, pos, side):
        hand = side + "Hand"
        wrist = pos[hand]
        mid = R[hand] @ (self.head[side + "HandMiddle1"] - self.head[hand])
        return [(wrist, 0.028), (wrist + mid * 0.7, 0.022), (wrist + mid * 1.6, 0.008),
                (wrist.lerp(pos[side + "ForeArm"], 0.45), 0.03)]

    def arm_offset(self, R, pos, side):
        offset = Vector((0, 0, 0))
        for _ in range(3):
            worst = None
            for point, clear in self.arm_points(R, pos, side):
                p = self.push(R, pos, point + offset, clear)
                if p is not None and (worst is None or p.length > worst.length):
                    worst = p
            if worst is None:
                break
            offset += worst
        return offset

    def move_wrist(self, frame, side, offset):
        """Re-solve shoulder and elbow so the wrist lands `offset` away; the hand keeps its angle."""
        R, pos = self.joints(frame[0], frame[1])
        upper, fore, hand = side + "Arm", side + "ForeArm", side + "Hand"
        root, elbow, wrist = pos[upper], pos[fore], pos[hand]
        a, b = (elbow - root).length, (wrist - elbow).length
        want = wrist + offset - root
        dist = max(abs(a - b) + 1e-3, min(a + b - 1e-3, want.length))
        direction = want.normalized()
        pole = elbow - root - direction * (elbow - root).dot(direction)
        if pole.length < 1e-4:
            pole = offset - direction * offset.dot(direction)
        if pole.length < 1e-4:
            return
        cos_a = max(-1.0, min(1.0, (a * a + dist * dist - b * b) / (2 * a * dist)))
        new_elbow = root + direction * (a * cos_a) + pole.normalized() * (a * math.sqrt(1 - cos_a * cos_a))
        R_upper = (elbow - root).rotation_difference(new_elbow - root).to_matrix() @ R[upper]
        carried = R_upper @ R[upper].inverted() @ R[fore]
        fore_now = R_upper @ R[upper].inverted() @ (wrist - elbow)
        R_fore = fore_now.rotation_difference(root + direction * dist - new_elbow).to_matrix() @ carried
        frame[0][upper] = R[self.parent[upper]].inverted() @ R_upper
        frame[0][fore] = R_upper.inverted() @ R_fore
        frame[0][hand] = R_fore.inverted() @ R[hand]

    # ---------- weapon ----------
    def weapon_inside(self, R, pos, turn, scale):
        hand, grip = pos["RightHand"], self.head["Weapon"]
        rot = turn @ R["RightHand"]
        origin = hand + rot @ (grip - self.head["RightHand"])
        return sum(self.push(R, pos, origin + rot @ ((p - grip) * scale), 0.01) is not None for p in self.weapon)

    def weapon_turn(self, frame):
        R, pos = self.joints(frame[0], frame[1])
        identity = Matrix.Identity(3)
        best, count = identity, self.weapon_inside(R, pos, identity, frame[3])
        if count <= 1:
            return Quaternion()
        for angle in (10, 20, 32, 46, 62, 80):
            for axis in ((1, 0, 0), (0, 1, 0), (0, 0, 1)):
                for sign in (1, -1):
                    turn = Matrix.Rotation(math.radians(angle * sign), 3, axis)
                    n = self.weapon_inside(R, pos, turn, frame[3])
                    if n < count:
                        best, count = turn, n
            if count <= 1:
                break
        return best.to_quaternion()

    # ---------- a whole clip ----------
    @staticmethod
    def around(i, k, total, loop):
        j = i + k
        if loop:
            return j % total
        return j if 0 <= j < total else None

    def clip(self, frames, loop=False):
        total = len(frames) - (1 if loop else 0)
        reach = 5
        weight = lambda k: 0.5 + 0.5 * math.cos(math.pi * k / (reach + 1))
        # hands first, then the weapon that hangs from the right one
        for side in ("Left", "Right"):
            raw = [self.arm_offset(*self.joints(f[0], f[1]), side) for f in frames[:total]]
            for i in range(total):
                near = [(raw[j] * weight(k)) for k in range(-reach, reach + 1)
                        if (j := self.around(i, k, total, loop)) is not None]
                offset = max(near, key=lambda v: v.length)          # never less than this frame needs
                if offset.length > 0.004:
                    self.move_wrist(frames[i], side, offset)
        if self.weapon:
            turns = [self.weapon_turn(f) for f in frames[:total]]
            for i in range(total):
                near = []
                for k in range(-reach, reach + 1):
                    j = self.around(i, k, total, loop)
                    if j is not None:
                        near.append(Quaternion().slerp(turns[j], weight(k)))
                turn = max(near, key=lambda q: abs(q.angle))
                if abs(turn.angle) > 0.02:
                    R, _ = self.joints(frames[i][0], frames[i][1])
                    frames[i][0]["RightHand"] = R["RightForeArm"].inverted() @ (turn.to_matrix() @ R["RightHand"])
        if loop:
            frames[total] = [dict(frames[0][0]), frames[0][1].copy(), frames[0][2], frames[0][3]]
        return frames
