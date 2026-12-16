// Painted faces: the model's own eyes and mouth, bent into each expression (tools/faces/rig.py) and laid back
// onto the head in the shader. Where a sheet is clear, the model's texture shows through untouched.
import * as THREE from 'three';
import { asset } from './assets';

export type Face = Record<string, number>;

interface Layer {
  rect: [number, number, number, number];     // x0, y0, x1, y1 in metres from the head joint
  columns: number; rows: number;
  cells: Record<string, number>;              // expression -> cell of the sheet; -1 = the model's own paint
}
export interface FaceArt {
  eyes: Layer & { sheet: THREE.Texture }; mouth: Layer & { sheet: THREE.Texture };
  keep: string[] | null;                      // the model's own shape keys still in use (null = all)
  veil?: Veil;                                // cloth pulled up over the lower face
}
/** Cloth over the lower face, in the head joint's frame (metres): everything below `top` (rising toward the cheeks
 * by `rise` per metre from the middle) and above `bottom`, within `side` of the middle, stood off the skin by `off`,
 * in the scarf's colour. */
export interface Veil { top: number; rise: number; bottom: number; side: number; off: number; colour: number }
const VEILS: Record<string, Veil> = {
  redhood: { top: 0.081, rise: 0.12, bottom: -0.035, side: 0.085, off: 0.009, colour: 0xd8262e },   // her scarf, up to just under the eyes
};

const PAINTED = ['goldilocks', 'snowwhite', 'pan', 'redhood', 'star'];

