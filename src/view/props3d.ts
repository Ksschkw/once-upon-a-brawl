// The things the super scenes are played with, solid and lit: built here in code as stand-ins until modelled ones arrive.
// Each is about one unit tall and stands on its middle unless it says otherwise. To put a real model in, name its file in
// MODELS and it takes the stand-in's place everywhere.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { dice, inked, prop as stock, toon } from './sets/kit';
import type { Sky } from './paint';

export type PropKind =
  | 'bowl' | 'porridge' | 'coffin' | 'star' | 'cloud' | 'shard' | 'ice' | 'feather' | 'zzz' | 'heart' | 'thorn' | 'wolfhead' | 'jaw_top' | 'jaw_bottom' | 'claw'
  | 'coal' | 'gift' | 'cane' | 'chimney' | 'straw' | 'sticks' | 'bricks' | 'plank' | 'brick' | 'axe' | 'stalk' | 'foot' | 'fist' | 'moon' | 'egg' | 'shell' | 'drop'
  | 'string' | 'cross' | 'nose' | 'spindle' | 'clock' | 'crown' | 'log' | 'rock' | 'tree' | 'grave' | 'chair' | 'bean' | 'leaf' | 'sleigh' | 'bell' | 'lily' | 'wave' | 'gust' | 'pigsign' | 'lantern';

/** A modelled prop: the file in public/props, how it is fitted, and what is built round it. `holder` fills in once it has loaded. */
interface Model { root: THREE.Object3D; holder: THREE.Group }
const model = (name: string, fit: Parameters<typeof stock>[1], at: [number, number, number] = [0, 0, 0], scale: [number, number, number] = [1, 1, 1], more: THREE.Object3D[] = []): Model => {
  const holder = stock(name, fit), root = new THREE.Group(), place = new THREE.Group();
  place.position.set(...at);
  place.scale.set(...scale);
  place.add(holder);
  root.add(place, ...more);
  return { root, holder };
};
/** Modelled props, where there are any. One asked for in a colour of its own is still built in code, as paint on a model cannot be changed. */
const MODELS: Partial<Record<PropKind, () => Model>> = {
  foot: () => model('giant_foot', { height: 1, origin: 'base', yaw: Math.PI / 2, paint: '#e0a884' }, undefined, undefined, [giantLeg()]),
  bowl: () => model('porridge_bowl', { width: 1.06, origin: 'centre' }, [0, -0.01, 0]),
  star: () => model('giant_star', { width: 1, origin: 'centre' }),
  ice: () => model('ice_crystal', { height: 1, origin: 'base' }),
  axe: () => model('jack_axe', { height: 1, origin: 'centre', yaw: Math.PI }),
  sleigh: () => model('santa_sleigh', { width: 1.6, origin: 'centre', yaw: Math.PI }, [0, 0.26, 0]),
  chimney: () => model('brick_chimney', { height: 1, origin: 'base' }, [0, 0, 0], [1.5, 1, 1.5]),
  fist: () => model('giant_fist', { width: 1.6, origin: 'centre' }, [-0.35, 0, 0], undefined, [giantArm()]),
  wolfhead: () => model('wolf_head', { height: 1.15, origin: 'centre', yaw: Math.PI / 2 }),
  coffin: () => model('glass_coffin', { height: 1.16, origin: 'base' }, [0, -0.2, 0], [0.62, 1, 0.66], [glassCase()]),
};
const ANY_TINT: PropKind[] = ['foot', 'ice'];              // close enough in any colour they are asked for

/** The rest of the giant: a rolled trouser cuff over the ankle and a leg going up, far past the top of any shot, so what comes
 *  down is always somebody's foot and never a foot on its own. */
function giantLeg() {
  const x = -0.29, z = 0.08, cloth = '#6b4a2c', fold = dice(11), lift = 9;
  const leg = new THREE.CylinderGeometry(0.5, 0.235, lift, 20, 24, true).translate(0, lift / 2, 0), p = leg.getAttribute('position');
  for (let i = 0; i < p.count; i++) {                        // creases: deep where it bunches over the cuff, gone by the knee
    const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + Math.sin(y * 13 + Math.sin(a * 2) * 1.6) * 0.05 * Math.max(0.15, 1 - y / 2.4);
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * k);
  }
  leg.computeVertexNormals();
  const g = put(group(piece(leg, cloth, [0, 0.02, 0], undefined, undefined, 0.012),
    piece(new THREE.CylinderGeometry(0.265, 0.25, 0.17, 24, 1, true), '#8a6540', [0, 0.02, 0], [0.04, 0, -0.05], undefined, 0.012),
    piece(new THREE.TorusGeometry(0.262, 0.028, 8, 24), '#8a6540', [0, 0.1, 0], [Math.PI / 2 + 0.04, -0.05, 0], undefined, 0.01),
    piece(new THREE.TorusGeometry(0.25, 0.028, 8, 24), '#8a6540', [0, -0.065, 0], [Math.PI / 2 + 0.04, -0.05, 0], undefined, 0.01)), [x, 0.86, z]);
  for (let i = 0; i < 9; i++) { const a = fold(0, 6.28); g.add(box(0.012, 0.05, 0.012, '#f0dcb0', [Math.cos(a) * 0.27, 0.02 + fold(-0.03, 0.03), Math.sin(a) * 0.27], [0, -a, 0.5])); }      // stitches
  return g;
}

/** His arm in its sleeve, from the torn cuff back past the edge of any shot: never a fist on its own. */
function giantArm() {
  const reach = 9, arm = new THREE.CylinderGeometry(0.33, 0.62, reach, 20, 24, true).translate(0, -reach / 2, 0), p = arm.getAttribute('position');
  for (let i = 0; i < p.count; i++) {                        // creases round the sleeve, deepest at the cuff
    const y = -p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + Math.sin(y * 11 + Math.sin(a * 2) * 1.6) * 0.06 * Math.max(0.2, 1 - y / 3);
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * k);
  }
  arm.computeVertexNormals();
  return piece(arm, '#6b4a2c', [-0.98, -0.13, -0.2], [0, 0, -Math.PI / 2], undefined, 0.012);
}

