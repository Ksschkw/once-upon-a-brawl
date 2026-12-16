"""Restructured performance entry point: delegates falls/intros/wins to clips/fighters/<char>.py.

_mixamo.py runs this with G (goldilocks.py globals), MOVES and CHAR, and reads OUT.
"""
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
if str(HERE.parent) not in sys.path:
    sys.path.insert(0, str(HERE.parent))

from clips.fighters import build_fighter

_, OUT = build_fighter(CHAR, MOVES, hand=G.get("HAND"))
