"""A cast member (Wolf, Pinocchio, Santa) on Mixamo's own skeleton, with every downloaded motion as a clip.
blender -b --factory-startup -P cast_pack.py -- <name> [--glasses]  ->  assets/work/<name>/cast_raw.glb + cast.json

Mixamo's skinned character and its motions share one skeleton, so no retargeting: the motion's action is simply
moved onto the character's armature. The body is textured with our own base colour (assets/work/<name>/basecolor.png).
Bones lose their "mixamorig:" prefix so the game's bone names (Hips, LeftArm, ...) work. Clip names: "5H~uppercut".
"""
import bpy, json, sys, re
from pathlib import Path
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:]
name = argv[0]
ROOT = Path(__file__).resolve().parents[2]
work = ROOT / "assets" / "work" / name
motions = ROOT / "assets" / "source" / name / "mixamo"
keep = None
if "--only" in argv:                                  # a comma list of clip groups to keep, e.g. 5H,5S,idle
    keep = set(argv[argv.index("--only") + 1].split(","))
PREFIX = "mixamorig:"

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=str(motions / "_character.fbx"))
rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
body = next(o for o in bpy.data.objects if o.type == "MESH")

# our texture on a plain material
png = work / "basecolor.png"
mat = bpy.data.materials.new(name)
mat.use_nodes = True
nt = mat.node_tree
for n in list(nt.nodes):
    if n.type != "OUTPUT_MATERIAL":
        nt.nodes.remove(n)
bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
bsdf.inputs["Roughness"].default_value = 1.0
tex = nt.nodes.new("ShaderNodeTexImage")
tex.image = bpy.data.images.load(str(png))
nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
nt.links.new(bsdf.outputs["BSDF"], nt.nodes["Material Output"].inputs["Surface"])
body.data.materials.clear()
body.data.materials.append(mat)
body.name = "body"

# bone and vertex-group names without the namespace
for b in rig.data.bones:
    if b.name.startswith(PREFIX):
        b.name = b.name[len(PREFIX):]
for g in body.vertex_groups:
    if g.name.startswith(PREFIX):
        g.name = g.name[len(PREFIX):]

if "--glasses" in argv:                                # rigid on the head, over the eyes
    with bpy.data.libraries.load(str(ROOT / "assets/work/wolf_glasses/prepared.blend")) as (src, dst):
        dst.objects = ["body"]
    glasses = dst.objects[0]
    glasses.name = "glasses"
    bpy.context.scene.collection.objects.link(glasses)
    # same fit as tools: front lenses outside the brow fur, tipped forward a little
    from mathutils import Matrix
    pts = [v.co for v in glasses.data.vertices]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    centre = (lo + hi) / 2
    glasses.data.transform(Matrix.Translation((0, -0.725, 1.685)) @ Matrix.Rotation(0.28, 4, "X") @ Matrix.Scale(1.02, 4) @ Matrix.Translation(-centre))
    # measured on the exported wolf: the lens bridge came out 7 cm to one side of the eyes
    glasses.data.transform(Matrix.Translation((0.069, 0.0, 0.0)))
    # Mixamo's body mesh sits in the armature's own space (centimetres, rotated); express the glasses, fitted in
    # world metres above, in that same local space so they land on the face and move with the head
    link = rig.matrix_world @ body.matrix_parent_inverse @ body.matrix_basis
    glasses.data.transform(link.inverted())
    glasses.parent = rig
    glasses.matrix_parent_inverse = body.matrix_parent_inverse.copy()
    glasses.matrix_basis = body.matrix_basis.copy()
    glasses.vertex_groups.new(name="Head").add(list(range(len(glasses.data.vertices))), 1.0, "REPLACE")
    glasses.modifiers.new("Armature", "ARMATURE").object = rig