/** The coffin's glass: panes between the posts and up the slopes of its lid, with light lying across the front. */
function glassCase() {
  const g = new THREE.Group(), W = 0.6, D = 0.5, low = 0.02, eave = 0.62, top = 0.94;
  const end = new THREE.Shape();
  [[-D / 2, low], [D / 2, low], [D / 2, eave], [0.09, top], [-0.09, top], [-D / 2, eave]].forEach(([x, y], i) => end[i ? 'lineTo' : 'moveTo'](x!, y!));
  const glass = new THREE.Mesh(new THREE.ExtrudeGeometry(end, { depth: W, bevelEnabled: false }).translate(0, 0, -W / 2).rotateY(Math.PI / 2), new THREE.MeshToonMaterial({ color: '#bfeeff', transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false }));
  glass.renderOrder = 6;
  g.add(glass);
  const shine = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide });
  for (const [x, w] of [[-0.13, 0.05], [-0.05, 0.02], [0.17, 0.03]] as const) { const bar = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.5), shine); bar.position.set(x, 0.34, D / 2 + 0.006); bar.rotation.z = -0.22; bar.renderOrder = 7; g.add(bar); }
  return g;
}

type V = [number, number, number];
const LINE = 0.018;
const put = (g: THREE.Object3D, at: V = [0, 0, 0], rot: V = [0, 0, 0], k: number | V = 1) => {
  g.position.set(...at);
  g.rotation.set(...rot);
  if (typeof k === 'number') g.scale.setScalar(k); else g.scale.set(...k);
  return g;
};
const group = (...parts: THREE.Object3D[]) => { const g = new THREE.Group(); g.add(...parts); return g; };
const piece = (geo: THREE.BufferGeometry, colour: THREE.ColorRepresentation, at?: V, rot?: V, k?: number | V, line = LINE) => put(inked(geo, toon(colour, { side: THREE.DoubleSide }), line), at, rot, k);
const ball = (r: number, colour: THREE.ColorRepresentation, at?: V, k?: number | V, line = LINE) => piece(new THREE.SphereGeometry(r, 18, 14), colour, at, undefined, k, line);
const box = (w: number, h: number, d: number, colour: THREE.ColorRepresentation, at?: V, rot?: V) => piece(new THREE.BoxGeometry(w, h, d), colour, at, rot);
const rod = (r0: number, r1: number, h: number, colour: THREE.ColorRepresentation, at?: V, rot?: V, sides = 10) => piece(new THREE.CylinderGeometry(r1, r0, h, sides), colour, at, rot);
const tube = (pts: V[], r: number, colour: THREE.ColorRepresentation, sides = 8) =>
  piece(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), pts.length * 8, r, sides), colour);
/** A stem: a tube that narrows along its length to a point, so a vine ends in a tip and not in a cut pipe. */
const stem = (pts: V[], r: number, colour: THREE.ColorRepresentation, keep = 0.5) => {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), long = pts.length * 8, sides = 8;
  const geo = new THREE.TubeGeometry(curve, long, r, sides), p = geo.getAttribute('position'), at = new THREE.Vector3(), mid = new THREE.Vector3();
  for (let i = 0; i <= long; i++) {
    const u = i / long, k = u < keep ? 1 - 0.25 * (u / keep) : 0.75 * (1 - ((u - keep) / (1 - keep)) ** 1.6);
    curve.getPointAt(u, mid);
    for (let j = 0; j <= sides; j++) { const n = i * (sides + 1) + j; at.fromBufferAttribute(p, n).sub(mid).multiplyScalar(k).add(mid); p.setXYZ(n, at.x, at.y, at.z); }
  }
  geo.computeVertexNormals();
  return piece(geo, colour);
};
/** A flat outline given some thickness, with its edges taken off. */
const slab = (draw: (s: THREE.Shape) => void, deep: number, colour: THREE.ColorRepresentation, line = LINE) => {
  const s = new THREE.Shape();
  draw(s);
  const geo = new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: true, bevelSize: deep * 0.3, bevelThickness: deep * 0.3, bevelSegments: 2, curveSegments: 14 });
  geo.translate(0, 0, -deep / 2);
  return piece(geo, colour, undefined, undefined, 1, line);
};
const tooth = (x: number, y: number, z: number, down: boolean, h = 0.3) => piece(new THREE.ConeGeometry(0.075, h, 8), '#fbf4e2', [x, y, z], [down ? Math.PI : 0, 0, 0]);
/** Half a mouth: the gum's bow and the teeth along it. */
const jaw = (top: boolean, tint: string) => {
  const g = group(piece(new THREE.TorusGeometry(0.5, 0.13, 10, 24, Math.PI), tint, [0, 0, 0], [Math.PI / 2, 0, 0]));
  for (let i = 0; i < 9; i++) { const a = (i / 8) * Math.PI, big = i === 2 || i === 6; g.add(tooth(Math.cos(a) * 0.5, (top ? -1 : 1) * (big ? 0.27 : 0.19), Math.sin(a) * 0.5, top, big ? 0.46 : 0.28)); }
  return g;
};
const house = (wall: string, roof: string, lines: (g: THREE.Group) => void) => {
  const g = group(box(0.9, 0.6, 0.7, wall, [0, 0.3, 0]), piece(new THREE.CylinderGeometry(0.001, 0.72, 0.42, 4), roof, [0, 0.8, 0], [0, Math.PI / 4, 0]), box(0.2, 0.36, 0.04, '#5a3826', [0, 0.18, 0.36]), box(0.16, 0.16, 0.04, '#ffd978', [0.28, 0.36, 0.36]));
  lines(g);
  return g;
};

