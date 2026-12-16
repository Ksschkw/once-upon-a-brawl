"""Spread shoulder and wrist roll along the arm (the helper bones made in rig.py)."""
import math
from mathutils import Matrix, Quaternion, Vector


def split(q, axis):
    """q = swing @ twist, with twist a roll about `axis`. Returns (swing, angle of the roll)."""
    if q.w < 0:
        q = -q
    angle = 2 * math.atan2(Vector((q.x, q.y, q.z)).dot(axis), q.w)
    return q @ Quaternion(axis, angle).inverted(), angle


class Twist:
    def __init__(self, head):
        self.head = head

    def drive(self, frames):
        last = {}

        def steady(key, angle):                        # no flipping the long way round between frames
            if key in last:
                angle += math.tau * round((last[key] - angle) / math.tau)
            last[key] = angle
            return angle

        for f in frames:
            local = f[0]
            for side in ("Left", "Right"):
                upper = (self.head[side + "ForeArm"] - self.head[side + "Arm"]).normalized()
                fore = (self.head[side + "Hand"] - self.head[side + "ForeArm"]).normalized()
                swing, roll = split(local[side + "Arm"].to_quaternion(), upper)
                roll = steady(side + "arm", roll)
                local[side + "ArmRoll"] = swing.to_matrix()
                local[side + "ArmRoll2"] = (swing @ Quaternion(upper, roll / 2)).to_matrix()
                _, roll = split(local[side + "Hand"].to_quaternion(), fore)
                roll = steady(side + "hand", roll)
                for i in (1, 2, 3):
                    local[f"{side}ForeArmTwist{i}"] = Matrix.Rotation(roll * i / 3, 3, fore)
