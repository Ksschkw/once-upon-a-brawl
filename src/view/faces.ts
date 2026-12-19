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
  clean?: boolean;                            // the model's own mouth is painted out of its texture: draw only the lines
}
/** Cloth over the lower face, in the head joint's frame (metres): everything below `top` (rising toward the cheeks
 * by `rise` per metre from the middle) and above `bottom`, within `side` of the middle, stood off the skin by `off`,
 * in the scarf's colour. */
export interface Veil { top: number; rise: number; bottom: number; side: number; off: number; colour: number }
const VEILS: Record<string, Veil> = {
  redhood: { top: 0.052, rise: 0.08, bottom: -0.035, side: 0.085, off: 0.006, colour: 0xd8262e },   // her scarf, over mouth and chin
};

const PAINTED = ['goldilocks', 'snowwhite', 'pan', 'redhood', 'star'];

export async function loadFace(name: string): Promise<FaceArt | undefined> {
  if (!PAINTED.includes(name)) return undefined;
  const data = (await fetch(asset(`faces/${name}.json`)).then((r) => r.json())) as { eyes: Layer; mouth: Layer; keep: string[] | null; clean?: boolean };
  const sheet = async (part: string) => {
    const t = await new THREE.TextureLoader().loadAsync(asset(`faces/${name}_${part}.webp`));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.userData.skin = skinOf(t.image);
    return t;
  };
  const [eyes, mouth] = await Promise.all([sheet('eyes'), sheet('mouth')]);
  return { eyes: { ...data.eyes, sheet: eyes }, mouth: { ...data.mouth, sheet: mouth }, keep: data.keep, veil: VEILS[name], clean: !!data.clean };
}

/**
 * The plain skin a sheet is painted in (linear colour): its commonest opaque colour, taken from the picture itself.
 * Read off one fixed spot it came out wrong where that spot fell outside a cell's patch, and every later step that
 * tells skin from paint went astray with it. Null where the picture can't be read.
 */
function skinOf(image: CanvasImageSource & { width: number; height: number }): THREE.Color | null {
  try {
    const w = 132, h = Math.round((w * image.height) / image.width);
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const g = canvas.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(image, 0, 0, w, h);
    const px = g.getImageData(0, 0, w, h).data, count = new Map<number, number[]>();
    for (let i = 0; i < px.length; i += 4) {
      if (px[i + 3]! < 250) continue;
      const key = (px[i]! >> 4) * 256 + (px[i + 1]! >> 4) * 16 + (px[i + 2]! >> 4);
      const c = count.get(key) ?? [0, 0, 0, 0];
      c[0]! += px[i]!; c[1]! += px[i + 1]!; c[2]! += px[i + 2]!; c[3]!++;
      count.set(key, c);
    }
    let best: number[] | null = null;
    for (const c of count.values()) if (!best || c[3]! > best[3]!) best = c;
    if (!best) return null;
    return new THREE.Color().setRGB(best[0]! / best[3]! / 255, best[1]! / best[3]! / 255, best[2]! / best[3]! / 255, THREE.SRGBColorSpace);
  } catch {
    return null;
  }
}

/** The uniforms one fighter's head is painted with, and the switch for its expression. */
export function paintedFace(art: FaceArt, faceMatrix: THREE.Matrix4) {
  const layer = (l: Layer & { sheet: THREE.Texture }) => ({
    sheet: { value: l.sheet },
    rect: { value: new THREE.Vector4(...l.rect) },
    grid: { value: new THREE.Vector2(l.columns, l.rows) },
    cell: { value: l.cells.base ?? -1 },
    skin: { value: (l.sheet.userData.skin as THREE.Color | null) ?? new THREE.Color(0, 0, 0) },
  });
  const eyes = layer(art.eyes), mouth = layer(art.mouth);
  const uniforms = {
    uFaceMatrix: { value: faceMatrix },
    uEyes: eyes.sheet, uEyesRect: eyes.rect, uEyesGrid: eyes.grid, uEyesCell: eyes.cell, uEyesSkin: eyes.skin,
    uMouth: mouth.sheet, uMouthRect: mouth.rect, uMouthGrid: mouth.grid, uMouthCell: mouth.cell, uMouthSkin: mouth.skin,
    // the model's own skin round the mouth, read once off its texture (fighter.ts skinAround); black until then
    uMouthAround: { value: new THREE.Color(0, 0, 0) },
    uMouthClean: { value: art.clean ? 1 : 0 },
  };
  const show = (f: Face) => {
    const on = (k: string, at = 0.5) => (f[k] ?? 0) > at;
    const look = on('hurt') ? 'squeeze' : on('blink') ? 'shut' : on('wide', 0.4) ? 'wide' : on('angry') ? 'angry' : 'base';
    const lips = on('hurt') ? 'hurt' : on('open', 0.45) ? 'open' : on('kiss') ? 'kiss' : on('frown') ? 'frown'
      : on('angry', 0.85) ? 'grit' : on('closed') ? 'shut' : on('smirk') ? 'smirk' : on('smile') ? 'smile' : 'base';
    eyes.cell.value = art.eyes.cells[look] ?? -1;
    // under a scarf there is no mouth to see, and one painted there would land on the cloth and stretch over it
    mouth.cell.value = art.veil ? -1 : art.mouth.cells[lips] ?? art.mouth.cells.base ?? -1;
  };
  return { uniforms, show };
}

