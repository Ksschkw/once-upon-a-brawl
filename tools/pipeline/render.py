"""Render check views of a model.
blender -b --factory-startup -P render.py -- input.(glb|blend) out_dir [views]
views: comma list of front,side,back,three,handL,handR,head (default front,side,three)
"""
import bpy, sys, math
from mathutils import Vector

args = sys.argv[sys.argv.index("--") + 1:]
src, out = args[0], args[1]
views = args[2].split(",") if len(args) > 2 else ["front", "side", "three"]

if src.endswith(".blend"):
    bpy.ops.wm.open_mainfile(filepath=src)
else:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src)

scene = bpy.context.scene
meshes = [o for o in scene.objects if o.type == "MESH"]
pts = [o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box]
lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
mid, size = (lo + hi) / 2, hi - lo

cam = bpy.data.cameras.new("cam"); cam.type = "ORTHO"
co = bpy.data.objects.new("cam", cam); scene.collection.objects.link(co); scene.camera = co
scene.render.engine = "BLENDER_WORKBENCH"
shading = scene.display.shading
shading.light = "STUDIO"; shading.color_type = "TEXTURE"
scene.render.resolution_x = scene.render.resolution_y = 900
scene.world = bpy.data.worlds.new("w"); scene.world.color = (0.18, 0.18, 0.2)

H = size.z
def shot(name, direction, target, scale):
    d = Vector(direction).normalized()
    co.location = target + d * 10
    co.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    cam.ortho_scale = scale
    scene.render.filepath = f"{out}/{name}.png"
    bpy.ops.render.render(write_still=True)

presets = {
    "front": ((0, -1, 0), mid, H * 1.08), "back": ((0, 1, 0), mid, H * 1.08),
    "side": ((1, 0, 0), mid, H * 1.08), "three": ((0.7, -1, 0.15), mid, H * 1.08),
    "head": ((0, -1, 0), Vector((mid.x, mid.y, hi.z - H * 0.1)), H * 0.3),
    "handL": ((0, -1, 0), Vector((hi.x - size.x * 0.08, mid.y, lo.z + H * 0.47)), H * 0.2),
    "handR": ((0, -1, 0), Vector((lo.x + size.x * 0.08, mid.y, lo.z + H * 0.47)), H * 0.2),
}
for v in views:
    shot(v, *presets[v])
