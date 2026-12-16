"""Validate every fighter's clips against src/sim/moves.ts and choreography invariants.

Usage: python tools/pipeline/validate_clips.py
"""
import re
import runpy
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CLIPS_DIR = Path(__file__).resolve().parent / "clips"
MOVES_TS = (ROOT / "src/sim/moves.ts").read_text(encoding="utf-8")

ROSTER_TABLES = {
    "goldilocks": "GOLDILOCKS",
    "snowwhite": "SNOW_WHITE",
    "pan": "PETER_PAN",
    "redhood": "RED_HOOD",
    "star": "STAR",
}


def parse_moves(table_name):
    block = MOVES_TS.split(f"export const {table_name}:")[1].split("\n};")[0]
    out = {
        m[0]: tuple(int(x) for x in m[1:])
        for m in re.findall(
            r"id: '(\w+)', name: '[^']*', startup: (\d+), active: (\d+), recovery: (\d+)",
            block,
        )
    }
    for slot, startup, recovery in re.findall(r"call\('(\w+)', '[^']*', '\w+', (\d+), (\d+)\)", block):
        out[slot] = (int(startup), 1, int(recovery))
    for slot, air in re.findall(r"dive\('(\w+)', '[^']*', -?\d+, -?\d+, -?\d+, (true|false)", block):
        out[slot] = (8, 30, 8) if air == "true" else (6, 30, 16)
    return out


def main():
    errors = []
    for char, table in ROSTER_TABLES.items():
        moves = parse_moves(table)
        # Every fighter inherits Goldilocks' base table keys for shared slots unless overridden
        if char != "goldilocks":
            base = parse_moves("GOLDILOCKS")
            # Keep only moves actually declared on this character
        data = runpy.run_path(str(CLIPS_DIR / f"{char}-mixamo.py"))
        clips = data["CLIPS"]
        missing = []
        bad_len = []
        no_snap = []
        mocap_fallback = []
        for slot, (startup, active, recovery) in moves.items():
            if slot == "ultra":
                continue  # ultra triggers super cinema via STAND_IN
            if slot not in clips:
                missing.append(slot)
                continue
            c = clips[slot]
            want = startup + active + recovery
            if c["frames"] != want:
                bad_len.append(f"{slot}: got {c['frames']} != {want}")
            if "mocap" in c:
                mocap_fallback.append(f"{slot} ({c['mocap']})")
            elif "keys" in c:
                has_snap = any(ease == "snap" for _, _, ease in c["keys"])
                if not has_snap and slot not in ("22S", "22H", "63214S", "4S"):
                    no_snap.append(slot)
        print(f"[{char}] total clips={len(clips)}, moves={len(moves)-1} checked")
        if missing:
            errors.append(f"{char} missing clips: {missing}")
        if bad_len:
            errors.append(f"{char} wrong frame counts: {bad_len}")
        if mocap_fallback:
            errors.append(f"{char} attack slots still falling back to raw mocap: {mocap_fallback}")
        if no_snap:
            print(f"  note: {char} non-snap key moves: {no_snap}")

    if errors:
        for e in errors:
            print("ERROR:", e)
        sys.exit(1)
    print("ALL FIGHTER CLIPS VALIDATED CLEANLY.")


if __name__ == "__main__":
    main()