export async function loadFace(name: string): Promise<FaceArt | undefined> {
  if (!PAINTED.includes(name)) return undefined;
  const data = (await fetch(asset(`faces/${name}.json`)).then((r) => r.json())) as { eyes: Layer; mouth: Layer; keep: string[] | null };
  const sheet = async (part: string) => {
    const t = await new THREE.TextureLoader().loadAsync(asset(`faces/${name}_${part}.webp`));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  const [eyes, mouth] = await Promise.all([sheet('eyes'), sheet('mouth')]);
  return { eyes: { ...data.eyes, sheet: eyes }, mouth: { ...data.mouth, sheet: mouth }, keep: data.keep, veil: VEILS[name] };
}

/** The uniforms one fighter's head is painted with, and the switch for its expression. */
export function paintedFace(art: FaceArt, faceMatrix: THREE.Matrix4) {
  const layer = (l: Layer & { sheet: THREE.Texture }) => ({
    sheet: { value: l.sheet },
    rect: { value: new THREE.Vector4(...l.rect) },
    grid: { value: new THREE.Vector2(l.columns, l.rows) },
    cell: { value: l.cells.base ?? -1 },
  });
  const eyes = layer(art.eyes), mouth = layer(art.mouth);
  const uniforms = {
    uFaceMatrix: { value: faceMatrix },
    uEyes: eyes.sheet, uEyesRect: eyes.rect, uEyesGrid: eyes.grid, uEyesCell: eyes.cell,
    uMouth: mouth.sheet, uMouthRect: mouth.rect, uMouthGrid: mouth.grid, uMouthCell: mouth.cell,
  };
  const show = (f: Face) => {
    const on = (k: string, at = 0.5) => (f[k] ?? 0) > at;
    const look = on('hurt') ? 'squeeze' : on('blink') ? 'shut' : on('wide', 0.4) ? 'wide' : on('angry') ? 'angry' : 'base';
    const lips = on('hurt') ? 'hurt' : on('open', 0.45) ? 'open' : on('kiss') ? 'kiss' : on('frown') ? 'frown'
      : on('angry', 0.85) ? 'grit' : on('closed') ? 'shut' : on('smirk') ? 'smirk' : on('smile') ? 'smile' : 'base';
    eyes.cell.value = art.eyes.cells[look] ?? -1;
    mouth.cell.value = art.mouth.cells[lips] ?? art.mouth.cells.base ?? -1;
  };
  return { uniforms, show };
}

export const FACE_NAMES = ['smile', 'smirk', 'angry', 'open', 'frown', 'hurt', 'kiss', 'wide', 'blink'];

/** Teach a material to lay the sheets on the head. Positions are the modelled ones, so the paint sticks to the skin. */
export function patchFace(material: THREE.Material, uniforms: Record<string, THREE.IUniform>) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    // A mouth painted over the sculpted one must not be lit like it: under new paint the skin faces straight ahead.
    shader.vertexShader = 'uniform mat4 uFaceMatrix;\nuniform vec4 uMouthRect;\nuniform float uMouthCell;\nvarying vec3 vFace;\n' + shader.vertexShader.replace(
      '#include <beginnormal_vertex>', `#include <beginnormal_vertex>
vec3 onFace = (uFaceMatrix * vec4(position, 1.0)).xyz;
vec2 fromMouth = (onFace.xy - (uMouthRect.xy + uMouthRect.zw) * 0.5) / ((uMouthRect.zw - uMouthRect.xy) * 0.55);
float flatten = step(-0.5, uMouthCell) * step(0.055, onFace.z) * (1.0 - smoothstep(0.25, 0.55, length(fromMouth)));
// not straight ahead but round, as an egg about the middle of the head: a flat-facing patch catches the full key
// light of a close-up and reads paler than the cheeks and chin around it
vec3 round_ = normalize((onFace - vec3(0.0, 0.085, -0.01)) / vec3(0.0064, 0.0121, 0.0100));
vec3 ahead = normalize(round_ * mat3(uFaceMatrix));
objectNormal = normalize(mix(objectNormal, ahead, flatten));`).replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nvFace = (uFaceMatrix * vec4(position, 1.0)).xyz;');
    shader.fragmentShader = `uniform sampler2D uEyes, uMouth;
uniform vec4 uEyesRect, uMouthRect;
uniform vec2 uEyesGrid, uMouthGrid;
uniform float uEyesCell, uMouthCell;
varying vec3 vFace;
vec3 paintOver(vec3 base, vec3 around, sampler2D sheet, vec4 rect, vec2 grid, float cell, vec2 bare) {
  vec2 p = (vFace.xy - rect.xy) / (rect.zw - rect.xy);
  vec2 at = vec2(mod(cell, grid.x), floor(cell / grid.x));
  vec4 paint = texture2D(sheet, vec2((at.x + p.x) / grid.x, 1.0 - (at.y + 1.0 - p.y) / grid.y));
  // the sheet's skin is one flat colour; take it to the shade of the model's own skin round about, so the patch
  // never shows as a paler or pinker plate on the face
  vec3 flat_ = texture2D(sheet, vec2((at.x + bare.x) / grid.x, 1.0 - (at.y + 1.0 - bare.y) / grid.y), 3.0).rgb;
  vec3 match = clamp(around / max(flat_, vec3(0.02)), vec3(0.8), vec3(1.12));
  float skin = 1.0 - smoothstep(0.05, 0.16, distance(paint.rgb, flat_));
  paint.rgb *= mix(vec3(1.0), match, skin * step(0.0, bare.x));
  // feather the patch: its edge is eaten back a little and softened, so it sinks into the skin instead of sitting on it
  float soft = texture2D(sheet, vec2((at.x + p.x) / grid.x, 1.0 - (at.y + 1.0 - p.y) / grid.y), 2.5).a;
  paint.a *= smoothstep(0.55, 0.95, soft);
  float inside = step(0.0, p.x) * step(p.x, 1.0) * step(0.0, p.y) * step(p.y, 1.0) * step(0.055, vFace.z) * step(-0.5, cell);
  return mix(base, paint.rgb, paint.a * inside);
}
` + shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
#ifdef USE_MAP
vec3 around = texture2D(map, vMapUv, 5.0).rgb;
#else
vec3 around = vec3(1.0);
#endif
diffuseColor.rgb = paintOver(diffuseColor.rgb, around, uEyes, uEyesRect, uEyesGrid, uEyesCell, vec2(-1.0));
diffuseColor.rgb = paintOver(diffuseColor.rgb, around, uMouth, uMouthRect, uMouthGrid, uMouthCell, vec2(0.5, 0.12));`);
  };
  material.customProgramCacheKey = () => 'painted-face';
}
