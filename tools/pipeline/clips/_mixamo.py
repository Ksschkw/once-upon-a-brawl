"""Goldilocks on Mixamo motions. Lengths and faces come from her hand-made clips, timing from the move data,
and where each strike sits inside a motion is measured (mixamo_rig.py writes analysis.json).

Every candidate becomes a clip: the default under the game's name ("5H"), the rest as "5H~golf-drive",
so the viewer can swap between them. To change a default, edit PICK.
"""
import json, math, re, runpy
from pathlib import Path

HERE = Path(__file__).resolve().parent
HOVER = globals().get("HOVER")                     # set by a fighter who flies
FLAT = globals().get("FLAT", {})                   # slots whose feet are held flat to the floor, 0..1
ROOT = HERE.parents[2]
_base = runpy.run_path(str(HERE / "goldilocks.py"))
BASE, ORIG = _base["BASE"], _base["CLIPS"]

# The per-fighter file sets CHAR, WEAPON, PICK, SPEED and LIKE before running this.
SLOT = {"airborne": "jump", "jump": "prejump"}      # list group -> game clip
SIDEWAYS = ("golf", "baseball")                     # club and bat swings travel to the performer's left
AIR = {"jump", "jL", "jH", "jD", "airHit"}
ATTACKS = {"5L", "2L", "5H", "2H", "jL", "jH", "5S", "6S", "4S", "2S", "236S", "63214S", "22S", "22H", "jD", "runH", "super"}

_ts = (ROOT / "src/sim/moves.ts").read_text(encoding="utf-8")
def _moves(table):
    block = _ts.split(f"export const {table}:")[1].split("\n};")[0]
    out = {m[0]: tuple(int(x) for x in m[1:]) for m in re.findall(
        r"id: '(\w+)', name: '[^']*', startup: (\d+), active: (\d+), recovery: (\d+)", block)}
    for slot, startup, recovery in re.findall(r"call\('(\w+)', '[^']*', '\w+', (\d+), (\d+)\)", block):
        out[slot] = (int(startup), 1, int(recovery))
    for slot, air in re.findall(r"dive\('(\w+)', '[^']*', -?\d+, -?\d+, -?\d+, (true|false)", block):
        out[slot] = (8, 30, 8) if air == "true" else (6, 30, 16)         # as dive() in moves.ts
    return out
MOVES = _moves("GOLDILOCKS")
if CHAR != "goldilocks":
    MOVES.update(_moves({"snowwhite": "SNOW_WHITE", "pan": "PETER_PAN", "redhood": "RED_HOOD", "star": "STAR"}[CHAR]))
LIST = json.loads((ROOT / f"tools/mixamo/{CHAR}.json").read_text(encoding="utf-8"))
_a = json.loads((ROOT / f"assets/source/{CHAR}/mixamo/analysis.json").read_text())
TRACK, MOTION = _a["track"], _a["motions"]
LIST = [i for i in LIST if i["file"] in MOTION]       # a build can start before every download is in
HIPS, HEAD, LH, RH, LF, RF = range(6)
LIMBS = (LH, RH, LF, RF)