const BUILD: Record<PropKind, (tint: string) => THREE.Object3D> = {
  bowl: (t) => {
    const lathe = (pts: [number, number][], c: string) => piece(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 32), c);
    return group(
      lathe([[0.001, -0.3], [0.2, -0.3], [0.24, -0.26], [0.42, -0.1], [0.5, 0.16], [0.53, 0.2], [0.49, 0.2], [0.39, -0.04], [0.2, -0.18], [0.001, -0.2]], t || '#c4713a'),
      piece(new THREE.TorusGeometry(0.505, 0.025, 8, 36), '#e8a860', [0, 0.195, 0], [Math.PI / 2, 0, 0]),
    );
  },
  porridge: (t) => {
    const g = group(piece(new THREE.CylinderGeometry(0.47, 0.44, 0.06, 32), t || '#f3dca4'));
    const r = dice(5);
    for (let i = 0; i < 9; i++) { const a = i * 2.4, d = r(0.08, 0.36); g.add(ball(r(0.05, 0.1), '#fbeec4', [Math.cos(a) * d, 0.03, Math.sin(a) * d], [1, 0.5, 1], 0.008)); }
    return g;
  },
  // stands on its foot, two metres and a bit by one, open enough to hold somebody: gold frame, glass walls
  coffin: () => {
    const g = new THREE.Group(), gold = '#e0b040', W = 0.5, H = 1, D = 0.4;
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(box(0.035, H, 0.035, gold, [(x! * W) / 2, H / 2, (z! * D) / 2]));
    for (const y of [0.02, H]) for (const s of [-1, 1]) g.add(box(W, 0.04, 0.04, gold, [0, y, (s * D) / 2]), box(0.04, 0.04, D, gold, [(s * W) / 2, y, 0]));
    g.add(box(W + 0.1, 0.05, D + 0.1, '#f4ecd8', [0, -0.01, 0]), piece(new THREE.CylinderGeometry(0.02, 0.4, 0.14, 4), '#cdefff', [0, H + 0.08, 0], [0, Math.PI / 4, 0], [1, 1, 0.8]), ball(0.04, '#e8323c', [0, H + 0.18, 0]));
    const glass = new THREE.MeshToonMaterial({ color: '#bfeeff', transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false });
    const pane = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), glass);
    pane.position.y = H / 2;
    pane.renderOrder = 6;
    // two bars of light lying across the front pane
    const shine = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.38, depthWrite: false, side: THREE.DoubleSide });
    for (const [x, w] of [[-0.09, 0.05], [0.0, 0.02]] as const) { const bar = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.8), shine); bar.position.set(x, 0.52, D / 2 + 0.01); bar.rotation.z = -0.28; bar.renderOrder = 7; g.add(bar); }
    g.add(pane);
    return g;
  },
  star: (t) => {
    const s = slab((p) => { for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.24 : 0.5; p[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } }, 0.16, t || '#ffd84a');
    s.traverse((o) => { const m = (o as THREE.Mesh).material; if (m instanceof THREE.MeshToonMaterial) { m.emissive.set(t || '#ffd84a'); m.emissiveIntensity = 0.45; } });
    return s;
  },
  cloud: (t) => {
    const c = t || '#ffffff';
    return group(ball(0.3, c, [0, 0, 0]), ball(0.22, c, [-0.3, -0.06, 0.02]), ball(0.24, c, [0.3, -0.05, 0]), ball(0.2, c, [0.12, 0.16, -0.05]), ball(0.17, c, [-0.15, 0.1, 0.1]), ball(0.14, c, [0.5, -0.1, 0.05]), ball(0.13, c, [-0.5, -0.11, 0]));
  },
  shard: (t) => piece(new THREE.OctahedronGeometry(0.5), t || '#dff4ff', undefined, undefined, [0.42, 1, 0.28]),
  ice: (t) => group(piece(new THREE.ConeGeometry(0.2, 1, 5), t || '#bfe9ff', [0, 0.5, 0]), piece(new THREE.ConeGeometry(0.13, 0.62, 5), '#e8faff', [0.2, 0.3, 0.06], [0, 0.6, -0.32]), piece(new THREE.ConeGeometry(0.12, 0.5, 5), '#9ad8f5', [-0.2, 0.24, 0.02], [0, 0, 0.38])),
  feather: (t) => {
    const vane = slab((p) => { p.moveTo(0, -0.42); p.bezierCurveTo(0.2, -0.3, 0.19, 0.2, 0.02, 0.5); p.bezierCurveTo(-0.17, 0.2, -0.16, -0.3, 0, -0.42); }, 0.02, t || '#ffffff', 0.012);
    return group(vane, rod(0.014, 0.008, 1.05, '#d8c9a8', [0, -0.04, 0]));
  },
  zzz: (t) => slab((p) => { const k: [number, number][] = [[-0.4, 0.5], [0.4, 0.5], [0.4, 0.3], [-0.08, -0.28], [0.4, -0.28], [0.4, -0.5], [-0.4, -0.5], [-0.4, -0.3], [0.08, 0.28], [-0.4, 0.28]]; k.forEach(([x, y], i) => p[i ? 'lineTo' : 'moveTo'](x, y)); }, 0.16, t || '#c9b8ff'),
  heart: (t) => slab((p) => { p.moveTo(0, -0.45); p.bezierCurveTo(-0.7, 0.05, -0.45, 0.55, 0, 0.22); p.bezierCurveTo(0.45, 0.55, 0.7, 0.05, 0, -0.45); }, 0.2, t || '#e8323c'),
  // a briar: two stems wound together from one foot, hooked thorns all the way up, a few leaves and one rose that never opened
  thorn: (t) => {
    const c = t || '#4a3a2c', main: V[] = [[0, 0, 0], [0.14, 0.25, 0.05], [-0.08, 0.5, -0.04], [0.1, 0.78, 0.04], [0.34, 1, 0], [0.5, 0.98, 0.02], [0.52, 0.84, 0.04], [0.42, 0.83, 0.04]];
    const second: V[] = [[0.06, 0, 0.04], [-0.07, 0.2, -0.05], [0.1, 0.44, 0.06], [-0.05, 0.66, -0.04], [-0.02, 0.84, 0.03], [-0.16, 0.95, 0.02], [-0.25, 0.88, 0.02]];
    const bark = new THREE.Color(c), pale = bark.clone().lerp(new THREE.Color('#c0708c'), 0.55), g = group(stem(main, 0.06, c, 0.35), stem(second, 0.036, bark.clone().lerp(new THREE.Color('#5a8a5a'), 0.3), 0.4));
    // a rose's thorn: broad where it grows from the bark, hooked down to a needle
    const hook = (w: number) => {
      const p = new THREE.Shape();
      p.moveTo(0, 0.07 * w); p.quadraticCurveTo(0.07 * w, 0.045 * w, 0.17 * w, -0.06 * w); p.quadraticCurveTo(0.07 * w, -0.03 * w, 0, -0.08 * w); p.closePath();
      return new THREE.ExtrudeGeometry(p, { depth: 0.02 * w, bevelEnabled: true, bevelSize: 0.008 * w, bevelThickness: 0.018 * w, bevelSegments: 2, curveSegments: 5 }).translate(0, 0, -0.01 * w);
    };
    const hooks: THREE.BufferGeometry[] = [];
    for (const [pts, r, n, w] of [[main, 0.05, 12, 1], [second, 0.03, 8, 0.7]] as const) {
      const curve = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)));
      for (let k = 0; k < n; k++) {
        const u = 0.06 + (k / n) * 0.84, at = curve.getPointAt(u), a = k * 2.4, off = r * (1 - u * 0.6);
        hooks.push(hook(w * (0.56 - u * 0.2)).rotateY(-a).translate(at.x + Math.cos(a) * off, at.y, at.z + Math.sin(a) * off));
      }
    }
    g.add(piece(mergeGeometries(hooks), pale, undefined, undefined, 1, 0.004));
    const leafy = bark.clone().lerp(new THREE.Color('#3f7a4c'), 0.6).getStyle();
    for (const [x, y, z, turn, k] of [[0.12, 0.3, 0.06, -1, 0.17], [-0.1, 0.56, -0.02, 1.1, 0.15], [0.2, 0.9, 0.04, 0.7, 0.16], [-0.12, 0.2, 0, 1.3, 0.12]] as const) g.add(put(BUILD.leaf(leafy), [x, y, z], [0.35, turn * 0.5, turn], k));
    for (let k = 0; k < 4; k++) g.add(piece(new THREE.SphereGeometry(0.06, 12, 8, 0, 3.8), k % 2 ? '#8a2450' : '#b8386a', [-0.25, 0.86 - k * 0.006, 0.02], [0.2, k * 1.7, 0.15], [1 - k * 0.16, 1.15 + k * 0.1, 1 - k * 0.16], 0.005));
    return g;
  },
  // the thing in the wood, its nose toward the foe (+x)
  wolfhead: (t) => {
    const fur = t || '#4a424e', g = group(
      ball(0.36, fur, [-0.05, 0.1, 0], [1, 0.95, 0.9]), piece(new THREE.ConeGeometry(0.23, 0.62, 12), fur, [0.36, 0.02, 0], [0, 0, -Math.PI / 2 - 0.08]), ball(0.07, '#14070b', [0.67, 0.0, 0]),
      piece(new THREE.ConeGeometry(0.12, 0.34, 8), fur, [-0.16, 0.5, 0.2], [0.25, 0, 0.2]), piece(new THREE.ConeGeometry(0.12, 0.34, 8), fur, [-0.16, 0.5, -0.2], [-0.25, 0, 0.2]),
      piece(new THREE.ConeGeometry(0.15, 0.5, 10), fur, [0.3, -0.26, 0], [0, 0, -Math.PI / 2 - 0.5]));
    const lamp = new THREE.MeshBasicMaterial({ color: '#ffd23a' });
    for (const z of [-0.2, 0.2]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), lamp); e.position.set(0.18, 0.2, z * 1.12); e.scale.set(1, 0.6, 0.7); g.add(e); }
    for (let i = 0; i < 5; i++) for (const z of [-1, 1]) g.add(put(tooth(0, 0, 0, true, 0.15), [0.24 + i * 0.085, -0.09, z * (0.15 - i * 0.025)], [Math.PI, 0, 0], 0.75));
    return g;
  },
  jaw_top: (t) => jaw(true, t || '#7a1420'),
  jaw_bottom: (t) => jaw(false, t || '#7a1420'),
  // three claw marks hanging in the air, curved like the paw that made them
  claw: (t) => group(...[-0.2, 0, 0.2].map((x, i) => {
    const m = slab((p) => { p.moveTo(-0.1, 0.5); p.quadraticCurveTo(0.2, 0, -0.1, -0.5); p.quadraticCurveTo(0.05, 0, -0.1, 0.5); }, 0.05, t || '#ff5a3c', 0.012);
    return put(m, [x, i === 1 ? 0.04 : 0, 0], [0, 0, 0.1]);
  })),
  coal: () => piece(new THREE.DodecahedronGeometry(0.5, 0), '#3a3440', undefined, [0.4, 0.3, 0], [1, 0.85, 0.95]),
  gift: (t) => group(box(0.8, 0.7, 0.8, t || '#c22a35', [0, 0, 0]), box(0.86, 0.14, 0.86, t || '#c22a35', [0, 0.35, 0]), box(0.16, 0.86, 0.88, '#ffe9b0', [0, 0.02, 0]), box(0.88, 0.86, 0.16, '#ffe9b0', [0, 0.02, 0]), ball(0.12, '#ffe9b0', [-0.13, 0.5, 0], [1.2, 0.8, 0.7]), ball(0.12, '#ffe9b0', [0.13, 0.5, 0], [1.2, 0.8, 0.7])),
  cane: () => {
    const g = new THREE.Group(), pts: V[] = [[0, -0.5, 0], [0, 0, 0], [0, 0.28, 0], [0.12, 0.46, 0], [0.28, 0.4, 0], [0.3, 0.24, 0]];
    g.add(tube(pts, 0.065, '#fff6ea', 10));
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    for (let i = 0; i < 8; i++) { const at = curve.getPoint(0.06 + i * 0.12); g.add(piece(new THREE.TorusGeometry(0.06, 0.022, 6, 14), '#e8323c', [at.x, at.y, at.z], [1.2, 0, 0], 1, 0.004)); }
    return g;
  },
  chimney: () => {
    const g = group(box(0.62, 0.9, 0.62, '#a8452e', [0, 0.45, 0]), box(0.78, 0.12, 0.78, '#d9c7a8', [0, 0.94, 0]));
    const r = dice(9);
    for (let i = 0; i < 16; i++) g.add(box(0.15, 0.07, 0.02, i % 2 ? '#c8603c' : '#8a3422', [r(-0.2, 0.2), 0.08 + Math.floor(i / 2) * 0.1, 0.31]));
    return g;
  },
  straw: () => house('#e8c862', '#d0a03c', (g) => { const r = dice(3); for (let i = 0; i < 18; i++) g.add(rod(0.012, 0.005, 0.5, '#f6e08a', [r(-0.45, 0.45), r(0.1, 0.7), 0.37], [0.1, 0, r(-0.35, 0.35)], 5)); }),
  sticks: () => house('#a87444', '#7a4e2a', (g) => { for (let i = 0; i < 7; i++) g.add(rod(0.035, 0.03, 0.96, i % 2 ? '#8a5a32' : '#b8824e', [0, 0.06 + i * 0.085, 0.36], [0, 0, Math.PI / 2], 7)); }),
  bricks: () => house('#b04a34', '#5a4650', (g) => { for (let i = 0; i < 24; i++) g.add(box(0.12, 0.06, 0.02, i % 3 ? '#c8603c' : '#93392a', [-0.38 + (i % 6) * 0.15 + (Math.floor(i / 6) % 2) * 0.06, 0.08 + Math.floor(i / 6) * 0.14, 0.355])); }),
  plank: (t) => box(0.2, 1, 0.07, t || '#a87444'),
  brick: (t) => box(0.9, 0.42, 0.45, t || '#b8523a'),
  axe: () => group(rod(0.03, 0.035, 1, '#a87444'), slab((p) => { p.moveTo(0, 0.12); p.quadraticCurveTo(0.2, 0.1, 0.36, 0.24); p.quadraticCurveTo(0.46, 0, 0.36, -0.24); p.quadraticCurveTo(0.2, -0.1, 0, -0.12); }, 0.05, '#d6dde6').translateY(0.36), box(0.12, 0.2, 0.1, '#8a949e', [-0.02, 0.36, 0])),
  // two vines wound round each other, a leaf at every turn
  stalk: () => {
    const wind = (phase: number, r: number): V[] => Array.from({ length: 15 }, (_, i): V => { const u = i / 14, a = phase + u * 15; return [Math.cos(a) * r * (1.25 - u), u, Math.sin(a) * r * (1.25 - u)]; });
    const g = group(stem(wind(0, 0.03), 0.026, '#4f9a34', 0.7), stem(wind(Math.PI, 0.03), 0.02, '#7cc850', 0.7)), r = dice(11);
    g.traverse((o) => { if ((o as THREE.Mesh).isMesh && o !== g) o.frustumCulled = false; });
    for (let i = 0; i < 13; i++) {
      const y = 0.08 + i * 0.07, a = i * 2.4, leaf = BUILD.leaf('');
      g.add(put(leaf, [Math.cos(a) * 0.07, y, Math.sin(a) * 0.07], [0.5, -a, -1.1], r(0.08, 0.13)));
    }
    return g;
  },
  foot: () => group(ball(0.4, '#e0a884', [0.1, 0.2, 0], [1.4, 0.5, 0.8])),
  // a giant's fist on its wrist, knuckles the way it is going
  fist: (t) => {
    const c = t || '#e0a884', g = group(piece(new THREE.SphereGeometry(0.4, 20, 16), c, [0, 0, 0], undefined, [1, 0.95, 0.8]), rod(0.27, 0.24, 0.9, c, [-0.65, 0, 0], [0, 0, -Math.PI / 2], 14), rod(0.34, 0.34, 0.3, '#6a4a30', [-1.1, 0, 0], [0, 0, -Math.PI / 2], 14));
    for (let i = 0; i < 4; i++) g.add(ball(0.15, c, [0.3, 0.27 - i * 0.18, 0.06], [1.05, 0.72, 1.5]));
    g.add(ball(0.13, c, [0.14, 0.12, 0.34], [1.7, 0.9, 0.9]));
    return g;
  },
  moon: (t) => {
    const g = group(piece(new THREE.SphereGeometry(0.5, 28, 20), t || '#fff2c0', undefined, undefined, 1, 0.01)), r = dice(4);
    for (let i = 0; i < 7; i++) { const a = r(-1.1, 1.1), b = r(-0.9, 0.9); g.add(ball(r(0.04, 0.1), '#e6d69a', [Math.sin(a) * Math.cos(b) * 0.47, Math.sin(b) * 0.47, Math.cos(a) * Math.cos(b) * 0.47], 1, 0.004)); }
    g.traverse((o) => { const m = (o as THREE.Mesh).material; if (m instanceof THREE.MeshToonMaterial) { m.emissive.copy(m.color); m.emissiveIntensity = 0.4; } });
    return g;
  },
  egg: (t) => ball(0.5, t || '#f4f0dc', undefined, [0.76, 1, 0.76]),
  shell: (t) => piece(new THREE.SphereGeometry(0.5, 14, 8, 0, 2.2, 0.3, 1), t || '#f4f0dc'),
  drop: (t) => ball(0.5, t || '#8fd0f0', undefined, [0.8, 1, 0.8]),
  string: (t) => put(new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 5), new THREE.MeshBasicMaterial({ color: t || '#f4e8c8' })), [0, 0.5, 0]),
  cross: () => group(box(1, 0.08, 0.12, '#8a5a32'), box(0.12, 0.08, 0.7, '#a87444', [0, 0.05, 0])),
  // his nose, growing the way he faces from where it is stuck on
  nose: () => group(rod(0.05, 0.075, 1, '#d8985c', [0.5, 0, 0], [0, 0, -Math.PI / 2], 12), tube([[0.75, 0.05, 0], [0.8, 0.2, 0.03]], 0.018, '#8a5a32'), ball(0.05, '#6fbf4a', [0.82, 0.24, 0.03], [1.5, 0.6, 1])),
  // a spindle: turned wood, a fat cop of violet thread, a brass collar, and the steel point that did for her
  spindle: () => {
    const turned = (pts: [number, number][], c: string, seg = 20) => piece(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg), c, undefined, undefined, 1, 0.01);
    const thread: [number, number][] = [[0.001, -0.17]];
    for (let k = 0; k <= 60; k++) { const u = k / 60, y = -0.17 + u * 0.5; thread.push([0.03 + Math.sin(Math.min(1, u * 1.35) * Math.PI * 0.5) * (1 - u ** 2.2) * 0.15 + (k % 4 < 2 ? 0.007 : 0), y]); }
    const g = group(
      turned([[0.001, -0.56], [0.03, -0.55], [0.045, -0.5], [0.03, -0.45], [0.018, -0.42], [0.034, -0.38], [0.034, -0.34], [0.02, -0.31], [0.02, 0.42], [0.032, 0.44], [0.032, 0.47], [0.02, 0.5], [0.001, 0.5]], '#8a5230'),
      turned([[0.001, -0.29], [0.15, -0.285], [0.185, -0.26], [0.19, -0.235], [0.17, -0.21], [0.11, -0.2], [0.09, -0.18], [0.001, -0.175]], '#b87a40', 28),
      turned([[0.13, -0.288], [0.15, -0.292], [0.155, -0.28], [0.13, -0.275]], '#f0c04a', 28),
      turned(thread, '#9a6cf0', 24),
      turned([[0.001, 0.48], [0.036, 0.485], [0.042, 0.505], [0.034, 0.525], [0.022, 0.535], [0.001, 0.535]], '#f0c04a'),
      turned([[0.02, 0.53], [0.017, 0.62], [0.01, 0.72], [0.001, 0.84]], '#eef2fb', 12));
    // thread wound slantwise over the cop, and the loose end of it, floating off
    const wound = (phase: number) => Array.from({ length: 26 }, (_, i): V => { const u = i / 25, y = -0.13 + u * 0.36, w = (y + 0.17) / 0.5, r = 0.046 + Math.sin(Math.min(1, w * 1.35) * Math.PI * 0.5) * (1 - w ** 2.2) * 0.15, a = phase + u * 9; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
    for (const phase of [0, 3.14]) g.add(piece(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wound(phase).map((q) => new THREE.Vector3(...q))), 90, 0.008, 5), '#d0b4ff', undefined, undefined, 1, 0.003));
    g.add(piece(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(([[0.12, 0.12, 0.08], [0.26, 0.06, 0.12], [0.3, -0.14, 0.06], [0.18, -0.34, 0.1], [0.3, -0.52, 0.04], [0.5, -0.5, 0.08]] as V[]).map((q) => new THREE.Vector3(...q))), 50, 0.009, 5), '#c9a8ff', undefined, undefined, 1, 0.003));
    const gleam = new THREE.Mesh(new THREE.SphereGeometry(0.5, 4, 2), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    g.add(put(gleam, [0, 0.83, 0], undefined, [0.05, 0.05, 0.05]), put(gleam.clone(), [0, 0.83, 0], undefined, [0.16, 0.014, 0.014]), put(gleam.clone(), [0, 0.83, 0], undefined, [0.014, 0.2, 0.014]));
    return g;
  },
  clock: (t) => {
    const g = group(piece(new THREE.CylinderGeometry(0.5, 0.5, 0.12, 36), t || '#e0b040', undefined, [Math.PI / 2, 0, 0]), piece(new THREE.CylinderGeometry(0.43, 0.43, 0.14, 36), '#fbf4e2', undefined, [Math.PI / 2, 0, 0], 1, 0.004));
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.add(box(0.02, 0.08, 0.02, '#1d0f14', [Math.sin(a) * 0.36, Math.cos(a) * 0.36, 0.08], [0, 0, -a])); }
    for (const [name, h, w] of [['hour', 0.22, 0.035], ['minute', 0.33, 0.025]] as const) { const hand = new THREE.Group(); hand.name = name; hand.add(box(w, h, 0.02, '#1d0f14', [0, h / 2, 0.1])); g.add(hand); }
    return g;
  },
  // the Queen's crown: ermine at the brow, a jewelled gold band, lilies round the rim and four arches closing over velvet
  crown: (t) => {
    const gold = t || '#ffc62e', deep = t || '#d9901a', R = 0.42, g = group(
      piece(new THREE.TorusGeometry(R, 0.075, 12, 40), '#fff6ea', [0, -0.2, 0], [Math.PI / 2, 0, 0]),
      piece(new THREE.CylinderGeometry(R + 0.02, R, 0.22, 40, 1, true), gold, [0, -0.04, 0]),
      piece(new THREE.TorusGeometry(R + 0.02, 0.028, 8, 40), deep, [0, 0.07, 0], [Math.PI / 2, 0, 0], 1, 0.01),
      piece(new THREE.TorusGeometry(R + 0.01, 0.024, 8, 40), deep, [0, -0.13, 0], [Math.PI / 2, 0, 0], 1, 0.01),
      ball(R - 0.05, '#b01630', [0, 0.06, 0], [1, 0.95, 1]),
    );
    const round = (o: THREE.Object3D, a: number) => { const turn = new THREE.Group(); turn.rotation.y = a; turn.add(o); g.add(turn); };
    for (let i = 0; i < 18; i++) round(ball(0.022, '#1c1018', [0, -0.2 + (i % 3 - 1) * 0.035, R + 0.07], [0.7, 1.5, 0.5], 0.001), (i / 18) * Math.PI * 2);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, c = ['#e8203c', '', '#2f7cff', ''][i % 4]!;
      if (!c) { round(ball(0.03, '#fffaf0', [0, -0.03, R + 0.03], 1, 0.008), a); continue; }
      const jewel = piece(i % 8 === 0 ? new THREE.OctahedronGeometry(0.075) : new THREE.SphereGeometry(0.06, 12, 10), c, [0, -0.03, R + 0.02], undefined, [1, 1.1, 0.6], 0.012);
      jewel.traverse((o) => { const m = (o as THREE.Mesh).material; if (m instanceof THREE.MeshToonMaterial) { m.emissive.set(c); m.emissiveIntensity = 0.35; } });
      round(jewel, a);
    }
    for (let i = 0; i < 8; i++) {
      const tall = i % 2 === 0, k = tall ? 1 : 0.72;
      const lily = slab((p) => { p.moveTo(-0.05, 0); p.bezierCurveTo(-0.07, 0.08, -0.18, 0.06, -0.15, 0.17); p.bezierCurveTo(-0.1, 0.2, -0.06, 0.16, -0.05, 0.14); p.bezierCurveTo(-0.09, 0.22, -0.05, 0.28, 0, 0.36); p.bezierCurveTo(0.05, 0.28, 0.09, 0.22, 0.05, 0.14); p.bezierCurveTo(0.06, 0.16, 0.1, 0.2, 0.15, 0.17); p.bezierCurveTo(0.18, 0.06, 0.07, 0.08, 0.05, 0); }, 0.04, gold, 0.014);
      round(put(group(lily, ball(0.035, '#fffaf0', [0, 0.4, 0], 1, 0.01)), [0, 0.06, R + 0.02], [0.1, 0, 0], k), (i / 8) * Math.PI * 2);
    }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2, at: V[] = [[0, 0.1, R], [0, 0.42, R + 0.02], [0, 0.62, R * 0.55], [0, 0.56, 0]];
      round(tube(at, 0.034, gold), a);
      const bow = new THREE.CatmullRomCurve3(at.map((p) => new THREE.Vector3(...p)));
      for (let k = 0; k < 6; k++) { const q = bow.getPoint(0.3 + k * 0.1), o = bow.getTangent(0.3 + k * 0.1); round(ball(0.026, '#fffaf0', [0, q.y + Math.abs(o.z) * 0.034, q.z + Math.abs(o.y) * 0.034], 1, 0.007), a); }
    }
    g.add(ball(0.085, gold, [0, 0.64, 0]), box(0.04, 0.2, 0.04, gold, [0, 0.8, 0]), box(0.13, 0.04, 0.04, gold, [0, 0.82, 0]));
    return g;
  },
  log: (t) => group(rod(0.16, 0.16, 1, t || '#7a4e2a', undefined, undefined, 12), rod(0.13, 0.13, 1.01, '#e0b880', undefined, undefined, 12)),
  rock: (t) => piece(new THREE.IcosahedronGeometry(0.5, 0), t || '#7a6a62', undefined, [0.3, 0.5, 0.2], [1, 0.75, 0.9]),
  tree: (t) => {
    const c = t || '#2c2030', g = group(tube([[0, 0, 0], [0.02, 0.35, 0], [-0.03, 0.7, 0], [0.03, 1, 0]], 0.045, c), rod(0.11, 0.05, 0.22, c, [0, 0.1, 0]));
    for (const [y, s, h] of [[0.5, 1, 0.34], [0.62, -1, 0.36], [0.76, 1, 0.26], [0.84, -1, 0.22]] as const) g.add(rod(0.022, 0.006, h, c, [(s * h) / 2.8, y + h / 3, 0], [0, 0, -s * 0.85], 6));
    return g;
  },
  grave: () => group(slab((p) => { p.moveTo(-0.3, 0); p.lineTo(-0.3, 0.6); p.absarc(0, 0.6, 0.3, Math.PI, 0, true); p.lineTo(0.3, 0); }, 0.14, '#9aa8b8'), box(0.8, 0.1, 0.4, '#7a8898', [0, 0.02, 0])),
  chair: (t) => { const c = t || '#a8642e', g = group(box(0.5, 0.06, 0.5, c, [0, 0.45, 0]), box(0.5, 0.12, 0.06, c, [0, 0.92, -0.22]), box(0.5, 0.1, 0.05, c, [0, 0.7, -0.22])); for (const [x, z] of [[-0.21, -0.21], [0.21, -0.21], [-0.21, 0.21], [0.21, 0.21]]) g.add(box(0.06, z! < 0 ? 1 : 0.45, 0.06, c, [x!, z! < 0 ? 0.5 : 0.22, z!])); return g; },
  // a magic bean: a fat kidney with a pale eye in its hollow, painted flecks, and a shoot already curling out of it
  bean: (t) => {
    const coat = new THREE.Color(t || '#b46cf0'), lit = coat.clone().lerp(new THREE.Color('#ffffff'), 0.6);
    // the bend: both ends hang down, the hollow is pressed in underneath, and one end is fatter than the other
    const bend = (geo: THREE.BufferGeometry) => {
      const q = geo.getAttribute('position');
      for (let i = 0; i < q.count; i++) {
        const x = q.getX(i), fat = 1 + x * 0.28, hollow = Math.exp(-x * x * 14) * (q.getY(i) < 0 ? 0.3 : 0);
        q.setY(i, q.getY(i) * (1 - hollow) * fat - x * x * 0.75 + 0.07);
        q.setZ(i, q.getZ(i) * fat);
      }
      geo.computeVertexNormals();
      return geo;
    };
    const g = group(piece(bend(new THREE.SphereGeometry(0.5, 32, 22).scale(1, 0.62, 0.6)), coat, undefined, undefined, 1, 0.022)), r = dice(17), flecks: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 26; i++) {
      const u = r(-0.85, 0.85), a = r(0, 6.28), w = Math.sqrt(1 - u * u), n = new THREE.Vector3(u, Math.cos(a) * w, Math.sin(a) * w), k = r(0.018, 0.05);
      flecks.push(new THREE.SphereGeometry(1, 8, 6).scale(k * r(1, 2.2), k, 0.012).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n)).translate(n.x * 0.5, n.y * 0.31, n.z * 0.3));
    }
    g.add(new THREE.Mesh(bend(mergeGeometries(flecks)), toon(lit)));
    g.add(ball(0.1, '#fff0d0', [0.02, -0.17, 0.1], [1.25, 0.45, 0.8], 0.01), ball(0.045, '#4a2a5a', [0.02, -0.185, 0.16], [1.5, 0.5, 0.7], 0.004));
    g.add(stem([[0.34, 0.12, 0], [0.46, 0.24, 0.02], [0.44, 0.42, 0.03], [0.56, 0.52, 0.02], [0.66, 0.44, 0.02], [0.6, 0.37, 0.02]], 0.04, '#7cc850', 0.4));
    g.add(put(BUILD.leaf('#6fcf4a'), [0.36, 0.46, 0.03], [0.2, 0, 1.0], 0.24), put(BUILD.leaf('#8fdc5c'), [0.54, 0.33, 0.06], [0.2, 0, -1.1], 0.18));
    return g;
  },
  leaf: (t) => { const g = slab((p) => { p.moveTo(0, -0.5); p.bezierCurveTo(0.45, -0.2, 0.36, 0.25, 0, 0.5); p.bezierCurveTo(-0.36, 0.25, -0.45, -0.2, 0, -0.5); }, 0.04, t || '#6fcf4a'); return group(g, rod(0.015, 0.01, 1.1, '#3f8a2c', [0, -0.03, 0.03])); },
  sleigh: () => group(
    slab((p) => { p.moveTo(-0.6, 0.1); p.lineTo(0.5, 0.1); p.quadraticCurveTo(0.75, 0.2, 0.7, 0.5); p.quadraticCurveTo(0.6, 0.3, 0.35, 0.36); p.lineTo(-0.2, 0.36); p.lineTo(-0.3, 0.72); p.lineTo(-0.66, 0.72); }, 0.6, '#b8202c'),
    ...[-0.28, 0.28].map((z) => tube([[-0.75, -0.08, z], [-0.3, -0.1, z], [0.5, -0.1, z], [0.85, 0.04, z], [0.8, 0.2, z]], 0.03, '#e0b040')), ...[-0.28, 0.28].flatMap((z) => [-0.35, 0.3].map((x) => rod(0.02, 0.02, 0.22, '#e0b040', [x, 0, z])))),
  bell: (t) => group(piece(new THREE.LatheGeometry([[0.001, 0.4], [0.16, 0.36], [0.22, 0.1], [0.3, -0.16], [0.44, -0.3], [0.4, -0.32]].map(([x, y]) => new THREE.Vector2(x!, y!)), 24), t || '#e0b040'), ball(0.09, '#8a5a20', [0, -0.34, 0]), piece(new THREE.TorusGeometry(0.08, 0.025, 8, 16), '#e0b040', [0, 0.46, 0]),
    ...[[0.2, 0.19], [0.262, -0.02], [0.36, -0.2]].map(([r, y]) => piece(new THREE.TorusGeometry(r!, 0.022, 8, 28), '#b8202c', [0, y!, 0], [Math.PI / 2, 0, 0], 1, 0.008))),
  lily: () => group(piece(new THREE.CylinderGeometry(0.5, 0.48, 0.04, 24, 1, false, 0.25, 5.8), '#4f9a5a'), ...Array.from({ length: 6 }, (_, i) => piece(new THREE.ConeGeometry(0.07, 0.24, 6), '#ffd0e4', [Math.cos(i * 1.05) * 0.1 + 0.1, 0.12, Math.sin(i * 1.05) * 0.1], [Math.sin(i * 1.05) * 0.7, 0, -Math.cos(i * 1.05) * 0.7]))),
  wave: (t) => group(piece(new THREE.TorusGeometry(0.42, 0.15, 12, 30, 3.5), t || '#5aa8d8', [0, 0, 0], [0, 0, -0.6], [1, 1, 2.6]), ...[0, 1, 2, 3].map((i) => ball(0.09, '#f2fbff', [0.36 + (i % 2) * 0.08, 0.1 - i * 0.05, -0.36 + i * 0.24]))),
  // a rolling puff of breath, fat in front and trailing off behind
  gust: (t) => group(...([[0.26, 0, 0, 0.24], [0.06, 0.12, 0.05, 0.2], [0.04, -0.12, -0.04, 0.18], [-0.18, 0.03, 0.03, 0.15], [-0.38, -0.04, 0, 0.09]] as const).map(([x, y, z, r]) => ball(r, t || '#f2ead8', [x, y, z], 1, 0.012))),
  pigsign: () => group(rod(0.04, 0.04, 0.8, '#8a5a32', [0, 0.4, 0]), box(0.7, 0.36, 0.06, '#f0b8b8', [0, 0.8, 0]), ball(0.1, '#f08a9a', [0, 0.8, 0.06], [1.2, 0.8, 0.5])),
  lantern: (t) => { const g = group(box(0.4, 0.5, 0.4, t || '#ffd978', [0, 0, 0]), box(0.5, 0.06, 0.5, '#3a2a30', [0, 0.28, 0]), box(0.5, 0.06, 0.5, '#3a2a30', [0, -0.28, 0]), piece(new THREE.TorusGeometry(0.12, 0.02, 6, 14), '#3a2a30', [0, 0.42, 0])); g.traverse((o) => { const m = (o as THREE.Mesh).material; if (m instanceof THREE.MeshToonMaterial && m.color.getHexString() === (t || '#ffd978').slice(1)) m.emissive.copy(m.color); }); return g; },
};

