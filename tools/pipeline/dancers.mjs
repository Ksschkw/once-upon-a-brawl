// The guests at the Midnight Ball: a lady from Goldilocks and a gentleman from Pan, cut down to a few thousand triangles with
// no clips, face shapes or weapons. The game poses, dresses and recolours them itself (src/view/ball/dancers.ts).
// Run: node tools/pipeline/dancers.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const work = mkdtempSync(join(tmpdir(), 'dancers-'));
for (const [from, to] of [['goldilocks', 'guest_lady'], ['pan', 'guest_gent']]) {
  const doc = await io.read(`public/fighters/${from}-mixamo.glb`);
  for (const clip of doc.getRoot().listAnimations()) clip.dispose();
  for (const mesh of doc.getRoot().listMeshes()) {
    if (mesh.getName() !== 'body') { mesh.dispose(); continue; }
    for (const part of mesh.listPrimitives()) for (const shape of part.listTargets()) { part.removeTarget(shape); shape.dispose(); }
    mesh.setWeights([]);
  }
  for (const node of doc.getRoot().listNodes()) node.setWeights([]);
  await doc.transform(prune());
  for (const ext of doc.getRoot().listExtensionsUsed()) if (ext.extensionName === 'EXT_meshopt_compression') ext.dispose();      // written plain; packed again below
  const raw = join(work, `${to}.glb`);
  await io.write(raw, doc);
  execFileSync(process.execPath, ['node_modules/@gltf-transform/cli/bin/cli.js', 'optimize', raw, `public/props/${to}.glb`,
    '--compress', 'meshopt', '--texture-compress', 'webp', '--texture-size', '512', '--simplify-ratio', '0.05', '--simplify-error', '0.02', '--join', 'false', '--flatten', 'false', '--palette', 'false'], { stdio: 'inherit' });
}
