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
    # centred on the face: the lens bridge on the head bone's midline (a hand-measured 7 cm nudge here once put
    # the bridge over one eye)
    xs = [v.co.x for v in glasses.data.vertices]
    mid_x = (rig.matrix_world @ rig.data.bones["Head"].head_local).x
    print(f"[cast] glasses: bridge {((min(xs) + max(xs)) / 2 - mid_x) * 100:+.1f} cm off the midline, centred", flush=True)
    glasses.data.transform(Matrix.Translation((mid_x - (min(xs) + max(xs)) / 2, 0.0, 0.0)))
    # shiny: polished wire and glass, whatever the scan's material said
    for m in glasses.data.materials:
        if m and m.use_nodes:
            for n in m.node_tree.nodes:
                if n.type == "BSDF_PRINCIPLED":
                    n.inputs["Metallic"].default_value = 0.85
                    n.inputs["Roughness"].default_value = 0.12
    # Mixamo's body mesh sits in the armature's own space (centimetres, rotated); express the glasses, fitted in
    # world metres above, in that same local space so they land on the face and move with the head
    link = rig.matrix_world @ body.matrix_parent_inverse @ body.matrix_basis
    glasses.data.transform(link.inverted())
    glasses.parent = rig
    glasses.matrix_parent_inverse = body.matrix_parent_inverse.copy()
    glasses.matrix_basis = body.matrix_basis.copy()
    glasses.vertex_groups.new(name="Head").add(list(range(len(glasses.data.vertices))), 1.0, "REPLACE")
    glasses.modifiers.new("Armature", "ARMATURE").object = rig

