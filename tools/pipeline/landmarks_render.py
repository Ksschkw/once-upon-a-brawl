"""Front views with a metre grid, for reading joint positions of a new character.
blender -b --factory-startup -P landmarks_render.py -- prepared.blend out_dir name:x,z,width [...]
"""
import bpy, sys, json
args = sys.argv[sys.argv.index("--") + 1:]
bpy.ops.wm.open_mainfile(filepath=args[0])
sc = bpy.context.scene
cam = bpy.data.cameras.new("c"); cam.type = "ORTHO"; cam.clip_start = 0.01
co = bpy.data.objects.new("c", cam); sc.collection.objects.link(co); sc.camera = co
sc.render.engine = "BLENDER_WORKBENCH"
sh = sc.display.shading; sh.light = "STUDIO"; sh.color_type = "TEXTURE"
sc.render.resolution_x = sc.render.resolution_y = 1400
for spec in args[2:]:
    name, vals = spec.split(":")
    x, z, w = map(float, vals.split(","))
    co.location = (x, -5, z); co.rotation_euler = (1.5707963267948966, 0, 0); cam.ortho_scale = w
    sc.render.filepath = f"{args[1]}/{name}.png"
    bpy.ops.render.render(write_still=True)
    open(f"{args[1]}/{name}.json", "w").write(json.dumps([x, z, w]))
