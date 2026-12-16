"""Stress poses for checking a rig. Importable in Blender; also renders them headless:
blender -b --factory-startup -P poses.py -- rigged.blend out_dir
"""
import bpy, sys, math
from mathutils import Vector, Matrix

def turn(rig, name, axis, deg):
    """Rotate a pose bone about an axis given in rest (body) space: x = her left, -y = front, z = up."""
    pb = rig.pose.bones[name]
    rest = pb.bone.matrix_local.to_3x3()
    q = (rest.inverted() @ Matrix.Rotation(math.radians(deg), 3, Vector(axis).normalized()) @ rest).to_quaternion()
    pb.rotation_mode = "QUATERNION"
    pb.rotation_quaternion = q @ pb.rotation_quaternion

def curl(rig, side, amount):
    """amount 0 = open hand, 1 = fist."""
    b = rig.data.bones
    hand = b[side + "Hand"].head_local
    normal = (b[side + "HandIndex1"].head_local - hand).cross(b[side + "HandPinky1"].head_local - hand).normalized()
    if normal.y > 0:
        normal.negate()                      # palms face the front in the rest pose
    for finger in ("Index", "Middle", "Ring", "Pinky"):
        d = (b[f"{side}Hand{finger}1"].tail_local - b[f"{side}Hand{finger}1"].head_local).normalized()
        for i, deg in ((1, 75), (2, 95), (3, 60)):
            turn(rig, f"{side}Hand{finger}{i}", d.cross(normal), deg * amount)
    across = (b[side + "HandPinky1"].head_local - b[side + "HandIndex1"].head_local).normalized()
    d = (b[side + "HandThumb1"].tail_local - b[side + "HandThumb1"].head_local).normalized()
    for i, deg in ((1, 30), (2, 45), (3, 40)):
        turn(rig, f"{side}HandThumb{i}", d.cross(normal + across), deg * amount)

def stretch_report(body, label, factor=3.0):
    """Edges that stretched a lot in the current pose: the numeric sign of bad weights."""
    dg = bpy.context.evaluated_depsgraph_get()
    posed = body.evaluated_get(dg).data
    rest = body.data
    bad = []
    for e in rest.edges:
        a, b = e.vertices
        r = (rest.vertices[a].co - rest.vertices[b].co).length
        q = (posed.vertices[a].co - posed.vertices[b].co).length
        if q > r * factor and q > 0.03:
            bad.append((q, a))
    bad.sort(reverse=True)
    print(f"STRETCH {label}: {len(bad)} edges")
    for q, v in bad[:4]:
        names = body.vertex_groups
        w = {names[g.group].name: round(g.weight, 2) for g in rest.vertices[v].groups}
        print("   ", round(q, 3), "at", [round(c, 3) for c in rest.vertices[v].co], w)

def reset(rig):
    for pb in rig.pose.bones:
        pb.rotation_mode = "QUATERNION"
        pb.rotation_quaternion = (1, 0, 0, 0)
        pb.location = (0, 0, 0)

def fists(rig):
    curl(rig, "Left", 1); curl(rig, "Right", 1)

def guard(rig):
    """Fighting stance: elbows bent, fists up, knees soft."""
    fists(rig)
    for s, x in (("Left", 1), ("Right", -1)):
        turn(rig, s + "Arm", (1, 0, 0), -35)
        turn(rig, s + "ForeArm", (1, 0, 0), -105)
        turn(rig, s + "UpLeg", (1, 0, 0), -25 if x > 0 else 5)
        turn(rig, s + "Leg", (1, 0, 0), 30 if x > 0 else 22)

def arms_up(rig):
    for s, x in (("Left", 1), ("Right", -1)):
        turn(rig, s + "Arm", (0, 1, 0), -x * 100)
        turn(rig, s + "ForeArm", (0, 1, 0), -x * 30)

def kick(rig):
    turn(rig, "RightUpLeg", (1, 0, 0), -85)
    turn(rig, "RightLeg", (1, 0, 0), 15)
    for c in (6, 7, 0):                                  # the skirt follows the raised thigh
        turn(rig, f"Skirt{c}a", (1, 0, 0), -45 if c == 7 else -28)
    turn(rig, "Spine", (1, 0, 0), -10)
    guard_arms(rig)

def guard_arms(rig):
    fists(rig)
    for s in ("Left", "Right"):
        turn(rig, s + "Arm", (1, 0, 0), -30)
        turn(rig, s + "ForeArm", (1, 0, 0), -100)

def punch(rig):
    fists(rig)
    turn(rig, "Spine1", (0, 0, 1), -25)
    turn(rig, "LeftArm", (0, 0, 1), -45)
    turn(rig, "LeftArm", (1, 0, 0), -80)
    turn(rig, "LeftArm", (0, 1, 0), 0)
    turn(rig, "RightArm", (1, 0, 0), -20)
    turn(rig, "RightForeArm", (1, 0, 0), -120)
    turn(rig, "Head", (0, 0, 1), 15)

POSES = {"guard": guard, "arms_up": arms_up, "kick": kick, "punch": punch, "fists": fists}

if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1:]
    bpy.ops.wm.open_mainfile(filepath=args[0])
    rig = bpy.data.objects["rig"]
    sc = bpy.context.scene
    cam = bpy.data.cameras.new("c"); cam.type = "ORTHO"; cam.clip_start = 0.01
    co = bpy.data.objects.new("c", cam); sc.collection.objects.link(co); sc.camera = co
    sc.render.engine = "BLENDER_WORKBENCH"
    sh = sc.display.shading; sh.light = "STUDIO"; sh.color_type = "TEXTURE"
    sc.render.resolution_x = sc.render.resolution_y = 800
    sc.view_settings.view_transform = "Standard"
    def shot(name, target, direction, scale):
        d = Vector(direction).normalized()
        co.location = Vector(target) + d * 5
        co.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
        cam.ortho_scale = scale
        sc.render.filepath = f"{args[1]}/{name}.png"
        bpy.ops.render.render(write_still=True)
    for name, fn in POSES.items():
        reset(rig); fn(rig); bpy.context.view_layer.update()
        stretch_report(bpy.data.objects["body"], name)
        if name == "fists":
            for side in ("Left", "Right"):
                p = rig.pose.bones[side + "HandMiddle1"].head
                shot(f"fist_{side}", p, (0, -1, 0.1), 0.22)
        else:
            shot(name + "_front", (0, 0, 0.95), (0, -1, 0), 2.0)
            shot(name + "_side", (0, 0, 0.95), (-1, -0.35, 0.1), 2.0)
