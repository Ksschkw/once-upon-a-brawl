#!/bin/sh
# Raw Meshy character -> game-ready fighter.  Usage (from anywhere): sh tools/pipeline/build.sh <name> [from-step]
# Steps: prepare (slim) -> rig (skeleton, fingers, skirt) -> face (expressions) -> anim (weapon, clips) -> pack
set -e
cd "$(dirname "$0")/../.."
NAME="$1"; FROM="${2:-prepare}"
B="${BLENDER:-/c/Program Files/Blender Foundation/Blender 4.5/blender.exe}"
CFG="tools/pipeline/characters/$NAME.json"
run() { echo "== $1"; "$B" -b --factory-startup --python-exit-code 1 -P "tools/pipeline/$1.py" -- "$CFG" 2>&1 | grep -E "^\[|Error|Traceback|line [0-9]|tris|triangles" || true; }
started=0
# A "<name>-mixamo" fighter is built from the base fighter's rigged.blend plus Mixamo's rig and motions.
STEPS="prepare rig face anim"
case "$NAME" in *-mixamo) STEPS="mixamo_rig anim"; [ $# -lt 2 ] && FROM=mixamo_rig ;; esac
for step in $STEPS; do
  [ "$step" = "$FROM" ] && started=1
  [ $started = 1 ] && run $step
done
echo "== pack"
W="assets/work/$NAME"; G="npx gltf-transform"; IN="$W/export.glb"
# texture repairs made after the export (Goldilocks's shorts: tools/pipeline/repaint_shorts.py)
if grep -q '"repaintShorts"' "$CFG"; then
  "$B" -b --factory-startup -P tools/pipeline/repaint_shorts.py -- "$PWD/$IN" "$PWD/$W/basecolor_shorts.png" 2>&1 | grep -E "^\[shorts\]|Error" || true
  python -c "from PIL import Image; Image.open('$W/basecolor_shorts.png').convert('RGB').save('$W/basecolor_shorts.jpg', quality=90)"
  node tools/pipeline/swap_texture.mjs "$IN" "$W/basecolor_shorts.jpg" "$W/export_shorts.glb" && IN="$W/export_shorts.glb"
fi
$G resample "$IN" "$W/c1.glb" >/dev/null
$G prune "$W/c1.glb" "$W/c2.glb" >/dev/null
$G meshopt "$W/c2.glb" "public/fighters/$NAME.glb" >/dev/null
rm -f "$W/c1.glb" "$W/c2.glb"
ls -l "public/fighters/$NAME.glb" | awk '{printf "fighter file: %.1f MB\n", $5/1048576}'
