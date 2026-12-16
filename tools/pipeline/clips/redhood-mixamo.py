"""Red Riding Hood, "Crimson Shock": a brawler. Timing from the shared moves; see _mixamo.py."""
import runpy
from pathlib import Path

_built = runpy.run_path(str(Path(__file__).resolve().parent / "_mixamo.py"), init_globals=dict(
    CHAR="redhood", WEAPON=False, PICK={"idle": "bouncing-boxing-idle", "walkF": "male-brutal-walk"}, SPEED={"walkF": 32, "walkB": 26, "run": 94},
    LIKE={}, ALIAS={}, FLAT={"walkF": 0.8, "walkB": 0.8}))
BASE, CLIPS = _built["BASE"], _built["CLIPS"]
