// The set builder's kit: what every built stage shares. Toon paint, ink outlines like the fighters wear,
// canvas textures, soft glows, ground that stays flat where they fight, and a seeded dice so a set looks
// the same every visit.
import * as THREE from 'three';

/** A built stage: its pieces, what's behind it, and what moves each drawn frame. */
export interface Scenery {
  group: THREE.Group;
  sky: THREE.Color | THREE.Texture;
  fog?: THREE.Fog | null;
  tick(dt: number): void;
  reset?(): void;
}

export const INK = 0x1d0f14;

let ramp: THREE.DataTexture | null = null;
/** Three-step toon paint, the same steps the fighters use. */
export function toon(color: THREE.ColorRepresentation, extra: THREE.MeshToonMaterialParameters = {}) {
  if (!ramp) {
    ramp = new THREE.DataTexture(new Uint8Array([120, 200, 255]), 3, 1, THREE.RedFormat);
    ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
    ramp.needsUpdate = true;
  }
  return new THREE.MeshToonMaterial({ color, gradientMap: ramp, ...extra });
}

/** An ink line around a mesh: its back faces, pushed out along the normals and painted dark. */
export function outline<T extends THREE.Mesh>(mesh: T, width = 0.03, color: THREE.ColorRepresentation = INK): T {
  const mat = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uInk = { value: width };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uInk;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normalize(normal) * uInk;');
  };
  mat.customProgramCacheKey = () => `ink${width}`;
  const line = (mesh as unknown as THREE.InstancedMesh).isInstancedMesh
    ? new THREE.InstancedMesh(mesh.geometry, mat, (mesh as unknown as THREE.InstancedMesh).count)
    : new THREE.Mesh(mesh.geometry, mat);
  if ((line as THREE.InstancedMesh).isInstancedMesh) (line as THREE.InstancedMesh).instanceMatrix = (mesh as unknown as THREE.InstancedMesh).instanceMatrix;
  line.position.copy(mesh.position);
  line.quaternion.copy(mesh.quaternion);
  line.scale.copy(mesh.scale);
  line.frustumCulled = mesh.frustumCulled;
  return line as unknown as T;
}

/** A mesh with its ink line, together in one group. */
export function inked(geo: THREE.BufferGeometry, mat: THREE.Material, width = 0.03) {
  const g = new THREE.Group(), m = new THREE.Mesh(geo, mat);
  g.add(m, outline(m, width));
  return g;
}

export function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export const glowTex = canvas(128, 128, (g) => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.25, 'rgba(255,240,210,0.55)');
  r.addColorStop(1, 'rgba(255,220,170,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
});

/** A soft additive glow, for flames, lamps, eyes and moons. */
export function glow(color: THREE.ColorRepresentation, size: number, opacity = 1) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
  s.scale.setScalar(size);
  return s;
}

/** Steady pseudo-randomness. */
export function dice(seed: number) {
  return (lo = 0, hi = 1) => {
    seed = (seed * 16807) % 2147483647;
    return lo + (seed / 2147483647) * (hi - lo);
  };
}

/** Smooth value noise in two dimensions, for hills and dunes. */
export function noise2(seed = 1) {
  const r = dice(seed * 7919 + 13), table = Array.from({ length: 256 }, () => r());
  const at = (x: number, y: number) => table[((x * 57 + y * 131) & 255 + 256) % 256] ?? table[0];
  const smooth = (t: number) => t * t * (3 - 2 * t);
  return (x: number, y: number) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = smooth(x - xi), yf = smooth(y - yi);
    const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1);
    return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
  };
}

/** A sky as a tall gradient, with an optional moon or sun drawn in. */
export function skyTexture(stops: string[], body?: { x: number; y: number; r: number; color: string; halo: string }) {
  return canvas(1024, 1024, (g) => {
    const fill = g.createLinearGradient(0, 0, 0, 1024);
    stops.forEach((c, i) => fill.addColorStop(i / (stops.length - 1), c));
    g.fillStyle = fill;
    g.fillRect(0, 0, 1024, 1024);
    if (!body) return;
    const halo = g.createRadialGradient(body.x, body.y, body.r * 0.5, body.x, body.y, body.r * 4);
    halo.addColorStop(0, body.halo);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = halo;
    g.fillRect(0, 0, 1024, 1024);
    g.fillStyle = body.color;
    g.beginPath();
    g.arc(body.x, body.y, body.r, 0, Math.PI * 2);
    g.fill();
  });
}

/**
 * Ground: flat where the fight happens (from `flatFront` forward), rising into `height` behind it.
 * Coloured per vertex by `paint`, and toon-lit.
 */