# Meshy models with the arms held close come out with the upper arm fused to the ribs: the armpit sits too low and
# raising the arm opens a wing of skin and shirt. Cut the two apart on an upright plane up to where an armpit
# belongs, close each side with a flat patch, and let each side follow only its own bones.
def free_fused_arms(body, below_shoulder=0.075):
    import bmesh
    import numpy as np
    from mathutils.bvhtree import BVHTree
    W = body.matrix_world
    tw, th = tex.image.size
    px = np.empty(tw * th * 4, np.float32)
    tex.image.pixels.foreach_get(px)
    px = px.reshape(th, tw, 4)
    colour = lambda c: px[min(th - 1, int(c.y % 1 * th)), min(tw - 1, int(c.x % 1 * tw)), :3]
    for side in ("Left", "Right"):
        joint = lambda b: rig.matrix_world @ rig.data.bones[side + b].head_local
        sh, el = joint("Arm"), joint("ForeArm")
        sg = 1 if sh.x > 0 else -1
        bm = bmesh.new()
        bm.from_mesh(body.data)
        bm.transform(W)
        tree = BVHTree.FromBMesh(bm)
        top = sh.z - below_shoulder
        # the thinnest place between ribs and arm, height by height
        necks, low = [], None
        z = el.z
        while z < top:
            t = (sh.z - z) / (sh.z - el.z)
            reach = abs(sh.x + (el.x - sh.x) * t) - 0.03
            best = None
            for i in range(int((reach - 0.12) / 0.005) + 1):
                x = 0.12 + i * 0.005
                f = tree.ray_cast(Vector((sg * x, -2, z)), Vector((0, 1, 0)))[0]
                b = tree.ray_cast(Vector((sg * x, 2, z)), Vector((0, -1, 0)))[0]
                d = (b.y - f.y) if f and b else 0.0
                if best is None or d < best[0]:
                    best = (d, x)
            if best[0] > 0:
                low = z if low is None else low
                necks.append(best)
            else:
                necks, low = [], None                       # daylight between them: not fused yet
            z += 0.005
        if not necks:
            print(f"[cast] {name}: {side} arm is not fused", flush=True)
            bm.free()
            continue
        thin = sorted(x for _, x in sorted(necks)[:max(3, len(necks) // 2)])
        cut = sg * thin[len(thin) // 2]
        near = lambda f: all(low - 0.08 < v.co.z < top + 0.05 and abs(v.co.x - cut) < 0.12 for v in f.verts)
        geom = lambda fs: list({e for f in fs for e in f.edges} | {v for f in fs for v in f.verts}) + fs
        bmesh.ops.bisect_plane(bm, geom=geom([f for f in bm.faces if near(f)]), dist=1e-5, plane_co=(0, 0, top), plane_no=(0, 0, 1))
        under = [f for f in bm.faces if near(f) and f.calc_center_median().z < top]
        bmesh.ops.bisect_plane(bm, geom=geom(under), dist=1e-5, plane_co=(cut, 0, 0), plane_no=(1, 0, 0))
        on = {e for e in bm.edges if all(abs(v.co.x - cut) < 2e-5 and low - 0.08 < v.co.z < top + 2e-5 for v in e.verts)}
        # the cut is one U: down the front crease, under, up the back. Keep the longest chain only
        chains, left = [], set(on)
        while left:
            todo, chain = [left.pop()], set()
            while todo:
                e = todo.pop(); chain.add(e)
                for v in e.verts:
                    for o in v.link_edges:
                        if o in left:
                            left.discard(o); todo.append(o)
            chains.append(chain)
        u = max(chains, key=lambda c: sum(e.calc_length() for e in c))
        ends = [v for v in {v for e in u for v in e.verts} if sum(o in u for o in v.link_edges) == 1]
        if len(ends) != 2 or any(abs(v.co.z - top) > 1e-3 for v in ends):
            raise SystemExit(f"{name}: {side} armpit cut is not a clean U: {len(u)} edges, ends {[tuple(round(c, 3) for c in v.co) for v in ends]}")
        uv = bm.loops.layers.uv.active
        bmesh.ops.split_edges(bm, edges=list(u))
        rim = [e for e in bm.edges if len(e.link_faces) == 1 and all(abs(v.co.x - cut) < 2e-5 and v.co.z < top + 2e-5 and v.co.z > low - 0.08 for v in e.verts)]
        for arm_side in (False, True):
            mine_e = [e for e in rim if ((e.link_faces[0].calc_center_median().x - cut) * sg > 0) == arm_side]
            nxt = {}
            for e in mine_e:                                # walk against the neighbours' winding, so the patch faces out
                l = e.link_loops[0]
                nxt[l.link_loop_next.vert] = l.vert
            start = next(v for v in nxt if v not in nxt.values())
            ring = [start]
            while ring[-1] in nxt:
                ring.append(nxt[ring[-1]])
            patch = bm.faces.new(ring)
            patch.smooth = True
            # skin in shadow on the arm, shirt in shadow on the ribs, taken from texels he already has; the solid ink
            # and the wrong surface's colour left beside the cut get the same
            want = np.array((0.46, 0.26, 0.18) if arm_side else (0.27, 0.235, 0.18))
            pool = [l[uv].uv.copy() for f in bm.faces if f is not patch and top - 0.2 < f.calc_center_median().z < top + 0.1 for l in f.loops]
            shade = min(pool, key=lambda c: float(((colour(c) - want) ** 2).sum()))
            for l in patch.loops:
                l[uv].uv = shade
            for f in bm.faces:
                m = f.calc_center_median()
                off = (m.x - cut) * sg
                if f is patch or not (low - 0.03 < m.z < top + 0.01) or (off > 0) != arm_side or abs(off) > 0.05:
                    continue
                c = np.mean([colour(l[uv].uv) for l in f.loops], axis=0)
                skin = c.max() > 0.16 and (c.max() - c.min()) / c.max() > 0.42
                if c.max() < 0.07 or skin != arm_side:
                    for l in f.loops:
                        l[uv].uv = shade
            bmesh.ops.triangulate(bm, faces=[patch], ngon_method="EAR_CLIP")
        # each side follows its own bones, easing into Mixamo's weights just under the new armpit
        dl = bm.verts.layers.deform.verify()
        idx = {g.name: g.index for g in body.vertex_groups}
        arm_ids = {idx[side + b] for b in ("Arm", "ForeArm") if side + b in idx}
        patch_v = {v for e in rim for v in e.verts}
        out_v = {v for e in rim for f in e.link_faces if (f.calc_center_median().x - cut) * sg > 0 for v in f.verts}
        for v in bm.verts:
            if v.co.x * sg < 0 or not (el.z - 0.25 < v.co.z < top):
                continue
            off = (v.co.x - cut) * sg
            outside = (v in out_v) if (v in patch_v or abs(off) < 2e-5) else off > 0
            if outside and v.co.z < el.z:
                continue
            k = min(1.0, (top - v.co.z) / 0.05)
            k = k * k * (3 - 2 * k)
            d = v[dl]
            wrong = [i for i in d.keys() if (i in arm_ids) != outside]
            freed = sum(d[i] for i in wrong) * k
            if freed <= 0:
                continue
            for i in wrong:
                d[i] *= 1 - k
            right = [i for i in d.keys() if (i in arm_ids) == outside and d[i] > 0]
            have = sum(d[i] for i in right)
            if have > 1e-4:
                for i in right:
                    d[i] += freed * d[i] / have
            else:
                i = idx[side + "Arm"] if outside else idx["Spine1"]
                d[i] = d.get(i, 0.0) + freed
        # the ribs kept the bulge that reached out to the arm: tuck it in, so no flap sticks out when the arm lifts
        for v in bm.verts:
            off = (v.co.x - cut) * sg
            if not (low - 0.08 < v.co.z < top) or off < -0.07 or off > 2e-5 or (abs(off) < 2e-5 and v in out_v):
                continue
            a, b = 1 + off / 0.07, min(1.0, (top - v.co.z) / 0.05, (v.co.z - low + 0.08) / 0.05)
            v.co.x -= sg * 0.035 * a * a * (3 - 2 * a) * max(0.0, b)
        bm.transform(W.inverted())
        bm.to_mesh(body.data)
        bm.free()
        body.data.update()
        print(f"[cast] {name}: {side} arm cut free of the ribs, {low:.2f} to {top:.2f} m at x {cut:.3f}, {len(u)} edges", flush=True)

if "--free-arms" in argv:
    free_fused_arms(body)

# The Duckling's under-arm feathers are a thin sheet welded to the back corner of his ribs (an upright seam, so the
# cut is an upright plane set diagonally: 0.8 out + 0.6 back = seam), and Mixamo tied them
# partly to ribs and hips, so every lifted wing pulled them into a web. Cut the seam below the arm, close both
# sides, hang the sheet on the arm alone, and spread the elbow's bend along it so it fans open.
def free_wing_feathers(body, seam=0.25, top=1.07, low=0.80):
    import bmesh
    W = body.matrix_world
    bm = bmesh.new()
    bm.from_mesh(body.data)
    bm.transform(W)
    uv = bm.loops.layers.uv.active
    dl = bm.verts.layers.deform.verify()
    idx = {g.name: g.index for g in body.vertex_groups}
    ease = lambda t: (lambda k: k * k * (3 - 2 * k))(max(0.0, min(1.0, t)))
    for side in ("Left", "Right"):
        sg = 1 if (rig.matrix_world @ rig.data.bones[side + "Arm"].head_local).x > 0 else -1
        beyond = lambda c: 0.8 * c.x * sg + 0.6 * c.y - seam      # > 0 on the feather side
        near = lambda f: all(low < v.co.z < top + 0.06 and abs(beyond(v.co)) < 0.07 and v.co.x * sg > 0.12 for v in f.verts)
        geom = lambda fs: list({e for f in fs for e in f.edges} | {v for f in fs for v in f.verts}) + fs
        bmesh.ops.bisect_plane(bm, geom=geom([f for f in bm.faces if near(f)]), dist=1e-5, plane_co=(0, 0, top), plane_no=(0, 0, 1))
        under = [f for f in bm.faces if near(f) and f.calc_center_median().z < top]
        bmesh.ops.bisect_plane(bm, geom=geom(under), dist=1e-5, plane_co=(sg * seam / 0.8, 0, 0), plane_no=(0.8 * sg, 0.6, 0))
        flat = lambda e: all(abs(beyond(v.co)) < 2e-5 and v.co.x * sg > 0.12 and low < v.co.z < top + 2e-5 for v in e.verts)
        bmesh.ops.split_edges(bm, edges=[e for e in bm.edges if flat(e) and len(e.link_faces) == 2])
        rim = [e for e in bm.edges if len(e.link_faces) == 1 and flat(e)]
        sheet_v, patches = set(), 0
        for outer in (False, True):
            mine_e = [e for e in rim if (beyond(e.link_faces[0].calc_center_median()) > 0) == outer]
            if outer:
                sheet_v = {v for e in mine_e for v in e.verts}
            nxt = {}
            for e in mine_e:                                # against the neighbours' winding, so the patch faces out
                l = e.link_loops[0]
                nxt[l.link_loop_next.vert] = l.vert
            starts = [v for v in nxt if v not in set(nxt.values())]
            while nxt:
                at = starts.pop() if starts else next(iter(nxt))
                ring = [at]
                while ring[-1] in nxt:
                    ring.append(nxt.pop(ring[-1]))
                if ring[-1] is ring[0]:
                    ring.pop()
                if len(ring) < 3 or len(set(ring)) != len(ring) or bm.faces.get(ring):
                    continue                                # a sliver, or already closed by a face of its own
                patch = bm.faces.new(ring)
                patch.smooth = True
                for l in patch.loops:                       # its own rim's feather colour
                    l[uv].uv = next(o for o in l.vert.link_loops if o.face is not patch)[uv].uv
                bmesh.ops.triangulate(bm, faces=[patch], ngon_method="EAR_CLIP")
                patches += 1
        arm, fore = idx[side + "Arm"], idx[side + "ForeArm"]
        limb = {i for b, i in idx.items() if b.startswith(side) and any(k in b for k in ("Arm", "Hand"))}
        shoulder_x = abs((rig.matrix_world @ rig.data.bones[side + "ForeArm"].head_local).x)
        for v in bm.verts:
            x, z = v.co.x * sg, v.co.z
            if x < 0 or not (low < z < top + 0.05):
                continue
            d = v[dl]
            out = v in sheet_v or beyond(v.co) > 3e-5
            if out:
                if x > shoulder_x + 0.22:
                    continue
                k = ease((top + 0.05 - z) / 0.08) * (1 - ease((x - shoulder_x - 0.10) / 0.12))
                bend = ease((x - 0.32) / 0.30)       # upper arm at the ribs, forearm past the elbow
                for i in list(d.keys()):
                    d[i] *= 1 - k
                d[arm] = d.get(arm, 0.0) + k * (1 - bend)
                d[fore] = d.get(fore, 0.0) + k * bend
            elif z < top:
                k = ease((top - z) / 0.14)
                freed = sum(d[i] for i in d.keys() if i in limb) * k
                body_ids = [i for i in d.keys() if i not in limb and d[i] > 0]
                have = sum(d[i] for i in body_ids)
                if freed <= 0 or have < 1e-4:
                    continue
                for i in list(d.keys()):
                    d[i] = d[i] * (1 - k) if i in limb else d[i] * (1 + freed / have)
        print(f"[cast] {name}: {side} feathers cut free of the ribs below {top:.2f} m, {len(rim) // 2} edges, {patches} patches", flush=True)
    bm.transform(W.inverted())
    bm.to_mesh(body.data)
    bm.free()
    body.data.update()

if "--free-feathers" in argv:
    free_wing_feathers(body)

# Mixamo's auto-rigger ties cloth beside the armpit (Santa's singlet) to the upper arm, so raising the arms drags
# the armholes and sides up the arm. Cloth is found by its colour in our texture (the singlet is white, the arms
# are skin and ink); most of its upper-arm weight goes to the collarbone and chest, then the seam is smoothed.
def free_cloth_from_arms(body, keep=0.12, brown=False):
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
    if brown:
        # Jack's shirt: a dull brown beside orange skin, so saturation tells them apart. Ink lines and the black
        # shadow under the arm say nothing by colour; they take the label of the surface round them.
        sat = (hi - lo) / np.maximum(hi, 1e-3)
        label = np.where(hi < 0.16, 0.0, np.clip((0.42 - sat) / 0.1, -1, 1))
        a, b = np.array([e.vertices[:] for e in me.edges]).T
        deg = np.maximum(np.bincount(a, minlength=n) + np.bincount(b, minlength=n), 1)
        sure = label.copy()
        for _ in range(40):
            label = 0.35 * sure + (np.bincount(a, label[b], n) + np.bincount(b, label[a], n)) / deg * np.where(sure == 0, 1.0, 0.65)
        cloth = label > 0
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

if "--cloth" in argv or "--brown-cloth" in argv:
    free_cloth_from_arms(body, brown="--brown-cloth" in argv)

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
