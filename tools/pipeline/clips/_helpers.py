"""Shared pose DSL and choreography helpers for Once Upon a Brawl Blender clips.

Coordinate space: (s, f, u) = toward fighter's left, forward toward opponent, up (metres).
spin = (lean, twist, side) turns the whole body about the hips; lean > 0 tips toward foe.
"""
import math

BASE = dict(
    hips=(0.0, 0.0, 0.80), hiprot=(0, -10, 0), torso=(4, -18, 0), head=(0, -12, -7), spin=(0, 0, 0),
    lh=(0.21, 0.05, 0.99), le=(1.0, -0.2, 0.0), lwrist=(0, 0, 0), lcurl=0.55,
    rh=(-0.19, 0.20, 1.12), re=(-1.0, -0.4, -0.5), spoon=(-0.12, -0.80, 0.58), rcurl=0.9, spoonscale=1.0,
    lf=(0.14, 0.24, 0.115), rf=(-0.13, -0.20, 0.115), lk=(0.25, 1.0, 0.0), rk=(-0.35, 1.0, 0.0),
    lfr=(0, 8), rfr=(0, -28), squash=1.0, flare=0.0,
)

NEUTRAL = dict(
    hips=(0, -0.03, 0.80), torso=(0, -16, 0), head=(4, -8, -4), spin=(0, 0, 0),
    lh=(0.24, 0.12, 1.05), le=(0.9, -0.3, -0.5), rh=(-0.24, 0.14, 1.08), re=(-0.9, -0.3, -0.5),
    lcurl=0.6, rcurl=0.9,
    lf=(0.15, 0.20, 0.115), rf=(-0.15, -0.18, 0.115), lk=(0.25, 1.0, 0.0), rk=(-0.35, 1.0, 0.0),
    lfr=(0, 8), rfr=(0, -26), squash=1.0, flare=4.0, spoon=(-0.12, -0.6, 0.8), spoonscale=1.0,
)

GUARD = dict(
    lh=(0.14, 0.30, 1.22), rh=(-0.14, 0.24, 1.18), le=(0.8, -0.3, -0.7), re=(-0.8, -0.3, -0.7),
    lcurl=0.9, rcurl=0.9, spoon=(0.0, 0.25, 1.0), head=(0, -8, 0), torso=(2, -16, 0),
    lf=(0.16, 0.24, 0.115), rf=(-0.15, -0.20, 0.115),
)

CROUCH = dict(
    hips=(0.0, -0.02, 0.50), squash=0.93, torso=(24, -16, 0), head=(-4, -10, -8),
    lf=(0.17, 0.28, 0.115), rf=(-0.16, -0.22, 0.115), lk=(0.7, 1.0, 0.0), rk=(-0.8, 1.0, 0.0),
    lh=(0.20, 0.24, 0.98), rh=(-0.17, 0.26, 1.04), spoon=(-0.1, -0.3, 0.95), flare=30,
)

TUCK = dict(
    hips=(0, 0, 0.90), lf=(0.11, 0.20, 0.50), rf=(-0.10, -0.05, 0.36),
    lfr=(25, 0), rfr=(40, -10), lk=(0.3, 1.0, 0.2), rk=(-0.3, 1.0, -0.1), flare=34,
)

TUCKED_AIR = dict(
    lf=(0.14, 0.34, 0.55), rf=(-0.14, 0.26, 0.48), lk=(0.3, 1.0, 0.3), rk=(-0.3, 1.0, 0.3),
    lfr=(20, 0), rfr=(30, 0),
)

FLAT = dict(
    spin=(-86, 0, 0), hips=(0.0, -0.10, 0.17), torso=(3, 0, 0), head=(16, -8, 8),
    lf=(0.20, 0.52, 0.12), rf=(-0.17, 0.40, 0.14), lk=(0.3, 1.0, 0.0), rk=(-0.3, 1.0, 0.0),
    lh=(0.48, -0.36, 0.08), rh=(-0.48, -0.36, 0.10), le=(1, 0.3, -0.5), re=(-1, 0.3, -0.5),
    lcurl=0.1, spoon=(-1.0, 0.1, 0.25), lfr=(0, 25), rfr=(0, -25), flare=16,
)

S = lambda ph: math.sin(ph * math.tau)
C = lambda ph: math.cos(ph * math.tau)


def K(frame, ease="io", **pose):
    return (frame, pose, ease)


def F(frame, **shapes):
    return [frame, shapes]


