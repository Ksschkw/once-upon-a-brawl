"""Goldilocks on Mixamo motions (see _mixamo.py). To change a default take, edit PICK."""
import runpy
from pathlib import Path

_built = runpy.run_path(str(Path(__file__).resolve().parent / "_mixamo.py"), init_globals=dict(
    CHAR="goldilocks", WEAPON=True, PICK={"idle": "happy-idle"}, LIKE={}, ALIAS={},
    SPEED={"walkF": 36, "walkB": 30, "run": 82},              # mm per game frame, as in src/sim
))
BASE, CLIPS = _built["BASE"], _built["CLIPS"]