export function ground(width: number, depth: number, centreZ: number, height: (x: number, z: number) => number, paint: (x: number, z: number, h: number) => THREE.Color, flatFront = -2.6, detail?: { map: THREE.Texture; tile: number }) {
  const geo = new THREE.PlaneGeometry(width, depth, Math.round(width * 2), Math.round(depth * 2)).rotateX(-Math.PI / 2).translate(0, 0, centreZ);
  const p = geo.getAttribute('position'), uv = geo.getAttribute('uv'), colours: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const rise = THREE.MathUtils.smoothstep(flatFront - z, 0, 6);
    const h = height(x, z) * rise;
    p.setY(i, h);
    if (detail) uv.setXY(i, x / detail.tile, -z / detail.tile);           // the detail paint tiles in metres, not stretched
    const c = paint(x, z, h);
    colours.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, toon(0xffffff, { vertexColors: true, map: detail?.map ?? null }));
}

/**
 * A tiling sheet of painted ground detail, near white so the ground's own colours show through: soft
 * blotches, hatched scratches and pebbles, drawn wrapped so the tiles meet without a seam.
 */
export function groundDetail(seed: number, opts: { blotches?: number; scratches?: number; pebbles?: number; ink?: string; size?: number } = {}) {
  const S = opts.size ?? 1024, r = dice(seed);
  const tex = canvas(S, S, (g) => {
    g.fillStyle = '#e4e0dc';
    g.fillRect(0, 0, S, S);
    const wrapped = (draw: (ox: number, oy: number) => void) => {
      for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) draw(ox, oy);
    };
    for (let i = 0; i < (opts.blotches ?? 260); i++) {                     // light and dark patches of earth
      const x = r(0, S), y = r(0, S), rad = r(14, 70), light = r() > 0.42, a = light ? r(0.1, 0.24) : r(0.05, 0.13);
      const rx = rad * r(0.9, 2), ry = rad * r(0.3, 0.6), turn = r(-0.4, 0.4);
      wrapped((ox, oy) => {
        g.fillStyle = light ? `rgba(255,250,244,${a})` : `rgba(70,50,46,${a})`;
        g.beginPath();
        g.ellipse(x + ox, y + oy, rx, ry, turn, 0, Math.PI * 2);
        g.fill();
      });
    }
    g.lineCap = 'round';
    for (let i = 0; i < (opts.scratches ?? 90); i++) {                     // little hatched strokes, as if inked
      const x = r(0, S), y = r(0, S), len = r(10, 34), turn = r(-0.5, 0.5), lines = 2 + Math.floor(r(0, 3));
      g.strokeStyle = opts.ink ?? 'rgba(40,22,24,0.55)';
      g.lineWidth = r(1.2, 2.6);
      wrapped((ox, oy) => {
        for (let k = 0; k < lines; k++) {
          const dx = Math.cos(turn) * len, dy = Math.sin(turn) * len, sx = x + ox + k * 6, sy = y + oy + k * 4;
          g.beginPath();
          g.moveTo(sx, sy);
          g.quadraticCurveTo(sx + dx * 0.5, sy + dy * 0.5 - 3, sx + dx, sy + dy);
          g.stroke();
        }
      });
    }
    for (let i = 0; i < (opts.pebbles ?? 70); i++) {                       // pebbles: a pale top and an ink rim
      const x = r(0, S), y = r(0, S), rad = r(3, 9);
      wrapped((ox, oy) => {
        g.fillStyle = 'rgba(255,248,240,0.9)';
        g.strokeStyle = 'rgba(40,22,24,0.8)';
        g.lineWidth = 1.6;
        g.beginPath();
        g.ellipse(x + ox, y + oy, rad, rad * 0.65, 0, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      });
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Puts `count` copies of a shape about with a placing function, into one instanced mesh. */
export function scatter(geo: THREE.BufferGeometry, mat: THREE.Material, count: number, place: (i: number, m: THREE.Matrix4) => THREE.Color | void) {
  const mesh = new THREE.InstancedMesh(geo, mat, count), m = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    m.identity();
    const c = place(i, m);
    mesh.setMatrixAt(i, m);
    if (c) mesh.setColorAt(i, c);
  }
  return mesh;
}

/** Drifting motes of light (fireflies, embers, dust), as additive points. */
export class Motes {
  readonly points: THREE.Points;
  private base: Float32Array;
  private seeds: Float32Array;
  constructor(count: number, box: [number, number, number, number, number, number], color: THREE.ColorRepresentation, size = 0.12, seed = 3) {
    const r = dice(seed), pos = new Float32Array(count * 3);
    this.seeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = r(box[0], box[1]);
      pos[i * 3 + 1] = r(box[2], box[3]);
      pos[i * 3 + 2] = r(box[4], box[5]);
      this.seeds[i] = r(0, 100);
    }
    this.base = pos.slice();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.points = new THREE.Points(geo, new THREE.PointsMaterial({ map: glowTex, color, size, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
    this.points.frustumCulled = false;
  }
  /** Wanders each mote around its home; `fall` drops them and loops them to the top. */
  tick(t: number, wander = 0.4, fall = 0, top = 6) {
    const p = this.points.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < this.seeds.length; i++) {
      const s = this.seeds[i];
      let y = this.base[i * 3 + 1] + Math.sin(t * 0.7 + s) * wander;
      if (fall) y = top - ((top - this.base[i * 3 + 1] + t * fall * (0.6 + (s % 1))) % top);
      p.setXYZ(i, this.base[i * 3] + Math.sin(t * 0.5 + s * 1.3) * wander + (fall ? Math.sin(t + s) * 0.5 : 0), y, this.base[i * 3 + 2] + Math.cos(t * 0.6 + s) * wander * 0.5);
    }
    p.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- stock models
// Optimised .glb props from public/props (see tools/pipeline/props_optimize.mjs). A prop is a holder returned at once
// that fills in when the file has loaded, so a set can stay synchronous. Each is fitted to a size, given the toon
// paint the fighters wear, and cached: copies share geometry and paint.
import { loadGltf } from '../fighter';

export interface PropOpts {
  /** One plain colour in place of its own picture. */
  paint?: string;
  /** metres tall (or `width`: metres across, `depth`: the thinnest way); the model is scaled to it */
  height?: number; width?: number;
  /** where the holder's origin sits on the model: its foot, its top (hanging things) or its middle */
  origin?: 'base' | 'top' | 'centre';
  /** turn about the up axis before fitting, radians */
  yaw?: number;
  /** keep only nodes whose name contains one of these */
  only?: string[];
  /** drop nodes whose name contains one of these */
  without?: string[];
  /** materials whose name matches are drawn unlit, so they glow like glass in a night scene */
  unlit?: RegExp;
}

const loading = new Map<string, Promise<THREE.Group>>();
function source(name: string): Promise<THREE.Group> {
  let hit = loading.get(name);
  if (!hit) {
    hit = loadGltf(`props/${name}.glb`).then(({ scene }) => {
      const done = new Map<THREE.Material, THREE.Material>();
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.frustumCulled = true;
        const old = mesh.material as THREE.MeshStandardMaterial;
        if (!done.has(old)) {
          const cutout = old.alphaTest > 0 || old.transparent;
          const params = { map: old.map ?? null, side: THREE.DoubleSide, alphaTest: cutout ? 0.5 : 0, transparent: false };
          done.set(old, toon(old.map ? 0xffffff : old.color, { ...params, emissive: old.emissive, emissiveMap: old.emissiveMap ?? null }));
        }
        mesh.material = done.get(old)!;
      });
      return scene;
    });
    loading.set(name, hit);
  }
  return hit;
}

/** A stock prop, fitted and ready; it appears in the returned holder once loaded. */
export function prop(name: string, opts: PropOpts = {}): THREE.Group {
  const holder = new THREE.Group();
  void source(name).then((original) => {
    const model = original.clone(true);
    const drop: THREE.Object3D[] = [];
    model.traverse((o) => {
      if (!(o as THREE.Mesh).isMesh) return;
      if ((opts.only && !opts.only.some((k) => hasAncestorNamed(o, k))) || opts.without?.some((k) => hasAncestorNamed(o, k))) drop.push(o);
    });
    drop.forEach((o) => o.parent?.remove(o));
    if (opts.unlit) model.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh && opts.unlit!.test(mesh.name)) {
        const old = mesh.material as THREE.MeshToonMaterial;
        // lit by itself: the colour map as its own emissive glow, no light needed
        mesh.material = toon(0x000000, { emissive: 0xffffff, emissiveMap: old.map, side: THREE.DoubleSide, fog: false });
      }
    });
    if (opts.paint) { const coat = toon(opts.paint, { side: THREE.DoubleSide }); model.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = coat; }); }
    const turn = new THREE.Group();
    turn.add(model);
    turn.rotation.y = opts.yaw ?? 0;
    turn.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(turn);
    const size = box.getSize(new THREE.Vector3()), centre = box.getCenter(new THREE.Vector3());
    const scale = opts.height ? opts.height / size.y : opts.width ? opts.width / size.x : 1;
    const y = opts.origin === 'top' ? box.max.y : opts.origin === 'centre' ? centre.y : box.min.y;
    const fit = new THREE.Group();
    fit.add(turn);
    turn.position.set(-centre.x, -y, -centre.z);
    fit.scale.setScalar(scale);
    holder.add(fit);
  });
  return holder;
}

function hasAncestorNamed(o: THREE.Object3D, key: string): boolean {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p.name.includes(key)) return true;
  return false;
}
