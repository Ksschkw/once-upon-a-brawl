#!/bin/sh
# A cast member on Mixamo's skeleton with all its motions -> public/cast/<name>-mixamo.glb + .json
# Usage: sh tools/pipeline/cast_build.sh <name> [extra cast_pack.py args, e.g. --glasses]
set -e
cd "$(dirname "$0")/../.."
NAME="$1"; shift
B="${BLENDER:-/c/Program Files/Blender Foundation/Blender 4.5/blender.exe}"
"$B" -b --factory-startup --python-exit-code 1 -P tools/pipeline/cast_pack.py -- "$NAME" "$@" 2>&1 | grep -E "^\[cast\]|Error|Traceback|line [0-9]+" || true
W="assets/work/$NAME"
npx gltf-transform meshopt "$W/cast_raw.glb" "public/cast/$NAME-mixamo.glb" >/dev/null
cp "$W/cast.json" "public/cast/$NAME-mixamo.json"
ls -l "public/cast/$NAME-mixamo.glb" | awk '{printf "cast file: %.1f MB\n", $5/1048576}'
