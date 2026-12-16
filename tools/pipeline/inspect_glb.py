"""Print what a .glb contains. Usage: python -I inspect_glb.py file.glb"""
import json, struct, sys

with open(sys.argv[1], "rb") as f:
    magic, _, total = struct.unpack("<III", f.read(12))
    assert magic == 0x46546C67, "not a glb"
    length, _ = struct.unpack("<II", f.read(8))
    doc = json.loads(f.read(length))

acc = doc.get("accessors", [])
tris = verts = 0
for mesh in doc.get("meshes", []):
    for p in mesh["primitives"]:
        verts += acc[p["attributes"]["POSITION"]]["count"]
        tris += acc[p.get("indices", p["attributes"]["POSITION"])]["count"] // 3
        a = acc[p["attributes"]["POSITION"]]
        print("bounds", a.get("min"), a.get("max"))
print(f"size {total/1e6:.1f} MB | triangles {tris:,} | vertices {verts:,}")
for key in ("meshes", "materials", "images", "skins", "animations", "nodes"):
    print(key, len(doc.get(key, [])))
for im in doc.get("images", []):
    bv = doc["bufferViews"][im["bufferView"]]
    print("image", im.get("mimeType"), f"{bv['byteLength']/1e6:.1f} MB")