# Mixamo's auto-rigger ties cloth beside the armpit (Santa's singlet) to the upper arm, so raising the arms drags
# the armholes and sides up the arm. Cloth is found by its colour in our texture (the singlet is white, the arms
# are skin and ink); most of its upper-arm weight goes to the collarbone and chest, then the seam is smoothed.
def free_cloth_from_arms(body, keep=0.12):
    import numpy as np
    img = tex.image
    w, h = img.size
    px = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(px)
    px = px.reshape(h, w, 4)
    me = body.data
    uv = me.uv_layers.active.data
    n = len(me.vertices)
    acc, cnt = np.zeros((n, 2)), np.zeros(n)
    for poly in me.polygons:
        for li in poly.loop_indices:
            v = me.loops[li].vertex_index
            acc[v] += uv[li].uv
            cnt[v] += 1
    acc /= np.maximum(cnt, 1)[:, None]
    xs = np.clip((acc[:, 0] % 1) * w, 0, w - 1).astype(int)
    ys = np.clip((acc[:, 1] % 1) * h, 0, h - 1).astype(int)
    rgb = px[ys, xs, :3]
    hi, lo = rgb.max(1), rgb.min(1)
    cloth = (lo > 0.55) & ((hi - lo) < 0.12 * np.maximum(hi, 1e-3) + 0.05)
    groups = {g.name: g for g in body.vertex_groups}
    moved = 0
    for side in ("Left", "Right"):
        arm, sh, chest = groups.get(side + "Arm"), groups.get(side + "Shoulder"), groups.get("Spine2")
        if not (arm and sh and chest):
            continue
        weights = np.zeros((n, 3))
        for v in me.vertices:
            for ge in v.groups:
                if ge.group == arm.index: weights[v.index, 0] = ge.weight
                elif ge.group == sh.index: weights[v.index, 1] = ge.weight
                elif ge.group == chest.index: weights[v.index, 2] = ge.weight
        hit = cloth & (weights[:, 0] > 0.01)
        give = weights[hit, 0] * (1 - keep)
        weights[hit, 0] -= give
        weights[hit, 1] += give * 0.55
        weights[hit, 2] += give * 0.45
        # smooth the three across the cloth and two rings round it, keeping each vertex's total for them
        nb = [[] for _ in range(n)]
        for e in me.edges:
            a, b = e.vertices
            nb[a].append(b); nb[b].append(a)
        region = set(np.flatnonzero(hit))
        for _ in range(2):
            region |= {j for i in list(region) for j in nb[i]}
        region = sorted(region)
        total = weights.sum(1)
        for _ in range(4):
            nxt = weights.copy()
            for i in region:
                if nb[i]:
                    nxt[i] = 0.5 * weights[i] + 0.5 * weights[nb[i]].mean(0)
            s = nxt[region].sum(1)
            nxt[region] *= (total[region] / np.maximum(s, 1e-6))[:, None]
            weights = nxt
        for i in region:
            for g, k in ((arm, 0), (sh, 1), (chest, 2)):
                if weights[i, k] > 1e-4:
                    g.add([int(i)], float(weights[i, k]), "REPLACE")
                else:
                    g.remove([int(i)])
        moved += int(hit.sum())
    print(f"[cast] {name}: freed {moved} cloth vertices from the upper arms", flush=True)

if "--cloth" in argv:
    free_cloth_from_arms(body)

# Mixamo's character download and its motion downloads do NOT share a rest pose: the character came in its own
# relaxed pose (arms down, fingers curled), the motions are keyed against a T-pose. Blender keys bones relative
# to rest, so motion keys laid on the character's rest put every arm and finger at the wrong angle (splayed hands).
# Fix: re-express each motion's keys against the character's own rest, so every bone ends up exactly where the
# motion puts it. The skin is left as Mixamo bound it (baking it into the T-pose and back stretched the singlet).
# A bone's armature-space matrix is M = M_parent (Rp^-1 R) B, R its rest and B its key; to keep M with the
# character's rest R' the key becomes B' = (R'^-1 Rp') (Rp^-1 R) B.
from mathutils import Matrix, Quaternion
mine = {b.name: b for b in rig.data.bones}

