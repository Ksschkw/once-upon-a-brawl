"""Per-fighter clip registry for Once Upon a Brawl."""
from . import goldilocks, snowwhite, pan, redhood, star

FIGHTERS = {
    "goldilocks": goldilocks,
    "snowwhite": snowwhite,
    "pan": pan,
    "redhood": redhood,
    "star": star,
}


def build_fighter(char, moves, hand=None):
    """Build (own_clips, perform_clips) for `char`."""
    mod = FIGHTERS[char]
    return mod.build(moves, hand=hand)
