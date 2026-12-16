"""Snow White: poised British diva with giant iron gauntlets, command grabs, and mirror parries."""
from .._helpers import (
    Builder, CROUCH, GUARD, K, TUCK, clip, expressions_for, lie, lying, stiff, NEUTRAL as N,
)


def P(**over):
    return {**GUARD, **over}


def NP(**over):
    return {**N, **over}


def build(moves, hand=None):
    b = Builder(moves, "snowwhite")
    GRIN, SHOUT, CALM, HURT, SHUT, MEAN = expressions_for("snowwhite")

    # Normals: crisp heavy-gauntlet weight, planted support foot, stepped snaps
    b.attack(
        "5L",
        P(lh=(0.24, -0.02, 1.24), torso=(0, -38, 0), squash=0.95),
        P(lh=(0.02, 0.72, 1.34), torso=(12, -56, 0), hips=(0, 0.14, 0.76), lf=(0.16, 0.44, 0.115)),
        wind_at=0.6,
    )
    b.attack(
        "2L",
        P(**{**CROUCH, "rh": (-0.22, -0.02, 0.68)}),
        P(**{**CROUCH, "rh": (-0.02, 0.70, 0.40), "torso": (38, 22, 0)}),
        wind_at=0.62,
    )
    b.attack(
        "5H",
        P(rh=(-0.48, -0.46, 1.34), torso=(-16, -78, 0), hips=(0, -0.22, 0.70), squash=0.88, head=(4, 22, 0)),
        P(rh=(0.04, 0.76, 1.30), torso=(22, 40, 0), hips=(0, 0.32, 0.68), squash=1.16, lh=(0.30, -0.34, 1.10), lf=(0.18, 0.64, 0.115), head=(-6, -24, 0)),
        P(rh=(0.38, 0.34, 1.00), torso=(34, 64, 0), hips=(0, 0.30, 0.62), squash=0.94, lf=(0.18, 0.62, 0.115)),
    )
    b.attack(
        "2H",
        P(**{**CROUCH, "rh": (-0.26, 0.0, 0.34), "torso": (46, -44, 0), "squash": 0.72}),
        P(rh=(-0.06, 0.36, 2.08), squash=1.34, hips=(0, 0.10, 1.02), torso=(-26, 16, 0), head=(-34, 0, 0), lh=(0.34, -0.2, 0.90), lf=(0.13, 0.20, 0.20), rf=(-0.12, -0.14, 0.24)),
        P(rh=(-0.08, -0.04, 2.02), squash=1.14, hips=(0, 0.06, 0.95), torso=(-30, 18, 0), lh=(0.34, -0.2, 0.9)),
    )
    b.attack(
        "jL",
        P(**{**TUCK, "rf": (-0.10, -0.22, 0.60)}),
        P(**{**TUCK, "lf": (0.05, 0.84, 0.66), "torso": (-32, -20, 0), "squash": 1.14}),
    )
    b.attack(
        "jH",
        P(**{**TUCK, "rh": (-0.12, -0.22, 1.92), "lh": (0.12, -0.22, 1.92), "torso": (-40, 0, 0), "squash": 1.16}),
        P(**{**TUCK, "rh": (-0.05, 0.54, 0.70), "lh": (0.05, 0.54, 0.70), "torso": (54, 0, 0), "head": (-28, 0, 0), "squash": 0.84}),
    )

    # Specials: Gauntlet Shove, Gauntlet Charge, Mirror Guard (NEW), Sky Clap, Iron Palm, Seven Crush (NEW), Drop the Apple (NEW), Heigh Ho!
    b.attack(
        "5S",
        P(rh=(-0.28, -0.22, 1.16), lh=(0.28, -0.22, 1.16), torso=(-24, -6, 0), hips=(0, -0.20, 0.64), squash=0.82),
        P(rh=(-0.10, 0.74, 1.22), lh=(0.10, 0.74, 1.22), torso=(34, -4, 0), hips=(0, 0.36, 0.70), squash=1.22, lf=(0.18, 0.66, 0.115), rf=(-0.16, -0.30, 0.16), head=(-18, 0, 0)),
    )
    b.attack(
        "6S",
        P(rh=(-0.42, -0.44, 1.04), lh=(0.20, 0.36, 1.20), torso=(26, -64, 0), hips=(0, -0.24, 0.52), squash=0.74),
        P(rh=(-0.02, 0.82, 1.20), lh=(0.30, -0.46, 1.10), torso=(48, 30, 0), hips=(0, 0.38, 0.66), squash=1.26, head=(-40, -10, 0), lf=(0.16, 0.74, 0.115), rf=(-0.14, -0.52, 0.30)),
        wind_at=0.78,
    )

    # NEW 4S Mirror Guard: raises polished iron gauntlets like a mirror in front of her face
    startup, active, recovery = b.times("4S")
    mirror = P(hips=(0, -0.10, 0.70), squash=0.90, torso=(-10, -24, 0), head=(6, 10, 8), lh=(0.10, 0.44, 1.38), rh=(-0.10, 0.46, 1.34), le=(0.9, -0.1, -0.9), re=(-0.9, -0.1, -0.9), lcurl=0.15, rcurl=0.15, lf=(0.18, 0.30, 0.115), rf=(-0.18, -0.24, 0.115))
    dismiss = P(hips=(0, -0.02, 0.80), torso=(-10, 22, -6), head=(-6, -12, 12), lh=(0.24, 0.0, 1.02), rh=(-0.42, 0.34, 1.32), rcurl=0.05)
    b.free("4S", [K(0), K(startup, "snap", **mirror), K(startup + active, "io", **mirror), K(startup + active + 6, "out", **dismiss), K(startup + active + recovery, "back")])

    b.attack(
        "2S",
        P(rh=(-0.64, 0.02, 1.10), lh=(0.64, 0.02, 1.10), hips=(0, 0, 0.44), squash=0.66, torso=(32, 0, 0)),
        P(rh=(-0.02, 0.12, 2.18), lh=(0.02, 0.12, 2.18), hips=(0, 0, 1.48), squash=1.38, torso=(-18, 0, 0), head=(-40, 0, 0), lf=(0.08, 0.0, 0.70), rf=(-0.08, -0.08, 0.60), lfr=(45, 0), rfr=(45, 0)),
        P(rh=(-0.50, 0.04, 1.70), lh=(0.50, 0.04, 1.70), hips=(0, 0, 1.30), squash=1.05, lf=(0.14, 0.10, 0.70), rf=(-0.12, -0.10, 0.60)),
    )
    b.attack(
        "236S",
        P(rh=(-0.36, -0.38, 1.10), lh=(-0.26, -0.20, 1.20), torso=(8, -82, 0), hips=(0, -0.26, 0.50), squash=0.76, lf=(0.34, 0.30, 0.115), rf=(-0.34, -0.26, 0.115)),
        P(rh=(-0.02, 0.84, 1.24), lh=(0.34, -0.30, 1.16), torso=(16, 48, 0), hips=(0, 0.34, 0.56), squash=1.20, rcurl=0.0, lf=(0.36, 0.58, 0.115), rf=(-0.34, -0.40, 0.115), head=(-4, -36, 0)),
        wind_at=0.80,
    )

    # NEW 63214S Seven Crush: wide gauntlet lunge grab -> high overhead hoist -> crushing slam
    startup, active, recovery = b.times("63214S")
    grab = P(lh=(0.24, 0.68, 1.18), rh=(-0.24, 0.68, 1.18), torso=(28, 0, 0), hips=(0, 0.20, 0.64), lcurl=0.1, rcurl=0.1, lf=(0.20, 0.44, 0.115), rf=(-0.20, -0.26, 0.115))
    hoist = P(lh=(0.14, -0.04, 2.15), rh=(-0.14, -0.04, 2.15), torso=(-26, 0, 0), hips=(0, 0, 0.94), squash=1.26, head=(-30, 0, 0))
    crush = P(lh=(0.12, 0.52, 0.30), rh=(-0.12, 0.52, 0.30), torso=(74, 0, 0), hips=(0, 0.24, 0.50), squash=0.74, head=(-36, 0, 0), lf=(0.26, 0.50, 0.115), rf=(-0.26, -0.32, 0.115))
    b.free("63214S", [K(0), K(startup, "snap", **grab), K(startup + active + 8, "out", **hoist), K(startup + active + 15, "snap", **crush), K(startup + active + 23, "io", **crush), K(startup + active + recovery, "back")])

    # NEW 22S Drop the Apple: poised dip to set a poisoned apple gently on the floor, smug rise
    startup, active, recovery = b.times("22S")
    dip = P(hips=(0, 0.06, 0.44), squash=0.84, torso=(46, -18, 0), head=(-10, 12, 10), lh=(0.06, 0.56, 0.18), lcurl=0.2, rh=(-0.24, -0.16, 0.92), lf=(0.18, 0.38, 0.115), rf=(-0.18, -0.34, 0.115))
    b.free("22S", [K(0), K(startup - 3, "out", **dip), K(startup + 2, "snap", **{**dip, "lh": (0.04, 0.64, 0.12), "lcurl": 0.0}), K(startup + active + 6, "io", **P(hips=(0, 0, 0.82), torso=(-8, -12, -6), head=(4, 10, 14))), K(startup + active + recovery, "back")])

    # Upgraded 22H Heigh Ho!: grounded poised whistle with two fingers to lips & regal gesture
    b.lunge(
        "22H",
        P(torso=(16, -18, 0), hips=(0, -0.02, 0.68), squash=0.86, lh=(0.02, 0.18, 1.42), head=(14, 0, 0)),
        P(torso=(-18, -26, 8), hips=(0.05, -0.04, 0.84), squash=1.18, lh=(0.04, 0.18, 1.60), rh=(-0.48, 0.12, 1.82), lf=(0.18, 0.32, 0.115), rf=(-0.18, -0.28, 0.115), head=(-26, -16, 14), rcurl=0.0),
    )

    b.attack(
        "throw",
        P(rh=(-0.20, 0.56, 1.30), lh=(0.20, 0.56, 1.30), torso=(16, 0, 0), rcurl=0.1, lcurl=0.1),
        P(rh=(-0.14, 0.58, 1.20), lh=(0.14, 0.58, 1.20), torso=(24, 0, 0), hips=(0, 0.14, 0.72)),
        P(rh=(-0.10, -0.34, 1.80), lh=(0.10, -0.34, 1.80), torso=(-46, 0, 0), hips=(0, -0.20, 0.74), squash=1.22, head=(-20, 0, 0)),
    )

    drop = P(spin=(-20, 0, 0), hips=(0, 0, 1.0), squash=1.28, rf=(-0.02, 0.60, 0.20), rfr=(30, 0), lf=(0.16, -0.20, 0.66), rh=(-0.62, -0.16, 1.70), lh=(0.62, -0.16, 1.70), rcurl=0.0, lcurl=0.0, head=(14, 0, 0))
    b.free("jD", [K(0, **P(**TUCK)), K(7, "out", **P(**{**TUCK, "rf": (-0.05, 0.20, 1.55)})), K(9, "snap", **drop), K(46, "lin", **drop)])

    ram = P(spin=(52, -30, 0), hips=(0, 0, 0.66), squash=1.18, rh=(-0.10, 0.20, 1.10), lh=(0.30, -0.50, 0.90), head=(-40, 30, 0), lf=(0.16, -0.20, 0.20), rf=(-0.14, -0.42, 0.34))
    total = sum(b.times("runH"))
    b.free("runH", [K(0), K(5, "out", **P(**{**CROUCH, "squash": 0.74})), K(8, "snap", **ram), K(total - 12, "lin", **ram), K(total, "back")])

    # Super: Poisoned Apple windmill flurry + enormous uppercut
    startup, active, recovery = b.times("super")
    keys = [K(0), K(startup - 1, "out", **P(rh=(-0.44, -0.44, 1.0), lh=(0.20, 0.3, 1.2), torso=(20, -70, 0), hips=(0, -0.2, 0.46), squash=0.68))]
    a_hit = P(rh=(-0.02, 0.82, 1.26), lh=(0.30, -0.3, 1.1), torso=(18, 34, 0), hips=(0, 0.26, 0.64), squash=1.16, lf=(0.18, 0.60, 0.115))
    b_hit = P(lh=(0.02, 0.82, 1.20), rh=(-0.30, -0.3, 1.1), torso=(18, -54, 0), hips=(0, 0.26, 0.66), squash=1.10, lf=(0.18, 0.60, 0.115))
    for i in range(4):
        keys.append(K(startup + 1 + i * 5, "snap", **(a_hit if i % 2 == 0 else b_hit)))
    keys += [
        K(startup + active - 4, "out", **P(rh=(-0.30, -0.3, 0.40), torso=(40, -60, 0), hips=(0, 0, 0.40), squash=0.62)),
        K(startup + active, "snap", **P(rh=(-0.04, 0.30, 2.30), hips=(0, 0.1, 1.40), squash=1.42, torso=(-30, 30, 0), head=(-40, 0, 0), lf=(0.12, 0.0, 0.62), rf=(-0.1, -0.2, 0.50))),
        K(startup + active + recovery // 2, "io", **P(rh=(-0.10, 0.0, 2.0), hips=(0, 0, 0.92), torso=(-14, 20, 0))),
        K(startup + active + recovery, "back"),
    ]
    b.free("super", keys)

    # KO (own clip for Mixamo rig)
    b.own["ko"] = clip(100, [
        K(0),
        K(6, "snap", **P(head=(-48, 0, 30), torso=(-34, 0, 14), hips=(0, -0.1, 0.92), squash=1.2, lh=(0.5, 0.1, 1.7), rh=(-0.5, -0.1, 1.6))),
        K(30, "io", **P(head=(-34, -20, 20), torso=(-22, -20, 8), rh=(-0.02, 0.14, 1.66), lh=(0.56, -0.1, 1.15), lcurl=0.0, hips=(0.04, -0.06, 0.82), lf=(0.10, 0.30, 0.45))),
        K(44, "io", **P(head=(-20, 0, -20), torso=(-10, 40, -14), rh=(-0.02, 0.14, 1.66), lh=(0.56, -0.1, 1.2), lcurl=0.0, spin=(0, 200, 0))),
        K(62, "in", **{**lying(squash=0.7), "spin": (lying()["spin"][0], 360, 0)}),
        K(70, "out", **{**lying(squash=1.12, hips=(0, -0.10, 0.30)), "spin": (lying()["spin"][0], 360, 0)}),
        K(80, "in", **{**lying(squash=0.9), "spin": (lying()["spin"][0], 360, 0)}),
        K(100, "io", **{**lying(rh=(-0.04, -0.20, 0.34), lh=(0.62, -0.3, 0.1)), "spin": (lying()["spin"][0], 360, 0)}),
    ], show=[0, 30, 44, 62, 100])

    # Performances (_perform)
    brow = dict(rh=(-0.02, 0.16, 1.68), re=(-1, 0.1, 0.2), rcurl=0.2)
    b.air("airHit", [
        (0, "snap", NP(spin=(-14, 0, 0), torso=(-36, -10, 10), head=(-46, 0, 20), hips=(0, -0.04, 0.95), squash=1.22, lh=(0.66, -0.2, 1.55), **brow, lf=(0.08, 0.34, 0.36), rf=(-0.06, 0.10, 0.20))),
        (14, "out", NP(spin=(-52, 24, 0), torso=(-30, -10, 8), head=(-30, -14, 20), lh=(0.74, -0.25, 1.30), **brow, lf=(0.05, 0.30, 0.40), rf=(-0.04, 0.02, 0.12), lfr=(40, 0), rfr=(50, 0))),
        (30, "io", NP(spin=(-80, -18, 0), torso=(-24, 0, -6), head=(-20, 14, -18), lh=(0.62, -0.45, 1.05), **brow, lf=(0.04, 0.20, 0.30), rf=(-0.03, -0.02, 0.10), lfr=(45, 0), rfr=(55, 0))),
        (44, "io", NP(spin=(-92, 20, 0), torso=(-16, 0, 0), head=(-10, -10, 14), lh=(0.50, -0.50, 0.90), **brow, lf=(0.05, 0.30, 0.34), rf=(-0.03, 0.04, 0.10), lfr=(45, 0), rfr=(55, 0))),
        (56, "out", NP(spin=(-88, 0, 0), hips=(0, -0.05, 0.55), torso=(-6, 0, 0), head=(6, 0, 0), lh=(0.34, -0.3, 0.80), rh=(-0.34, -0.3, 0.80), lf=(0.06, 0.24, 0.20), rf=(-0.04, 0.10, 0.12))),
    ], [(0, HURT), (30, dict(blink=1, open=0.3)), (56, dict(blink=1))])

    coffin = lie(lh=(0.03, -0.40, 0.36), rh=(-0.04, -0.44, 0.39), le=(1, 0, -0.2), re=(-1, 0, -0.2), lf=(-0.04, 0.66, 0.12), rf=(0.05, 0.62, 0.19), head=(8, 0, 0), lcurl=0.3, rcurl=0.3)
    wide = lie(lh=(0.70, -0.40, 0.08), rh=(-0.70, -0.40, 0.08), lf=(0.10, 0.62, 0.34), rf=(-0.10, 0.60, 0.12))
    b.put("down", [(0, "snap", {**wide, "squash": 0.78}), (7, "out", {**wide, "hips": (0, -0.10, 0.34), "squash": 1.12, "lf": (0.08, 0.50, 0.62)}), (14, "in", wide), (26, "io", coffin), (34, "io", coffin)], [(0, HURT), (14, dict(blink=1, open=0.3)), (26, dict(blink=1, smirk=0.6))])
    b.put("getup", [(0, "io", coffin), (7, "in", stiff(70)), (13, "io", stiff(34)), (17, "out", stiff(0)), (22, "out", NP(hips=(0.05, 0, 0.82), torso=(-6, -10, -10), head=(-10, 16, 22), lh=(0.22, -0.02, 0.98), rh=(-0.14, 0.02, 1.66)))], [(0, dict(blink=1)), (9, dict(blink=1)), (13, MEAN), (22, {**CALM, "angry": 0.6})], blend=(2, 6))

    sway = lambda s: NP(hips=(0.07 * s, -0.04, 0.82), torso=(-10, 10 * s, 14 * s), head=(-14, 8 * s, 24 * s), lh=(0.60, -0.1, 1.00), **brow, lf=(0.12, 0.14, 0.115), rf=(-0.12, -0.10, 0.115))
    b.put("ko", [(0, "snap", NP(head=(-50, 0, 28), torso=(-36, 0, 14), hips=(0, -0.1, 0.98), squash=1.24, lh=(0.6, 0.1, 1.75), rh=(-0.6, -0.1, 1.6), lf=(0.12, 0.3, 0.42))), (14, "out", NP(spin=(-20, 200, 0), hips=(0, -0.05, 1.10), lh=(0.7, -0.2, 1.4), **brow, lf=(0.04, 0.16, 0.42), rf=(-0.04, -0.06, 0.22))), (32, "lin", NP(spin=(0, 690, 0), hips=(0, -0.04, 0.95), lh=(0.6, -0.3, 1.2), **brow, lf=(0.08, 0.1, 0.24), rf=(-0.08, -0.04, 0.14))), (42, "in", {**sway(1), "spin": (0, 720, 0), "hips": (0.06, -0.05, 0.66), "squash": 0.86}), (58, "io", {**sway(-1), "spin": (0, 720, 0)}), (74, "io", {**sway(1), "spin": (0, 720, 0)}), (88, "io", {**sway(0), "spin": (0, 720, 0), "torso": (-18, 0, 0), "head": (-30, 0, 0)}), (96, "lin", {**stiff(10), "spin": (-10, 720, 0)}), (108, "in", {**stiff(48), "spin": (-48, 720, 0)}), (116, "in", {**coffin, "spin": (coffin["spin"][0], 720, 0), "squash": 0.82}), (124, "out", {**coffin, "spin": (coffin["spin"][0], 720, 0), "hips": (0, -0.10, 0.28), "squash": 1.1}), (132, "in", {**coffin, "spin": (coffin["spin"][0], 720, 0)}), (150, "io", {**coffin, "spin": (coffin["spin"][0], 720, 0)})], [(0, HURT), (32, dict(hurt=0.6, open=0.3)), (58, dict(wide=1, open=0.5)), (88, dict(blink=1, frown=1)), (116, dict(blink=1)), (150, dict(blink=1, smirk=1))])

    b.put("jump", [(0, "lin", NP(squash=1.16, lh=(0.34, 0.0, 1.00), rh=(-0.10, 0.2, 2.05), lf=(0.05, 0.10, 0.30), rf=(-0.05, -0.05, 0.14), lfr=(40, 0), rfr=(50, 0))), (20, "out", NP(torso=(-10, 10, 0), head=(-10, -6, 12), lh=(0.62, -0.1, 1.20), rh=(-0.40, 0.1, 1.80), lf=(0.06, 0.32, 0.55), rf=(-0.05, -0.14, 0.20), lfr=(40, 0), rfr=(50, 0)))], [(0, CALM), (20, CALM)], floor=False, blend=(3, 0))
    float_ = lambda s: NP(torso=(6, -6, 3 * s), head=(12, 0, 8 + 5 * s), lh=(0.66, 0.0, 1.20 + 0.07 * s), rh=(-0.66, 0.0, 1.20 - 0.07 * s), lcurl=0.15, rcurl=0.15, lf=(0.05, 0.06, 0.16 + 0.04 * s), rf=(-0.06, 0.20, 0.44 - 0.04 * s), lfr=(45, 0), rfr=(35, 0))
    b.put("fall", [(0, "io", float_(1)), (20, "io", float_(-1)), (40, "io", float_(1))], [(0, CALM), (40, CALM)], loop=True, floor=False, blend=(0, 0))

    haughty = NP(hips=(0.06, -0.04, 0.82), torso=(-6, -20, -8), head=(-8, 10, 16), lh=(0.20, -0.02, 0.98), le=(1, -0.1, 0), rh=(-0.50, 0.24, 1.20), rcurl=0.1, lf=(0.05, 0.14, 0.115), rf=(-0.14, -0.08, 0.115))
    turned = {**haughty, "spin": (0, 180, 0), "head": (-8, -60, 10), "rh": (-0.30, 0.0, 1.00)}
    clap = NP(hips=(0, 0, 0.70), torso=(18, -6, 0), head=(2, 0, 0), lh=(0.04, 0.42, 1.24), rh=(-0.04, 0.42, 1.24), le=(1, 0, -0.2), re=(-1, 0, -0.2), lcurl=0.9, rcurl=0.9, squash=0.94, lf=(0.24, 0.20, 0.115), rf=(-0.24, -0.16, 0.115))
    b.put("intro", [(0, "io", turned), (30, "io", {**turned, "head": (-10, -85, 16)}), (44, "in", {**turned, "hips": (0, 0, 0.68), "squash": 0.9}), (58, "out", {**haughty, "spin": (0, 360, 0), "rh": (-0.20, 0.02, 1.72), "lh": (0.62, 0, 1.2)}), (68, "out", NP(spin=(0, 360, 0), lh=(0.62, 0.1, 1.25), rh=(-0.62, 0.1, 1.25), torso=(-10, 0, 0), squash=1.08)), (74, "snap", {**clap, "spin": (0, 360, 0)}), (84, "out", {**clap, "spin": (0, 360, 0), "lh": (0.05, 0.40, 1.26), "rh": (-0.05, 0.40, 1.26)}), (96, "io", {**haughty, "spin": (0, 360, 0)}), (110, "io", {**haughty, "spin": (0, 360, 0)})], [(0, dict(blink=1)), (30, CALM), (58, {**GRIN, "blink": 1}), (74, MEAN), (96, CALM)], blend=(0, 10))
    hold = NP(hips=(0.05, -0.03, 0.84), torso=(-4, -26, -10), head=(8, 16, 18), lh=(0.06, 0.30, 1.54), le=(1, 0, -1), rh=(-0.34, -0.04, 0.96), lcurl=0.45, lf=(0.04, 0.16, 0.115), rf=(-0.16, -0.10, 0.115))
    crown = NP(hips=(0, 0, 0.66), squash=0.9, torso=(-24, 0, 0), head=(-40, 0, 0), lh=(0.72, 0.0, 1.55), rh=(-0.72, 0.0, 1.55), lcurl=0.0, rcurl=0.0, lf=(0.28, 0.24, 0.115), rf=(-0.28, -0.20, 0.115))
    b.put("superIntro", [(0, "io", haughty), (16, "out", hold), (30, "io", {**hold, "head": (-4, 8, -14)}), (40, "in", {**hold, "lh": (0.04, 0.18, 1.62), "head": (-26, 0, 0)}), (48, "snap", crown), (66, "lin", {**crown, "squash": 1.04, "hips": (0, 0, 0.62)})], [(0, CALM), (16, CALM), (30, {**CALM, "blink": 1}), (40, dict(kiss=1, blink=1)), (48, SHOUT), (66, SHOUT)], blend=(2, 0), floor=False)

    throne = NP(hips=(0, -0.20, 0.56), torso=(-14, -18, 0), head=(-6, 10, 14), lh=(0.40, -0.20, 0.82), rh=(-0.20, 0.26, 1.34), lf=(-0.10, 0.34, 0.46), lk=(-0.2, 1, 0.3), rf=(-0.16, 0.20, 0.115), lcurl=0.2, rcurl=0.2)
    flip = NP(hips=(0.06, 0, 0.84), torso=(-12, 20, 12), head=(-20, -20, -24), rh=(-0.34, -0.1, 1.80), lh=(0.20, -0.02, 0.98))
    kiss = NP(hips=(-0.04, 0.02, 0.82), torso=(6, -30, 0), head=(2, 10, 14), lh=(0.03, 0.30, 1.52), rh=(-0.20, -0.02, 0.96))
    b.put("win", [(0, "io", haughty), (16, "out", flip), (30, "io", {**flip, "rh": (-0.62, -0.2, 1.45), "head": (4, 14, 16)}), (46, "io", haughty), (58, "io", kiss), (74, "out", {**kiss, "lh": (0.10, 0.70, 1.40), "lcurl": 0.0}), (90, "io", {**haughty, "spin": (0, 360, 0)}), (104, "out", {**throne, "spin": (0, 360, 0)}), (132, "io", {**throne, "spin": (0, 360, 0), "head": (6, -14, -12)}), (170, "io", {**throne, "spin": (0, 360, 0)})], [(0, CALM), (16, {**CALM, "blink": 1}), (46, CALM), (58, dict(kiss=1, blink=1)), (74, dict(kiss=1)), (90, GRIN), (132, {**CALM, "blink": 1}), (170, CALM)], blend=(6, 0))

    return b.own, b.perf
