"""The model's own painted face, seen flat from the front: the art every expression is bent out of.
blender -b --factory-startup -P tools/faces/plate.py -- name ...
  -> assets/work/<name>/face_plate.png (1024 px = SIZE metres) and face_plate.json (head joint, window)
"""
import bpy, json, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SIZE, PX, LIFT = 0.20, 1024, 0.08          # window in metres, its pixels, its centre above the head joint

for name in sys.argv[sys.argv.index("--") + 1:]:
    bpy.ops.wm.open_mainfile(filepath=str(ROOT / f"assets/work/{name}-mixamo/rigged.blend"))
    head = bpy.data.objects["rig"].data.bones["Head"].head_local.copy()
    bpy.ops.wm.open_mainfile(filepath=str(ROOT / f"assets/work/{name}/prepared.blend"))      # before any mouth was shut
    scene = bpy.context.scene
    cam = bpy.data.cameras.new("c")
    cam.type, cam.ortho_scale = "ORTHO", SIZE
    camera = bpy.data.objects.new("c", cam)
    scene.collection.objects.link(camera)
    scene.camera = camera
    camera.location, camera.rotation_euler = (head.x, -5, head.z + LIFT), (1.5707963, 0, 0)
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.display.shading.light, scene.display.shading.color_type = "FLAT", "TEXTURE"
    scene.display.render_aa = "8"
    scene.view_settings.view_transform = "Standard"
    scene.render.film_transparent = True
    scene.render.resolution_x = scene.render.resolution_y = PX
    out = ROOT / f"assets/work/{name}"
    scene.render.filepath = str(out / "face_plate.png")
    bpy.ops.render.render(write_still=True)
    (out / "face_plate.json").write_text(json.dumps({"head": list(head), "size": SIZE, "px": PX, "lift": LIFT}))
    print("P", name, [round(v, 4) for v in head])
