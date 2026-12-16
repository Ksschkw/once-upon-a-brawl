"""Step 4: put the weapon in her hand, bake the animations, export the web GLB.
blender -b --factory-startup -P anim.py -- characters/<name>.json [--preview out_dir] [--only clip,clip]

Character space used by the clip file: (s, f, u) = toward her left, forward, up, in metres.
Clips live in clips/<name>.py. Every clip is baked at 60 fps so frame N here is game frame N.
"""
import bpy, json, sys, math, runpy
from pathlib import Path
from mathutils import Vector, Matrix, Quaternion
sys.path.insert(0, str(Path(__file__).resolve().parent))
import mocap, declip, twist as twisting, pillow

args = sys.argv[sys.argv.index("--") + 1:]
cfg = json.loads(Path(args[0]).read_text())
HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
work = ROOT / "assets" / "work" / cfg["name"]
bpy.ops.wm.open_mainfile(filepath=str(work / "rigged.blend"))
rig = bpy.data.objects["rig"]
body = bpy.data.objects["body"]
sys.path.insert(0, str(HERE))
data = runpy.run_path(str(HERE / "clips" / f"{cfg['name']}.py"))
CLIPS, BASE = data["CLIPS"], data["BASE"]

def v(t):
    return Vector((t[0], -t[1], t[2]))

def rot(axis, deg):
    return Matrix.Rotation(math.radians(deg), 3, Vector(axis).normalized())

def euler(lean, twist, side):
    """lean > 0 tips forward, twist > 0 turns to her left, side > 0 tips to her right."""
    return rot((0, 0, 1), twist) @ rot((1, 0, 0), lean) @ rot((0, -1, 0), side)

def arc(a, b):
    return a.rotation_difference(b).to_matrix()

def frame_from(a, b):
    """Orthonormal frame with x along a and y towards b."""
    x = a.normalized()
    y = b - x * b.dot(x)
    if y.length < 1e-4:
        y = x.orthogonal()
    y.normalize()
    return Matrix((x, y, x.cross(y))).transposed()

# ---------- weapon ----------
bones = rig.data.bones
def head(n):
    return bones[n].head_local.copy()

wrist, mid1 = head("RightHand"), head("RightHandMiddle1")
grip_axis = (head("RightHandIndex1") - head("RightHandPinky1")).normalized()
finger_dir = (mid1 - wrist).normalized()
palm = (head("RightHandIndex1") - wrist).cross(head("RightHandPinky1") - wrist).normalized()
if palm.y > 0:
    palm.negate()
grip = wrist.lerp(mid1, 0.6) + palm * 0.02
REST_GRIP = frame_from(grip_axis, finger_dir)

weapon = cfg.get("weapon")
if weapon:
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(ROOT / weapon["source"]))
    parts = [o for o in set(bpy.data.objects) - before if o.type == "MESH"]
    spoon = parts[0]
    spoon.data.transform(spoon.matrix_world)
    spoon.parent = None
    spoon.matrix_world = Matrix.Identity(4)
    spoon.name = "weapon"
    xs = [p.co.x for p in spoon.data.vertices]
    length = max(xs) - min(xs)
    hold = max(xs) - length * weapon["gripFromEnd"]
    near = [p.co for p in spoon.data.vertices if abs(p.co.x - hold) < length * 0.08]
    centre = Vector((hold, sum(p.y for p in near) / len(near), sum(p.z for p in near) / len(near)))
    x_axis = -grip_axis                                   # handle end below the fist, bowl above
    z_axis = (palm - x_axis * palm.dot(x_axis)).normalized()
    M = Matrix((x_axis, z_axis.cross(x_axis), z_axis)).transposed()
    scale = weapon["length"] / length
    for p in spoon.data.vertices:
        p.co = grip + M @ ((p.co - centre) * scale)
    for o in set(bpy.data.objects) - before:
        if o != spoon:
            bpy.data.objects.remove(o)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    b = rig.data.edit_bones.new("Weapon")
    b.head, b.tail = grip, grip + grip_axis * 0.2
    b.parent = rig.data.edit_bones["RightHand"]
    bpy.ops.object.mode_set(mode="OBJECT")
    bones = rig.data.bones
    group = spoon.vertex_groups.new(name="Weapon")
    group.add(range(len(spoon.data.vertices)), 1.0, "REPLACE")
    spoon.parent = rig
    spoon.modifiers.new("Armature", "ARMATURE").object = rig
    img = next(n.image for n in spoon.data.materials[0].node_tree.nodes if n.type == "TEX_IMAGE")
    img.scale(weapon["textureSize"], weapon["textureSize"])
    img.pack()

# ---------- Sleeping Beauty's pillow ----------
if "pillow" in cfg:
    pillow.attach(rig, cfg["pillow"])
    bones = rig.data.bones