/** Asks for the modelled props ahead of time, so the first scene to use one has it. */
export const askForProps = () => (Object.keys(MODELS) as PropKind[]).forEach((k) => { if (!modelled.has(k)) modelled.set(k, MODELS[k]!()); });

const modelled = new Map<PropKind, Model>(), templates = new Map<string, THREE.Object3D>();
/** One of these, ready to place. Copies share their shape and paint. */
export function buildProp(kind: PropKind, tint = ''): THREE.Object3D {
  if (kind === 'wolfhead' && tint === 'shadow') {            // not the wolf but what she sees of it: a black shape in the trees with two lit eyes
    let t = templates.get('wolfhead:shadow');
    if (!t) {
      t = BUILD.wolfhead('#07040a');
      const black = new THREE.MeshBasicMaterial({ color: 0x07040a });
      t.traverse((m) => { const mesh = m as THREE.Mesh; if (mesh.isMesh && !(mesh.material instanceof THREE.MeshBasicMaterial)) mesh.material = black; });
      templates.set('wolfhead:shadow', t);
    }
    return t.clone(true);
  }
  if (MODELS[kind] && (!tint || ANY_TINT.includes(kind))) {
    const ready = modelled.get(kind);
    return ready?.holder.children.length ? ready.root.clone(true) : MODELS[kind]!().root;      // not here yet: an empty one that fills itself in
  }
  const key = `${kind}:${tint}`;
  let t = templates.get(key);
  if (!t) templates.set(key, (t = BUILD[kind](tint)));
  return t.clone(true);
}

