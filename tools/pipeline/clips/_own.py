"""Restructured clip entry point: delegates per-fighter attacks/reactions to clips/fighters/<char>.py.

_mixamo.py runs this with G (goldilocks.py globals), MOVES and CHAR, and reads OWN.
"""
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
if str(HERE.parent) not in sys.path:
    sys.path.insert(0, str(HERE.parent))

from clips.fighters import build_fighter

OWN, _ = build_fighter(CHAR, MOVES, hand=G.get("HAND"))