export const FACE_NAMES = ['smile', 'smirk', 'angry', 'open', 'frown', 'hurt', 'kiss', 'wide', 'blink'];

/** Teach a material to lay the sheets on the head. Positions are the modelled ones, so the paint sticks to the skin. */
export function patchFace(material: THREE.Material, uniforms: Record<string, THREE.IUniform>) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    // A mouth painted over the sculpted one must not be lit like it: under new paint the skin faces straight ahead.
    shader.vertexShader = 'uniform mat4 uFaceMatrix;\nuniform vec4 uMouthRect;\nuniform float uMouthCell;\nattribute vec3 faceNormal;\nvarying vec3 vFace;\n' + shader.vertexShader.replace(
      '#include <beginnormal_vertex>', `#include <beginnormal_vertex>
vec3 onFace = (uFaceMatrix * vec4(position, 1.0)).xyz;
vec2 fromMouth = (onFace.xy - (uMouthRect.xy + uMouthRect.zw) * 0.5) / ((uMouthRect.zw - uMouthRect.xy) * 0.55);
float flatten = step(-0.5, uMouthCell) * step(0.055, onFace.z) * (1.0 - smoothstep(0.25, 0.55, length(fromMouth)));
// relaxed into the face round about (fighter.ts smoothMouth), so the patch takes the same light as the cheeks and chin
if (dot(faceNormal, faceNormal) > 0.25) objectNormal = normalize(mix(objectNormal, faceNormal, flatten));`).replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nvFace = (uFaceMatrix * vec4(position, 1.0)).xyz;');
    shader.fragmentShader = `uniform sampler2D uEyes, uMouth;
uniform vec4 uEyesRect, uMouthRect;
uniform vec2 uEyesGrid, uMouthGrid;
uniform float uEyesCell, uMouthCell, uMouthClean;
uniform vec3 uEyesSkin, uMouthSkin, uMouthAround;
varying vec3 vFace;
// The sheet is read at set detail, not at whatever the size on screen picks: small on screen (the select and versus
// screens), the blurred reads took in the whole sheet, so the "plain skin" came out mouth-coloured and the teeth and
// the inside of the mouth were matched to skin, and they flickered as the size changed. The lines themselves are read
// a little sharper than the screen asks, so a small mouth keeps its teeth.
vec2 cellUv(vec2 grid, float cell, vec2 p) {
  vec2 at = vec2(mod(cell, grid.x), floor(cell / grid.x));
  return vec2((at.x + p.x) / grid.x, 1.0 - (at.y + 1.0 - p.y) / grid.y);
}
vec4 cellAt(sampler2D sheet, vec2 grid, float cell, vec2 p, float blur) {
  return blur > 0.0 ? textureLod(sheet, cellUv(grid, cell, p), blur) : texture(sheet, cellUv(grid, cell, p), -1.5);
}
float within(vec2 p) { return step(0.0, p.x) * step(p.x, 1.0) * step(0.0, p.y) * step(p.y, 1.0); }
vec3 paintOver(vec3 base, vec3 around, sampler2D sheet, vec4 rect, vec2 grid, float cell, vec2 bare, vec3 plain, float clean) {
  vec2 p = (vFace.xy - rect.xy) / (rect.zw - rect.xy);
  vec4 paint = cellAt(sheet, grid, cell, p, 0.0);
  // the sheet's skin is one flat colour; take it to the shade of the model's own skin round about, so the patch
  // never shows as a paler or pinker plate on the face
  vec3 flat_ = dot(plain, plain) > 0.0 ? plain : cellAt(sheet, grid, cell, bare, 3.0).rgb;
  vec3 match = clamp(around / max(flat_, vec3(0.02)), vec3(0.8), vec3(1.12));
  float skin = 1.0 - smoothstep(0.05, 0.16, distance(paint.rgb, flat_));
  // feather the patch: its edge is eaten back a little and softened, so it sinks into the skin instead of sitting on it
  float soft = smoothstep(0.55, 0.95, cellAt(sheet, grid, cell, p, 2.5).a);
  float inside = within(p) * step(0.055, vFace.z) * step(-0.5, cell);
  // where the model's own mouth has been painted out of its texture, its skin is left as it is and only the lines,
  // teeth and the inside of the mouth go on: no patch of flat colour to show as a plate
  float cover = paint.a * soft * inside * mix(1.0, smoothstep(0.0, 0.6, 1.0 - skin), clean);
  paint.rgb *= mix(vec3(1.0), match, skin * step(0.0, bare.x));
  return mix(base, paint.rgb, cover);
}
` + shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
#ifdef USE_MAP
vec3 around = textureLod(map, vMapUv, 5.0).rgb;   // the skin round about, at set detail
#else
vec3 around = vec3(1.0);
#endif
diffuseColor.rgb = paintOver(diffuseColor.rgb, around, uEyes, uEyesRect, uEyesGrid, uEyesCell, vec2(-1.0), uEyesSkin, 0.0);
// blurring the texture on the spot can take in whatever lies next to the face on it (the shirt), and tinted the patch
vec3 aroundMouth = dot(uMouthAround, uMouthAround) > 0.0 ? uMouthAround : around;
diffuseColor.rgb = paintOver(diffuseColor.rgb, aroundMouth, uMouth, uMouthRect, uMouthGrid, uMouthCell, vec2(0.5, 0.12), uMouthSkin, uMouthClean);`);
  };
  material.customProgramCacheKey = () => 'painted-face';
}
