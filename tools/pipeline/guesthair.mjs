// Takes the cap off the gentleman at the ball (public/props/guest_gent.glb) and gives him hair on top that matches the rest of it:
// the cap's triangles go, and a low dome with combed tufts takes their place, carried by the head.
// Run after dancers.mjs: node tools/pipeline/guesthair.mjs [file to dump the result to, for looking at]
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as THREE from 'three';

const sharp = createRequire(createRequire(import.meta.url).resolve('@gltf-transform/cli'))('sharp');
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const FILE = 'public/props/guest_gent.glb', doc = await io.read(FILE), root = doc.getRoot();
await doc.transform(dequantize());
for (const ext of root.listExtensionsUsed()) if (ext.extensionName === 'EXT_meshopt_compression') ext.dispose();

const prim = root.listMeshes()[0].listPrimitives()[0], skin = root.listSkins()[0], joints = skin.listJoints();
const read = (name) => { const a = prim.getAttribute(name), out = []; for (let i = 0; i < a.getCount(); i++) out.push(a.getElement(i, [])); return out; };
const pos = read('POSITION'), uv = read('TEXCOORD_0'), J = read('JOINTS_0'), W = read('WEIGHTS_0'), N = read('NORMAL'), index = [...prim.getIndices().getArray()];
const bind = joints.map((j, i) => new THREE.Matrix4().fromArray(j.getWorldMatrix()).multiply(new THREE.Matrix4().fromArray(skin.getInverseBindMatrices().getElement(i, []))));
const stood = pos.map((p, i) => {
  const at = new THREE.Vector3(), sum = W[i].reduce((a, b) => a + b, 0);
  for (let c = 0; c < 4; c++) if (W[i][c]) at.addScaledVector(new THREE.Vector3(...p).applyMatrix4(bind[J[i][c]]), W[i][c] / sum);
  return at;
});
const low = Math.min(...stood.map((p) => p.y)), tall = Math.max(...stood.map((p) => p.y)) - low;
const part = stood.map((p) => [p.x / tall, (p.y - low) / tall, p.z / tall]);      // every point as a part of his height