class Motion:
    def __init__(self, name, yaw):
        self.f = MOTION[name]
        self.n = len(self.f)
        c, s = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))
        self.turn = lambda x, y: (c * x - s * y, s * x + c * y)

    def rel(self, i, j):
        p, h = self.f[i][j], self.f[i][HIPS]
        x, y = self.turn(p[0] - h[0], p[1] - h[1])
        return x, y, p[2] - h[2]

    def reach(self, i, j):                      # toward the opponent (-Y)
        return -self.rel(i, j)[1]

    def hips_z(self, i):
        return self.f[i][HIPS][2]

    def speed(self, i):                         # fastest hand, foot or hip movement around this frame
        a, b = max(0, i - 1), min(self.n - 1, i + 1)
        limbs = max(math.dist(self.rel(a, j), self.rel(b, j)) for j in LIMBS)
        return max(limbs, math.dist(self.f[a][HIPS], self.f[b][HIPS])) / max(b - a, 1)

    def bounds(self):
        v = [self.speed(i) for i in range(self.n)]
        floor = max(v) * 0.18
        moving = [i for i, x in enumerate(v) if x > floor] or [0, self.n - 1]
        return max(0, moving[0] - 2), min(self.n - 1, moving[-1] + 2)

    def strike(self):
        if self.n < 8:                          # a still pose: snap into it
            return 0, self.n - 1
        inner = range(3, max(4, self.n - 3))
        hit = max(inner, key=self.speed)
        limb = max(LIMBS, key=lambda j: math.dist(self.rel(hit - 1, j), self.rel(hit + 1, j)))
        # a thrust lands at full stretch, a moment after its fastest frame
        far = max(range(hit, min(self.n, hit + 6)), key=lambda i: self.reach(i, limb))
        if self.reach(far, limb) - self.reach(hit, limb) > 0.05:
            hit = far
        window = range(max(0, hit - 36), max(1, hit - 3))
        return min(window, key=self.speed), hit

    def stride(self):
        """Ground covered by one cycle of an in-place walk, from the planted foot."""
        steps = []
        for i in range(self.n - 1):
            foot = LF if self.f[i][LF][2] < self.f[i][RF][2] else RF
            steps.append(abs(self.rel(i + 1, foot)[1] - self.rel(i, foot)[1]))
        steps.sort()
        return steps[len(steps) // 2] * (self.n - 1)


TWO_HANDED = ("golf", "baseball", "great-sword")     # both hands on the grip, so the spoon lies along them
CARRY = (-0.35, 0.7, 0.6)                            # one hand: forward, up and out, clear of the skirt
THRUST = (-0.08, 1.0, 0.05)


def at(warp, frame):
    for (f0, s0), (f1, s1) in zip(warp, warp[1:]):
        if frame <= f1:
            return s0 + (s1 - s0) * max(0.0, frame - f0) / max(f1 - f0, 1e-6)
    return warp[-1][1]


def spoon(m, file, slot, warp, total):
    """[(game frame, (left, forward, up) direction, scale)] for every frame."""
    if not any(k in file for k in TWO_HANDED):
        big = 1.5 if slot in ("block", "crouchBlock") else 1.0
        return [(0, THRUST if slot == "5S" else CARRY, big)]
    keys, last = [], CARRY
    for frame in range(total + 1):
        i = max(0, min(m.n - 1, round(at(warp, frame))))
        d = [r - l for r, l in zip(m.rel(i, RH), m.rel(i, LH))]
        size = math.hypot(*d)
        if 0.02 < size < 0.35:
            new = (d[0] / size, -d[1] / size, d[2] / size)
            mixed = [a * 0.4 + b * 0.6 for a, b in zip(last, new)]
            length = math.hypot(*mixed) or 1.0
            last = tuple(v / length for v in mixed)
        keys.append((frame, last, 1.25 if slot == "5H" else 1.0))
    return keys


def snow_face(slot, file, total):
    """[(frame, shapes)] for Snow White: cool and sassy, loud when she swings, eyes shut when she is hurt."""
    t = max(total, 6)
    smirk, smile, angry = {"smirk": 1}, {"smile": 1}, {"angry": 1}
    shout = {"angry": 0.8, "open": 1}
    def blinks(base, *at):
        keys = [(0, base)]
        for f in at:
            keys += [(f - 4, base), (f, {**base, "blink": 1}), (f + 5, base)]
        return keys + [(t, base)]
    if slot == "idle":
        return blinks({"smirk": 0.7}, int(t * 0.22), int(t * 0.55), int(t * 0.62), int(t * 0.86))
    if slot in ("walkF", "walkB"):
        return blinks({"smirk": 0.9}, int(t * 0.6))
    if slot in ("run", "crouch", "block", "crouchBlock", "backdash", "prejump", "jump", "land"):
        return [(0, {"angry": 0.6}), (t, {"angry": 0.6})]
    if slot in ("5L", "2L", "jL"):
        hit = MOVES[slot][0]
        return [(0, angry), (hit, {"angry": 1, "open": 0.35}), (t, angry)]
    if slot in ATTACKS or slot == "throw":
        if slot in ("22S", "4S"):
            return [(0, smirk), (t // 2, {"smirk": 1, "wide": 0.5}), (t, smirk)]
        hit, active = MOVES[slot][0], MOVES[slot][1]
        return [(0, angry), (max(1, hit - 3), {"angry": 1, "open": 0.15}), (hit, shout), (hit + active + 4, shout), (t, smirk)]
    if slot in ("hit", "hitHeavy", "airHit"):
        return [(0, {"hurt": 1, "open": 0.7}), (t // 2, {"hurt": 1, "open": 0.4}), (t, {"hurt": 0.5, "frown": 0.6})]
    if slot in ("down", "ko"):
        return [(0, {"hurt": 0.6, "blink": 0.4, "open": 0.35}), (t, {"blink": 1, "open": 0.2})]
    if slot == "getup":
        return [(0, {"hurt": 0.6}), (t, angry)]
    if "kiss" in file:
        return [(0, smirk), (t // 3, {"kiss": 1, "blink": 1}), (t * 2 // 3, {"kiss": 1}), (t, {"smile": 1, "blink": 1})]
    if slot == "taunt":
        return [(0, smirk), (t // 3, {"smirk": 1, "blink": 1}), (t // 3 + 10, smirk), (t * 2 // 3, {"smile": 1, "open": 0.4}), (t, smirk)]
    return [(0, smirk), (t // 4, smile), (t // 2, {"smile": 1, "blink": 1}), (t // 2 + 14, {"smirk": 1, "wide": 0.3}), (t, {"smirk": 1, "blink": 1})]


def drawn(slot, file, total):
    """Snow White's expression track suits the other drawn faces too; Red does not smirk, she glowers."""
    keys = snow_face(slot, file, total)
    if CHAR == "redhood":
        keys = [(f, {k: v for k, v in shapes.items() if k != "smirk"}) for f, shapes in keys]
    return keys


def faces(clip, frames, file=""):
    if CHAR != "goldilocks":
        return drawn(clip, file, frames)
    old = ORIG[clip]["frames"]
    return [[round(f * frames / old), shapes] for f, shapes in ORIG[clip]["face"]]


def build(slot, file, main):
    yaw = -90 if any(k in file for k in SIDEWAYS) else 0
    m = Motion(file, yaw)
    last = m.n - 1
    like = LIKE.get(slot, slot)                      # whose face keys to borrow
    if slot in ATTACKS or slot == "throw":           # attack lengths are the move data's
        total, loop = sum(MOVES[slot]), False
    else:
        total, loop = (ORIG[slot]["frames"], ORIG[slot]["loop"]) if slot in ORIG else (150, False)      # an entrance
    fists = 0.85 if slot in ATTACKS or slot in ("block", "crouchBlock", "throw") else 0.3
    curl = (0.35, 0.9) if WEAPON else (fists, fists)      # right hand holds the weapon; empty hands relax or clench
    more = dict(pin="air" if slot in AIR else "feet", curl=curl, yaw=yaw)
    a, b = m.bounds()
    low = min(range(m.n), key=m.hips_z)
    floor = next(i for i in range(m.n) if m.hips_z(i) < m.hips_z(low) + 0.06)

    if slot in ("walkF", "walkB", "run"):
        total = last * 2                              # the motion's own pace
        if slot in SPEED:                             # or matched to the sim's ground speed
            total = max(last, min(last * 3, round(m.stride() / (SPEED[slot] / 1000)) or total))
        warp, loop = [(0, 0), (total, last)], True
        more["fade"] = 6
    elif slot in ("idle", "crouch"):
        total = min(last * 2, 360 if slot == "idle" else 180)
        warp, loop = [(0, 0), (total, total / 2)], True
        more["fade"] = 20
    elif slot in ATTACKS:
        startup, active, _ = MOVES[slot]
        ready, hit = m.strike()
        warp = [(0, ready), (startup, hit), (startup + active, min(last, hit + 3)), (total, min(last, hit + 30))]
        more["blend"] = (min(3, startup - 1), 8)
    elif slot == "throw":
        _, hit = m.strike()
        warp = [(0, max(0, hit - 30)), (total, min(last, hit + 15))]
        more["blend"] = (2, 8)
    elif slot in ("block", "crouchBlock"):
        guard = max(range(m.n), key=lambda i: sum(m.reach(i, j) + m.rel(i, j)[2] for j in (LH, RH)))
        warp = [(0, max(0, guard - 6)), (total, guard)]
        more["blend"] = (3, 0)
    elif slot in ("hit", "hitHeavy"):
        warp = [(0, a), (total, min(last, a + total))]
        more["blend"] = (2, 10)
    elif slot == "airHit":
        warp = [(0, a), (total, min(last, a + total))]
    elif slot == "down":
        warp = [(0, a), (total, max(a + 1, min(last, floor + 4)))]
        more.update(pin="body", blend=(3, 0))
    elif slot == "ko":
        warp = [(0, a), (total, max(a + 1, min(last, floor + total // 4)))]
        more.update(pin="body", blend=(3, 0))
    elif slot == "getup":
        warp = [(0, a), (total, b)]
        more.update(pin="body", blend=(0, 8))
    elif slot == "land":
        warp = [(0, max(0, low - 3)), (total, min(last, low + total))]
        more["blend"] = (0, 4)
    elif slot == "prejump":
        warp = [(0, max(0, low - total * 2)), (total, low)]
        more["blend"] = (2, 0)
    elif slot == "jump":
        warp = [(0, 0), (total, min(last, total // 2))]
    elif slot == "backdash":
        warp = [(0, a), (total, b)]
        more.update(pin="body", blend=(3, 4))
    else:                                            # win, taunt: at its own pace
        if not main:
            total = max(total, min(360, (b - a) * 2))
        warp = [(0, a), (total, min(last, a + total / 2))]
        more["blend"] = (8, 8)

    total = int(total)
    if HOVER:
        more["hover"] = HOVER(slot, file)
    if slot in FLAT:
        more["flat"] = FLAT[slot]
    if slot in ("win", "taunt"):                     # these play after the fight, so she may really walk
        a0, b0 = m.f[int(warp[0][1])][HIPS], m.f[int(warp[-1][1])][HIPS]
        side, forward = m.turn(b0[0] - a0[0], b0[1] - a0[1])
        more["travel"] = [round(side, 3), round(-forward, 3)]           # her left, and toward the foe, in metres
    if WEAPON:
        more["spoon"] = spoon(m, file, slot, warp, total)
    return dict(mocap=file, frames=total, warp=warp, face=faces(slot if CHAR == "snowwhite" else like, total, file), loop=loop,
                show=[0, total // 4, total // 2, total * 3 // 4, total], **more)


groups = {}
for item in LIST:
    groups.setdefault(SLOT.get(item["clip"], item["clip"]), []).append(item["file"])

for slot, source in ALIAS.items():               # a slot with no motion of its own borrows another's
    groups[slot] = groups[source]

CLIPS = {}
# idle first: the others ease in from and out to its first pose
for slot in sorted(groups, key=lambda s: s != "idle"):
    files = groups[slot]
    chosen = next((f for f in files if f.split("__")[1] == PICK.get(slot)), files[0])
    for f in [chosen] + [f for f in files if f != chosen]:
        CLIPS[slot if f == chosen else f"{slot}~{f.split('__')[1]}"] = build(slot, f, f == chosen)
# our own pose-keyed clips take the slot; the motion they replace stays in the viewer as "slot~mixamo"
OWN = runpy.run_path(str(HERE / "_own.py"), init_globals=dict(G=_base, MOVES=MOVES, CHAR=CHAR))["OWN"]
for slot, c in OWN.items():
    c = dict(c)
    if slot in CLIPS:
        CLIPS[f"{slot}~mixamo"] = CLIPS[slot]
    if CHAR != "goldilocks":
        c["face"] = drawn(slot, "", c["frames"])
    if HOVER:
        c["hover"] = HOVER(slot, "")
    CLIPS[slot] = c
# falls, knockdowns, entrances and victories: every fighter's own (_perform.py)
PERFORM = runpy.run_path(str(HERE / "_perform.py"), init_globals=dict(G=_base, MOVES=MOVES, CHAR=CHAR))["OUT"]
for slot, c in PERFORM.items():
    c = dict(c)
    if slot in CLIPS and f"{slot}~mixamo" not in CLIPS:
        CLIPS[f"{slot}~mixamo"] = CLIPS[slot]
    if HOVER:
        c["hover"] = HOVER(slot, "")
    CLIPS[slot] = c
missing = set(ORIG) - set(CLIPS)
assert not missing, f"no Mixamo motion for {missing}"
