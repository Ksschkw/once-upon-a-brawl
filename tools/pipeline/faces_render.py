"""Close-up of every expression. blender -b --factory-startup -P faces_render.py -- rigged.blend out_dir"""
import bpy, sys
from mathutils import Vector
args = sys.argv[sys.argv.index("--") + 1:]
bpy.ops.wm.open_mainfile(filepath=args[0])
obj = bpy.data.objects["body"]
bpy.data.objects["rig"].hide_render = True
sc = bpy.context.scene
cam = bpy.data.cameras.new("c"); cam.type = "ORTHO"; cam.clip_start = 0.01; cam.ortho_scale = 0.22
co = bpy.data.objects.new("c", cam); sc.collection.objects.link(co); sc.camera = co
sc.render.engine = "BLENDER_WORKBENCH"
sh = sc.display.shading; sh.light = "STUDIO"; sh.color_type = "TEXTURE"
sc.view_settings.view_transform = "Standard"
sc.render.resolution_x = sc.render.resolution_y = 560
keys = obj.data.shape_keys.key_blocks
for n, name in enumerate(["open"] + [k.name for k in keys][1:]):
    for k in keys:
        k.value = 1.0 if k.name == name else 0.0
    for view, d in (("front", Vector((0, -1, 0))), ("three", Vector((0.6, -0.8, 0)))):
        target = Vector((-0.004, -0.04, 1.465))
        co.location = target + d.normalized() * 3
        co.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
        sc.render.filepath = f"{args[1]}/{view}_{n}_{name}.png"
        bpy.ops.render.render(write_still=True)