// ---------------------------------------------------------------- where they are played
/** A backdrop's own ground and the solid things standing about on it, so that when the camera moves the place moves with it. */
interface Place { floor?: string; mark?: string; things?: [kind: PropKind, tint: string, count: number, size: [number, number], y?: [number, number]][]; }
const PLACES: Partial<Record<Sky, Place>> = {
  porridge: { floor: '#d98a3c', mark: '#c4722c', things: [['chair', '#8a4a24', 5, [1.6, 3.2]], ['bowl', '#c4713a', 7, [0.8, 2.2], [0.25, 0.6]]] },
  cold: { floor: '#a9cfe8', mark: '#cfe8f6', things: [['ice', '', 16, [0.8, 3.4]]] },
  gold: { floor: '#e8a83a', mark: '#f6c860', things: [['star', '#fff0a8', 12, [0.3, 0.9], [2, 5]], ['crown', '', 4, [0.9, 1.6], [0.2, 0.3]]] },
  poison: { floor: '#4f7a2c', mark: '#6a9a3a', things: [['thorn', '#33401e', 10, [1.6, 3.4]], ['rock', '#5a6a40', 8, [0.5, 1.4], [0.1, 0.2]]] },
  frost: { floor: '#8fbfe0', mark: '#d4eefa', things: [['ice', '#a8dcf6', 14, [1, 4]], ['grave', '', 9, [0.9, 1.6]]] },
  night: { floor: '#3a4a7a', mark: '#5a6ca0', things: [['chimney', '', 8, [1.4, 2.6]], ['star', '#fff6c0', 14, [0.12, 0.34], [3, 8]]] },
  blood: { floor: '#7a1c24', mark: '#5a1018', things: [['tree', '#2a0c14', 14, [3, 6]], ['rock', '#4a1a20', 8, [0.5, 1.2], [0.1, 0.2]]] },
  forest: { floor: '#4a4a34', mark: '#5e5c3c', things: [['tree', '#2c2420', 16, [3.2, 7]], ['rock', '#5a564a', 8, [0.4, 1.3], [0.1, 0.2]]] },
  dream: { floor: '#8a78d0', mark: '#a898ea', things: [['cloud', '#e6dcff', 14, [1.2, 3.4], [0.2, 1.6]], ['star', '#fff6c0', 10, [0.2, 0.5], [2.5, 6]]] },
  thorn: { floor: '#4a3a6a', mark: '#5e4a82', things: [['thorn', '#2c2038', 22, [2, 5.4]]] },
  heavens: { floor: '#7ab85a', mark: '#92cc6a', things: [['leaf', '#5aa83c', 10, [0.5, 1.3], [0.3, 0.5]], ['cloud', '', 26, [1.6, 4], [5.5, 18]]] },
  stars: { things: [['star', '#fff6c0', 30, [0.14, 0.6], [-1, 12]], ['cloud', '#8a90d8', 8, [2, 4.4], [-1.4, 0.4]]] },
};

