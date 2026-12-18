"""Puts every cover in one flat folder, launch/covers/all, as hard links: no extra disk space, and a re-render shows up there too.

    python tools/launch/gather.py
"""
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2] / 'launch' / 'covers'
ALL = ROOT / 'all'

ALL.mkdir(exist_ok=True)
new = 0
for kind in ('titled', 'raw'):
    for f in [*(ROOT / kind).glob('*.png'), *(ROOT / 'styles' / kind).glob('*/*.jpg')]:
        to = ALL / f'{f.stem}__{kind}{f.suffix}'
        if to.exists():
            if os.path.samefile(f, to):
                continue
            to.unlink()                                          # an older picture under the same name
        os.link(f, to)
        new += 1
print(new, 'added,', len(list(ALL.iterdir())), 'pictures in', ALL)
