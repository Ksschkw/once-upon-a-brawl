"""Sleeping Beauty (Star): fights half-asleep; pillow.py re-poses her arms around the pillow."""
from .._helpers import (
    Builder, CROUCH, GUARD, K, F, TUCK, clip, expressions_for, lie, lying, NEUTRAL as N,
)


def P(**over):
    return {**GUARD, **over}


def NP(**over):
    return {**N, **over}


def build(moves, hand=None):
    b = Builder(moves, "star")
    GRIN, SHOUT, CALM, HURT, SHUT, MEAN = expressions_for("star")

    # pillow.py selects striking arm via whichever hand is further forward (-Y -> +f in our DSL) at `startup`.
    # Normals
    b.attack(
        "5L",
        P(lh=(0.24, -0.10, 1.18), torso=(-10, -28, 0), hips=(0, -0.08, 0.78), squash=0.96),
        P(lh=(0.04, 0.72, 1.24), torso=(16, -48, 0), hips=(0, 0.14, 0.74), lf=(0.18, 0.44, 0.115)),
        wind_at=0.62,
    )
    b.attack(
        "2L",
        P(**{**CROUCH, "lf": (0.18, -0.06, 0.22), "lh": (0.12, 0.30, 0.70)}),
        P(**{**CROUCH, "lf": (0.08, 0.80, 0.14), "lh": (0.10, 0.50, 0.68), "torso": (-18, -20, 0)}),
        wind_at=0.62,
    )
    # 5H Pillow Smash (SWUNG): heavy two-handed overhead heave -> crushing downward pillow slam
    b.attack(
        "5H",
        P(rh=(-0.10, -0.24, 1.88), lh=(0.10, -0.24, 1.88), torso=(-34, -18, 0), hips=(0, -0.16, 0.88), squash=1.14),
        P(rh=(-0.02, 0.74, 0.92), lh=(0.04, 0.70, 0.92), torso=(54, 12, 0), hips=(0, 0.28, 0.56), squash=0.76, lf=(0.20, 0.56, 0.115), rf=(-0.18, -0.30, 0.115)),
        P(rh=(-0.04, 0.58, 0.62), lh=(0.06, 0.54, 0.62), torso=(62, 16, 0), hips=(0, 0.26, 0.52), squash=0.84, lf=(0.20, 0.56, 0.115)),
        wind_at=0.70,
    )
    # 2H Big Stretch (TUCKED): deep curled snooze -> explosive upward wake-up stretch
    b.attack(
        "2H",
        P(**{**CROUCH, "hips": (0, 0, 0.42), "torso": (44, -20, 0), "lh": (0.20, 0.20, 0.60), "squash": 0.70}),
        P(lh=(0.04, 0.38, 2.15), rh=(-0.34, -0.10, 1.15), hips=(0, 0.10, 1.04), squash=1.36, torso=(-28, 12, 0), lf=(0.14, 0.22, 0.16), rf=(-0.14, -0.16, 0.20)),
        P(lh=(0.24, 0.10, 1.98), rh=(-0.34, -0.10, 1.15), hips=(0, 0.06, 0.96), squash=1.12, torso=(-22, 16, 0)),
    )
    b.attack("jL", P(**{**TUCK, "lh": (0.26, -0.05, 1.24)}), P(**{**TUCK, "lh": (0.04, 0.68, 1.08), "lf": (0.08, 0.74, 0.56), "torso": (-20, -24, 0)}))
    # jH Pillow Drop (SWUNG): aerial wind-up -> heavy downward pillow slam
    b.attack(
        "jH",
        P(**{**TUCK, "rh": (-0.08, -0.18, 1.90), "lh": (0.08, -0.18, 1.90), "torso": (-38, 0, 0), "squash": 1.18}),
        P(**{**TUCK, "rh": (-0.02, 0.66, 0.66), "lh": (0.04, 0.62, 0.66), "torso": (58, 0, 0), "squash": 0.80}),
    )

    # Specials
    # 5S Power Nap (counter): hugs pillow tight while snoozing upright
    startup, active, recovery = b.times("5S")
    nap_guard = P(hips=(0, -0.08, 0.70), squash=0.88, torso=(20, -10, 0), lf=(0.18, 0.26, 0.115), rf=(-0.18, -0.22, 0.115))
    b.free("5S", [K(0), K(startup, "snap", **nap_guard), K(startup + active, "io", **{**nap_guard, "squash": 0.92}), K(startup + active + recovery, "back")])

    # 6S Stumble Headbutt (TUCKED): trips forward off-balance, leads with forehead
    b.attack(
        "6S",
        P(hips=(0, -0.22, 0.78), torso=(-34, -10, 0), lh=(0.28, 0.20, 1.04), squash=1.16, lf=(0.16, 0.10, 0.115), rf=(-0.16, -0.34, 0.18)),
        P(hips=(0, 0.44, 0.64), torso=(74, 0, 0), lh=(0.06, 0.54, 1.02), squash=0.82, lf=(0.18, 0.68, 0.115), rf=(-0.16, -0.44, 0.24)),
        wind_at=0.72,
    )

    # 4S Lean Away: sudden drowsy limbo lean backwards
    startup, active, recovery = b.times("4S")
    limbo = P(hips=(0, -0.22, 0.66), torso=(-52, -14, 0), squash=0.88, lf=(0.18, 0.34, 0.115), rf=(-0.18, -0.26, 0.115))
    b.free("4S", [K(0), K(startup + 2, "snap", **limbo), K(startup + active + 8, "io", **limbo), K(startup + active + recovery, "back")])

    # 2S Startled Wake (TUCKED): curls low -> explosive startled rising uppercut with spin
    low = P(**{**CROUCH, "hips": (0, 0, 0.42), "torso": (40, -30, 0), "squash": 0.66})
    wake = lambda a: P(spin=(0, a, 0), lh=(0.04, 0.34, 2.25), rh=(-0.38, -0.1, 1.0), hips=(0, 0.05, 1.48), squash=1.40, torso=(-24, 20, 0), lf=(0.12, 0.14, 0.72), rf=(-0.14, -0.16, 0.52))
    startup, active, recovery = b.times("2S")
    b.free("2S", [K(0), K(startup - 1, "out", **low), K(startup + 2, "snap", **wake(140)), K(startup + active, "lin", **wake(360)), K(startup + active + recovery // 2, "io", **P(spin=(0, 360, 0), hips=(0, 0, 0.96))), K(startup + active + recovery, "in", spin=(0, 360, 0))])

    # 236S Pillow Toss (THROWN): winds pillow far behind right shoulder -> big lob forward
    b.attack(
        "236S",
        P(rh=(-0.38, -0.44, 1.48), lh=(0.24, 0.24, 1.12), torso=(-18, -72, 0), hips=(0, -0.22, 0.68), squash=0.84, lf=(0.20, 0.32, 0.115), rf=(-0.20, -0.26, 0.115)),
        P(rh=(-0.02, 0.84, 1.38), lh=(0.30, -0.34, 1.00), torso=(38, 42, 0), hips=(0, 0.30, 0.72), squash=1.18, lf=(0.22, 0.58, 0.115), rf=(-0.20, -0.36, 0.16)),
        wind_at=0.78,
    )

    # 63214S Nightmare Hug (TUCKED): wide sleepy arms reach -> deep squeeze & roll slam
    startup, active, recovery = b.times("63214S")
    reach = P(lh=(0.32, 0.70, 1.24), rh=(-0.32, 0.56, 1.24), torso=(26, 0, 0), hips=(0, 0.22, 0.66), lf=(0.20, 0.46, 0.115), rf=(-0.20, -0.24, 0.115))
    hoist = P(lh=(0.14, 0.10, 2.05), rh=(-0.14, 0.05, 2.05), torso=(-32, 0, 0), hips=(0, 0, 0.96), squash=1.26)
    drop_hug = P(lh=(0.18, 0.44, 0.32), rh=(-0.18, 0.40, 0.32), torso=(76, 0, 0), hips=(0, 0.22, 0.46), squash=0.72, lf=(0.26, 0.48, 0.115), rf=(-0.26, -0.30, 0.115))
    b.free("63214S", [K(0), K(startup, "snap", **reach), K(startup + active + 7, "out", **hoist), K(startup + active + 14, "snap", **drop_hug), K(startup + active + 22, "io", **drop_hug), K(startup + active + recovery, "back")])

    # jD Pillow Plunge (SWUNG) & runH Sleep Charge (TUCKED)
    plunge = P(spin=(40, 0, 0), hips=(0, 0, 0.96), squash=1.28, rh=(-0.02, 0.68, 0.74), lh=(0.04, 0.64, 0.74), lf=(0.14, -0.22, 0.44), rf=(-0.14, -0.32, 0.38))
    b.free("jD", [K(0, **P(**TUCK)), K(7, "out", **P(**{**TUCK, "rh": (-0.08, -0.2, 1.8), "lh": (0.08, -0.2, 1.8)})), K(9, "snap", **plunge), K(46, "lin", **plunge)])

    charge = P(spin=(52, 0, 0), hips=(0, 0, 0.68), squash=1.22, lh=(0.04, 0.66, 1.24), rh=(-0.34, -0.30, 0.92), lf=(0.16, -0.20, 0.22), rf=(-0.16, -0.38, 0.30))
    total = sum(b.times("runH"))
    b.free("runH", [K(0), K(5, "out", **P(**{**CROUCH, "squash": 0.72})), K(8, "snap", **charge), K(total - 12, "lin", **charge), K(total, "back")])

    # Super: Sweet Dreams (SWUNG): yawn wind-up -> alternating pillow bashes -> giant leaping slam
    startup, active, recovery = b.times("super")
    s_wind = P(hips=(0, -0.18, 0.56), torso=(-24, -40, 0), rh=(-0.22, -0.28, 1.76), lh=(0.18, -0.24, 1.72), squash=0.76)
    s_l = P(rh=(-0.02, 0.80, 1.18), lh=(0.04, 0.76, 1.18), torso=(36, 26, 0), hips=(0, 0.26, 0.66), squash=1.18, lf=(0.18, 0.58, 0.115))
    s_r = P(lh=(0.02, 0.80, 1.18), rh=(-0.04, 0.76, 1.18), torso=(36, -30, 0), hips=(0, 0.26, 0.66), squash=1.14, lf=(0.18, 0.58, 0.115))
    keys = [K(0), K(startup - 1, "out", **s_wind)]
    for i in range(4):
        keys.append(K(startup + 1 + i * 6, "snap", **(s_l if i % 2 == 0 else s_r)))
    keys += [
        K(startup + active - 4, "out", **P(hips=(0, 0, 1.32), squash=1.34, torso=(-36, 0, 0), rh=(-0.04, -0.12, 2.20), lh=(0.04, -0.12, 2.20))),
        K(startup + active, "snap", **P(hips=(0, 0.26, 0.44), squash=0.68, torso=(72, 0, 0), rh=(-0.02, 0.70, 0.64), lh=(0.04, 0.66, 0.64), lf=(0.20, 0.54, 0.115), rf=(-0.20, -0.34, 0.115))),
        K(startup + active + recovery // 2, "io", **P(hips=(0, 0.10, 0.70), torso=(22, 0, 0))),
        K(startup + active + recovery, "back"),
    ]
    b.free("super", keys)

    b.attack("throw", P(lh=(0.24, 0.58, 1.24), rh=(-0.24, 0.50, 1.24), torso=(16, 0, 0)), P(lh=(0.14, 0.64, 1.18), rh=(-0.14, 0.54, 1.18), torso=(24, 0, 0), hips=(0, 0.16, 0.70)), P(lh=(0.10, -0.36, 1.82), rh=(-0.10, -0.36, 1.82), torso=(-48, 0, 0), hips=(0, -0.20, 0.74), squash=1.22))

    # Reactions: block, crouchBlock, hit, hitHeavy, down, getup, taunt
    b.own["block"] = clip(16, [K(0), K(2, "snap", **P(hips=(0, -0.14, 0.72), torso=(-14, -22, 0), squash=0.92)), K(16, "back")], [], show=[0, 2, 5, 9, 16])
    b.own["block"]["blend"] = (3, 0)
    b.own["crouchBlock"] = clip(16, [K(0, **CROUCH), K(2, "snap", **{**CROUCH, "hips": (0, -0.10, 0.46), "torso": (10, -24, 0), "squash": 0.88}), K(16, "back", **CROUCH)], [])
    b.own["crouchBlock"]["blend"] = (3, 0)
    b.own["hit"] = clip(30, [K(0), K(3, "snap", torso=(-26, -24, 10), hips=(0, -0.12, 0.82), squash=1.10), K(10, "out", torso=(20, -18, -6), hips=(0, -0.14, 0.70), squash=0.92), K(30, "back")], [])
    b.own["hit"]["blend"] = (2, 10)
    b.own["hitHeavy"] = clip(34, [K(0), K(4, "snap", torso=(-44, -28, 14), hips=(0, -0.20, 0.86), squash=1.20, lf=(0.16, 0.34, 0.24)), K(14, "out", torso=(32, -20, -8), hips=(0, -0.24, 0.64), squash=0.86, rf=(-0.16, -0.34, 0.115)), K(34, "back")], [])
    b.own["hitHeavy"]["blend"] = (2, 10)

    # Performances (_perform)
    curl_legs = dict(lf=(0.12, 0.34, 0.62), rf=(-0.14, 0.22, 0.50), lk=(0.3, 1, 0.5), rk=(-0.3, 1, 0.4), lfr=(25, 0), rfr=(35, 0))
    b.air("airHit", [
        (0, "snap", NP(spin=(-14, 0, 0), torso=(-30, -8, 0), head=(-44, 0, 22), hips=(0, -0.05, 0.96), squash=1.2, lf=(0.18, 0.36, 0.40), rf=(-0.16, -0.08, 0.20))),
        (12, "out", NP(spin=(-70, 0, 14), torso=(10, 0, 0), head=(6, 0, 20), **curl_legs)),
        (26, "io", NP(spin=(-118, 0, -10), torso=(40, 0, 0), head=(30, 0, -18), squash=0.9, **curl_legs)),
        (42, "io", NP(spin=(-86, 0, 16), torso=(20, 0, 8), head=(12, 0, 26), lf=(0.16, 0.20, 0.45), rf=(-0.2, 0.40, 0.30))),
        (56, "out", NP(spin=(-98, 0, -6), hips=(0, -0.05, 0.60), torso=(-6, 0, 0), head=(22, 0, 8), lf=(0.18, 0.30, 0.24), rf=(-0.2, 0.18, 0.18))),
    ], [(0, HURT), (12, SHUT), (56, HURT)])

    curled_sleep = lie(spin=(-8, 0, 82), hips=(0, -0.04, 0.24), torso=(34, 0, 0), lf=(0.14, 0.42, 0.38), rf=(-0.08, 0.32, 0.30), lk=(0.2, 1, 0.2), rk=(-0.2, 1, 0.2))
    b.put("down", [(0, "snap", {**curled_sleep, "squash": 0.78}), (8, "out", {**curled_sleep, "hips": (0, -0.06, 0.36), "squash": 1.12}), (16, "in", curled_sleep), (34, "io", curled_sleep)], [(0, HURT), (16, SHUT), (34, SHUT)])
    b.put("getup", [(0, "io", curled_sleep), (7, "in", NP(hips=(0, -0.04, 0.44), torso=(36, 0, 0), squash=0.82, lf=(0.20, 0.28, 0.115), rf=(-0.20, -0.18, 0.115))), (14, "out", NP(hips=(0, 0, 0.90), torso=(-10, -10, 0), squash=1.10)), (22, "io", NP(hips=(0, -0.04, 0.78), torso=(6, -18, 0)))], [(0, SHUT), (14, dict(blink=1, yawn=0.4) if False else SHUT), (22, SHUT)], blend=(2, 6))

    b.put("ko", [
        (0, "snap", NP(torso=(-36, -10, 0), hips=(0, -0.08, 0.96), squash=1.24, lf=(0.20, 0.34, 0.42), rf=(-0.16, -0.10, 0.24))),
        (16, "out", NP(spin=(-160, 0, 12), hips=(0, -0.05, 1.06), **curl_legs)),
        (34, "lin", NP(spin=(-320, 0, -8), hips=(0, -0.05, 0.80), **curl_legs)),
        (42, "in", {**curled_sleep, "spin": (-368, 0, 82), "squash": 0.76}),
        (52, "out", {**curled_sleep, "spin": (-368, 0, 82), "hips": (0, -0.05, 0.34), "squash": 1.10}),
        (64, "in", {**curled_sleep, "spin": (-368, 0, 82)}),
        (150, "io", {**curled_sleep, "spin": (-368, 0, 82), "squash": 0.96}),
    ], [(0, HURT), (34, SHUT), (150, SHUT)])

    b.put("jump", [(0, "lin", NP(squash=1.14, lf=(0.14, 0.24, 0.48), rf=(-0.14, -0.12, 0.18), head=(14, 0, 10))), (20, "out", NP(torso=(16, -10, 0), head=(10, 0, 14), **curl_legs))], [(0, SHUT), (20, SHUT)], floor=False, blend=(3, 0))
    drift = lambda s: NP(spin=(-38, 0, 6 * s), torso=(-4, -10, 0), head=(10, 0, 18 + 4 * s), lf=(0.14, 0.30, 0.34 + 0.05 * s), rf=(-0.14, 0.02, 0.24 - 0.05 * s), lfr=(30, 0), rfr=(40, 0))
    b.put("fall", [(0, "io", drift(1)), (22, "io", drift(-1)), (44, "io", drift(1))], [(0, SHUT), (44, SHUT)], loop=True, floor=False, blend=(0, 0))

    guard = NP(hips=(0, -0.04, 0.78), torso=(6, -18, 0), head=(10, 6, 12), lf=(0.16, 0.22, 0.115), rf=(-0.18, -0.18, 0.115))
    yawn = NP(hips=(0, -0.02, 0.84), torso=(-22, -10, 0), head=(-38, 0, -8), lf=(0.14, 0.18, 0.115), rf=(-0.14, -0.14, 0.115), squash=1.1)
    nuzzle = NP(hips=(0, 0, 0.70), torso=(24, -10, 0), head=(32, 0, 26), lf=(0.18, 0.20, 0.115), rf=(-0.18, -0.18, 0.115), squash=0.88)
    awake = NP(hips=(0, 0.02, 0.90), torso=(-6, -30, 0), head=(-12, 14, 0), lf=(0.22, 0.34, 0.115), rf=(-0.22, -0.30, 0.115), squash=1.2)

    b.put("intro", [(0, "io", {**nuzzle, "hips": (0, 0, 0.68)}), (28, "io", yawn), (52, "io", {**yawn, "torso": (-26, -10, 6)}), (78, "io", nuzzle), (110, "io", guard)], [(0, SHUT), (28, dict(open=0.9, blink=1)), (78, SHUT), (110, SHUT)], blend=(0, 10))
    b.put("superIntro", [(0, "io", guard), (18, "out", yawn), (30, "lin", {**yawn, "head": (-44, 0, 8)}), (42, "io", nuzzle), (52, "io", {**nuzzle, "squash": 0.84}), (58, "snap", awake), (66, "lin", {**awake, "squash": 1.1})], [(0, SHUT), (18, {"open": 1, "blink": 1}), (30, {"open": 0.8, "blink": 1}), (42, SHUT), (52, SHUT), (58, {"wide": 1, "open": 0.5}), (66, {"wide": 1, "open": 0.5})], blend=(2, 0), floor=False)
    b.put("taunt", [(0, "io", guard), (24, "out", yawn), (48, "io", {**yawn, "squash": 1.12}), (72, "io", nuzzle), (100, "io", guard)], [(0, SHUT), (24, dict(open=0.9, blink=1)), (72, SHUT), (100, SHUT)], blend=(6, 6))
    b.put("win", [(0, "io", guard), (22, "out", yawn), (50, "io", nuzzle), (86, "io", {**nuzzle, "hips": (0, 0, 0.66), "torso": (28, -14, -10)}), (130, "io", {**nuzzle, "squash": 0.92}), (170, "io", {**nuzzle, "squash": 0.90})], [(0, SHUT), (22, dict(open=0.8, blink=1)), (50, SHUT), (170, dict(blink=1, smile=0.7))], blend=(6, 0))

    return b.own, b.perf