const { data, info } = await sharp(Buffer.from(root.listTextures()[0].getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const hsv = ([u, v]) => {
  const at = (Math.min(info.height - 1, Math.max(0, Math.floor(v * info.height))) * info.width + Math.min(info.width - 1, Math.max(0, Math.floor(u * info.width)))) * info.channels;
  const c = { h: 0, s: 0, l: 0 }, [r, g, b] = [data[at] / 255, data[at + 1] / 255, data[at + 2] / 255], top = Math.max(r, g, b), d = top - Math.min(r, g, b);
  c.l = top; c.s = top ? d / top : 0;
  if (d) c.h = (top === r ? ((g - b) / d + 6) % 6 : top === g ? (b - r) / d + 2 : (r - g) / d + 4) / 6;
  return c;
};
const head = joints.findIndex((j) => /Head$/.test(j.getName())), mid = (list, t) => list[t[0]].map((x, c) => (x + list[t[1]][c] + list[t[2]][c]) / 3);
const kept = [], ginger = [];
let cut = 0;
for (let i = 0; i < index.length; i += 3) {
  const t = index.slice(i, i + 3), [, y, z] = mid(part, t), c = hsv(mid(uv, t));
  const hair = c.s > 0.6 && (c.h < 0.09 || c.h > 0.97);
  if (y > 0.86 && hair && c.l > 0.55) ginger.push([c.l, mid(uv, t).slice(0, 2)]);
  if (y > 0.9 && z > 0.056) { cut++; continue; }                // the brim
  if (y > 0.9 + (z + 0.09) * 0.17 && !hair && !(c.h < 0.12 && c.l > 0.45)) { cut++; continue; }
  kept.push(...t);
}
ginger.sort((a, b) => a[0] - b[0]);
const shade = (k) => ginger[Math.floor(ginger.length * (0.15 + 0.7 * k))][1];      // a spot of his own hair's paint, darker to lighter

const back = bind[head].clone().invert();
const add = (p, k) => {
  const v = new THREE.Vector3(p.x * tall, p.y * tall + low, p.z * tall).applyMatrix4(back);
  pos.push(v.toArray()); N.push([0, 1, 0]); uv.push(shade(k)); J.push([head, 0, 0, 0]); W.push([1, 0, 0, 0]);
  return pos.length - 1;
};
const C = new THREE.Vector3(0, 0.918, -0.021), R = new THREE.Vector3(0.068, 0.06, 0.071);
const on = (a, e) => new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiply(R).add(C);      // `a` round from the brow, `e` up from the ears
const low0 = (i) => -0.2 + 0.62 * Math.max(0, Math.cos((i / 16) * Math.PI * 2)) ** 0.7;      // the hairline: high over the brow, where his own fringe shows
const ROUND = 16, UP = 5, rings = [];
for (let r = 0; r <= UP; r++) rings.push(Array.from({ length: ROUND }, (_, i) => add(on((i / ROUND) * Math.PI * 2, low0(i) + (r / UP) * (1.5 - low0(i))), 0.1)));
for (let r = 0; r < UP; r++) for (let i = 0; i < ROUND; i++) { const j = (i + 1) % ROUND; kept.push(rings[r][i], rings[r][j], rings[r + 1][j], rings[r][i], rings[r + 1][j], rings[r + 1][i]); }
let seed = 7;
const r = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647); };
/** One lock: a flat-backed blade lying along the head and lifting toward its tip. */
const lock = (a, e, long, wide, lift, sway) => {
  const at = on(a, e), out = at.clone().sub(C).divide(R).divide(R).normalize(), crown = on(Math.PI, 1.15);
  const comb = at.clone().sub(crown).projectOnPlane(out).normalize().addScaledVector(new THREE.Vector3(1, 0, 0).projectOnPlane(out), sway).normalize();
  const side = new THREE.Vector3().crossVectors(out, comb), k = r(0.2, 1), deep = wide * 0.5;
  const ring = (t, w) => { const m = at.clone().addScaledVector(comb, long * t).addScaledVector(out, lift * t * t); return [[-1, -0.3], [0, 0.9], [1, -0.3]].map(([s, o]) => add(m.clone().addScaledVector(side, s * w).addScaledVector(out, o * deep * (1 - t * 0.6)), k)); };
  const A = ring(-0.15, wide * 0.7), B = ring(0.4, wide), tip = add(at.clone().addScaledVector(comb, long).addScaledVector(out, lift), k);
  for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; kept.push(A[i], B[j], A[j], A[i], B[i], B[j], B[i], tip, B[j]); }
};
for (const [count, e, long, wide] of [[17, 0.0, 0.046, 0.013], [14, 0.42, 0.05, 0.015], [10, 0.85, 0.05, 0.016], [6, 1.25, 0.046, 0.016]]) for (let i = 0; i < count; i++) {
  const a = ((i + r(-0.2, 0.2) + (e > 0.3 ? 0.5 : 0)) / count) * Math.PI * 2, brow = Math.max(0, Math.cos(a));
  if (e < 0.1 && brow > 0.35) continue;
  lock(a, e + (e < 0.5 ? brow * 0.22 : 0) + r(-0.06, 0.06), long * r(0.85, 1.15) * (1 - (e < 0.5 ? brow * 0.45 : 0)), wide, 0.012 + brow * 0.026, 0.35 + brow * 0.5);
}

const swap = (name, list) => { const a = prim.getAttribute(name), like = name === 'JOINTS_0' ? Uint16Array : Float32Array; a.setNormalized(false).setArray(new like(list.flat())); };
swap('POSITION', pos); swap('NORMAL', N); swap('TEXCOORD_0', uv); swap('JOINTS_0', J); swap('WEIGHTS_0', W);
prim.getIndices().setArray(new Uint32Array(kept));
console.log('cut', cut, 'triangles of cap; now', kept.length / 3);
if (process.argv[2]) {
  writeFileSync(`${process.argv[2]}.json`, JSON.stringify({ pos, uv, index: kept, j: J, w: W, world: joints.map((x) => x.getWorldMatrix()), inv: joints.map((_, i) => skin.getInverseBindMatrices().getElement(i, [])), joints: joints.map((x) => x.getName().replace(/^mixamorig:?/, '')) }));
  writeFileSync(`${process.argv[2]}.webp`, root.listTextures()[0].getImage());
} else {
  const raw = join(mkdtempSync(join(tmpdir(), 'guest-')), 'gent.glb');
  await io.write(raw, doc);
  execFileSync(process.execPath, ['node_modules/@gltf-transform/cli/bin/cli.js', 'meshopt', raw, FILE], { stdio: 'inherit' });
}
