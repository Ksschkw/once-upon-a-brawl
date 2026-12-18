// Slim a stock prop for the game: keep only the colour (and glow) maps the toon shader uses, weld, simplify to a
// triangle budget, shrink textures to webp, compress with meshopt.
//   node tools/pipeline/props_optimize.mjs <in.glb> <out.glb> [maxTriangles=4000] [textureSize=512] [simplifyError=0.02]
import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMaterialsEmissiveStrength } from '@gltf-transform/extensions';
import { dedup, flatten, join, prune, simplify, textureCompress, weld, getBounds } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

const [input, output, budget = '4000', size = '512', tolerance = '0.02'] = process.argv.slice(2);
await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMaterialsEmissiveStrength]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(input);
const root = doc.getRoot();

const trianglesOf = () => {
  let n = 0;
  for (const mesh of root.listMeshes()) for (const p of mesh.listPrimitives()) n += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3;
  return n;
};
const before = trianglesOf();

// the game paints its own toon shading: colour and glow only
for (const m of root.listMaterials()) {
  m.setNormalTexture(null).setOcclusionTexture(null).setMetallicRoughnessTexture(null);
  m.setMetallicFactor(0).setRoughnessFactor(1);
}
await doc.transform(prune(), flatten(), dedup(), weld());
if (root.listAnimations().length === 0) await doc.transform(join({ keepNamed: false }));      // one draw call per material
const tris = trianglesOf();
if (tris > Number(budget)) {
  const ratio = Math.max(0.02, Number(budget) / tris);
  await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio, error: Number(tolerance), lockBorder: false }));
}
await doc.transform(
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [Number(size), Number(size)], quality: 82 }),
  prune(),
);
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
await io.write(output, doc);

const [lo, hi] = getBounds(root.getDefaultScene() ?? root.listScenes()[0]).min && [getBounds(root.listScenes()[0]).min, getBounds(root.listScenes()[0]).max];
const dim = hi.map((v, i) => (v - lo[i]).toFixed(2)).join(' x ');
console.log(`${output}: ${before} -> ${trianglesOf()} triangles, ${(await import('node:fs')).statSync(output).size / 1e3 | 0} KB, size ${dim}`);
