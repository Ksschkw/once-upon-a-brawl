"""Goldilocks: a bouncy, bratty know-it-all with a spoon far too big for her.
Poses are (s, f, u) = toward her left, forward, up. Big wind-ups, overshoot, squash and stretch.
"""
import math

BASE = dict(
    hips=(0.0, 0.0, 0.80), hiprot=(0, -10, 0), torso=(4, -18, 0), head=(0, -12, -7), spin=(0, 0, 0),
    lh=(0.21, 0.05, 0.99), le=(1.0, -0.2, 0.0), lwrist=(0, 0, 0), lcurl=0.55,       # hand on hip
    rh=(-0.19, 0.20, 1.12), re=(-1.0, -0.4, -0.5), spoon=(-0.12, -0.80, 0.58), rcurl=0.9, spoonscale=1.0,
    lf=(0.14, 0.24, 0.115), rf=(-0.13, -0.20, 0.115), lk=(0.25, 1.0, 0.0), rk=(-0.35, 1.0, 0.0),
    lfr=(0, 8), rfr=(0, -28), squash=1.0, flare=0.0,
)

def K(frame, ease="io", **pose):
    return (frame, pose, ease)

def F(frame, **shapes):
    return [frame, shapes]

def clip(frames, keys, face=(), loop=False, show=None, extra=None):
    d = dict(frames=frames, keys=keys, face=list(face), loop=loop,
             show=show or [0, frames // 4, frames // 2, frames * 3 // 4, frames])
    if extra:
        d["extra"] = extra
    return d

def move(startup, active, recovery, wind, hit, follow=None, face=None, extra=None, wind_at=0.65):
    """An attack timed to the move data: wind up, snap to the hit on the first active frame, settle."""
    total = startup + active + recovery
    w = max(1, round(startup * wind_at))
    follow = follow or hit
    keys = [K(0), K(w, "out", **wind), K(startup + 1, "snap", **hit),
            K(startup + active, "out", **follow),
            K(startup + active + max(2, recovery // 3), "io", **follow), K(total, "back")]
    face = face if face is not None else [F(0, smile=1), F(w, browsangry=1, closed=0.6),
                                          F(startup + 1, browsangry=1), F(startup + active + 6, browsangry=0.5),
                                          F(total, smile=1)]
    return clip(total, keys, face, show=[0, w, startup + 1, startup + active + 2, total - 3], extra=extra)

def cycle(frames, fn, face, show=None):
    """A looping motion written as a function of phase 0..1."""
    keys = [K(i, "lin", **fn((i % frames) / frames)) for i in range(0, frames + 1)]
    return clip(frames, keys, face, loop=True, show=show)

S = lambda ph: math.sin(ph * math.tau)
C = lambda ph: math.cos(ph * math.tau)

def idle(ph):
    bounce = S(ph * 2)                               # two little hops per loop
    tap = max(0.0, S(ph * 2 - 0.12)) ** 3
    return dict(hips=(0.012 * S(ph), 0.0, 0.795 + 0.028 * bounce), squash=1 + 0.022 * bounce,
                torso=(4 - 2 * bounce, -18 + 3 * S(ph), 2.5 * S(ph)), head=(2 * S(ph * 2 - 0.2), -12 + 5 * S(ph), -7 + 6 * S(ph)),
                rh=(-0.19, 0.20, 1.12 + 0.015 * bounce + 0.035 * tap), spoon=(-0.12, -0.80 - 0.1 * tap, 0.58 + 0.18 * tap),
                flare=4 + 4 * max(0.0, -bounce))

def walk(direction):
    def fn(ph):
        stride = 0.17
        def foot(offset, base_f, s):
            q = (ph + offset) % 1
            if q < 0.55:                             # planted, sliding under her
                f = base_f + stride * (0.5 - q / 0.55) * direction
                u = 0.115
                pitch = 0
            else:
                t = (q - 0.55) / 0.45
                f = base_f + stride * (-0.5 + t) * direction
                u = 0.115 + 0.11 * math.sin(math.pi * t)
                pitch = 28 * math.sin(math.pi * t) * direction
            return (s, f, u), pitch
        lf, lp = foot(0.0, 0.16, 0.13)
        rf, rp = foot(0.5, -0.12, -0.12)
        b = -C(ph * 2)
        return dict(lf=lf, rf=rf, lfr=(lp, 6), rfr=(rp, -20), hips=(0.02 * S(ph), 0.01 * direction, 0.79 + 0.035 * b),
                    squash=1 + 0.02 * b, torso=(8 if direction > 0 else -6, -18 + 7 * S(ph), 3 * S(ph)),
                    head=(-2 * b, -12, -6 + 5 * S(ph)), rh=(-0.19, 0.20 + 0.02 * S(ph), 1.12 + 0.02 * b),
                    lh=(0.23, 0.05 + 0.12 * S(ph + 0.5) * (1 if direction > 0 else 0.4), 0.99 + 0.02 * b), flare=7 + 5 * b)
    return fn

def run(ph):
    def foot(offset, s):
        q = (ph + offset) % 1
        a = q * math.tau
        f = 0.06 + 0.34 * math.cos(a)
        u = 0.115 + 0.34 * max(0.0, -math.sin(a)) ** 1.2
        return (s, f, u), 45 * -math.sin(a)
    lf, lp = foot(0.0, 0.10)
    rf, rp = foot(0.5, -0.10)
    b = abs(S(ph))
    return dict(lf=lf, rf=rf, lfr=(lp, 0), rfr=(rp, 0), hips=(0, 0.06, 0.78 + 0.08 * b), squash=1 + 0.05 * (b - 0.5),
                torso=(28, -12 + 12 * S(ph), 0), head=(-14, -6, 0), lh=(0.24, 0.30 * C(ph + 0.5), 1.05 + 0.1 * b), lcurl=0.1,
                lwrist=(20 * S(ph * 2), 0, 0), rh=(-0.28, -0.18, 1.02 + 0.04 * b), spoon=(-0.2, -0.95, 0.2 + 0.12 * S(ph * 2)),
                flare=22 + 8 * b)

# ---------- shared poses ----------
CROUCH = dict(hips=(0.0, -0.02, 0.50), squash=0.93, torso=(24, -16, 0), head=(-4, -10, -8),
              lf=(0.17, 0.28, 0.115), rf=(-0.16, -0.22, 0.115), lk=(0.7, 1.0, 0.0), rk=(-0.8, 1.0, 0.0),
              lh=(0.20, 0.24, 0.98), rh=(-0.17, 0.26, 1.04), spoon=(-0.1, -0.3, 0.95), flare=30)
TUCK = dict(hips=(0, 0, 0.90), lf=(0.11, 0.20, 0.50), rf=(-0.10, -0.05, 0.36), lfr=(25, 0), rfr=(40, -10),
            lk=(0.3, 1.0, 0.2), rk=(-0.3, 1.0, -0.1), flare=34)
GUARD = dict(hips=(0.0, -0.07, 0.75), torso=(-8, -34, 0), head=(12, -6, -4), squash=0.95,
             rh=(-0.04, 0.34, 1.16), spoon=(0.45, 0.05, 0.9), spoonscale=1.3, re=(-0.6, -0.2, -0.9),
             lh=(0.06, 0.26, 1.04), lcurl=0.8, le=(0.8, -0.2, -0.6))
def grounded(pose):
    """Feet and hands written as real positions on the floor, converted for a tipped-over body."""
    out = dict(pose)
    t = math.radians(pose["spin"][0])
    _, hf, hu = pose["hips"]
    for key in ("lf", "rf", "lh", "rh"):
        s, f, u = pose[key]
        df, du = f - hf, u - hu
        f2, u2 = hf + df * math.cos(t) - du * math.sin(t), hu + df * math.sin(t) + du * math.cos(t)
        if key in ("lh", "rh"):                  # the solver adds the hip offset to hands
            f2, u2 = f2 - hf, u2 - (hu - 0.86)
        out[key] = (s, f2, u2)
    return out

FLAT = dict(spin=(-86, 0, 0), hips=(0.0, -0.10, 0.17), torso=(3, 0, 0), head=(16, -8, 8),
            lf=(0.20, 0.52, 0.12), rf=(-0.17, 0.40, 0.14), lk=(0.3, 1.0, 0.0), rk=(-0.3, 1.0, 0.0),
            lh=(0.48, -0.36, 0.08), rh=(-0.48, -0.36, 0.10), le=(1, 0.3, -0.5), re=(-1, 0.3, -0.5), lcurl=0.1,
            spoon=(-1.0, 0.1, 0.25), lfr=(0, 25), rfr=(0, -25), flare=16)

def lying(**over):
    return grounded({**BASE, **FLAT, **over})

def fall(ph):
    return dict(spin=(-40 - 10 * S(ph), 0, 6 * S(ph)), hips=(0, -0.05, 0.92), torso=(-14, -10, 0), head=(-26, -10, 14 * S(ph)),
                lh=(0.42, 0.20 + 0.1 * S(ph), 1.35 + 0.08 * C(ph)), rh=(-0.40, 0.14 - 0.1 * S(ph), 1.30 - 0.08 * C(ph)),
                lcurl=0.05, lf=(0.16, 0.34 + 0.08 * C(ph), 0.45), rf=(-0.14, 0.20 - 0.08 * C(ph), 0.30),
                spoon=(-0.8, 0.3 * S(ph), 0.5), flare=38)

CLIPS = {}
CLIPS["idle"] = cycle(96, idle, [F(0, smile=1), F(40, smile=1), F(43, smile=1, blink=1), F(47, smile=1), F(96, smile=1)],
                      show=[0, 12, 24, 48, 72])
CLIPS["walkF"] = cycle(32, walk(1), [F(0, smile=1)], show=[0, 6, 12, 18, 25])
CLIPS["walkB"] = cycle(38, walk(-1), [F(0, frown=0.35, smile=0.5)], show=[0, 8, 15, 22, 30])
CLIPS["run"] = cycle(26, run, [F(0)], show=[0, 5, 10, 16, 21])
CLIPS["backdash"] = clip(18, [
    K(0), K(3, "out", squash=0.86, hips=(0, 0.05, 0.68)),
    K(9, "out", **{**TUCK, "hips": (0, -0.12, 0.95), "torso": (-22, -20, 0), "head": (8, -10, -12), "squash": 1.1,
                   "lh": (0.34, 0.25, 1.25), "lcurl": 0.0}),
    K(15, "in", hips=(0, -0.05, 0.70), squash=0.87), K(18, "back")], [F(0, browsangry=0.3), F(6), F(18, smile=1)])
CLIPS["crouch"] = clip(14, [K(0), K(4, "out", **{**CROUCH, "squash": 0.85, "hips": (0, -0.02, 0.46)}),
                            K(14, "back", **CROUCH)], [F(0, smile=1)], show=[0, 2, 4, 9, 14])
CLIPS["prejump"] = clip(4, [K(0), K(4, "out", hips=(0, 0, 0.60), squash=0.80, torso=(20, -12, 0), lh=(0.3, -0.15, 0.9))],
                        [F(0, closed=1)])
CLIPS["jump"] = clip(36, [
    K(0, hips=(0, 0, 0.92), squash=1.18, lf=(0.09, 0.06, 0.16), rf=(-0.09, -0.04, 0.12), lfr=(40, 0), rfr=(45, -10),
      lh=(0.36, 0.05, 1.55), rh=(-0.30, 0.05, 1.50), spoon=(-0.3, -0.3, 0.9), lcurl=0.0, flare=4, torso=(-8, -10, 0)),
    K(12, "out", **{**TUCK, "squash": 1.0, "lh": (0.40, 0.18, 1.30), "lcurl": 0.0, "torso": (6, -18, 4)}),
    K(36, "io", **{**TUCK, "squash": 1.03, "lf": (0.12, 0.22, 0.34), "rf": (-0.10, -0.08, 0.22), "flare": 44,
                   "lh": (0.42, 0.10, 1.38), "lcurl": 0.0, "torso": (10, -18, -3)})], [F(0)], show=[0, 6, 12, 24, 36])
CLIPS["land"] = clip(8, [K(0, **{**CROUCH, "hips": (0, 0, 0.62), "squash": 0.78, "flare": 48}),
                         K(8, "back")], [F(0, closed=1), F(8, smile=1)], show=[0, 2, 4, 6, 8])

# ---------- attacks (timings match src/sim/moves.ts) ----------
CLIPS["5L"] = move(4, 3, 8,                                     # flick jab with the free hand
    wind=dict(lh=(0.22, -0.08, 1.18), lcurl=1.0, torso=(2, -34, 0)),
    hit=dict(lh=(0.04, 0.62, 1.26), lcurl=1.0, torso=(8, -48, 0), hips=(0, 0.10, 0.78), le=(1, 0, -0.3),
             rh=(-0.28, 0.02, 1.02), lf=(0.14, 0.34, 0.115)))
CLIPS["2L"] = move(5, 3, 9,                                     # low poke with the handle
    wind={**CROUCH, "rh": (-0.20, 0.02, 0.86), "spoon": (0.0, -0.8, 0.5)},
    hit={**CROUCH, "rh": (-0.10, 0.58, 0.78), "spoon": (0.05, 0.99, -0.45), "torso": (34, -8, 0), "spoonscale": 1.1,
         "lf": (0.15, 0.46, 0.115), "lh": (0.30, -0.08, 0.92)})
CLIPS["5H"] = move(11, 4, 18,                                   # great big overhead swing
    wind=dict(rh=(-0.14, -0.12, 1.62), spoon=(-0.05, -0.92, -0.25), lh=(-0.02, -0.06, 1.60), lcurl=0.9, spoonscale=1.2,
              torso=(-22, -30, 0), hips=(0, -0.10, 0.84), squash=1.08, head=(8, -6, -5), flare=10),
    hit=dict(rh=(-0.10, 0.56, 1.12), spoon=(0.02, 0.99, -0.10), lh=(0.08, 0.40, 1.08), lcurl=0.9, spoonscale=1.55,
             torso=(30, -2, 0), hips=(0, 0.20, 0.68), squash=0.90, lf=(0.15, 0.50, 0.115), head=(-10, -8, 0), flare=26),
    follow=dict(rh=(-0.12, 0.50, 0.86), spoon=(0.05, 0.80, -0.60), lh=(0.10, 0.36, 0.84), lcurl=0.9, spoonscale=1.35,
                torso=(40, 6, 0), hips=(0, 0.22, 0.64), squash=0.92, lf=(0.15, 0.50, 0.115), head=(-16, -8, 0), flare=20))
CLIPS["2H"] = move(9, 4, 22,                                    # launcher: from the floor to the sky
    wind={**CROUCH, "rh": (-0.30, -0.14, 0.78), "spoon": (-0.1, -0.85, -0.35), "torso": (30, -40, 0), "spoonscale": 1.2},
    hit=dict(rh=(-0.12, 0.30, 1.66), spoon=(0.0, 0.18, 0.98), spoonscale=1.55, squash=1.16, hips=(0, 0.08, 0.90),
             torso=(-14, -4, 0), head=(-20, -8, 0), lh=(0.34, -0.10, 0.92), lcurl=0.9,
             lf=(0.13, 0.22, 0.14), rf=(-0.12, -0.12, 0.16), rfr=(35, -20), flare=34),
    follow=dict(rh=(-0.10, 0.05, 1.70), spoon=(0.05, -0.45, 0.90), spoonscale=1.4, squash=1.08, hips=(0, 0.06, 0.88),
                torso=(-20, 4, 0), head=(-14, -8, 0), lh=(0.34, -0.12, 0.90), flare=28))
CLIPS["jL"] = move(5, 6, 6,                                     # air boot
    wind={**TUCK, "rf": (-0.10, -0.12, 0.62)},
    hit={**TUCK, "lf": (0.06, 0.66, 0.60), "lfr": (-20, 0), "rf": (-0.12, -0.22, 0.52), "torso": (-20, -26, 0),
         "lh": (0.42, -0.10, 1.25), "lcurl": 0.3, "rh": (-0.36, -0.12, 1.20)})
CLIPS["jH"] = move(9, 6, 10,                                    # air spoon slam
    wind={**TUCK, "rh": (-0.10, -0.14, 1.66), "spoon": (0.0, -0.9, -0.3), "lh": (0.0, -0.08, 1.64), "torso": (-24, -26, 0),
          "lcurl": 0.9, "spoonscale": 1.3},
    hit={**TUCK, "rh": (-0.08, 0.50, 0.98), "spoon": (0.0, 0.72, -0.70), "lh": (0.08, 0.36, 0.94), "torso": (34, -4, 0),
         "lcurl": 0.9, "spoonscale": 1.6, "head": (-12, -8, 0)})
CLIPS["5S"] = move(9, 4, 17,                                    # fencer's poke: en garde!
    wind=dict(rh=(-0.26, -0.10, 1.14), spoon=(0.0, 0.98, 0.12), torso=(-6, -48, 0), hips=(0, -0.10, 0.76), lh=(0.20, 0.36, 1.30),
              lcurl=0.1, head=(4, -4, -10)),
    hit=dict(rh=(-0.08, 0.64, 1.18), spoon=(0.02, 1.0, 0.0), spoonscale=1.35, torso=(12, -30, 0), hips=(0, 0.24, 0.70),
             lf=(0.14, 0.60, 0.115), lh=(0.34, -0.34, 1.30), lcurl=0.05, lwrist=(-30, 0, 0), squash=0.95, head=(0, -10, -10)))
CLIPS["6S"] = move(14, 6, 18,                                   # porridge lunge
    wind=dict(hips=(0, -0.16, 0.62), squash=0.85, torso=(26, -44, 0), rh=(-0.30, -0.24, 1.00), spoon=(-0.1, -0.98, 0.1),
              lh=(0.24, 0.30, 1.10), lcurl=0.2, spoonscale=1.15),
    hit=dict(hips=(0, 0.30, 0.74), squash=1.10, torso=(30, 2, 0), rh=(-0.08, 0.66, 1.06), spoon=(0.0, 1.0, 0.03),
             spoonscale=1.7, lf=(0.13, 0.66, 0.115), rf=(-0.12, -0.34, 0.18), rfr=(50, -10), lh=(0.30, -0.30, 1.05),
             head=(-14, -6, 0), flare=36))
CLIPS["4S"] = move(13, 4, 16,                                   # "too cold!" skip back and flick
    wind=dict(hips=(0, -0.14, 0.88), squash=1.08, lf=(0.13, 0.02, 0.30), rf=(-0.12, -0.30, 0.20), rh=(-0.34, -0.06, 0.96),
              spoon=(-0.3, -0.7, -0.6), torso=(-10, -40, 0), lh=(0.06, 0.16, 1.34), lcurl=0.1, head=(10, -30, -14)),
    hit=dict(hips=(0, -0.20, 0.72), rh=(-0.08, 0.58, 1.14), spoon=(0.05, 0.98, 0.22), spoonscale=1.75, torso=(10, -10, 0),
             lf=(0.14, 0.06, 0.115), rf=(-0.14, -0.42, 0.115), lh=(0.20, 0.04, 1.00), head=(-4, -20, -8), flare=24),
    face=[F(0, smile=1), F(8, frown=1), F(14, frown=0.6, blink=1), F(20, frown=0.8), F(33, smile=1)])
CLIPS["2S"] = move(5, 8, 30,                                    # spoon flip, straight up and all the way round
    wind={**CROUCH, "hips": (0, 0, 0.44), "squash": 0.80, "rh": (-0.24, 0.16, 0.66), "spoon": (0.0, 0.75, -0.6), "spoonscale": 1.2},
    hit=dict(hips=(0, 0.04, 1.02), squash=1.24, rh=(-0.10, 0.20, 1.72), spoon=(0.0, 0.10, 1.0), spoonscale=1.8, spin=(0, 70, 0),
             torso=(-10, 0, 0), lf=(0.10, 0.10, 0.32), rf=(-0.09, -0.02, 0.22), rfr=(45, 0), lfr=(30, 0), lh=(0.36, -0.04, 1.00), flare=50),
    follow=dict(hips=(0, 0.02, 1.08), squash=1.05, rh=(-0.30, 0.06, 1.62), spoon=(-0.5, -0.3, 0.8), spoonscale=1.4, spin=(0, 340, 0),
                lf=(0.12, 0.14, 0.44), rf=(-0.10, -0.06, 0.34), rfr=(45, 0), lfr=(30, 0), flare=55))
CLIPS["236S"] = move(15, 5, 22,                                 # just right swing: home run
    wind=dict(hips=(0, -0.12, 0.70), squash=0.92, torso=(6, -70, 0), head=(2, 0, -4), rh=(-0.30, -0.22, 1.28), spoon=(-0.35, -0.6, 0.72),
              lh=(-0.18, -0.18, 1.24), lcurl=0.9, lf=(0.14, 0.34, 0.20), spoonscale=1.2),
    hit=dict(hips=(0, 0.14, 0.72), squash=1.06, torso=(12, 8, 0), rh=(-0.14, 0.58, 1.12), spoon=(-0.15, 1.0, 0.0), spoonscale=1.85,
             lh=(0.0, 0.46, 1.10), lcurl=0.9, lf=(0.15, 0.48, 0.115), rfr=(25, -15), flare=30),
    follow=dict(hips=(0, 0.12, 0.76), squash=1.02, torso=(0, 62, 0), rh=(0.22, 0.14, 1.36), spoon=(0.7, -0.5, 0.5), spoonscale=1.3,
                lh=(0.30, 0.02, 1.34), lcurl=0.9, lf=(0.15, 0.48, 0.115), head=(-4, -10, 8), flare=38))

def storm(p, frame):
    if 6 < frame <= 36:                                         # a furious windmill
        a = (frame - 6) * math.tau / 10
        p["spoon"] = (-0.12, math.cos(a), math.sin(a))
        p["rh"] = (-0.14, 0.30 + 0.20 * math.cos(a), 1.20 + 0.26 * math.sin(a))
        p["spoonscale"] = 1.9
        p["torso"] = (8 + 14 * -math.sin(a), 16 * math.cos(a) - 14, 0)
        p["hips"] = (0, 0.12, 0.74 + 0.05 * math.sin(a * 2))
    return p

CLIPS["super"] = move(6, 30, 34,
    wind=dict(hips=(0, -0.08, 0.56), squash=0.80, torso=(20, -40, 0), rh=(-0.30, -0.20, 0.90), spoon=(-0.2, -0.9, 0.3), spoonscale=1.4),
    hit=dict(hips=(0, 0.12, 0.74), lf=(0.16, 0.48, 0.115), lh=(0.34, -0.16, 1.20), lcurl=0.9, spoonscale=1.9, flare=40),
    follow=dict(hips=(0, 0.16, 0.66), squash=0.9, torso=(38, 10, 0), rh=(-0.06, 0.56, 0.84), spoon=(0.0, 0.75, -0.66), spoonscale=2.3,
                lf=(0.16, 0.52, 0.115), lh=(0.34, -0.20, 1.10), lcurl=0.9, head=(-16, -8, 0)),
    extra=storm, face=[F(0, smile=1), F(4, browsangry=1, closed=1), F(7, browsangry=1), F(36, browsangry=1), F(48, smile=1), F(70, smile=1)])
CLIPS["super"]["show"] = [0, 4, 12, 17, 38]
CLIPS["throw"] = move(4, 3, 22,                                 # hook them with the spoon and fling
    wind=dict(rh=(-0.12, 0.40, 1.20), spoon=(0.5, 0.85, 0.2), lh=(0.10, 0.46, 1.20), lcurl=0.2, torso=(10, -10, 0), hips=(0, 0.10, 0.76)),
    hit=dict(rh=(-0.06, 0.55, 1.14), spoon=(0.8, 0.55, 0.0), lh=(0.06, 0.54, 1.14), lcurl=0.8, torso=(22, 0, 0),
             hips=(0, 0.18, 0.70), lf=(0.15, 0.48, 0.115), spoonscale=1.3),
    follow=dict(rh=(-0.20, -0.22, 1.56), spoon=(-0.4, -0.85, 0.3), lh=(-0.02, -0.10, 1.48), lcurl=0.8, torso=(-26, -44, 0),
                hips=(0, -0.10, 0.82), squash=1.1, spoonscale=1.5, head=(6, -6, -8)))

# ---------- reactions ----------
CLIPS["block"] = clip(16, [K(0), K(2, "snap", **{**GUARD, "hips": (0, -0.14, 0.73), "torso": (-18, -34, 0), "spoonscale": 1.55}),
                           K(16, "back", **GUARD)], [F(0, closed=1), F(2, hurt=0.6), F(12, frown=0.7)], show=[0, 2, 5, 9, 16])
CLIPS["crouchBlock"] = clip(16, [
    K(0, **CROUCH), K(2, "snap", **{**CROUCH, "rh": (-0.02, 0.36, 0.96), "spoon": (0.5, 0.1, 0.86), "spoonscale": 1.55,
                                   "torso": (8, -30, 0), "hips": (0, -0.10, 0.47)}),
    K(16, "back", **{**CROUCH, "rh": (-0.02, 0.32, 1.00), "spoon": (0.45, 0.05, 0.9), "spoonscale": 1.3, "torso": (16, -26, 0)})],
    [F(0, hurt=0.6), F(12, frown=0.7)])
CLIPS["hit"] = clip(30, [                                        # head snaps first, then the body
    K(0), K(3, "snap", head=(-42, -26, 16), torso=(-22, -36, 8), hips=(0, -0.10, 0.81), squash=1.08, lh=(0.40, 0.14, 1.34),
             lcurl=0.0, rh=(-0.34, -0.04, 1.24), spoon=(-0.6, -0.7, 0.4), flare=18),
    K(10, "out", head=(14, -20, 8), torso=(18, -30, -6), hips=(0, -0.14, 0.73), squash=0.93, lh=(0.24, 0.30, 0.98),
      lcurl=0.2, rh=(-0.22, 0.24, 0.96), spoon=(-0.2, 0.3, -0.9), flare=12),
    K(30, "back")], [F(0, hurt=1), F(16, hurt=1), F(30, frown=1)], show=[0, 3, 7, 12, 30])
CLIPS["hitHeavy"] = clip(34, [
    K(0), K(4, "snap", head=(-55, -34, 24), torso=(-44, -40, 12), hips=(0, -0.18, 0.86), squash=1.18,
             lh=(0.44, 0.30, 1.50), lcurl=0.0, rh=(-0.44, -0.12, 1.42), spoon=(-0.9, -0.3, 0.3), lf=(0.16, 0.34, 0.26), flare=34),
    K(14, "out", head=(24, -18, 10), torso=(30, -26, -8), hips=(0, -0.24, 0.66), squash=0.88, lh=(0.14, 0.34, 0.90),
      rh=(-0.16, 0.28, 0.86), spoon=(0.0, 0.4, -0.9), rf=(-0.14, -0.34, 0.115), flare=16),
    K(34, "back")], [F(0, hurt=1), F(22, hurt=1), F(34, frown=1)], show=[0, 4, 9, 16, 34])
CLIPS["airHit"] = cycle(30, fall, [F(0, hurt=1)], show=[0, 6, 12, 18, 24])
CLIPS["down"] = clip(34, [
    K(0, **fall(0.0)), K(6, "in", **lying(squash=0.72, flare=40)),
    K(12, "out", **lying(hips=(0, -0.12, 0.36), squash=1.06, lf=(0.2, 0.50, 0.55), rf=(-0.18, 0.45, 0.45),
                         lh=(0.46, -0.34, 0.42), rh=(-0.46, -0.34, 0.44))),
    K(18, "in", **lying(squash=0.9)), K(34, "io", **lying())],
    [F(0, hurt=1), F(20, hurt=1), F(34, closed=1, blink=0.7)], show=[0, 6, 12, 18, 34])
CLIPS["getup"] = clip(22, [
    K(0, **lying()),
    K(8, "in", **grounded({**BASE, "spin": (-34, 0, 0), "hips": (0, -0.14, 0.34), "torso": (32, -10, 0), "lf": (0.16, 0.36, 0.115),
                           "rf": (-0.14, 0.24, 0.115), "lk": (0.4, 1.0, 0.3), "rk": (-0.4, 1.0, 0.3), "rh": (-0.34, -0.40, 0.12),
                           "lh": (0.34, -0.40, 0.12), "spoon": (-0.6, 0.2, 0.8)})),
    K(15, "out", **{**CROUCH, "squash": 0.86}),
    K(22, "back")], [F(0, closed=1, blink=0.8), F(8, browsangry=1, closed=1), F(22, smile=1)], show=[0, 5, 9, 15, 22])
CLIPS["ko"] = clip(60, [
    K(0), K(6, "snap", head=(-55, -30, 22), torso=(-40, -34, 12), hips=(0, -0.10, 0.92), squash=1.2, lh=(0.46, 0.2, 1.6),
             rh=(-0.46, -0.1, 1.55), lcurl=0.0, spoon=(-0.9, -0.2, 0.4), lf=(0.16, 0.30, 0.40), rf=(-0.14, -0.10, 0.30), flare=36),
    K(20, "io", **fall(0.25)), K(32, "in", **lying(squash=0.7, flare=44)),
    K(40, "out", **lying(hips=(0, -0.12, 0.32), lf=(0.2, 0.50, 0.50), rf=(-0.18, 0.45, 0.40))),
    K(48, "in", **lying(squash=0.9)), K(60, "io", **lying())],
    [F(0, hurt=1), F(30, hurt=1), F(44, blink=1, frown=0.6)], show=[0, 6, 20, 32, 60])

# ---------- personality ----------
TASTE = dict(rh=(-0.04, 0.16, 1.18), spoon=(0.32, -0.22, 0.92), torso=(6, -10, 0), head=(12, -8, -14), lh=(0.20, 0.05, 0.99),
             hips=(0.03, 0, 0.82))
CLIPS["win"] = clip(150, [                                       # tastes it... just right!
    K(0), K(18, "back", **TASTE), K(46, "io", **{**TASTE, "head": (18, -8, -18), "rh": (-0.03, 0.15, 1.22)}),
    K(58, "io", **{**TASTE, "head": (-12, -12, 12), "torso": (-10, -12, -6), "hips": (-0.03, 0, 0.84)}),
    K(74, "io", hips=(0, 0, 0.62), squash=0.85, torso=(18, -16, 0), rh=(-0.20, 0.20, 0.90)),
    K(86, "snap", hips=(0, 0, 1.06), squash=1.22, rh=(-0.30, 0.04, 1.72), spoon=(-0.2, -0.1, 1.0), spoonscale=1.4,
      lh=(0.40, 0.10, 1.60), lcurl=0.0, lf=(0.13, 0.12, 0.36), rf=(-0.12, -0.16, 0.40), lfr=(35, 0), rfr=(35, -10), flare=46),
    K(100, "in", hips=(0, 0, 0.66), squash=0.82, rh=(-0.26, 0.10, 1.30), spoon=(-0.3, -0.2, 0.9), lh=(0.36, 0.1, 1.2), flare=40),
    K(116, "back", rh=(-0.34, 0.12, 1.52), spoon=(-0.35, 0.0, 0.94), spoonscale=1.2, lh=(0.14, 0.22, 1.34), lcurl=0.0,
      torso=(-6, -8, -10), head=(-6, -4, -16), hips=(0.05, 0, 0.80), lf=(0.20, 0.10, 0.115)),
    K(150, "io", rh=(-0.34, 0.12, 1.53), spoon=(-0.35, 0.0, 0.94), spoonscale=1.2, lh=(0.14, 0.22, 1.35), lcurl=0.0,
      torso=(-6, -8, -10), head=(-6, -4, -16), hips=(0.05, 0, 0.805), lf=(0.20, 0.10, 0.115))],
    [F(0, smile=1), F(16, closed=1), F(30, smile=1, blink=1), F(56, smile=1, blink=1), F(64, smile=1), F(84), F(150)],
    show=[0, 30, 58, 86, 130])
CLIPS["taunt"] = clip(100, [                                     # "that porridge is MINE"
    K(0), K(14, "back", rh=(-0.10, 0.52, 1.30), spoon=(0.05, 1.0, 0.1), spoonscale=1.3, torso=(10, -24, 0), head=(-8, -6, -8),
             hips=(0, 0.08, 0.80)),
    K(40, "io", rh=(-0.10, 0.52, 1.33), spoon=(0.05, 1.0, 0.16), spoonscale=1.3, torso=(12, -24, 0), head=(6, -6, 10), hips=(0, 0.08, 0.80)),
    K(56, "back", lh=(0.10, 0.34, 1.30), lcurl=0.0, lwrist=(0, 0, 50), torso=(-12, -20, -6), head=(-10, -20, 18), hips=(-0.03, -0.04, 0.82)),
    K(80, "io", lh=(0.14, 0.30, 1.32), lcurl=0.0, lwrist=(0, 0, -30), torso=(-12, -20, -6), head=(-10, -20, 18), hips=(-0.03, -0.04, 0.82)),
    K(100, "io")], [F(0, smile=1), F(12, frown=0.3, browsangry=1), F(40, browsangry=1), F(54, smile=1, blink=1), F(80, smile=1, blink=1), F(90, smile=1)],
    show=[0, 20, 40, 60, 85])

HAND = dict(CLIPS)                       # the pose-keyed versions, before any motion replaces them

# ---------- Meshy motions (see ../mocap.py). These replace the hand-made clips above ----------
def mocap(file, frames, warp, face, show=None, **more):
    return dict(mocap=file, frames=frames, warp=warp, face=list(face), loop=more.get("loop", False),
                show=show or [0, frames // 4, frames // 2, frames * 3 // 4, frames], **{k: v for k, v in more.items() if k != "loop"})

SHOULDER = (-0.12, -0.80, 0.58)                                  # spoon resting over her right shoulder
CLIPS["idle"] = mocap("idle", 216, [(0, 8), (216, 224)], loop=True, fade=28,
    spoon=[(0, SHOULDER, 1.0)],
    face=[F(0, smile=1), F(90, smile=1), F(93, smile=1, blink=1), F(97, smile=1), F(130, frown=0.3, browsangry=0.6),
          F(160, frown=0.3, browsangry=0.6), F(176, smile=1), F(216, smile=1)])
CLIPS["walkF"] = mocap("walkF", 42, [(0, 0), (42, 102)], loop=True, fade=6, spoon=[(0, SHOULDER, 1.0)], face=[F(0, smile=1)])
CLIPS["walkB"] = mocap("walkB", 46, [(0, 0), (46, 102)], loop=True, fade=6, spoon=[(0, SHOULDER, 1.0)], face=[F(0, frown=0.35, smile=0.5)])
CLIPS["5H"] = mocap("hammer", 33, [(0, 30), (8, 66), (12, 89), (15, 95), (33, 110)], push=1.12, blend=(6, 15), yaw=40,
    spoon=[(0, SHOULDER, 1.0), (8, (-0.1, -0.75, 0.65), 1.2), (12, (0.02, 1.0, 0.05), 1.55), (16, (0.05, 0.95, -0.3), 1.35), (33, SHOULDER, 1.0)],
    squash=[(0, 1.0), (8, 1.08), (12, 0.9), (20, 0.95), (33, 1.0)],
    face=[F(0, smile=1), F(7, browsangry=1, closed=0.6), F(12, browsangry=1), F(21, browsangry=0.5), F(33, smile=1)])
CLIPS["hit"] = mocap("hit", 30, [(0, 0), (3, 14), (10, 30), (30, 95)], push=1.35, blend=(2, 12),
    spoon=[(0, SHOULDER, 1.0), (4, (-0.6, -0.7, 0.4), 1.0), (30, SHOULDER, 1.0)], squash=[(0, 1.0), (3, 1.08), (10, 0.93), (30, 1.0)],
    face=[F(0, hurt=1), F(16, hurt=1), F(30, frown=1)])
CLIPS["hitHeavy"] = mocap("hit", 34, [(0, 0), (4, 20), (15, 34), (34, 98)], push=1.75, blend=(2, 12), curl=(0.0, 0.9), flare=24,
    spoon=[(0, SHOULDER, 1.0), (5, (-0.9, -0.3, 0.3), 1.0), (15, (0.0, 0.4, -0.9), 1.0), (34, SHOULDER, 1.0)],
    squash=[(0, 1.0), (4, 1.18), (14, 0.88), (34, 1.0)], face=[F(0, hurt=1), F(22, hurt=1), F(34, frown=1)])
CLIPS["down"] = mocap("knockdown", 34, [(0, 52), (6, 62), (16, 84), (34, 140)], pin="body", curl=(0.1, 0.9), flare=16,
    spoon=[(0, (-0.8, -0.3, 0.5), 1.0), (8, (-1.0, 0.1, 0.25), 1.0)], squash=[(0, 1.0), (6, 0.8), (12, 1.06), (20, 1.0)],
    face=[F(0, hurt=1), F(20, hurt=1), F(34, closed=1, blink=0.7)])
CLIPS["ko"] = mocap("knockdown", 60, [(0, 0), (8, 18), (20, 40), (32, 58), (44, 76), (60, 130)], pin="body", curl=(0.05, 0.6), flare=30,
    spoon=[(0, SHOULDER, 1.0), (10, (-0.9, -0.2, 0.4), 1.0), (40, (-1.0, 0.1, 0.25), 1.0)],
    squash=[(0, 1.0), (8, 1.18), (34, 0.75), (44, 1.05), (60, 1.0)], face=[F(0, hurt=1), F(30, hurt=1), F(44, blink=1, frown=0.6)])

# the hand-made clips ease out of and back into her new idle stance: (frames in, frames out)
for _names, _blend in ((("5L", "2L"), (2, 4)), (("jL", "jH", "5S", "6S", "4S", "2S", "236S", "super", "throw", "2H"), (4, 7)),
                       (("backdash", "land", "taunt"), (3, 6)), (("block", "crouch", "prejump", "win"), (3, 0)), (("getup",), (0, 8))):
    for _n in _names:
        CLIPS[_n]["blend"] = _blend
for _names, _blend in ((("5L", "2L"), (2, 4)), (("jL", "jH", "5S", "6S", "4S", "2S", "236S", "super", "throw", "2H", "5H"), (4, 7)),
                       (("backdash", "land", "taunt", "hit", "hitHeavy"), (3, 6)), (("block", "crouch", "prejump", "win", "crouchBlock", "down", "ko"), (3, 0)), (("getup",), (0, 8))):
    for _n in _names:
        HAND[_n]["blend"] = _blend
