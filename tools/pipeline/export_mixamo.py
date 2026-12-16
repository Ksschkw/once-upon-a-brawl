"""Bare textured body (no skeleton, no weapon) as a zip for Mixamo's auto-rigger.
blender -b --factory-startup -P export_mixamo.py -- <name>   -> exports/<name>_mixamo.zip
"""
import bpy, sys, zipfile
from pathlib import Path

name = sys.argv[sys.argv.index("--") + 1]
ROOT = Path(__file__).resolve().parents[2]
out = ROOT / "exports" / f"{name}_mixamo"
out.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=str(ROOT / "assets" / "work" / name / "prepared.blend"))
body = bpy.data.objects["body"]

tex = next(n for n in body.data.materials[0].node_tree.nodes if n.type == "TEX_IMAGE" and n.outputs["Color"].is_linked)
image = tex.image
png = out / f"{name}.png"
image.filepath_raw = str(png)
image.file_format = "PNG"
image.save()

for o in bpy.context.scene.objects:
    o.select_set(o == body)
bpy.context.view_layer.objects.active = body
obj = out / f"{name}.obj"
# OBJ has no units and Mixamo reads it as centimetres; the default axes put her face toward +Z
bpy.ops.wm.obj_export(filepath=str(obj), export_selected_objects=True, global_scale=100.0, export_materials=True, path_mode="STRIP")

# the exporter does not always write the texture line, so write the material ourselves
(out / f"{name}.mtl").write_text(f"newmtl {body.data.materials[0].name}\nKd 1 1 1\nmap_Kd {png.name}\n")
archive = out.with_suffix(".zip")
with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED) as z:
    for f in (obj, out / f"{name}.mtl", png):
        z.write(f, f.name)
size = body.dimensions
print(f"[mixamo] {archive} | {len(body.data.polygons)} faces | height {size.z * 100:.0f} units | {archive.stat().st_size / 1e6:.1f} MB")