def retarget(action, src):
    theirs = {(b.name[len(PREFIX):] if b.name.startswith(PREFIX) else b.name): b for b in src.data.bones}
    curves = {}
    for fc in action.fcurves:
        if '"' not in fc.data_path:
            continue
        bone, prop = fc.data_path.split('"')[1], fc.data_path.rsplit(".", 1)[1]
        curves.setdefault(bone, {})[(prop, fc.array_index)] = fc
    start = action.frame_range[0]
    for bone, b in mine.items():
        t = theirs.get(bone)
        if t is None:
            continue
        R, Rp = t.matrix_local, (t.parent.matrix_local if t.parent else Matrix())
        R2, Rp2 = b.matrix_local, (b.parent.matrix_local if b.parent else Matrix())
        C = R2.inverted() @ Rp2 @ Rp.inverted() @ R
        have = curves.get(bone, {})
        if any(k[0] == "rotation_euler" for k in have):
            raise SystemExit(f"{action.name}: {bone} is keyed in euler")
        frames = sorted({round(k.co[0], 3) for fc in have.values() for k in fc.keyframe_points}) or [start]
        rot = [have.get(("rotation_quaternion", i)) for i in range(4)]
        loc = [have.get(("location", i)) for i in range(3)]
        out_q, out_l, prev = [], [], None
        for f in frames:
            q = Quaternion([fc.evaluate(f) if fc else (1.0, 0, 0, 0)[i] for i, fc in enumerate(rot)]).normalized()
            l = [fc.evaluate(f) if fc else 0.0 for fc in loc]
            B = C @ Matrix.Translation(l) @ q.to_matrix().to_4x4()
            q2 = B.to_quaternion()
            if prev is not None and prev.dot(q2) < 0:       # same hemisphere as the frame before: no long-way flips
                q2.negate()
            prev = q2
            out_q.append(q2); out_l.append(B.to_translation())
        path = f'pose.bones["{bone}"]'
        for i in range(4):
            fc = rot[i] or action.fcurves.new(f"{path}.rotation_quaternion", index=i, action_group=bone)
            fc.keyframe_points.clear()
            fc.keyframe_points.add(len(frames))
            fc.keyframe_points.foreach_set("co", [v for f, q in zip(frames, out_q) for v in (f, q[i])])
            for k in fc.keyframe_points:
                k.interpolation = "LINEAR"
        for i in range(3):
            fc = loc[i] or action.fcurves.new(f"{path}.location", index=i, action_group=bone)
            fc.keyframe_points.clear()
            fc.keyframe_points.add(len(frames))
            fc.keyframe_points.foreach_set("co", [v for f, l in zip(frames, out_l) for v in (f, l[i])])
            for k in fc.keyframe_points:
                k.interpolation = "LINEAR"
        for fc in [*rot, *loc]:
            if fc:
                fc.update()

# every motion becomes an NLA track on the character's rig
rig.animation_data_create()
clips = {}
first_of = {}
files = sorted(p for p in motions.glob("*.fbx") if not p.name.startswith("_"))
for path in files:
    group, _, rest = path.stem.partition("__")
    if keep and group not in keep:
        continue
    before_o, before_a = set(bpy.data.objects), set(bpy.data.actions)
    bpy.ops.import_scene.fbx(filepath=str(path))
    new_a = set(bpy.data.actions) - before_a
    action = next(iter(new_a), None)
    if action is None:
        continue
    start, end = (int(round(x)) for x in action.frame_range)
    for fc in action.fcurves:
        fc.data_path = fc.data_path.replace(PREFIX, "")
    retarget(action, next(o for o in set(bpy.data.objects) - before_o if o.type == "ARMATURE"))
    for o in set(bpy.data.objects) - before_o:
        bpy.data.objects.remove(o)
    clip = f"{group}~{rest}"
    for label in ([clip] + ([group] if group not in first_of else [])):
        t = rig.animation_data.nla_tracks.new()
        t.name = label
        s = t.strips.new(label, 1, action)
        s.action_frame_start, s.action_frame_end = start, end
        clips[label] = {"frames": max(2, end - start + 1), "loop": group in ("idle", "walkF", "walkB", "run", "crouch", "block", "crouchBlock"), "face": [], "source": path.name}
    first_of.setdefault(group, clip)
    action.use_fake_user = True
rig.animation_data.action = None

bpy.ops.object.select_all(action="DESELECT")
out = work / "cast_raw.glb"
bpy.ops.export_scene.gltf(filepath=str(out), export_format="GLB", export_animations=True, export_animation_mode="NLA_TRACKS",
                          export_skins=True, export_yup=True, export_image_format="JPEG", export_jpeg_quality=88,
                          export_optimize_animation_size=True, export_apply=False, export_morph=False)
(work / "cast.json").write_text(json.dumps(clips))
print(f"[cast] {name}: {len(clips)} clips, {len(body.data.polygons)} faces, {out.stat().st_size / 1e6:.1f} MB", flush=True)
