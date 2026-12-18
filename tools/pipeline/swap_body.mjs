// A new body under the animations a cast file already has, when only the mesh or its weights changed: far lighter
// than packing every motion again.
//   "$BLENDER" -b --factory-startup -P tools/pipeline/cast_pack.py -- <name> --only land <flags>     (body + a few clips)
//   node tools/pipeline/swap_body.mjs <body.glb> <animated.glb> <out.glb>
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { mergeDocuments, meshopt, prune, unpartition } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const [bodyFile, animFile, out] = process.argv.slice(2);
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const body = await io.read(bodyFile), old = await io.read(animFile);
const root = body.getRoot();
for (const a of root.listAnimations()) a.dispose();
const mine = new Map(root.listNodes().map((n) => [n.getName(), n]));
// same skeleton, same rest pose, or the animations would not fit
for (const j of old.getRoot().listSkins()[0].listJoints()) {
  const n = mine.get(j.getName());
  if (!n) throw new Error(`the new body has no bone ${j.getName()}`);
  const off = Math.max(...j.getTranslation().map((v, i) => Math.abs(v - n.getTranslation()[i])));
  if (off > 1e-3 * Math.max(1, ...j.getTranslation().map(Math.abs))) console.warn(`rest of ${j.getName()} differs by ${off}`);
}
const scenes = new Set(root.listScenes());
mergeDocuments(body, old);
let moved = 0;
for (const a of root.listAnimations()) for (const c of a.listChannels()) {
  const n = mine.get(c.getTargetNode()?.getName());
  if (!n) throw new Error(`${a.getName()} moves an unknown node ${c.getTargetNode()?.getName()}`);
  c.setTargetNode(n); moved++;
}
for (const s of root.listScenes()) if (!scenes.has(s)) { s.traverse((n) => n.setMesh(null).setSkin(null)); s.dispose(); }
root.setDefaultScene([...scenes][0]);
await body.transform(prune(), unpartition(), meshopt({ encoder: MeshoptEncoder }));
await io.write(out, body);
console.log(`${root.listAnimations().length} animations, ${moved} channels, ${root.listMeshes().length} mesh, ${root.listSkins().length} skin, ${root.listNodes().length} nodes -> ${out}`);
