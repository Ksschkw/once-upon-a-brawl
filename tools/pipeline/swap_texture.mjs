// Put a new base colour image on a GLB's body material, in place: node swap_texture.mjs <in.glb> <image> <out.glb>
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { readFileSync } from 'node:fs';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
const [input, image, output] = process.argv.slice(2);
await MeshoptDecoder.ready; await MeshoptEncoder.ready;                // packed files keep their packing
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(input);
const body = doc.getRoot().listMeshes().find((m) => m.getName() === 'body') ?? doc.getRoot().listMeshes()[0];
const tex = body.listPrimitives()[0].getMaterial().getBaseColorTexture();
tex.setImage(new Uint8Array(readFileSync(image))).setMimeType(image.endsWith('.png') ? 'image/png' : 'image/jpeg');
await io.write(output, doc);
console.log(`[swap] ${tex.getName() || 'base colour'} replaced on ${body.getName()}`);
