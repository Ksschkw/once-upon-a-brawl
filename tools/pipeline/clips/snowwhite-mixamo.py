"""Snow White on Mixamo motions (see _mixamo.py): a slow grappler with a catwalk walk."""
import runpy
from pathlib import Path

_built = runpy.run_path(str(Path(__file__).resolve().parent / "_mixamo.py"), init_globals=dict(
    CHAR="snowwhite", WEAPON=False, PICK={"walkF": "catwalk-walk-forward"},
    SPEED={"walkF": 22, "walkB": 18, "run": 62},             # her ground speeds in src/sim/moves.ts
    ALIAS={},
    LIKE={},
    FLAT={"walkF": 1.0, "walkB": 1.0, "run": 0.6, "idle": 0.8, "crouch": 0.5},   # flat boots, not heels
))
BASE, CLIPS = _built["BASE"], _built["CLIPS"]
