"""Peter Pan: he is always off the ground. Timing from the shared moves; see _mixamo.py."""
import runpy
from pathlib import Path


def hover(slot, file):
    """Height, tilt (+ is toward the foe) and what the legs do. Only a knockout puts him on the floor."""
    if not file:                                            # our own keyed clips pose the body themselves
        if slot in ("down", "ko", "getup", "airHit"):
            return dict()
        if slot in ("idle", "walkF", "walkB", "jump", "fall", "backdash", "intro", "win"):
            return dict(lift=0.34, clear=0.22)
        if slot in ("crouch", "crouchBlock", "2L"):
            return dict(lift=0.08)
        return dict(lift=0.24, clear=0.1)
    if slot == "idle":
        return dict(lift=0.34, bob=0.05, lean=-24, legs="cross")
    if slot in ("walkF", "walkB"):
        return dict(lift=0.32, bob=0.04, lean=22 if slot == "walkF" else -16, legs="trail")
    if slot == "run":
        return dict(lift=0.34, bob=0.02, lean=48, legs="trail")
    if slot in ("taunt", "win"):
        return dict(lift=0.42, bob=0.06, lean=-20, legs="cross") if "Pose" not in file else dict(lift=0.6, bob=0.06)
    if slot in ("down", "ko", "getup"):
        return dict()
    if slot in ("crouch", "crouchBlock", "2L"):
        return dict(lift=0.08, bob=0.02 if slot == "crouch" else 0)
    return dict(lift=0.24, bob=0)


_built = runpy.run_path(str(Path(__file__).resolve().parent / "_mixamo.py"), init_globals=dict(
    CHAR="pan", WEAPON=False, PICK={"idle": "flying"}, SPEED={}, LIKE={}, ALIAS={}, HOVER=hover))
BASE, CLIPS = _built["BASE"], _built["CLIPS"]