# ---------- posing ----------
REST = {b.name: b.matrix_local.to_3x3() for b in bones}
HEAD = {b.name: b.head_local.copy() for b in bones}
ORDER = [b.name for b in bones]                            # parents come before children
PARENT = {b.name: b.parent.name if b.parent else None for b in bones}
ORDER.sort(key=lambda n: len(bones[n].parent_recursive))
FINGER_AXIS = {}
for side in ("Left", "Right"):
    w = HEAD[side + "Hand"]
    n = (HEAD[side + "HandIndex1"] - w).cross(HEAD[side + "HandPinky1"] - w).normalized()
    if n.y > 0:
        n.negate()
    across = (HEAD[side + "HandPinky1"] - HEAD[side + "HandIndex1"]).normalized()
    for f in ("Thumb", "Index", "Middle", "Ring", "Pinky"):
        d = (bones[f"{side}Hand{f}1"].tail_local - HEAD[f"{side}Hand{f}1"]).normalized()
        toward = n + across if f == "Thumb" else n
        FINGER_AXIS[side + f] = d.cross(toward).normalized()

def lengths(a, b, c):
    return (HEAD[b] - HEAD[a]).length, (HEAD[c] - HEAD[b]).length

SKIRT = []
for c in range(16):
    if f"Skirt{c}a" not in bones:
        break
    d = bones[f"Skirt{c}b"].tail_local - HEAD["Hips"]
    d.z = 0
    SKIRT.append(d.normalized())

def two_bone(root, target, a, b, pole):
    d = target - root
    dist = max(abs(a - b) + 1e-3, min(a + b - 1e-3, d.length))
    direction = d.normalized() if d.length > 1e-6 else Vector((0, 0, -1))
    cos_a = max(-1.0, min(1.0, (a * a + dist * dist - b * b) / (2 * a * dist)))
    n = pole - direction * pole.dot(direction)
    n.normalize()
    joint = root + direction * (a * cos_a) + n * (a * math.sqrt(1 - cos_a * cos_a))
    return joint, root + direction * dist

OLD_HIPS = 0.86                                             # pelvis height the hand-made poses were written for

def solve(p, given=None, given_hips=None):
    """Pose parameters -> rotation of every bone relative to its rest pose.
    `given` supplies body rotations from a motion file; fingers, skirt and weapon are still ours."""
    R, pos = {}, {}
    if given is None:
        hips = v(p["hips"])
        hips.z += (HEAD["Hips"].z - OLD_HIPS) * max(0.0, min(1.0, (hips.z - 0.17) / 0.63))
    else:
        hips = given_hips.copy()
    spin = euler(*p["spin"])
    shift = v(p["hips"]) - Vector((0, 0, OLD_HIPS))

    def place(name):
        parent = PARENT[name]
        pos[name] = hips if parent is None else pos[parent] + R[parent] @ (HEAD[name] - HEAD[parent])

    def turned(target):                    # tumbles carry hands and feet with the body
        return hips + spin @ (target - hips)

    lean, twist, side = p["torso"]
    step = euler(lean / 3, twist / 3, side / 3)
    for name in ORDER:
        place(name)
        parent = PARENT[name]
        base = R[parent] if parent else Matrix.Identity(3)
        if given is not None and name in given:
            R[name] = given[name]
            continue
        if name == "Hips":
            R[name] = spin @ euler(*p["hiprot"])
        elif name in ("Spine", "Spine1", "Spine2"):
            R[name] = base @ step
        elif name in ("Neck", "Head"):
            want = spin @ euler(*p["head"])
            follow = base.to_quaternion().slerp(want.to_quaternion(), 0.45 if name == "Neck" else 0.85)
            R[name] = follow.to_matrix()
        elif name.endswith("Shoulder"):
            R[name] = base
        elif name.endswith(("UpLeg", "Arm", "Leg", "ForeArm")) and not name.endswith(("Hand",)):
            sd = "Left" if name.startswith("Left") else "Right"
            k = sd[0].lower()
            arm = name.endswith(("Arm", "ForeArm"))
            chain = (sd + "Arm", sd + "ForeArm", sd + "Hand") if arm else (sd + "UpLeg", sd + "Leg", sd + "Foot")
            target = v(p[k + ("h" if arm else "f")])
            if arm:
                target += shift
            target = turned(target)
            pole = spin @ v(p[k + ("e" if arm else "k")])
            root = pos[chain[0]]
            a, b = lengths(*chain)
            joint, end = two_bone(root, target, a, b, pole)
            first = name == chain[0]
            d0 = (HEAD[chain[1]] - HEAD[chain[0]]) if first else (HEAD[chain[2]] - HEAD[chain[1]])
            want = (joint - root) if first else (end - joint)
            R[name] = arc((base @ d0).normalized(), want.normalized()) @ base
        elif name == "RightHand":
            forearm = R["RightForeArm"] @ (HEAD["RightHand"] - HEAD["RightForeArm"])
            R[name] = frame_from(spin @ v(p["spoon"]), forearm) @ REST_GRIP.inverted()
        elif name == "LeftHand":
            R[name] = base @ euler(*p["lwrist"])
        elif name.endswith("Foot"):
            pitch, yaw = p["lfr" if name.startswith("Left") else "rfr"]
            R[name] = spin @ rot((0, 0, 1), yaw) @ rot((1, 0, 0), pitch)
        elif name.endswith("ToeBase"):
            R[name] = base
        elif "Hand" in name:
            sd = "Left" if name.startswith("Left") else "Right"
            finger, joint = name[len(sd) + 4:-1], int(name[-1])
            curl = p["lcurl" if sd == "Left" else "rcurl"]
            deg = (30, 45, 40)[joint - 1] if finger == "Thumb" else (75, 95, 60)[joint - 1]
            R[name] = base @ rot(FINGER_AXIS[sd + finger], deg * curl)
        elif name.startswith("Skirt"):
            c, part = int(name[5:-1]), name[-1]
            d = SKIRT[c]
            swing = p["flare"] * (0.55 if part == "a" else 0.35)
            if part == "a":
                push = 0.0
                for sd, sx in (("Left", 1), ("Right", -1)):
                    near = max(0.0, min(1.0, 0.5 + sx * d.x * 1.2))
                    thigh = R["Hips"].inverted() @ (R[sd + "UpLeg"] @ (HEAD[sd + "Leg"] - HEAD[sd + "UpLeg"])).normalized()
                    flat = Vector((thigh.x, thigh.y, 0))
                    out = flat.dot(d)
                    if thigh.z > -0.05:
                        out = max(out, flat.length * 0.6)
                    push = max(push, near * max(0.0, math.degrees(math.asin(min(1.0, max(0.0, out))))) * 0.6)
                swing += push
            R[name] = base @ rot(Vector((0, 0, -1)).cross(d), swing)
        elif name == "Weapon":
            R[name] = base
        else:
            R[name] = base
    return R, hips

