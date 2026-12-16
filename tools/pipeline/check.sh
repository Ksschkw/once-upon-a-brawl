#!/bin/sh
# Rig a character and check it: sh check.sh <name> <out_dir>
cd "$(dirname "$0")"
B="/c/Program Files/Blender Foundation/Blender 4.5/blender.exe"
timeout 200 "$B" -b --factory-startup -P rig.py -- "characters/$1.json" 2>&1 | grep -E "\[rig|Error|Traceback|line [0-9]"
rm -rf "$2"
timeout 400 "$B" -b --factory-startup -P poses.py -- "../../assets/work/$1/rigged.blend" "$2" 2>&1 | grep -E "STRETCH|^    |Error|Traceback|line [0-9]"
