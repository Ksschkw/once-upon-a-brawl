"""Step 1: weld, normalise and slim a raw character model.
blender -b --factory-startup -P prepare.py -- characters/<name>.json
Writes assets/work/<name>/prepared.blend. Feet at z=0, facing -Y, height in metres.
"""
import bpy, bmesh, json, sys
from pathlib import Path
from mathutils import Matrix, Vector

cfg = json.loads(Path(sys.argv[sys.argv.index("--") + 1]).read_text())
ROOT = Path(__file__).resolve().parents[2]
work = ROOT / "assets" / "work" / cfg["name"]
work.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(ROOT / cfg["source"]))
obj = next(o for o in bpy.context.scene.objects if o.type == "MESH")
world = obj.matrix_world.copy()
obj.parent = None
obj.data.transform(world)
obj.matrix_world = Matrix.Identity(4)
for o in list(bpy.context.scene.objects):
    if o != obj:
        bpy.data.objects.remove(o)
obj.name = obj.data.name = "body"

me = obj.data
zs = [v.co.z for v in me.vertices]
xs = [v.co.x for v in me.vertices]
lo, hi = min(zs), max(zs)
scale = cfg["height"] / (hi - lo)
cx = (min(xs) + max(xs)) / 2
me.transform(Matrix.Scale(scale, 4) @ Matrix.Translation((-cx, 0, -lo)))

bm = bmesh.new()
bm.from_mesh(me)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
bm.to_mesh(me)
bm.free()
if me.has_custom_normals:
    bpy.context.view_layer.objects.active = obj
    bpy.ops.mesh.customdata_custom_splitnormals_clear()

def region_of(co):
    for i, d in enumerate(cfg["detail"]):
        if "capsule" in d:                          # a tube along a limb
            points = [Vector(p) for p in d["capsule"]]
            for a, b in zip(points, points[1:]):
                ab = b - a
                t = max(0.0, min(1.0, (co - a).dot(ab) / ab.length_squared))
                if (co - a - ab * t).length <= d["radius"]:
                    return i
            continue
        c, r = d["center"], d["radius"]
        if sum(((co[k] - c[k]) / r[k]) ** 2 for k in range(3)) <= 1:
            return i
    return -1

def tri_count():
    me.calc_loop_triangles()
    return len(me.loop_triangles)

def region_tris(idx):
    me.calc_loop_triangles()
    reg = [region_of(v.co) for v in me.vertices]
    return sum(1 for t in me.loop_triangles
               if (max(reg[i] for i in t.vertices) if idx >= 0 else max(reg[i] for i in t.vertices)) == idx)

def decimate_region(idx, target):
    """Collapse only the vertices of one region down to roughly `target` triangles."""
    have = region_tris(idx)
    if have <= target:
        return
    reg = [region_of(v.co) for v in me.vertices]
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_mode(type="VERT")
    bpy.ops.mesh.select_all(action="DESELECT")
    bpy.ops.object.mode_set(mode="OBJECT")
    for v in me.vertices:
        v.select = reg[v.index] == idx
    bpy.ops.object.mode_set(mode="EDIT")
    selected_share = sum(1 for r in reg if r == idx) / len(reg)
    bpy.ops.mesh.decimate(ratio=max(target / have, 0.002))
    bpy.ops.object.mode_set(mode="OBJECT")

print("start tris", tri_count())
rest = cfg["triangles"] - sum(d["triangles"] for d in cfg["detail"])
decimate_region(-1, rest)
for i, d in enumerate(cfg["detail"]):
    decimate_region(i, d["triangles"])
print("final tris", tri_count(), "verts", len(me.vertices))
for i, d in enumerate(cfg["detail"]):
    print(" ", d["name"], region_tris(i))

# keep only the base colour map, resized
mat = me.materials[0]
nt = mat.node_tree
bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
base = bsdf.inputs["Base Color"].links[0].from_node
img = base.image
for n in list(nt.nodes):
    if n not in (bsdf, base) and n.type != "OUTPUT_MATERIAL":
        nt.nodes.remove(n)
bsdf.inputs["Metallic"].default_value = 0.0
bsdf.inputs["Roughness"].default_value = 0.9
size = cfg["textureSize"]
if img.size[0] > size:
    img.scale(size, size)
img.filepath_raw = str(work / "basecolor.png")
img.file_format = "PNG"
img.save()
img.pack()
for p in me.polygons:
    p.use_smooth = True
bpy.ops.outliner.orphans_purge(do_recursive=True)
bpy.ops.wm.save_as_mainfile(filepath=str(work / "prepared.blend"), compress=True)
