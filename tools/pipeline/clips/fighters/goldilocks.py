"""Goldilocks: bouncy, bratty spacing fighter with an oversized wooden spoon and Bear assists."""
from .._helpers import (
    Builder, CROUCH, K, F, TUCK, TUCKED_AIR, boost, clip, expressions_for, lie, lying,
    NEUTRAL as N,
)


def P(**over):
    return {**N, **over}


def fall_pose(ph):
    import math
    s = math.sin(ph * math.tau)
    c = math.cos(ph * math.tau)
    return dict(
        spin=(-40 - 10 * s, 0, 6 * s), hips=(0, -0.05, 0.92), torso=(-14, -10, 0), head=(-26, -10, 14 * s),
        lh=(0.42, 0.20 + 0.1 * s, 1.35 + 0.08 * c), rh=(-0.40, 0.14 - 0.1 * s, 1.30 - 0.08 * c),
        lcurl=0.05, lf=(0.16, 0.34 + 0.08 * c, 0.45), rf=(-0.14, 0.20 - 0.08 * c, 0.30),
        spoon=(-0.8, 0.3 * s, 0.5), flare=38,
    )


def build(moves, hand=None):
    b = Builder(moves, "goldilocks")
    HAND = hand or {}
    GRIN, SHOUT, CALM, HURT, SHUT, MEAN = expressions_for("goldilocks")

    # Quick normals, reactions, and movement clips from Goldilocks' hand-keyed set
    for slot in ("5L", "2L", "jL", "block", "crouchBlock", "backdash", "crouch", "prejump", "jump", "land", "getup"):
        if slot in HAND:
            b.own[slot] = HAND[slot]

    # Heavy & special attacks: exaggerated anticipation, snap, squash/stretch, and oversized spoon
    for slot in ("5H", "2H", "jH"):
        if slot in HAND:
            b.own[slot] = boost(HAND[slot], 1.25, 1.55, 1.65)
    for slot in ("5S", "6S", "4S", "2S", "236S", "super"):
        if slot in HAND:
            b.own[slot] = boost(HAND[slot], 1.38, 1.95, 2.45)
    for slot in ("hit", "hitHeavy"):
        if slot in HAND:
            b.own[slot] = boost(HAND[slot], 1.25, 1.6, 1.0)
    for slot in ("airHit", "down"):
        if slot in HAND:
            b.own[slot] = HAND[slot]
    for slot in ("win", "taunt"):
        if slot in HAND:
            b.own[slot] = boost(HAND[slot], 1.3, 1.4, 1.5)

    # Upgraded Throw: deep scoop with the spoon, pause on lift, violent overhead fling
    b.attack(
        "throw",
        dict(rh=(-0.16, 0.44, 1.18), spoon=(0.5, 0.85, 0.2), lh=(0.14, 0.48, 1.20), lcurl=0.2, torso=(14, -14, 0), hips=(0, 0.12, 0.72), squash=0.90),
        dict(rh=(-0.04, 0.60, 1.12), spoon=(0.8, 0.55, 0.0), lh=(0.06, 0.58, 1.12), lcurl=0.9, torso=(26, 0, 0), hips=(0, 0.22, 0.66), lf=(0.16, 0.52, 0.115), spoonscale=1.45),
        dict(rh=(-0.22, -0.26, 1.64), spoon=(-0.4, -0.85, 0.3), lh=(-0.02, -0.14, 1.56), lcurl=0.8, torso=(-30, -48, 0), hips=(0, -0.12, 0.84), squash=1.16, spoonscale=1.65, head=(8, -6, -8)),
        wind_at=0.6,
    )

    # 63214S Papa Ride: coiled crouch leap onto Papa Bear, galloping spoon sabre, spinning dismount
    def rider(lean, arm, bob):
        return dict(
            hips=(0, 0.02, 0.74 + bob), hiprot=(0, 0, 0), torso=(lean, -10, 0), head=(-lean * 0.6, -6, 0), squash=1.0 - bob,
            lf=(0.36, 0.26, 0.40), rf=(-0.36, 0.26, 0.40), lk=(0.8, 1.0, 0.0), rk=(-0.8, 1.0, 0.0),
            lh=(0.12, 0.42, 0.98), lcurl=1.0, rh=arm, spoon=(-0.2, -0.3 + bob * 6, 1.0), spoonscale=2.2, flare=50,
        )

    startup, active, recovery = b.times("63214S")
    keys = [
        K(0),
        K(5, "out", hips=(0, 0, 0.52), squash=0.70, torso=(32, -14, 0), lh=(0.4, -0.2, 1.0), rh=(-0.4, -0.2, 1.0)),
        K(11, "out", hips=(0, 0, 1.08), squash=1.32, lf=(0.3, 0.1, 0.55), rf=(-0.3, 0.1, 0.55), lh=(0.5, 0, 1.7), rh=(-0.5, 0, 1.7)),
        K(startup, "in", **rider(-10, (-0.34, -0.06, 1.90), 0.0)),
    ]
    for i in range(startup + 7, startup + active, 7):
        high = (i - startup) // 7 % 2
        keys.append(K(i, "io", **rider(18 if high else -4, (-0.3, 0.3 if high else -0.12, 1.86), 0.07 if high else -0.04)))
    keys += [
        K(startup + active, "out", **rider(-24, (-0.34, -0.1, 1.92), 0.1)),
        K(startup + active + 9, "out", hips=(0, -0.1, 1.15), squash=1.22, spin=(-360, 0, 0), lf=(0.2, 0.2, 0.6), rf=(-0.2, 0.0, 0.6), lh=(0.5, 0, 1.6), rh=(-0.5, 0, 1.6)),
        K(startup + active + 17, "in", hips=(0, 0, 0.56), squash=0.74, spin=(-360, 0, 0)),
        K(startup + active + recovery, "back", spin=(-360, 0, 0)),
    ]
    b.free("63214S", keys, [F(0, smile=1), F(10, browsangry=1), F(startup + active, browsangry=1), F(startup + active + recovery, smile=1)])

    # 22S Mama Bear: big intake, full-body shout cupping mouth
    b.lunge(
        "22S",
        dict(torso=(-28, -10, 0), hips=(0, -0.14, 0.86), squash=1.15, lh=(0.12, 0.14, 1.42), rh=(-0.12, 0.14, 1.42), head=(-20, 0, 0)),
        dict(torso=(44, -4, 0), hips=(0, 0.20, 0.60), squash=0.80, lh=(0.10, 0.46, 1.30), rh=(-0.10, 0.46, 1.30), lcurl=0.1, head=(-30, -4, 0), spoon=(-0.9, -0.2, 0.2), lf=(0.18, 0.48, 0.115), rf=(-0.16, -0.40, 0.14)),
    )

    # 22H Baby Bear: low wind-up -> floor bowling heave
    b.lunge(
        "22H",
        dict(torso=(-10, -42, 0), hips=(0, -0.10, 0.74), lh=(0.30, -0.36, 1.10), head=(8, -10, 0)),
        dict(torso=(52, -10, 0), hips=(0, 0.22, 0.46), squash=0.84, lh=(0.08, 0.60, 0.40), lcurl=0.0, head=(-28, -6, 0), lf=(0.16, 0.50, 0.115), rf=(-0.20, -0.42, 0.16)),
    )

    # jD Spoon Dive: air tuck -> spoon-surfing descent
    b.free(
        "jD",
        [
            K(0, **TUCK),
            K(7, "out", **{**TUCK, "rh": (-0.20, -0.20, 1.60), "spoon": (0.0, -0.8, 0.6), "spoonscale": 1.6, "torso": (-30, -20, 0)}),
            K(9, "snap", spin=(34, 0, 0), hips=(0, 0, 0.95), squash=1.32, rh=(-0.06, 0.55, 0.80), lh=(0.10, 0.50, 0.86), lcurl=0.9, spoon=(0.0, 0.75, -0.66), spoonscale=2.8, lf=(0.12, -0.30, 0.80), rf=(-0.12, -0.42, 0.62), head=(-24, 0, 0), flare=60),
            K(46, "lin", spin=(34, 0, 0), hips=(0, 0, 0.95), squash=1.32, rh=(-0.06, 0.55, 0.80), lh=(0.10, 0.50, 0.86), lcurl=0.9, spoon=(0.0, 0.75, -0.66), spoonscale=2.8, lf=(0.12, -0.30, 0.80), rf=(-0.12, -0.42, 0.62), head=(-24, 0, 0), flare=60),
        ],
        [F(0, browsangry=1)],
    )

    # runH Bowl Over: low crouch launch -> head-first diving tackle
    dive = dict(spin=(78, 0, 0), hips=(0, 0, 0.80), squash=1.24, lh=(0.22, 0.10, 1.95), rh=(-0.22, 0.10, 1.95), lcurl=0.0, spoon=(0.0, 0.3, 1.0), spoonscale=2.0, lf=(0.20, -0.14, 0.20), rf=(-0.18, -0.20, 0.34), head=(-58, 0, 0), flare=55)
    total = sum(b.times("runH"))
    b.free("runH", [K(0), K(5, "out", **{**CROUCH, "squash": 0.72}), K(8, "snap", **dive), K(total - 12, "lin", **dive), K(total, "back")], [F(0, browsangry=1), F(8, smile=1)])

    # Performances (_perform)
    b.air("airHit", [
        (0, "snap", P(spin=(-16, 0, 0), torso=(-34, -10, 0), head=(-48, -10, 24), hips=(0, -0.05, 0.92), squash=1.24, lh=(0.60, 0.05, 1.65), rh=(-0.64, -0.10, 1.55), lf=(0.22, 0.46, 0.45), rf=(-0.14, 0.10, 0.20), flare=45, spoonscale=1.6)),
        (12, "out", P(spin=(-90, 0, 8), torso=(-20, 0, 0), head=(-20, 0, 16), lh=(0.75, 0.1, 1.45), rh=(-0.75, -0.2, 1.20), lf=(0.50, 0.40, 0.55), rf=(-0.46, -0.05, 0.30), squash=1.14, flare=60, spoonscale=1.5)),
        (26, "lin", P(spin=(-215, 0, -10), torso=(14, 0, 0), head=(20, 0, -20), lh=(0.62, 0.3, 1.70), rh=(-0.62, -0.3, 0.85), lf=(0.44, -0.20, 0.50), rf=(-0.34, 0.50, 0.55), flare=62, spoonscale=1.4)),
        (42, "lin", P(spin=(-350, 0, 6), torso=(26, 0, 0), head=(10, 0, 14), lh=(0.55, 0.35, 1.35), rh=(-0.55, 0.25, 1.30), **TUCKED_AIR, flare=50)),
        (56, "out", P(spin=(-395, 0, 0), hips=(0, -0.05, 0.50), torso=(20, 0, 0), head=(26, 0, 0), lh=(0.56, 0.2, 1.3), rh=(-0.56, 0.2, 1.25), lf=(0.24, 0.62, 0.62), rf=(-0.24, 0.55, 0.52), lfr=(-10, 0), rfr=(-10, 0), flare=55)),
    ], [(0, HURT), (26, HURT), (56, HURT)])

    seat = P(hips=(0, -0.06, 0.19), torso=(-12, -6, 0), head=(20, 0, 14), squash=0.76, lf=(0.32, 0.60, 0.30), rf=(-0.32, 0.56, 0.30), lh=(0.44, -0.14, 0.70), rh=(-0.44, -0.14, 0.70), lcurl=0.0, flare=55, spoon=(-1.0, 0.1, 0.2))
    legsup = lie(lf=(0.20, 0.10, 0.92), rf=(-0.20, -0.02, 0.86), lh=(0.60, -0.45, 0.08), rh=(-0.60, -0.45, 0.10), head=(30, 0, 0))
    splat = lie(lf=(0.52, 0.40, 0.12), rf=(-0.30, 0.10, 0.60), lh=(0.66, -0.55, 0.10), rh=(-0.60, -0.10, 0.10), head=(6, 0, 30))
    b.put("down", [(0, "snap", seat), (7, "out", {**seat, "hips": (0, -0.08, 0.36), "squash": 1.14, "head": (-18, 0, -10)}), (14, "in", legsup), (19, "out", {**legsup, "hips": (0, -0.10, 0.27), "squash": 1.08}), (27, "io", splat), (34, "io", splat)], [(0, HURT), (20, HURT), (34, SHUT)])
    b.put("getup", [(0, "io", splat), (6, "in", lie(lf=(0.16, -0.40, 1.00), rf=(-0.16, -0.44, 0.96), lh=(0.36, -0.60, 0.10), rh=(-0.36, -0.60, 0.10))), (11, "out", P(hips=(0, -0.02, 0.44), torso=(34, 0, 0), head=(-16, 0, 0), squash=0.82, lf=(0.20, 0.24, 0.12), rf=(-0.20, -0.14, 0.12), lh=(0.34, 0.45, 0.80), rh=(-0.34, 0.45, 0.85))), (16, "out", P(hips=(0, 0, 1.08), torso=(-12, -10, 0), squash=1.2, lf=(0.16, 0.20, 0.46), rf=(-0.16, -0.16, 0.40), lh=(0.55, 0.1, 1.55), rh=(-0.45, 0.2, 1.75), spoon=(0, -0.1, 1), flare=40)), (22, "in", P(squash=0.92, hips=(0, 0, 0.72)))], [(0, HURT), (11, MEAN), (22, MEAN)], blend=(2, 6))

    sleep = P(spin=(-8, 0, 82), hips=(0, -0.05, 0.25), torso=(38, 0, 0), head=(18, 0, -10), squash=0.96, lf=(0.12, 0.46, 0.42), rf=(-0.06, 0.36, 0.34), lk=(0.2, 1.0, 0.2), rk=(-0.2, 1.0, 0.2), lh=(0.08, 0.42, 1.12), rh=(-0.04, 0.34, 1.00), lcurl=0.5, spoon=(0.1, -0.2, 1.0), flare=26)
    daze = lambda s: {**seat, "lf": (0.34, 0.66, 0.13), "rf": (-0.34, 0.62, 0.13), "head": (10, 16 * s, 20 * s), "torso": (-4, 8 * s, 6 * s), "lh": (0.40, 0.10, 0.55), "rh": (-0.40, 0.08, 0.55), "squash": 0.95}
    b.put("ko", [(0, "snap", P(torso=(-46, -10, 0), head=(-60, -20, 26), hips=(0, -0.08, 1.02), squash=1.34, lh=(0.62, 0.1, 1.75), rh=(-0.62, -0.1, 1.7), lf=(0.34, 0.34, 0.55), rf=(-0.3, -0.16, 0.5), flare=55, spoonscale=1.7)), (16, "out", P(spin=(-240, 0, 14), hips=(0, -0.05, 1.05), lh=(0.7, 0.2, 1.6), rh=(-0.7, -0.2, 1.3), **TUCKED_AIR, flare=62, spoonscale=1.6)), (32, "lin", P(spin=(-600, 0, -8), hips=(0, -0.05, 0.85), lh=(0.7, -0.2, 1.3), rh=(-0.7, 0.2, 1.6), **TUCKED_AIR, flare=60)), (40, "in", {**seat, "spin": (-720, 0, 0)}), (48, "out", {**seat, "spin": (-720, 0, 0), "hips": (0, -0.08, 0.42), "squash": 1.14}), (56, "in", {**daze(1), "spin": (-720, 0, 0)}), (70, "io", {**daze(-1), "spin": (-720, 0, 0)}), (84, "io", {**daze(1), "spin": (-720, 0, 0)}), (96, "io", {**daze(0), "spin": (-720, 0, 0), "head": (-28, 0, 0), "torso": (-18, 0, 0)}), (112, "in", {**sleep, "spin": (-728, 0, 82)}), (120, "out", {**sleep, "spin": (-728, 0, 82), "squash": 1.05}), (150, "io", {**sleep, "spin": (-728, 0, 82), "squash": 0.93})], [(0, HURT), (40, HURT), (56, dict(frown=1)), (96, GRIN), (112, SHUT), (150, SHUT)])

    b.put("jump", [(0, "lin", P(hips=(0, 0, 0.82), squash=1.14, lh=(0.5, 0.1, 1.5), rh=(-0.34, 0.2, 1.8), lf=(0.14, 0.14, 0.42), rf=(-0.12, -0.14, 0.14), spoon=(0, -0.3, 1))), (20, "out", P(hips=(0, 0, 0.92), squash=1.0, torso=(8, -10, 0), lh=(0.62, 0.15, 1.35), rh=(-0.3, 0.1, 1.95), lf=(0.16, 0.28, 0.55), rf=(-0.14, -0.10, 0.36), spoon=(0.2, -0.6, 0.8), flare=36))], [(0, GRIN), (20, GRIN)], floor=False, blend=(3, 0))
    drift = lambda s: P(hips=(0, 0, 0.90), torso=(10, -8, 4 * s), head=(14, 0, 6 * s), lh=(0.50, 0.12, 0.98 + 0.05 * s), rh=(-0.50, 0.08, 1.45 - 0.05 * s), lf=(0.10, 0.26 + 0.05 * s, 0.50), rf=(-0.12, -0.06, 0.20 + 0.04 * s), spoon=(-0.2, -0.2, 1), flare=58)
    b.put("fall", [(0, "io", drift(1)), (16, "io", drift(-1)), (32, "io", drift(1))], [(0, CALM), (32, CALM)], loop=True, floor=False, blend=(0, 0))

    taste = P(hips=(0, -0.02, 0.62), torso=(16, -20, 0), head=(12, -14, -8), rh=(-0.04, 0.22, 1.36), spoon=(0.55, -0.1, 0.8), lh=(0.30, 0.0, 0.92), lf=(0.18, 0.20, 0.115))
    twirl = lambda a, z: P(hips=(0, 0, z), spin=(0, a, 0), lh=(0.6, 0, 1.3), rh=(-0.5, 0.1, 1.5), spoon=(-0.8, 0.0, 0.6), spoonscale=1.4, lf=(0.10, 0.10, 0.20), rf=(-0.10, -0.10, 0.115), flare=58)
    point = P(hips=(0, 0.06, 0.78), torso=(6, -34, -6), head=(-2, 4, 14), rh=(-0.06, 0.74, 1.30), spoon=(0.05, 1.0, 0.18), spoonscale=1.5, lh=(0.20, 0.03, 0.94), squash=1.04, lf=(0.16, 0.36, 0.115), rf=(-0.18, -0.26, 0.115))
    b.put("intro", [(0, "io", taste), (20, "io", {**taste, "rh": (-0.03, 0.18, 1.44), "head": (-14, -10, -10)}), (34, "io", {**taste, "rh": (-0.20, 0.4, 1.1), "head": (8, -6, 16), "torso": (-8, -10, 0)}), (44, "in", {**taste, "hips": (0, 0, 0.55), "squash": 0.82}), (54, "out", twirl(180, 1.05)), (64, "lin", twirl(360, 0.92)), (72, "snap", {**point, "spin": (0, 360, 0)}), (110, "io", {**point, "spin": (0, 360, 0), "hips": (0, 0.06, 0.80)})], [(0, CALM), (20, SHUT), (34, GRIN), (72, MEAN), (80, {**GRIN, "browsangry": 1})], blend=(0, 10))
    raise_ = P(hips=(0, 0, 1.10), squash=1.30, torso=(-26, 0, 0), head=(-30, 0, 0), lh=(0.06, -0.06, 2.10), rh=(-0.06, -0.06, 2.10), spoon=(0, -0.45, 1.0), spoonscale=2.9, lf=(0.16, 0.22, 0.45), rf=(-0.16, -0.24, 0.36), flare=55)
    b.put("superIntro", [(0, "io", P()), (12, "out", P(hips=(0, -0.05, 0.45), squash=0.68, torso=(40, -30, 0), rh=(-0.4, -0.35, 0.8), lh=(0.2, 0.3, 0.9), spoonscale=1.4)), (22, "snap", raise_), (44, "lin", {**raise_, "hips": (0, 0, 1.18), "spoonscale": 3.2}), (50, "snap", {**point, "spoonscale": 2.4, "hips": (0, 0.1, 0.66), "torso": (20, -40, 0)}), (66, "io", {**point, "spoonscale": 2.0, "hips": (0, 0.1, 0.66), "torso": (20, -40, 0)})], [(0, CALM), (12, MEAN), (22, SHOUT), (66, {**SHOUT, "browsangry": 1})], blend=(2, 0), floor=False)

    skip = lambda s: P(hips=(0.05 * s, 0, 0.98), squash=1.1, torso=(-6, 14 * s, 10 * s), head=(-8, 0, -18 * s), lh=(0.55, 0.1, 1.35 + 0.3 * s), rh=(-0.55, 0.1, 1.35 - 0.3 * s), lf=(0.16, 0.12, 0.45 if s > 0 else 0.115), rf=(-0.16, -0.06, 0.45 if s < 0 else 0.115), spoon=(-0.4 * s, -0.2, 1), flare=46)
    bow = P(hips=(0, -0.06, 0.66), torso=(52, -10, 0), head=(-22, 0, 8), lh=(0.62, -0.25, 1.15), rh=(-0.55, 0.3, 0.75), spoon=(-1, 0.3, 0.1), lf=(0.06, 0.30, 0.115), rf=(-0.14, -0.30, 0.16))
    b.put("win", [(0, "io", P()), (14, "out", skip(1)), (28, "io", skip(-1)), (42, "io", skip(1)), (56, "io", skip(-1)), (68, "in", P(hips=(0, 0, 0.55), squash=0.78)), (80, "out", twirl(180, 1.2)), (92, "lin", twirl(540, 1.15)), (102, "in", {**bow, "spin": (0, 720, 0)}), (130, "io", {**bow, "spin": (0, 720, 0), "torso": (60, -10, 0)}), (146, "snap", {**point, "spin": (0, 720, 0)}), (170, "io", {**point, "spin": (0, 720, 0)})], [(0, GRIN), (68, MEAN), (102, SHUT), (130, SHUT), (146, GRIN)], blend=(6, 0))

    return b.own, b.perf
