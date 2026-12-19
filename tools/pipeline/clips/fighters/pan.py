"""Peter Pan: cocky aerial rushdown who hovers and banks through every exchange."""
import math
from .._helpers import (
    Builder, CROUCH, GUARD, K, TUCK, expressions_for, lie, NEUTRAL as N,
)


def P(**over):
    return {**GUARD, **over}


def NP(**over):
    return {**N, **over}


def build(moves, hand=None):
    b = Builder(moves, "pan")
    GRIN, SHOUT, CALM, HURT, SHUT, MEAN = expressions_for("pan")

    # Normals
    b.attack(
        "5L",
        P(lh=(0.24, -0.02, 1.32), torso=(0, -38, 0), squash=0.96),
        P(lh=(0.0, 0.70, 1.34), torso=(14, -54, 0), lf=(0.14, -0.1, 0.35)),
        wind_at=0.6,
    )
    b.attack(
        "2L",
        P(**{**CROUCH, "lf": (0.14, -0.14, 0.20)}),
        P(**{**CROUCH, "lf": (0.08, 0.84, 0.14), "torso": (-26, -22, 0)}),
        wind_at=0.62,
    )
    somersault = P(hips=(0, 0.10, 1.0), lf=(0.08, 0.35, 1.48), rf=(-0.08, 0.20, 0.45), squash=1.20, lh=(0.55, 0, 1.2), rh=(-0.55, 0, 1.2))
    b.attack("5H", P(**{**TUCK, "spin": (-34, 0, 0), "squash": 0.86}), {**somersault, "spin": (210, 0, 0)}, {**somersault, "spin": (330, 0, 0)}, wind_at=0.52)
    b.own["5H"]["keys"][-1] = K(sum(b.times("5H")), "out", spin=(360, 0, 0))

    b.attack(
        "2H",
        P(**{**CROUCH, "squash": 0.70}),
        P(spin=(-170, 0, 0), hips=(0, 0, 1.08), squash=1.32, lf=(0.08, 0.32, 0.25), rf=(-0.08, -0.1, 0.6)),
        P(spin=(-300, 0, 0), hips=(0, 0, 1.15), lf=(0.1, 0.2, 0.5), rf=(-0.1, 0, 0.6)),
        wind_at=0.65,
    )
    b.own["2H"]["keys"][-1] = K(sum(b.times("2H")), "out", spin=(-360, 0, 0))

    b.attack("jL", P(**{**TUCK, "lh": (0.30, -0.12, 1.3)}), P(**{**TUCK, "lh": (0.0, 0.70, 1.1), "torso": (28, -48, 0)}))

    n = sum(b.times("jH"))
    wheel = lambda a: P(**{**TUCK, "spin": (a, 0, 0), "rh": (-0.56, 0.1, 1.5), "lh": (0.56, 0.1, 1.5), "lf": (0.3, 0.3, 0.5), "rf": (-0.3, -0.3, 0.4)})
    b.free("jH", [K(0, **wheel(0)), K(b.times("jH")[0], "in", **wheel(180)), K(b.times("jH")[0] + b.times("jH")[1], "lin", **wheel(720)), K(n, "out", **wheel(720))])

    # Specials
    b.attack("5S", P(rh=(-0.36, -0.32, 1.20), torso=(-6, -60, 0), squash=0.90), P(rh=(-0.02, 0.86, 1.24), torso=(22, 32, 0), hips=(0, 0.32, 0.80), squash=1.22, lf=(0.14, -0.3, 0.4)))

    swoop = P(spin=(66, 0, 0), hips=(0, 0, 0.90), squash=1.28, rh=(-0.04, 0.1, 2.0), lh=(0.34, -0.3, 0.9), lf=(0.1, -0.1, 0.25), rf=(-0.1, -0.2, 0.4), head=(-50, 0, 0), spoon=(0, 0, 1.0))
    total = sum(b.times("6S"))
    b.free("6S", [K(0), K(9, "out", **P(**{**TUCK, "rh": (-0.42, -0.50, 1.2), "torso": (-26, -52, 0), "squash": 0.82})), K(b.times("6S")[0], "snap", **swoop), K(total - 12, "lin", **{**swoop, "spin": (66, 360, 0)}), K(total, "out", spin=(0, 360, 0))])

    lay = P(spin=(-48, 0, 0), hips=(0, -0.1, 0.95), lf=(0.1, 0.45, 0.6), rf=(-0.1, 0.3, 0.5), lh=(0.56, -0.2, 1.4), rh=(-0.56, -0.2, 1.4), head=(30, 0, 0), lcurl=0.0, rcurl=0.0, squash=1.12)
    total = sum(b.times("4S"))
    b.free("4S", [K(0), K(4, "snap", **lay), K(total - 6, "io", **lay), K(total, "back")])

    spiral = lambda a, z, s: P(spin=(0, a, 0), hips=(0, 0, z), squash=s, rh=(-0.04, 0.12, 2.1), lh=(0.55, 0.05, 1.2), lcurl=0.0, lf=(0.06, 0.04, 0.5), rf=(-0.14, -0.1, 0.75), head=(-30, 0, 0))
    startup, active, recovery = b.times("2S")
    b.free("2S", [K(0), K(startup - 1, "out", **P(**{**CROUCH, "hips": (0, 0, 0.4), "squash": 0.66})), K(startup + 1, "snap", **spiral(120, 1.1, 1.35)), K(startup + active, "lin", **spiral(1080, 1.55, 1.2)), K(startup + active + recovery // 2, "out", **spiral(1440, 1.3, 1.0)), K(startup + active + recovery, "io", spin=(0, 1440, 0))])

    torpedo = P(spin=(84, 0, 0), hips=(0, 0, 0.90), squash=1.42, lh=(0.12, 0.0, 2.0), rh=(-0.12, 0.0, 2.0), lf=(0.08, 0.0, 0.14), rf=(-0.08, 0.0, 0.18), lfr=(50, 0), rfr=(50, 0), head=(-72, 0, 0), spoon=(0, 0, 1.0))
    startup, active, recovery = b.times("236S")
    b.free("236S", [K(0), K(startup - 2, "out", **P(**{**TUCK, "squash": 0.68, "hips": (0, -0.25, 0.8)})), K(startup, "snap", **torpedo), K(startup + active, "lin", **{**torpedo, "spin": (84, 720, 0)}), K(startup + active + recovery, "io", spin=(0, 720, 0))])

    b.lunge("63214S", P(torso=(-12, -62, 0), rh=(-0.44, -0.4, 1.5), hips=(0, -0.1, 0.86), squash=1.10), P(torso=(32, 38, 0), rh=(-0.02, 0.76, 1.36), rcurl=0.0, hips=(0, 0.22, 0.72), squash=1.16, lf=(0.14, -0.2, 0.4)))
    b.lunge("22S", P(torso=(34, 0, 0), hips=(0, 0, 0.64), squash=0.76, lh=(0.24, 0.3, 0.9), rh=(-0.24, 0.3, 0.9), head=(30, 0, 0)), P(torso=(-40, 0, 0), hips=(0, -0.06, 1.0), squash=1.34, lh=(0.10, 0.12, 1.64), rh=(-0.10, 0.12, 1.64), head=(-55, 0, 0), lf=(0.14, 0.1, 0.45), rf=(-0.14, -0.1, 0.5)))

    stomp = P(hips=(0, 0.1, 0.70), squash=0.72, lf=(0.20, 0.5, 0.115), rf=(-0.20, 0.3, 0.115), lh=(0.6, 0, 1.4), rh=(-0.6, 0, 1.4), torso=(20, 0, 0))
    startup, active, recovery = b.times("22H")
    b.free("22H", [K(0), K(startup - 7, "out", **P(**{**TUCK, "hips": (0, 0, 1.6), "squash": 1.3, "lh": (0.5, 0, 2.0), "rh": (-0.5, 0, 2.0)})), K(startup, "in", **stomp), K(startup + active + 6, "io", **stomp), K(startup + active + recovery, "back")])

    startup, active, recovery = b.times("super")
    ring = lambda a, z: P(spin=(0, a, 0), hips=(0, 0, z), squash=1.25, rh=(-0.7, 0.2, 1.3), lh=(0.7, -0.2, 1.3), lf=(0.2, 0.3, 0.6), rf=(-0.2, -0.3, 0.45))
    b.free("super", [K(0), K(startup - 1, "out", **P(**{**TUCK, "squash": 0.62, "hips": (0, 0, 0.4)})), K(startup + 2, "snap", **ring(90, 1.1)), K(startup + active, "lin", **ring(2160, 1.5)), K(startup + active + recovery // 2, "out", **P(spin=(0, 2160, 0), torso=(-30, 0, 0), head=(-40, 0, 0), hips=(0, 0, 1.2))), K(startup + active + recovery, "io", spin=(0, 2160, 0))])

    drop = P(spin=(38, 0, 0), hips=(0, 0, 0.95), squash=1.3, rf=(-0.02, 0.70, 0.30), lf=(0.16, -0.3, 0.7), lh=(0.56, -0.36, 1.5), rh=(-0.56, -0.36, 1.5), lcurl=0.0, rcurl=0.0)
    b.free("jD", [K(0, **P(**TUCK)), K(8, "snap", **drop), K(46, "lin", **drop)])

    ball = lambda a: P(**{**TUCK, "spin": (a, 0, 0), "torso": (50, 0, 0), "head": (30, 0, 0), "squash": 0.9, "lh": (0.1, 0.25, 0.8), "rh": (-0.1, 0.25, 0.8)})
    total = sum(b.times("runH"))
    b.free("runH", [K(0), K(6, "out", **ball(0)), K(total - 10, "lin", **ball(1440)), K(total, "out", spin=(1440, 0, 0))])

    b.attack("throw", P(rh=(-0.16, 0.54, 1.3), lh=(0.16, 0.54, 1.3), rcurl=0.1, lcurl=0.1), P(rh=(-0.14, 0.56, 1.2), lh=(0.14, 0.56, 1.2), torso=(20, 0, 0)), P(rh=(-0.10, -0.3, 1.85), lh=(0.10, -0.3, 1.85), torso=(-44, 0, 0), squash=1.25))

    # Performances (_perform): hovering idle, flight, airHit, down, getup, ko, intro, superIntro, win
    def lounge(lean=-34, z=0.92, kick=0.0, look=1.0, arm=0.0):
        return NP(spin=(lean, -14, 0), hips=(0, 0, z), torso=(8, -8, 0), head=(-lean * 0.62 * look, -8, 8), lh=(0.31, -0.10 - arm, 0.62), rh=(-0.31, -0.06 - arm, 0.63), le=(1, -0.6, 0.1), re=(-1, -0.6, 0.1), lcurl=0.2, rcurl=0.3, lf=(0.10, 0.06 + kick, 0.12 + kick * 0.6), rf=(-0.07, 0.24 - kick, 0.24), lk=(0.15, 1, 0), rk=(-0.2, 1, 0), lfr=(-6, 8), rfr=(10, -8), spoon=(0, 0.2, 1))

    def adrift(total_f, k=1.0, beats=1):
        def extra(p, frame):
            t = 2 * math.pi * frame * beats / total_f
            w = lambda times, lag: k * math.sin(times * t + lag)
            add = lambda key, x, y, z: p.__setitem__(key, (p[key][0] + x, p[key][1] + y, p[key][2] + z))
            add("hips", 0.06 * w(1, 1.2), 0.07 * w(2, 0.4), 0.10 * w(1, 0.0) + 0.025 * w(2, 1.6))
            add("spin", 10 * w(1, -0.9), 13 * w(1, 2.0), 8 * w(2, 0.7))
            add("torso", 8 * w(1, -1.7), 10 * w(1, 0.9), 6 * w(2, -0.4))
            add("head", -8 * w(1, -0.9) - 4 * w(2, 1.0), 14 * w(1, -2.2), 11 * w(1, 0.3))
            add("lh", 0.07 * w(1, -2.0), -0.10 * w(1, -1.6), 0.07 * w(1, -2.4))
            add("rh", -0.06 * w(1, 0.6), 0.09 * w(1, 1.0), 0.06 * w(1, 0.2))
            add("lf", 0.04 * w(1, 1.0), 0.20 * w(1, -2.6), 0.13 * w(1, -1.8))
            add("rf", -0.04 * w(2, 0.0), -0.15 * w(1, -2.2), 0.11 * w(2, -0.5))
            return p
        return extra

    def drift_loop(slot, total_f, pose, k=1.0, beats=1, face=None):
        b.put(slot, [(0, "lin", pose), (total_f, "lin", pose)], face or [(0, {}), (total_f // 2 - 4, {}), (total_f // 2, dict(blink=1)), (total_f // 2 + 5, {}), (total_f, {})], loop=True, blend=(0, 0), floor=False)
        b.perf[slot]["extra"] = adrift(total_f, k, beats)

    drift_loop("idle", 190, lounge(-34))
    drift_loop("walkF", 80, {**lounge(-48, 0.95), "spin": (-48, -10, 0), "lh": (0.34, -0.20, 0.80), "rh": (-0.34, -0.16, 0.82)}, 0.75)
    drift_loop("walkB", 90, {**lounge(-12, 0.94), "lh": (0.09, -0.16, 1.48), "le": (1, 0.3, 0.2), "rh": (-0.09, -0.16, 1.47), "re": (-1, 0.3, 0.2), "lf": (0.10, 0.22, 0.34), "rf": (-0.08, 0.02, 0.16)}, 0.8)
    drift_loop("run", 46, NP(spin=(64, -8, 0), hips=(0, 0, 0.98), torso=(-12, -14, 0), head=(-46, 8, 0), lh=(0.20, 0.10, 2.02), le=(1, -0.3, 0), lcurl=1.0, rh=(-0.30, -0.08, 0.72), re=(-1, -0.5, 0), rcurl=0.6, lf=(0.09, -0.10, 0.22), rf=(-0.09, 0.08, 0.34), lk=(0.15, 1, 0), rk=(-0.2, 1, 0), lfr=(40, 0), rfr=(34, 0)), 0.45, face=[(0, GRIN), (46, GRIN)])

    b.put("jump", [(0, "out", lounge(-10, 0.88, 0.22)), (12, "out", {**lounge(-52, 1.0), "spin": (-52, 120, 10), "lh": (0.6, -0.1, 1.3), "rh": (-0.6, -0.1, 1.2)}), (30, "io", {**lounge(-36, 0.94, 0.08), "spin": (-36, 346, 0)})], [(0, GRIN), (30, {})], floor=False)
    drift_loop("fall", 56, {**lounge(-58, 0.92), "lh": (0.55, -0.05, 1.05), "rh": (-0.55, -0.05, 0.98)}, 0.9)
    b.put("backdash", [(0, "io", lounge()), (5, "snap", {**lounge(-70, 0.98, -0.2, arm=-0.35), "spin": (-70, -50, 18)}), (14, "io", lounge(-52, 0.92, -0.1, arm=-0.2)), (18, "io", lounge())], [(0, {}), (18, {})], floor=False, blend=(0, 0))

    star = dict(lh=(0.80, 0.0, 1.45), rh=(-0.80, 0.0, 1.20), lf=(0.36, 0.20, 0.30), rf=(-0.36, -0.16, 0.20), lcurl=0.0, rcurl=0.0)
    b.air("airHit", [(0, "snap", NP(spin=(-22, 0, 0), torso=(46, -10, 0), head=(36, 0, 10), hips=(0, -0.05, 0.95), squash=0.82, lh=(0.4, 0.55, 1.2), rh=(-0.4, 0.55, 1.15), lf=(0.2, 0.55, 0.4), rf=(-0.2, 0.5, 0.3))), (12, "out", NP(spin=(-60, 250, 14), torso=(-14, 0, 0), head=(-20, 0, 20), squash=1.16, **star)), (26, "lin", NP(spin=(-72, 620, -18), torso=(-8, 0, 0), head=(-6, 0, -24), **star)), (42, "lin", NP(spin=(-80, 960, 12), torso=(-6, 0, 0), head=(14, 0, 18), **star)), (56, "out", NP(spin=(-112, 1080, 0), hips=(0, -0.05, 0.62), torso=(20, 0, 0), head=(34, 0, 0), lh=(0.5, 0.2, 1.1), rh=(-0.5, 0.2, 1.1), lf=(0.16, 0.40, 0.45), rf=(-0.16, 0.30, 0.34)))], [(0, HURT), (26, dict(wide=1, open=1)), (56, HURT)])

    heels = NP(spin=(-108, 0, 0), hips=(0, -0.08, 0.46), torso=(34, 0, 0), head=(40, 0, 0), squash=0.84, lh=(0.82, -0.40, 0.10), rh=(-0.82, -0.40, 0.10), lf=(0.22, 0.28, 0.16), rf=(-0.22, 0.10, 0.24), lcurl=0.0, rcurl=0.0)
    spread = lie(lf=(0.46, 0.50, 0.12), rf=(-0.46, 0.44, 0.12), lh=(0.66, -0.30, 0.08), rh=(-0.20, -0.62, 0.10), head=(10, 0, -22))
    b.put("down", [(0, "snap", heels), (8, "out", {**heels, "hips": (0, -0.10, 0.66), "squash": 1.1, "spin": (-112, 0, 0)}), (16, "in", {**heels, "spin": (-150, 0, 0), "lf": (0.10, 0.20, 0.10), "rf": (-0.30, 0.28, 0.30)}), (22, "io", {**heels, "spin": (-112, 0, 0)}), (30, "in", spread), (34, "out", {**spread, "squash": 1.06})], [(0, HURT), (16, dict(wide=1, frown=1)), (30, HURT)])

    curl = NP(spin=(-70, 0, 0), hips=(0, -0.05, 0.40), torso=(55, 0, 0), head=(30, 0, 0), lf=(0.12, 0.45, 0.45), rf=(-0.12, 0.42, 0.42), lh=(0.2, 0.45, 0.75), rh=(-0.2, 0.45, 0.75))
    b.put("getup", [(0, "io", spread), (6, "in", curl), (12, "snap", NP(spin=(0, 180, 0), hips=(0, 0, 1.45), squash=1.3, lh=(0.14, 0.0, 2.0), rh=(-0.14, 0.0, 2.0), lf=(0.06, 0.02, 0.45), rf=(-0.06, -0.02, 0.45), lfr=(45, 0), rfr=(45, 0))), (18, "out", {**lounge(-26, 1.12), "spin": (-26, 360, 0)}), (22, "io", {**lounge(), "spin": (-32, 360, 0)})], [(0, HURT), (6, MEAN), (18, GRIN), (22, {})], blend=(2, 0))

    faceplant = NP(spin=(112, 0, 0), hips=(0, -0.10, 0.44), torso=(8, 0, 0), head=(-44, 0, 26), lh=(0.34, -0.20, 0.86), rh=(-0.34, -0.24, 0.86), lf=(0.16, -0.24, 0.36), rf=(-0.16, -0.30, 0.34), lk=(0.2, 1, 0), rk=(-0.2, 1, 0), lcurl=0.1, rcurl=0.1)
    spiral_ko = lambda a, z: NP(spin=(60, a, 24), hips=(0, 0, z), lh=(0.85, -0.2, 1.5), rh=(-0.85, -0.2, 1.3), lf=(0.2, -0.1, 0.3), rf=(-0.3, -0.2, 0.45), lcurl=0.0, rcurl=0.0, head=(-20, 0, 20))
    b.put("ko", [(0, "snap", NP(head=(-55, 0, 30), torso=(-42, 0, 0), hips=(0, -0.08, 1.05), squash=1.3, lh=(0.7, 0.1, 1.75), rh=(-0.7, -0.1, 1.7), lf=(0.3, 0.45, 0.5), rf=(-0.3, 0.3, 0.4))), (14, "out", spiral_ko(200, 1.30)), (28, "lin", spiral_ko(640, 1.05)), (40, "lin", spiral_ko(1010, 0.70)), (50, "in", {**faceplant, "spin": (112, 1080, 0), "squash": 0.74}), (60, "out", {**faceplant, "spin": (100, 1080, 0), "hips": (0, -0.12, 0.66), "squash": 1.14}), (70, "in", {**faceplant, "spin": (112, 1080, 0), "squash": 0.9}), (104, "io", {**faceplant, "spin": (112, 1080, 0), "squash": 0.96, "lf": (0.16, -0.30, 0.55)}), (116, "in", {**faceplant, "spin": (92, 1080, 0), "hips": (0, -0.14, 0.24), "lf": (0.12, -0.78, 0.14), "rf": (-0.14, -0.74, 0.14)}), (150, "io", {**faceplant, "spin": (90, 1080, 0), "hips": (0, -0.14, 0.20), "lf": (0.12, -0.80, 0.12), "rf": (-0.14, -0.76, 0.12)})], [(0, HURT), (40, dict(wide=1, open=1)), (50, HURT), (104, dict(blink=1, open=0.5)), (150, dict(blink=1, frown=0.6))])

    salute = {**lounge(-24, 0.96), "rh": (-0.14, 0.20, 1.66), "re": (-1, 0, 0.3), "rcurl": 0.1, "head": (2, -6, 18)}
    roll = lambda a, z, lean: NP(spin=(lean, a, 0), hips=(0, 0, z), lh=(0.20, 0.0, 2.0), rh=(-0.20, 0.0, 2.0), lf=(0.05, 0.0, 0.14), rf=(-0.05, 0.02, 0.16), lfr=(45, 0), rfr=(45, 0), head=(-40, 0, 0))
    b.put("intro", [(0, "lin", roll(0, 2.9, 120)), (24, "in", roll(360, 1.25, 110)), (36, "out", roll(720, 0.62, 70)), (48, "out", {**lounge(-52, 1.20), "spin": (-52, 720, 0)}), (62, "io", {**lounge(-20, 0.90, 0.2), "spin": (-20, 720, 0)}), (76, "out", {**salute, "spin": (-24, 720, 0)}), (90, "io", {**salute, "spin": (-24, 720, 0), "head": (-6, 4, 24)}), (102, "io", {**lounge(), "spin": (-32, 720, 0)}), (110, "io", {**lounge(), "spin": (-32, 720, 0)})], [(0, GRIN), (48, {}), (76, {**GRIN, "blink": 1}), (86, GRIN), (110, {})], blend=(0, 8), floor=False)

    crow = NP(spin=(-14, 0, 0), hips=(0, 0, 1.10), squash=1.30, torso=(-36, 0, 0), head=(-55, 0, 0), lh=(0.09, 0.16, 1.66), rh=(-0.09, 0.16, 1.66), le=(1, 0, -0.3), re=(-1, 0, -0.3), lf=(0.14, 0.22, 0.45), rf=(-0.14, -0.10, 0.36))
    wings = lambda a: NP(spin=(0, a, 0), hips=(0, 0, 1.20), torso=(-10, 0, 0), head=(-14, 0, 0), lh=(0.85, -0.1, 1.45), rh=(-0.85, -0.1, 1.45), lf=(0.06, 0.02, 0.40), rf=(-0.14, -0.10, 0.62), lcurl=0.0, rcurl=0.0, squash=1.1)
    b.put("superIntro", [(0, "io", lounge()), (10, "out", NP(spin=(20, 0, 0), hips=(0, 0, 0.60), squash=0.66, torso=(50, 0, 0), head=(30, 0, 0), lh=(0.3, 0.2, 0.8), rh=(-0.3, 0.2, 0.8), lf=(0.14, 0.2, 0.3), rf=(-0.14, 0.0, 0.3))), (18, "snap", crow), (36, "lin", {**crow, "squash": 1.38, "hips": (0, 0, 1.18)}), (46, "out", wings(240)), (56, "out", wings(360)), (66, "snap", {**lounge(34, 1.0), "spin": (34, 360, 0), "rh": (-0.04, 0.8, 1.3)})], [(0, GRIN), (10, MEAN), (18, SHOUT), (36, SHOUT), (46, GRIN), (66, {**GRIN, "angry": 1})], blend=(2, 0), floor=False)

    nap = NP(spin=(-82, 0, 0), hips=(0, 0, 1.05), torso=(8, 0, 0), head=(46, -20, 0), lh=(0.20, -0.04, 1.72), rh=(-0.20, -0.04, 1.72), le=(1, 0.2, 0.5), re=(-1, 0.2, 0.5), lf=(0.02, 0.30, 0.40), lk=(0.1, 1, 0.4), rf=(-0.04, 0.02, 0.12), lcurl=0.4, rcurl=0.4)
    loop_ = lambda a, z: NP(spin=(a, 0, 0), hips=(0, 0, z), lh=(0.7, -0.3, 1.3), rh=(-0.7, -0.3, 1.3), lf=(0.06, 0.0, 0.16), rf=(-0.06, -0.06, 0.20), head=(-24, 0, 0), lcurl=0.0, rcurl=0.0)
    b.put("win", [(0, "io", lounge()), (10, "out", loop_(40, 0.8)), (30, "lin", loop_(200, 1.55)), (48, "lin", loop_(360, 1.15)), (62, "out", {**crow, "spin": (346, 0, 0)}), (84, "io", {**crow, "spin": (346, 0, 0), "head": (-44, 0, 14)}), (104, "io", {**nap, "spin": (278, 0, 0)}), (130, "io", {**nap, "spin": (282, 0, 0), "hips": (0, 0, 1.12), "lf": (0.02, 0.34, 0.50)}), (152, "io", {**nap, "spin": (278, 0, 0)}), (170, "io", {**nap, "spin": (282, 0, 0), "hips": (0, 0, 1.10)})], [(0, GRIN), (62, SHOUT), (84, SHOUT), (104, {**GRIN, "blink": 1}), (170, {**GRIN, "blink": 1})], blend=(6, 0), floor=False)

    return b.own, b.perf
