"""Sleeping Beauty: half asleep and clinging to her pillow. Timing from the shared moves; see _mixamo.py."""
import runpy
from pathlib import Path

_built = runpy.run_path(str(Path(__file__).resolve().parent / "_mixamo.py"), init_globals=dict(
    CHAR="star", WEAPON=False, SPEED={"walkF": 24, "walkB": 22, "run": 66}, LIKE={},
    PICK={},
    ALIAS={},
))
BASE, CLIPS, MOVES = _built["BASE"], _built["CLIPS"], _built["MOVES"]
