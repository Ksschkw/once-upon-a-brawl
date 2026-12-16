"""Red Riding Hood (Crimson Shock): heavy Russian close-range boxer/suplex brawler."""
from .._helpers import (
    Builder, CROUCH, GUARD, K, TUCK, expressions_for, lie, NEUTRAL as N,
)


def P(**over):
    return {**GUARD, **over}


def NP(**over):
    return {**N, **over}


def build(moves, hand=None):
    b = Builder(moves, "redhood")
    GRIN, SHOUT, CALM, HURT, SHUT, MEAN = expressions_for("redhood")

    # Normals: boxer stance, deep shoulder coil, planted support foot
    b.attack("5L", P(lh=(0.20, -0.06, 1.30), torso=(0, -42, 0), squash=0.96), P(lh=(0.0, 0.74, 1.36), torso=(14, -60, 0), hips=(0, 0.16, 0.74), lf=(0.16, 0.46, 0.115)), wind_at=0.6)
    b.attack("2L", P(**{**CROUCH, "lf": (0.20, -0.02, 0.20)}), P(**{**CROUCH, "lf": (0.06, 0.86, 0.14), "torso": (-22, -24, 0)}), wind_at=0.62)
    b.attack(
        "5H",
        P(rh=(-0.36, -0.22, 0.38), torso=(48, -70, 0), hips=(0, -0.08, 0.46), squash=0.64),
        P(rh=(-0.04, 0.42, 2.22), lh=(0.34, -0.3, 0.8), squash=1.40, hips=(0, 0.24, 1.08), torso=(-32, 48, 0), head=(-34, 0, 0), lf=(0.14, 0.32, 0.14), rf=(-0.12, -0.20, 0.28)),
        P(rh=(-0.10, 0.0, 2.05), squash=1.12, hips=(0, 0.14, 0.95), torso=(-22, 56, 0)),
    )
    b.attack(
        "2H",
        P(**{**CROUCH, "squash": 0.70}),
        P(rf=(-0.04, 0.48, 1.32), rk=(0, 1, 0.6), hips=(0, 0.14, 1.04), squash=1.30, torso=(-32, 0, 0), lh=(0.4, 0.3, 1.5), rh=(-0.4, -0.2, 1.0)),
    )
    b.attack("jL", P(**{**TUCK, "lh": (0.26, -0.1, 1.3)}), P(**{**TUCK, "lh": (0.0, 0.72, 1.1), "torso": (28, -48, 0)}))
    b.attack("jH", P(**{**TUCK, "rh": (-0.3, -0.2, 2.12), "torso": (-42, -30, 0), "squash": 1.22}), P(**{**TUCK, "rh": (-0.04, 0.42, 0.54), "torso": (64, 30, 0), "squash": 0.82}))

    # Specials: Elbow Crack, Granny Butt, Cloak Step, Rising Shock, Crimson Rush, Wolf Suplex, Thunder Clap, Hood Splitter
    b.attack("5S", P(rh=(-0.58, -0.12, 1.40), torso=(-8, -74, 0), squash=0.84), P(rh=(0.20, 0.42, 1.42), torso=(18, 64, 0), hips=(0, 0.32, 0.72), squash=1.20, lf=(0.18, 0.62, 0.115)))
    b.attack("6S", P(torso=(-46, 0, 0), head=(-34, 0, 0), hips=(0, -0.26, 0.84), squash=1.24, lh=(0.5, -0.2, 1.0), rh=(-0.5, -0.2, 1.0)), P(torso=(72, 0, 0), head=(34, 0, 0), hips=(0, 0.48, 0.70), squash=0.80, lh=(0.55, -0.45, 1.2), rh=(-0.55, -0.45, 1.2), lf=(0.16, 0.68, 0.115), rf=(-0.16, -0.36, 0.2)), wind_at=0.78)

    startup, active, recovery = b.times("4S")
    away = P(spin=(-12, 360, 0), hips=(0, -0.1, 0.62), squash=0.84, lh=(0.5, 0.1, 1.0), rh=(-0.5, 0.1, 1.0))
    b.free("4S", [K(0), K(8, "out", **away), K(startup + active + recovery, "back", spin=(0, 360, 0))])

    low = P(**{**CROUCH, "rh": (-0.3, -0.1, 0.35), "torso": (44, -60, 0), "hips": (0, 0, 0.4), "squash": 0.62})
    sky = lambda a: P(spin=(0, a, 0), rh=(-0.02, 0.14, 2.35), lh=(0.45, -0.1, 0.9), hips=(0, 0.05, 1.55), squash=1.45, torso=(-20, 20, 0), head=(-44, 0, 0), lf=(0.1, 0.1, 0.8), rf=(-0.14, -0.16, 0.55))
    startup, active, recovery = b.times("2S")
    b.free("2S", [K(0), K(startup - 1, "out", **low), K(startup + 2, "snap", **sky(180)), K(startup + active, "lin", **sky(540)), K(startup + active + recovery // 2, "io", **P(spin=(0, 720, 0), hips=(0, 0, 1.0))), K(startup + active + recovery, "in", spin=(0, 720, 0))])

    startup, active, recovery = b.times("236S")
    coil = P(rh=(-0.4, -0.5, 1.1), torso=(34, -72, 0), hips=(0, -0.3, 0.46), squash=0.66)
    left = P(lh=(0.02, 0.86, 1.3), rh=(-0.35, -0.4, 1.2), torso=(34, -62, 0), hips=(0, 0.34, 0.60), squash=1.22, lf=(0.18, 0.7, 0.115), rf=(-0.14, -0.5, 0.25))
    right = P(rh=(-0.02, 0.88, 1.3), lh=(0.35, -0.4, 1.2), torso=(34, 56, 0), hips=(0, 0.34, 0.60), squash=1.22, rf=(-0.18, 0.7, 0.115), lf=(0.14, -0.5, 0.25))
    keys = [K(0), K(startup - 2, "out", **coil)] + [K(startup + i * 4, "snap", **(left if i % 2 == 0 else right)) for i in range(active // 4)]
    keys += [K(startup + active + 4, "snap", **P(rh=(-0.02, 0.6, 2.0), squash=1.42, hips=(0, 0.3, 1.1), torso=(-24, 40, 0))), K(startup + active + recovery, "back")]
    b.free("236S", keys)

    startup, active, recovery = b.times("63214S")
    grab = P(lh=(0.2, 0.7, 1.2), rh=(-0.2, 0.7, 1.2), torso=(30, 0, 0), hips=(0, 0.2, 0.66), lcurl=0.1, rcurl=0.1)
    lift = P(lh=(0.14, -0.05, 2.15), rh=(-0.14, -0.05, 2.15), torso=(-30, 0, 0), hips=(0, 0, 0.96), squash=1.28)
    slam = P(lh=(0.14, -0.75, 0.35), rh=(-0.14, -0.75, 0.35), torso=(-86, 0, 0), hips=(0, 0.1, 0.55), head=(-40, 0, 0), squash=0.8, lf=(0.3, 0.4, 0.115), rf=(-0.3, 0.3, 0.115))
    b.free("63214S", [K(0), K(startup, "snap", **grab), K(startup + active + 6, "out", **lift), K(startup + active + 12, "in", **slam), K(startup + active + 20, "io", **slam), K(startup + active + recovery, "back")])

    b.lunge("22S", P(lh=(0.75, -0.3, 1.4), rh=(-0.75, -0.3, 1.4), torso=(-28, 0, 0), hips=(0, -0.1, 0.9), squash=1.2, lcurl=0.0, rcurl=0.0), P(lh=(0.03, 0.7, 1.3), rh=(-0.03, 0.7, 1.3), torso=(34, 0, 0), hips=(0, 0.25, 0.62), squash=0.8, lcurl=0.0, rcurl=0.0, lf=(0.2, 0.45, 0.115)))

    startup, active, recovery = b.times("22H")
    air_k = P(**{**TUCK, "rf": (-0.04, 0.3, 2.0), "hips": (0, 0, 1.25), "squash": 1.3, "lh": (0.6, 0, 1.6), "rh": (-0.6, 0, 1.6), "torso": (-30, 0, 0)})
    axe = P(rf=(-0.04, 0.82, 0.12), lf=(0.18, -0.3, 0.115), hips=(0, 0.2, 0.52), squash=0.68, torso=(46, 0, 0), lh=(0.6, -0.2, 1.1), rh=(-0.6, -0.2, 1.1))
    b.free("22H", [K(0), K(startup - 6, "out", **air_k), K(startup, "snap", **axe), K(startup + active + 8, "io", **axe), K(startup + active + recovery, "back")])

    startup, active, recovery = b.times("super")
    hush = P(lh=(0.02, 0.2, 1.46), head=(14, 0, 0), torso=(10, -10, 0), hips=(0, 0, 0.74), squash=0.9)
    point = P(rh=(-0.02, 0.86, 1.46), lh=(0.3, -0.2, 0.9), torso=(4, 40, 0), head=(-6, -30, 0), hips=(0, 0.1, 0.84), squash=1.14, rcurl=0.2, lf=(0.18, 0.4, 0.115), rf=(-0.18, -0.3, 0.115))
    b.free("super", [K(0), K(startup - 4, "out", **hush), K(startup, "snap", **point), K(startup + active + recovery - 14, "io", **point), K(startup + active + recovery, "back")])

    drop = P(spin=(-34, 0, 0), hips=(0, 0, 1.0), squash=1.34, lf=(0.07, 0.86, 0.55), rf=(-0.07, 0.86, 0.45), lh=(0.6, -0.3, 1.2), rh=(-0.6, -0.3, 1.2), head=(30, 0, 0))
    b.free("jD", [K(0, **P(**TUCK)), K(8, "snap", **drop), K(46, "lin", **drop)])

    ram = P(spin=(48, -36, 0), hips=(0, 0, 0.66), squash=1.2, rh=(-0.10, 0.25, 1.05), lh=(0.35, -0.5, 0.9), head=(-36, 34, 0), lf=(0.16, -0.2, 0.2), rf=(-0.14, -0.42, 0.34))
    total = sum(b.times("runH"))
    b.free("runH", [K(0), K(5, "out", **P(**{**CROUCH, "squash": 0.72})), K(8, "snap", **ram), K(total - 12, "lin", **ram), K(total, "back")])

    b.attack("throw", P(rh=(-0.16, 0.56, 1.3), lh=(0.16, 0.56, 1.3), rcurl=0.1, lcurl=0.1), P(rh=(-0.12, 0.56, 1.25), lh=(0.12, 0.56, 1.25), torso=(20, 0, 0)), P(rh=(-0.10, -0.4, 1.9), lh=(0.10, -0.4, 1.9), torso=(-50, 0, 0), squash=1.28, head=(-20, 0, 0)))

    # Performances (_perform)
    brace = dict(lh=(-0.10, 0.34, 1.34), rh=(0.10, 0.38, 1.30), le=(1, 0, -1), re=(-1, 0, -1), lcurl=1.0, rcurl=1.0)
    ball = dict(lf=(0.12, 0.30, 0.66), rf=(-0.12, 0.28, 0.62), lk=(0.3, 1, 0.5), rk=(-0.3, 1, 0.5), lh=(0.24, 0.42, 0.90), rh=(-0.24, 0.42, 0.90))
    b.air("airHit", [(0, "snap", NP(spin=(-10, 0, 0), torso=(-24, -10, 0), head=(-42, 0, 16), hips=(0, -0.05, 0.95), squash=1.18, **brace, lf=(0.24, 0.40, 0.42), rf=(-0.2, -0.05, 0.2))), (12, "out", NP(spin=(-110, 0, 0), torso=(36, 0, 0), head=(26, 0, 0), squash=0.88, **ball)), (26, "lin", NP(spin=(-245, 0, 0), torso=(48, 0, 0), head=(30, 0, 0), squash=0.86, **ball)), (42, "lin", NP(spin=(-380, 0, 0), torso=(14, 0, 0), head=(6, 0, 0), lh=(0.72, 0.0, 1.20), rh=(-0.72, 0.0, 1.20), lf=(0.2, 0.3, 0.4), rf=(-0.18, -0.1, 0.24))), (56, "out", NP(spin=(-446, 0, 0), hips=(0, -0.05, 0.55), torso=(-4, 0, 0), head=(20, 0, 0), lh=(0.80, -0.1, 1.15), rh=(-0.80, -0.1, 1.15), lf=(0.2, 0.34, 0.26), rf=(-0.2, 0.2, 0.14)))], [(0, HURT), (12, MEAN), (56, HURT)])

    flat = lie(lh=(0.80, -0.45, 0.08), rh=(-0.80, -0.45, 0.08), lf=(0.30, 0.36, 0.14), rf=(-0.30, 0.32, 0.14), lk=(0.4, 0, 1), rk=(-0.4, 0, 1), head=(4, 0, 12), lcurl=1.0, rcurl=1.0)
    b.put("down", [(0, "snap", {**flat, "squash": 0.76}), (7, "out", {**flat, "hips": (0, -0.10, 0.40), "squash": 1.14, "head": (26, 0, 0)}), (14, "in", flat), (20, "out", {**flat, "rh": lie(rh=(-0.70, -0.30, 0.80))["rh"], "head": (26, 0, -10)}), (26, "in", {**flat, "squash": 0.94, "head": (30, 0, -10)}), (34, "io", flat)], [(0, HURT), (14, MEAN), (26, SHOUT), (34, MEAN)])
    b.put("getup", [(0, "io", flat), (6, "in", lie(lf=(0.14, -0.55, 0.92), rf=(-0.14, -0.58, 0.88), lh=(0.34, -0.66, 0.10), rh=(-0.34, -0.66, 0.10), head=(30, 0, 0))), (11, "out", NP(spin=(-20, 0, 0), hips=(0, 0.02, 0.90), squash=1.2, lf=(0.18, 0.30, 0.40), rf=(-0.18, 0.02, 0.36), lh=(0.5, 0.1, 1.5), rh=(-0.5, 0.1, 1.5))), (15, "in", NP(hips=(0, 0, 0.48), torso=(38, -10, 0), head=(-26, 0, 0), squash=0.76, lf=(0.30, 0.24, 0.115), rf=(-0.30, -0.20, 0.115), lh=(0.3, 0.3, 0.7), rh=(-0.3, 0.3, 0.7))), (22, "out", NP(torso=(6, 0, 0), lh=(0.03, 0.34, 1.28), rh=(-0.05, 0.34, 1.28), le=(1, 0, -0.4), re=(-1, 0, -0.4), rcurl=1.0, lcurl=0.1))], [(0, MEAN), (11, SHOUT), (22, MEAN)], blend=(2, 6))

    knee = lambda shake: NP(hips=(0, -0.10, 0.34), torso=(44 + shake, -20, 0), head=(-14 + shake * 2, 0, 0), lf=(0.22, 0.34, 0.115), rf=(-0.16, -0.44, 0.12), rk=(-0.2, 1, -0.6), rh=(-0.20, 0.38, 0.52), lh=(0.24, 0.28, 0.78), rcurl=1.0, lcurl=1.0, squash=0.96)
    face_down = lie(spin=(86, 0, 0), hips=(0, 0.10, 0.17), lf=(0.22, -0.72, 0.12), rf=(-0.22, -0.70, 0.12), lk=(0.2, 0, -1), rk=(-0.2, 0, -1), lh=(0.40, 0.30, 0.08), rh=(-0.12, 0.86, 0.10), head=(-40, 30, 0), rfr=(30, 0), lfr=(30, 0), rcurl=1.0)
    b.put("ko", [(0, "snap", NP(head=(-55, 0, 24), torso=(-40, 0, 0), hips=(0, -0.08, 1.02), squash=1.3, lh=(0.6, 0.1, 1.7), rh=(-0.6, -0.1, 1.7), lf=(0.3, 0.4, 0.5), rf=(-0.3, 0.1, 0.3))), (18, "out", NP(spin=(-190, 0, 0), hips=(0, -0.05, 1.15), **ball)), (34, "lin", NP(spin=(-352, 0, 0), hips=(0, -0.05, 0.75), **ball)), (42, "in", {**knee(10), "spin": (-360, 0, 0), "squash": 0.74}), (50, "out", {**knee(-4), "spin": (-360, 0, 0)}), (60, "io", {**knee(3), "spin": (-360, 0, 0)}), (68, "io", {**knee(-3), "spin": (-360, 0, 0)}), (76, "io", {**knee(3), "spin": (-360, 0, 0)}), (90, "io", {**knee(-20), "spin": (-360, 0, 0), "hips": (0, -0.08, 0.56), "head": (-40, 0, 0), "rh": (-0.3, 0.2, 0.9)}), (100, "in", {**knee(24), "spin": (-360, 0, 0), "head": (30, 0, 0), "hips": (0, 0.0, 0.34)}), (114, "in", {**face_down, "spin": (face_down["spin"][0] - 360, 0, 0), "squash": 0.86}), (122, "out", {**face_down, "spin": (face_down["spin"][0] - 360, 0, 0), "hips": (0, 0.10, 0.26), "squash": 1.08}), (130, "in", {**face_down, "spin": (face_down["spin"][0] - 360, 0, 0)}), (150, "io", {**face_down, "spin": (face_down["spin"][0] - 360, 0, 0)})], [(0, HURT), (42, HURT), (50, MEAN), (76, {**MEAN, "open": 0.6}), (90, SHOUT), (100, dict(hurt=1)), (114, dict(blink=1, frown=1)), (150, dict(blink=1))])

    b.put("jump", [(0, "lin", NP(squash=1.16, lh=(0.40, 0.2, 1.3), rh=(-0.10, 0.2, 2.0), lf=(0.16, 0.26, 0.55), rf=(-0.14, -0.14, 0.16), lcurl=1.0)), (20, "out", NP(torso=(14, -20, 0), lh=(0.44, 0.34, 1.34), rh=(-0.40, -0.10, 1.35), lf=(0.16, 0.40, 0.66), rf=(-0.14, -0.22, 0.38), lcurl=1.0))], [(0, MEAN), (20, MEAN)], floor=False, blend=(3, 0))
    cocked = lambda s: NP(torso=(14, -46, 0), head=(16, 24, 0), lh=(0.20, 0.62, 1.20 + 0.04 * s), rh=(-0.44, -0.40, 1.45 - 0.04 * s), lcurl=1.0, lf=(0.16, 0.34, 0.55 + 0.04 * s), rf=(-0.14, -0.24, 0.20 - 0.04 * s))
    b.put("fall", [(0, "io", cocked(1)), (14, "io", cocked(-1)), (28, "io", cocked(1))], [(0, MEAN), (28, MEAN)], loop=True, floor=False, blend=(0, 0))

    guard = NP(hips=(0, -0.05, 0.72), torso=(10, -30, 0), head=(14, 6, 0), lh=(0.14, 0.36, 1.34), rh=(-0.14, 0.24, 1.28), lcurl=1.0, rcurl=1.0, lf=(0.20, 0.30, 0.115), rf=(-0.20, -0.26, 0.115))
    back = NP(spin=(0, 180, 0), hips=(0, 0, 0.66), torso=(24, 0, 0), head=(30, 0, 0), lh=(0.22, 0.06, 0.88), rh=(-0.22, 0.06, 0.88), lf=(0.24, 0.02, 0.115), rf=(-0.24, -0.02, 0.115), lcurl=1.0, rcurl=1.0)
    crack = lambda s: {**back, "spin": (0, 180, 0), "hips": (0, 0, 0.82), "torso": (-6, 0, 0), "head": (0, 0, 34 * s)}
    palm = NP(hips=(0, 0, 0.80), torso=(-4, -8, 0), head=(16, 4, 0), rh=(-0.03, 0.34, 1.32), lh=(0.05, 0.36, 1.32), rcurl=1.0, lcurl=0.0, le=(1, 0, -0.3), re=(-1, 0, -0.3), lf=(0.24, 0.16, 0.115), rf=(-0.24, -0.12, 0.115))
    b.put("intro", [(0, "io", back), (22, "out", crack(1)), (34, "io", crack(-1)), (44, "in", {**back, "hips": (0, 0, 0.62), "squash": 0.88}), (56, "out", {**palm, "spin": (0, 360, 0), "rh": (-0.55, 0.0, 1.40)}), (64, "snap", {**palm, "spin": (0, 360, 0)}), (78, "io", {**palm, "spin": (0, 360, 0), "head": (-10, 0, 14)}), (90, "out", {**guard, "spin": (0, 360, 0), "hips": (0, 0, 0.90), "squash": 1.08}), (100, "in", {**guard, "spin": (0, 360, 0), "squash": 0.92}), (110, "io", {**guard, "spin": (0, 360, 0)})], [(0, SHUT), (22, {}), (56, MEAN), (64, {**MEAN, "open": 0.3}), (90, MEAN)], blend=(0, 10))

    fingers = NP(hips=(0.04, -0.03, 0.82), torso=(4, -18, -6), head=(12, 10, 10), lh=(0.03, 0.20, 1.50), le=(1, 0, -1), rh=(-0.30, -0.04, 0.95), lcurl=0.35, lf=(0.08, 0.14, 0.115), rf=(-0.16, -0.10, 0.115))
    hood = NP(hips=(0, 0, 0.78), torso=(12, -10, 0), head=(26, 0, 0), lh=(0.20, 0.06, 1.72), rh=(-0.20, 0.06, 1.72), le=(1, 0.3, 0.3), re=(-1, 0.3, 0.3), lcurl=0.8, rcurl=0.8)
    order = NP(hips=(0, 0.10, 0.76), torso=(6, 40, 0), head=(2, -30, 0), rh=(-0.02, 0.88, 1.44), lh=(0.30, -0.24, 0.94), rcurl=0.2, lf=(0.20, 0.40, 0.115), rf=(-0.20, -0.30, 0.115), squash=1.1)
    b.put("superIntro", [(0, "io", guard), (14, "out", fingers), (30, "lin", {**fingers, "head": (-8, 10, 4), "squash": 1.08}), (40, "io", hood), (50, "io", {**hood, "head": (36, 0, 0)}), (56, "snap", order), (66, "lin", {**order, "squash": 1.14})], [(0, MEAN), (14, SHUT), (30, SHOUT), (40, {**MEAN, "blink": 1}), (50, MEAN), (56, SHOUT), (66, SHOUT)], blend=(2, 0), floor=False)

    flex = NP(hips=(0, 0, 0.70), torso=(-8, 0, 0), head=(-14, 0, 0), lh=(0.52, 0.02, 1.62), rh=(-0.52, 0.02, 1.62), le=(1, 0.1, -0.2), re=(-1, 0.1, -0.2), lcurl=1.0, rcurl=1.0, lf=(0.30, 0.14, 0.115), rf=(-0.30, -0.10, 0.115))
    champ = NP(hips=(0, -0.08, 0.40), torso=(10, -14, 0), head=(-20, 0, 0), rh=(-0.14, 0.04, 2.05), lh=(0.28, 0.30, 0.66), lf=(0.24, 0.34, 0.115), rf=(-0.16, -0.40, 0.12), rk=(-0.2, 1, -0.6), rcurl=1.0, lcurl=1.0)
    blow = NP(hips=(0, 0, 0.80), torso=(10, -30, 0), head=(10, 10, -12), lh=(0.04, 0.24, 1.52), rh=(-0.40, -0.1, 1.02), lcurl=1.0)
    b.put("win", [(0, "io", guard), (10, "snap", {**guard, "lh": (0.02, 0.78, 1.40), "torso": (12, -55, 0)}), (18, "snap", {**guard, "rh": (-0.02, 0.78, 1.40), "torso": (12, 40, 0)}), (26, "snap", {**guard, "lh": (0.02, 0.78, 1.40), "torso": (12, -55, 0)}), (40, "snap", {**guard, "rh": (-0.02, 0.3, 2.15), "torso": (-20, 30, 0), "squash": 1.3, "hips": (0, 0, 1.05)}), (54, "in", {**guard, "hips": (0, 0, 0.60), "squash": 0.82}), (70, "out", flex), (92, "io", {**flex, "squash": 1.08, "head": (8, 24, 0)}), (108, "io", blow), (124, "io", {**blow, "head": (16, -10, -18)}), (140, "out", champ), (170, "io", {**champ, "squash": 1.04, "rh": (-0.16, 0.0, 2.10)})], [(0, MEAN), (10, SHOUT), (54, MEAN), (70, {**MEAN, "smile": 1}), (108, {**SHUT}), (124, CALM), (140, SHOUT), (170, {**MEAN, "smile": 1})], blend=(6, 0))

    return b.own, b.perf