# ---------- clips ----------
EASE = {
    "lin": lambda t: t,
    "in": lambda t: t * t * t,
    "out": lambda t: 1 - (1 - t) ** 3,
    "io": lambda t: t * t * (3 - 2 * t),
    "snap": lambda t: 1 - (1 - t) ** 5,
    "back": lambda t: 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2,      # overshoot and settle
    "hold": lambda t: 0.0 if t < 1 else 1.0,
}

def mix(a, b, t):
    if isinstance(a, (int, float)):
        return a + (b - a) * t
    return tuple(x + (y - x) * t for x, y in zip(a, b))

def sample(keys, frame):
    if frame <= keys[0][0]:
        return keys[0][1]
    for (f0, p0, _), (f1, p1, ease) in zip(keys, keys[1:]):
        if f0 <= frame <= f1:
            t = EASE[ease]((frame - f0) / max(f1 - f0, 1e-6))
            return {k: mix(p0[k], p1[k], t) for k in p0}
    return keys[-1][1]

rig.animation_data_create()
twist = twisting.Twist(HEAD)
guard = declip.Declip(body, spoon if weapon else None, HEAD, PARENT, ORDER, {b.name: b.tail_local - b.head_local for b in bones})
scene = bpy.context.scene
scene.render.fps = 60

retarget = mocap.Retargeter(ROOT / cfg.get("motions", f"assets/source/{cfg['name']}/meshy"), HEAD, PARENT, ORDER, bones, frame_from, REST_GRIP, solve, BASE)
only = args[args.index("--only") + 1].split(",") if "--only" in args else None
names = [n for n in CLIPS if not only or n in only]
faces = {}
holder = pillow.Holder(HEAD, PARENT, REST, retarget.joints, two_bone, frame_from, data["MOVES"]) if "pillow" in cfg else None
for pb in rig.pose.bones:
    pb.rotation_mode = "QUATERNION"