def clip(frames, keys, face=(), loop=False, show=None, extra=None):
    d = dict(
        frames=frames, keys=keys, face=list(face), loop=loop,
        show=show or [0, frames // 4, frames // 2, frames * 3 // 4, frames],
    )
    if extra:
        d["extra"] = extra
    return d


def move(startup, active, recovery, wind, hit, follow=None, face=None, extra=None, wind_at=0.68):
    """Beat-structured attack timed to sim frame data: coil -> snap on startup+1 -> follow-through -> guard reset."""
    total = startup + active + recovery
    w = max(1, min(startup - 1, round(startup * wind_at))) if startup > 1 else 1
    follow = follow or hit
    hold_end = min(total - 2, startup + active + max(2, recovery // 3))
    keys = [
        K(0),
        K(w, "out", **wind),
        K(startup + 1, "snap", **hit),
        K(startup + active, "out", **follow),
        K(hold_end, "io", **follow),
        K(total, "back"),
    ]
    face = face if face is not None else [
        F(0, smile=1), F(w, browsangry=1, closed=0.6),
        F(startup + 1, browsangry=1), F(startup + active + 6, browsangry=0.5), F(total, smile=1),
    ]
    return clip(total, keys, face, show=[0, w, startup + 1, startup + active + 2, total - 3], extra=extra)


def grounded(pose):
    """Feet and hands written as real positions on the floor, converted for a tipped-over body."""
    out = dict(pose)
    t = math.radians(pose["spin"][0])
    _, hf, hu = pose["hips"]
    for key in ("lf", "rf", "lh", "rh"):
        s, f, u = pose[key]
        df, du = f - hf, u - hu
        f2 = hf + df * math.cos(t) - du * math.sin(t)
        u2 = hu + df * math.sin(t) + du * math.cos(t)
        if key in ("lh", "rh"):
            f2, u2 = f2 - hf, u2 - (hu - 0.86)
        out[key] = (s, f2, u2)
    return out


def lying(**over):
    return grounded({**BASE, **FLAT, **over})


def lie(**over):
    return lying(**{**dict(rcurl=0.3, lcurl=0.1), **over})


def stiff(angle, **over):
    """A body straight as a plank tipped back `angle` degrees about its heels."""
    a = math.radians(angle)
    hips = (0, 0.14 - 0.86 * math.sin(a), max(0.17, 0.86 * math.cos(a)))
    f = hips[1]

    def hand(s, out, down):
        along = 0.42 - down
        return (s, f - along * math.sin(a) + out * math.cos(a), 0.86 + along * math.cos(a) + out * math.sin(a))

    return {
        **NEUTRAL,
        "spin": (-angle, 0, 0),
        "hips": hips,
        "torso": (0, 0, 0),
        "head": (0, 0, 0),
        "lf": (0.08, 0.14, 0.11),
        "rf": (-0.08, 0.14, 0.11),
        "lh": hand(0.10, 0.16, 0.02),
        "rh": hand(-0.10, 0.18, 0.0),
        "lcurl": 0.0,
        "rcurl": 0.0,
        "lfr": (0, 5),
        "rfr": (0, -5),
        **over,
    }


def boost(c, body=1.0, stretch=1.0, size=1.0):
    """Push a clip further from neutral: more bend, more squash and stretch, a bigger weapon."""
    keys = []
    for frame, pose, ease in c["keys"]:
        p = dict(pose)
        for name in ("torso", "head"):
            if name in p:
                p[name] = tuple(v * body for v in p[name])
        if "squash" in p:
            p["squash"] = 1 + (p["squash"] - 1) * stretch
        if "spoonscale" in p:
            p["spoonscale"] = 1 + (p["spoonscale"] - 1) * size
        keys.append((frame, p, ease))
    return {**c, "keys": keys}


def expressions_for(char):
    if char == "goldilocks":
        return (
            dict(smile=1), dict(angry=1), dict(closed=1, smile=0.6),
            dict(hurt=1), dict(blink=1, closed=0.8), dict(browsangry=1),
        )
    return (
        dict(smile=1), dict(angry=0.8, open=1), dict(smirk=1),
        dict(hurt=1, open=0.5), dict(blink=1), dict(angry=1),
    )


class Builder:
    """Per-fighter clip builder tracking OWN (attacks/reactions) and PERF (falls/intros/wins)."""

    def __init__(self, moves, char):
        self.moves = moves
        self.char = char
        self.own = {}
        self.perf = {}

    def times(self, slot):
        return self.moves[slot]

    def attack(self, slot, wind, hit, follow=None, wind_at=0.68, face=None):
        c = move(*self.times(slot), wind=wind, hit=hit, follow=follow, face=face, wind_at=wind_at)
        c["blend"] = (2, 8)
        self.own[slot] = c

    def free(self, slot, keys, face=(), blend=(3, 8)):
        total = sum(self.times(slot))
        c = clip(total, keys, face)
        c["blend"] = blend
        self.own[slot] = c

    def lunge(self, slot, windup, strike):
        startup, active, recovery = self.times(slot)
        total = startup + active + recovery
        w = max(2, startup - 4)
        face = (
            [F(0, smile=1), F(w, closed=1), F(startup, browsangry=1), F(total, smile=1)]
            if self.char == "goldilocks" else []
        )
        self.free(
            slot,
            [K(0), K(w, "out", **windup), K(startup, "snap", **strike), K(startup + recovery // 2, "io", **strike), K(total, "back")],
            face,
        )

    def put(self, slot, keys, face, loop=False, blend=(3, 0), floor=True, show=None):
        total = keys[-1][0]
        c = clip(total, [K(f, e, **p) for f, e, p in keys], [F(f, **s) for f, s in face], loop=loop, show=show)
        c["blend"], c["floor"] = blend, floor
        self.perf[slot] = c

    def air(self, slot, poses, face):
        self.put(slot, poses, face, blend=(0, 0), floor=False)