/** Builds the place behind one backdrop. Everything stands behind the fighters or well out to the sides. */
export function buildPlace(sky: Sky): THREE.Group {
  const g = new THREE.Group(), p = PLACES[sky];
  if (!p) return g;
  const r = dice(sky.length * 131 + sky.charCodeAt(0));
  if (p.floor) {
    const paint = toon(p.floor, { transparent: true }), floor = new THREE.Mesh(new THREE.CircleGeometry(21.5, 48), paint);
    floor.userData.floor = paint;
    floor.renderOrder = -18;
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.01;
    g.add(floor);
    const mark = toon(p.mark!);
    for (let i = 0; i < 26; i++) {
      const m = new THREE.Mesh(new THREE.CircleGeometry(r(0.15, 0.9), 14), mark);
      m.rotation.x = -Math.PI / 2;
      m.scale.y = 0.45;
      m.position.set(r(-11, 11), 0.002 + i * 0.0004, r(-9, 2.2));
      g.add(m);
    }
  }
  for (const [kind, tint, count, size, y = [0, 0]] of p.things ?? []) for (let i = 0; i < count; i++) {
    const s = r(...size), o = buildProp(kind, tint), far = r(-13, -2.2);
    put(o, [((i + r(0.1, 0.9)) / count - 0.5) * 24, r(...y), far], [0, r(-0.6, 0.6), r(-0.08, 0.08)], s);
    g.add(o);
  }
  return g;
}