for name in names:
    clip = CLIPS[name]
    keys = []
    for frame, over, ease in clip.get("keys", []):
        unknown = set(over) - set(BASE)
        assert not unknown, f"{name}: unknown pose keys {unknown}"
        keys.append((frame, {**BASE, **over}, ease))
    total = clip["frames"]
    rows = {n: [] for n in ORDER}
    hip_loc, hip_scale, weapon_scale, last = [], [], [], {}
    if "mocap" in clip:
        frames = retarget.clip(clip)
    else:
        frames = []
        for frame in range(total + 1):
            p = sample(keys, frame)
            if "extra" in clip:
                p = clip["extra"](dict(p), frame)
            R, hips = solve(p)
            local = {n: (R[PARENT[n]].inverted() @ R[n]) if PARENT[n] else R[n] for n in ORDER}
            frames.append([local, hips, p["squash"], p["spoonscale"]])
        retarget.blend(frames, clip)
    stance = [dict(frames[0][0]), frames[0][1].copy(), frames[0][2], frames[0][3]]
    if "hover" in clip and "mocap" not in clip:
        retarget.hover(frames, clip["hover"])
    if clip.get("floor"):
        retarget.floor(frames)
    if name == "idle":
        retarget.reference = stance if "mocap" not in clip else frames[0]      # hovering is added per clip
    if cfg.get("declip", True):
        guard.clip(frames, clip.get("loop", False))
    if cfg.get("twist", True):
        twist.drive(frames)
    held = holder.apply(name, clip, frames) if holder else []
    for local, hips, squash, spoonscale in frames:
        for n in ORDER:
            q = (REST[n].inverted() @ local[n] @ REST[n]).to_quaternion()
            if n in last:
                q.make_compatible(last[n])
            last[n] = q
            rows[n].append(q)
        hip_loc.append(REST["Hips"].inverted() @ (hips - HEAD["Hips"]))
        hip_scale.append((1 / math.sqrt(squash), squash, 1 / math.sqrt(squash)))
        weapon_scale.append((spoonscale,) * 3)

    action = bpy.data.actions.new(name)
    def curves(path, values, group):
        for i in range(len(values[0])):
            fc = action.fcurves.new(path, index=i, action_group=group)
            fc.keyframe_points.add(len(values))
            flat = [c for f, val in enumerate(values) for c in (f, val[i])]
            fc.keyframe_points.foreach_set("co", flat)
            fc.update()
    for n in ORDER:
        curves(f'pose.bones["{n}"].rotation_quaternion', rows[n], n)
    curves('pose.bones["Hips"].location', hip_loc, "Hips")
    curves('pose.bones["Hips"].scale', hip_scale, "Hips")
    if weapon:
        curves('pose.bones["Weapon"].scale', weapon_scale, "Weapon")
    if holder:
        curves('pose.bones["Pillow"].location', [p[0] for p in held], "Pillow")
        curves('pose.bones["Pillow"].scale', [p[1] for p in held], "Pillow")
    track = rig.animation_data.nla_tracks.new()
    track.name = name
    strip = track.strips.new(name, 0, action)
    if strip.action_slot is None:
        strip.action_slot = action.slots[0]
    track.mute = True
    faces[name] = {"frames": total, "loop": clip.get("loop", False), "face": clip.get("face", []), "source": clip.get("mocap"), "travel": clip.get("travel")}
    print(f"[anim] {name}: {total} frames", flush=True)

for track in rig.animation_data.nla_tracks:
    track.mute = False
bpy.ops.wm.save_as_mainfile(filepath=str(work / "animated.blend"), compress=True)

# ---------- export ----------
if not only:
    out = work / "export.glb"
    for o in bpy.context.scene.objects:
        o.select_set(o.type in {"MESH", "ARMATURE"})
    bpy.ops.export_scene.gltf(filepath=str(out), export_format="GLB", use_selection=True,
                              export_animation_mode="NLA_TRACKS", export_image_format="WEBP",
                              export_morph=True, export_morph_normal=False, export_def_bones=False)
    public = ROOT / "public" / "fighters"
    public.mkdir(parents=True, exist_ok=True)
    (public / f"{cfg['name']}.json").write_text(json.dumps(faces))
    print(f"[anim] exported {out.stat().st_size / 1e6:.1f} MB")

# ---------- preview ----------
if "--preview" in args:
    folder = args[args.index("--preview") + 1]
    cam = bpy.data.cameras.new("c"); cam.type = "ORTHO"; cam.clip_start = 0.01; cam.ortho_scale = 2.7
    co = bpy.data.objects.new("c", cam); scene.collection.objects.link(co); scene.camera = co
    scene.render.engine = "BLENDER_WORKBENCH"
    sh = scene.display.shading; sh.light = "STUDIO"; sh.color_type = "TEXTURE"
    scene.view_settings.view_transform = "Standard"
    scene.render.resolution_x = scene.render.resolution_y = 360
    d = Vector((-1, -0.45, 0.08)).normalized()
    co.location = Vector((0, -0.2, 1.05)) + d * 6
    co.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
    for track in rig.animation_data.nla_tracks:
        track.mute = True
    for name in names:
        action = bpy.data.actions[name]
        rig.animation_data.action = action
        rig.animation_data.action_slot = action.slots[0]
        for i, frame in enumerate(CLIPS[name]["show"]):
            scene.frame_set(frame)
            scene.render.filepath = f"{folder}/{name}_{i}.png"
            bpy.ops.render.render(write_still=True)
