"""Export unbaked restructured move choreography + frame data to public/dev/choreo-preview.json.

Runs in pure Python (no Blender bake required) so the dev preview scene can play and scrub
every restructured move, special, super, reaction, and performance immediately before baking.
"""
import json
import re
import runpy
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent
CLIPS_DIR = HERE / "clips"

FIGHTERS = ("goldilocks", "snowwhite", "pan", "redhood", "star")
TABLES = {
    "goldilocks": "GOLDILOCKS",
    "snowwhite": "SNOW_WHITE",
    "pan": "PETER_PAN",
    "redhood": "RED_HOOD",
    "star": "STAR",
}
PILLOW_MODES = {
    "block": "raised",
    "crouchBlock": "raised",
    "5L": "tucked",
    "2L": "tucked",
    "jL": "tucked",
    "6S": "tucked",
    "2H": "tucked",
    "2S": "tucked",
    "throw": "tucked",
    "63214S": "tucked",
    "runH": "tucked",
    "5H": "swung",
    "jH": "swung",
    "jD": "swung",
    "super": "swung",
    "236S": "thrown",
}

EASE = {
    "lin": lambda t: t,
    "in": lambda t: t * t * t,
    "out": lambda t: 1 - (1 - t) ** 3,
    "io": lambda t: t * t * (3 - 2 * t),
    "snap": lambda t: 1 - (1 - t) ** 5,
    "back": lambda t: 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2,
    "hold": lambda t: 0.0 if t < 1 else 1.0,
}


def mix(a, b, t):
    if isinstance(a, (int, float)):
        return a + (b - a) * t
    return [x + (y - x) * t for x, y in zip(a, b)]


def sample(keys, frame):
    if frame <= keys[0][0]:
        return dict(keys[0][1])
    for (f0, p0, _), (f1, p1, ease) in zip(keys, keys[1:]):
        if f0 <= frame <= f1:
            t = EASE[ease]((frame - f0) / max(f1 - f0, 1e-6))
            return {k: mix(p0[k], p1[k], t) for k in p0}
    return dict(keys[-1][1])


def compact(val):
    if isinstance(val, (int, float)):
        return round(float(val), 3)
    return [round(float(x), 3) for x in val]


_ts = (ROOT / "src/sim/moves.ts").read_text(encoding="utf-8")


def parse_moves(table_name):
    block = _ts.split(f"export const {table_name}:")[1].split("\n};")[0]
    out = {}
    for m in re.finditer(
        r"id:\s*'(\w+)',\s*name:\s*'([^']*)',\s*startup:\s*(\d+),\s*active:\s*(\d+),\s*recovery:\s*(\d+)"
        r"(?:,\s*damage:\s*(\d+))?",
        block,
    ):
        mid, name, s, a, r, dmg = m.groups()
        out[mid] = {
            "name": name,
            "startup": int(s),
            "active": int(a),
            "recovery": int(r),
            "damage": int(dmg) if dmg else 0,
        }
    for slot, name, _clip, s, r in re.findall(
        r"call\('(\w+)',\s*'([^']*)',\s*'(\w+)',\s*(\d+),\s*(\d+)\)", block
    ):
        out[slot] = {"name": name, "startup": int(s), "active": 1, "recovery": int(r), "damage": 0}
    for slot, name, _vx, dmg, air in re.findall(
        r"dive\('(\w+)',\s*'([^']*)',\s*(-?\d+),\s*-?\d+,\s*(\d+),\s*(true|false)", block
    ):
        s, a, r = (8, 30, 8) if air == "true" else (6, 30, 16)
        out[slot] = {"name": name, "startup": s, "active": a, "recovery": r, "damage": int(dmg)}
    # Check 22S/22H overrides/calls for snowwhite/star etc.
    for m in re.finditer(r"(\w+):\s*\{\s*\.\.\.\w+,\s*name:\s*'([^']*)'(?:,\s*startup:\s*(\d+))?(?:,\s*active:\s*(\d+))?(?:,\s*recovery:\s*(\d+))?", block):
        slot, name, s, a, r = m.groups()
        base = dict(out.get(slot, {"startup": 10, "active": 4, "recovery": 16, "damage": 0}))
        base["name"] = name
        if s:
            base["startup"] = int(s)
        if a:
            base["active"] = int(a)
        if r:
            base["recovery"] = int(r)
        out[slot] = base
    return out


def export_all():
    payload = {"base": None, "fighters": {}}
    base_moves = parse_moves("GOLDILOCKS")
    for char in FIGHTERS:
        data = runpy.run_path(str(CLIPS_DIR / f"{char}-mixamo.py"))
        base = data["BASE"]
        if payload["base"] is None:
            payload["base"] = {k: compact(v) for k, v in base.items()}
        clips = data["CLIPS"]
        moves = dict(base_moves)
        if char != "goldilocks":
            moves.update(parse_moves(TABLES[char]))

        exported_clips = {}
        for slot, clip in clips.items():
            if "~" in slot:
                continue
            total = int(clip["frames"])
            entry = {
                "frames": total,
                "loop": bool(clip.get("loop", False)),
                "face": clip.get("face", []),
                "show": clip.get("show", [0, total // 2, total]),
                "source": "mocap" if "mocap" in clip else "keyed",
            }
            if "blend" in clip:
                entry["blend"] = list(clip["blend"])
            if clip.get("floor"):
                entry["floor"] = True
            if "hover" in clip:
                entry["hover"] = clip["hover"]
            if "travel" in clip:
                entry["travel"] = clip["travel"]
            if char == "star":
                entry["pillow"] = PILLOW_MODES.get(slot, "hug")
            if slot in moves:
                entry["move"] = moves[slot]

            if "mocap" in clip:
                entry["mocap"] = clip["mocap"]
            else:
                keys = [(f, {**base, **over}, ease) for f, over, ease in clip.get("keys", [])]
                poses = []
                for frame in range(total + 1):
                    p = sample(keys, frame)
                    if "extra" in clip:
                        p = clip["extra"](dict(p), frame)
                    poses.append({k: compact(p[k]) for k in base})
                entry["poses"] = poses
            exported_clips[slot] = entry

        payload["fighters"][char] = {
            "moves": moves,
            "clips": exported_clips,
        }

    out_path = ROOT / "public/dev/choreo-preview.json"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(payload, separators=(",", ":")), encoding="utf-8")
    size_mb = out_path.stat().st_size / 1e6
    counts = {c: len(v["clips"]) for c, v in payload["fighters"].items()}
    keyed = {
        c: sum(1 for cl in v["clips"].values() if cl["source"] == "keyed")
        for c, v in payload["fighters"].items()
    }
    print(f"Exported {out_path.relative_to(ROOT)} ({size_mb:.2f} MB)")
    print(f"Clips per fighter: {counts}")
    print(f"Keyed restructured clips per fighter: {keyed}")


if __name__ == "__main__":
    export_all()
