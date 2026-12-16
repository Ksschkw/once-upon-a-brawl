// The Midnight Ball: a ballroom built in 3D from code. A polished marble floor that really reflects the fight,
// columns, a grand staircase under a clock that creeps toward twelve, chandeliers, tall windows onto a moonlit night,
// and couples dancing behind the fighters. As the band turns from waltz to disco to the midnight drop, a mirror ball
// comes down, the lights start to move and the dancers change step.
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { band } from './band';

const GOLD = 0xd9a441, IVORY = 0xf1e7d2, WINE = 0x4a1f3a, VELVET = 0x8e1530;

let ramp: THREE.DataTexture | null = null;
function toon(color: number, extra: THREE.MeshToonMaterialParameters = {}) {
  if (!ramp) {
    ramp = new THREE.DataTexture(new Uint8Array([120, 200, 255]), 3, 1, THREE.RedFormat);
    ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
    ramp.needsUpdate = true;
  }
  return new THREE.MeshToonMaterial({ color, gradientMap: ramp, ...extra });
}

function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** A soft round glow, for flames, lamps and light pools. */
const glowTex = canvas(128, 128, (g) => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.25, 'rgba(255,240,210,0.55)');
  r.addColorStop(1, 'rgba(255,220,170,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
});
const glow = (color: number, size: number, opacity = 1) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
  s.scale.setScalar(size);
  return s;
};

/** Marble tiles in a diamond pattern with gold seams and a compass star in the middle. */
function marble() {
  const size = 2048, tiles = 16;
  return canvas(size, size, (g) => {
    const cell = size / tiles;
    for (let y = 0; y < tiles; y++) for (let x = 0; x < tiles; x++) {
      const dark = (x + y) % 2 === 1;
      g.fillStyle = dark ? '#1a2142' : '#d8c9a8';
      g.fillRect(x * cell, y * cell, cell, cell);
      for (let v = 0; v < 5; v++) {                           // veins
        g.strokeStyle = dark ? 'rgba(120,140,200,0.18)' : 'rgba(150,120,90,0.16)';
        g.lineWidth = 1 + Math.random() * 3;
        g.beginPath();
        let px = x * cell + Math.random() * cell, py = y * cell;
        g.moveTo(px, py);
        for (let s = 0; s < 6; s++) { px += (Math.random() - 0.5) * cell * 0.4; py += cell / 6; g.lineTo(px, py); }
        g.stroke();
      }
    }
    g.strokeStyle = '#c99a3c';
    g.lineWidth = 6;
    for (let i = 0; i <= tiles; i++) {
      g.beginPath(); g.moveTo(i * cell, 0); g.lineTo(i * cell, size); g.stroke();
      g.beginPath(); g.moveTo(0, i * cell); g.lineTo(size, i * cell); g.stroke();
    }
    // the compass star
    g.save();
    g.translate(size / 2, size / 2);
    for (let ring = 0; ring < 2; ring++) {
      g.beginPath();
      g.arc(0, 0, size * (0.085 + ring * 0.014), 0, Math.PI * 2);
      g.lineWidth = 10;
      g.stroke();
    }
    for (let i = 0; i < 16; i++) {
      const long = i % 2 === 0, a = (i / 16) * Math.PI * 2, r = size * (long ? 0.08 : 0.05), w = size * 0.011;
      g.fillStyle = i % 4 === 0 ? '#d9a441' : long ? '#8e1530' : '#f6eedd';
      g.beginPath();
      g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      g.lineTo(Math.cos(a + 1.57) * w, Math.sin(a + 1.57) * w);
      g.lineTo(0, 0);
      g.lineTo(Math.cos(a - 1.57) * w, Math.sin(a - 1.57) * w);
      g.closePath();
      g.fill();
      g.lineWidth = 3;
      g.stroke();
    }
    g.restore();
  });
}

/** The polished floor: marble, with the room and the fight mirrored in it. */
function mirrorFloor(width: number, depth: number, centre: number) {
  // shift the tiles so the compass star lies where the fighters stand, at x 0 and z 0
  const frac = (v: number) => v - Math.floor(v);
  const star = [0.5 - frac((0.5 * width) / 1.2 / 16), 0.5 - frac(((0.5 + centre / depth) * depth) / 1.2 / 16)];
  const shader = {
    name: 'BallFloor',
    uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, tMarble: { value: null }, shine: { value: 0.32 }, tint: { value: new THREE.Color(1, 1, 1) } },
    vertexShader: /* glsl */`
      uniform mat4 textureMatrix;
      varying vec4 vMirror;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vMirror = textureMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tDiffuse;
      uniform sampler2D tMarble;
      uniform float shine;
      uniform vec3 tint;
      varying vec4 vMirror;
      varying vec2 vUv;
      void main() {
        vec3 stone = texture2D(tMarble, vUv * vec2(${(width / 1.2 / 16).toFixed(4)}, ${(depth / 1.2 / 16).toFixed(4)}) + vec2(${star[0].toFixed(4)}, ${star[1].toFixed(4)})).rgb * tint;
        // a slight ripple, so the reflection reads as polish rather than glass
        vec4 at = vMirror;
        at.xy += vec2(sin(vUv.y * 900.0), cos(vUv.x * 700.0)) * 0.0025 * at.w;
        vec3 seen = texture2DProj(tDiffuse, at).rgb;
        float fresnel = 0.55 + 0.45 * smoothstep(0.0, 1.0, vUv.y);
        gl_FragColor = vec4(stone * (1.0 - shine * 0.5) + seen * shine * fresnel, 1.0);
        #include <colorspace_fragment>
      }`,
  };
  const scale = Math.min(devicePixelRatio, 1.5) * 0.5;
  const floor = new Reflector(new THREE.PlaneGeometry(width, depth), {
    shader, multisample: 0, clipBias: 0.002,
    textureWidth: Math.round(innerWidth * scale), textureHeight: Math.round(innerHeight * scale),
  });
  const m = floor.material as THREE.ShaderMaterial;
  m.uniforms.tMarble.value = marble();
  (m.uniforms.tMarble.value as THREE.Texture).wrapS = (m.uniforms.tMarble.value as THREE.Texture).wrapT = THREE.RepeatWrapping;
  floor.rotation.x = -Math.PI / 2;
  return floor;
}

/** A marble column with a gilded base and capital. */
function columnGeometry(height: number) {
  const k = height / 7.1;
  const profile: [number, number][] = [[0, 0], [0.56, 0], [0.56, 0.22], [0.47, 0.3], [0.47, 0.4], [0.37, 0.5], [0.34, 0.6], [0.3, 6.3], [0.36, 6.45], [0.48, 6.75], [0.55, 6.9], [0.55, 7.1], [0, 7.1]];
  const geo = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y * k)), 20);
  const colours: number[] = [], gold = new THREE.Color(GOLD), stone = new THREE.Color(IVORY);
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / k;
    const c = y < 0.45 || y > 6.35 ? gold : stone;
    colours.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  return geo;
}

/** The night outside the windows: stars, the moon, and the towers of the palace across the gardens. */
function night() {
  return canvas(2048, 1024, (g) => {
    const sky = g.createLinearGradient(0, 0, 0, 1024);
    sky.addColorStop(0, '#070b24');
    sky.addColorStop(0.6, '#1b2257');
    sky.addColorStop(1, '#43307a');
    g.fillStyle = sky;
    g.fillRect(0, 0, 2048, 1024);
    for (let i = 0; i < 500; i++) {
      g.fillStyle = `rgba(255,255,240,${0.3 + Math.random() * 0.7})`;
      const r = Math.random() ** 3 * 2.4 + 0.5;
      g.beginPath();
      g.arc(Math.random() * 2048, Math.random() * 700, r, 0, Math.PI * 2);
      g.fill();
    }
    const halo = g.createRadialGradient(1340, 300, 40, 1340, 300, 320);
    halo.addColorStop(0, 'rgba(255,250,225,0.55)');
    halo.addColorStop(1, 'rgba(255,250,225,0)');
    g.fillStyle = halo;
    g.fillRect(0, 0, 2048, 1024);
    g.fillStyle = '#fff8e0';
    g.beginPath();
    g.arc(1340, 300, 92, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(200,190,170,0.5)';
    for (const [x, y, r] of [[1310, 280, 18], [1370, 330, 12], [1350, 262, 8]]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#0d0a22';                                      // the far palace
    g.beginPath();
    g.moveTo(0, 1024);
    let x = 0;
    while (x < 2048) {
      const w = 60 + Math.random() * 120, h = 700 + Math.random() * 180;
      g.lineTo(x, h);
      if (Math.random() < 0.4) { g.lineTo(x + w * 0.3, h); g.lineTo(x + w * 0.5, h - 140 - Math.random() * 120); g.lineTo(x + w * 0.7, h); }
      g.lineTo(x + w, h);
      x += w;
    }
    g.lineTo(2048, 1024);
    g.fill();
    g.fillStyle = 'rgba(255,205,120,0.85)';
    for (let i = 0; i < 70; i++) g.fillRect(Math.random() * 2048, 860 + Math.random() * 150, 5, 9);
  });
}

/** The back wall, with arched windows cut through it and a round hole for the clock. */
function wallGeometry(width: number, height: number, windows: number[]) {
  const s = new THREE.Shape();
  s.moveTo(-width / 2, 0);
  s.lineTo(width / 2, 0);
  s.lineTo(width / 2, height);
  s.lineTo(-width / 2, height);
  s.closePath();
  for (const x of windows) {
    const hole = new THREE.Path(), w = 1.15, bottom = 1.35, top = 3.9;
    hole.moveTo(x - w, bottom);
    hole.lineTo(x + w, bottom);
    hole.lineTo(x + w, top);
    hole.absarc(x, top, w, 0, Math.PI, false);
    hole.lineTo(x - w, bottom);
    s.holes.push(hole);
  }
  return new THREE.ShapeGeometry(s, 24);
}

/** A tied-back velvet drape, as folds in a plane. */
function drape(height: number, width: number, flip: number) {
  const geo = new THREE.PlaneGeometry(width, height, 24, 20);
  const p = geo.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), t = 1 - (y + height / 2) / height;               // 0 at the top
    const pinch = 1 - 0.65 * Math.exp(-((t - 0.62) ** 2) / 0.01);                         // gathered at the tie
    p.setX(i, (x + width / 2) * pinch * flip);
    p.setZ(i, Math.sin((x / width) * Math.PI * 7) * 0.07 * pinch);
  }
  geo.computeVertexNormals();
  return geo;
}

/** An arm hanging from the shoulder pivot, swung out (`out`) and forward (`fore`). */
function arm(side: number, out: number, fore: number, length = 0.52) {
  return new THREE.CylinderGeometry(0.036, 0.028, length, 7).translate(0, -length / 2, 0)
    .rotateX(-fore).rotateZ(side * out).translate(side * 0.16, 1.27, 0.02);
}

/** The two kinds of dancer, as single meshes: a gown, and tails. Heads and hair are shared meshes of their own. */
function dancerGeometry() {
  const gown = mergeGeometries([
    new THREE.ConeGeometry(0.42, 0.98, 18, 1, true).translate(0, 0.49, 0),
    new THREE.CylinderGeometry(0.1, 0.13, 0.42, 10).translate(0, 1.1, 0),
    new THREE.SphereGeometry(0.17, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.5, 0.45, 1.3).translate(0, 0.92, 0),
    new THREE.SphereGeometry(0.075, 8, 6).translate(-0.15, 1.27, 0),
    new THREE.SphereGeometry(0.075, 8, 6).translate(0.15, 1.27, 0),
    arm(-1, 0.5, 0.55), arm(1, 0.3, 0.8, 0.46),
  ].map((g) => g.toNonIndexed()));
  const tails = mergeGeometries([
    new THREE.CylinderGeometry(0.075, 0.06, 0.85, 8).translate(-0.09, 0.43, 0),
    new THREE.CylinderGeometry(0.075, 0.06, 0.85, 8).translate(0.09, 0.43, 0),
    new THREE.CylinderGeometry(0.19, 0.15, 0.58, 10).translate(0, 1.1, 0),
    new THREE.ConeGeometry(0.2, 0.5, 8, 1, true).rotateX(Math.PI).translate(0, 0.78, -0.05),
    arm(-1, 0.45, 0.6), arm(1, 0.25, 0.9, 0.5),
  ].map((g) => g.toNonIndexed()));
  const head = mergeGeometries([
    new THREE.SphereGeometry(0.105, 14, 10).scale(0.92, 1.05, 1).translate(0, 1.5, 0),
    new THREE.CylinderGeometry(0.042, 0.05, 0.12, 8).translate(0, 1.37, 0),
  ].map((g) => g.toNonIndexed()));
  const updo = mergeGeometries([
    new THREE.SphereGeometry(0.118, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.6).translate(0, 1.515, -0.01),
    new THREE.SphereGeometry(0.075, 10, 8).translate(0, 1.6, -0.09),
  ].map((g) => g.toNonIndexed()));
  const short = new THREE.SphereGeometry(0.114, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.45).translate(0, 1.515, -0.01).toNonIndexed();
  return { gown, tails, head, updo, short };
}

/** One chandelier: two gilded rings of candles, strands of crystal, a soft glow. */
function chandelier() {
  const g = new THREE.Group(), gold = toon(GOLD);
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 4, 6).translate(0, 2.4, 0), gold));
  g.add(new THREE.Mesh(new THREE.LatheGeometry([[0, -0.6], [0.08, -0.55], [0.05, -0.3], [0.14, -0.1], [0.06, 0.2], [0.05, 0.45], [0, 0.5]].map(([x, y]) => new THREE.Vector2(x, y)), 12), gold));
  const flames: THREE.Sprite[] = [];
  for (const [r, y, n] of [[0.8, 0, 10], [0.48, 0.32, 6]] as const) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.03, 6, 40), gold);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    g.add(ring);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r;
      const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.16, 6), toon(IVORY));
      candle.position.set(x, y + 0.1, z);
      g.add(candle);
      const f = glow(0xffc46b, 0.22);
      f.position.set(x, y + 0.22, z);
      flames.push(f);
      g.add(f);
    }
  }
  const crystal = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.045, 0).scale(1, 1.8, 1), new THREE.MeshBasicMaterial({ color: 0xdff4ff, transparent: true, opacity: 0.9 }), 64);
  const m = new THREE.Matrix4();
  let k = 0;
  for (let s = 0; s < 16; s++) {
    const a = (s / 16) * Math.PI * 2, r = s % 2 ? 0.8 : 0.62;
    for (let d = 0; d < 4; d++) m.setPosition(Math.cos(a) * r * (1 - d * 0.12), -0.1 - d * 0.11 - (s % 2) * 0.1, Math.sin(a) * r * (1 - d * 0.12)), crystal.setMatrixAt(k++, m);
  }
  g.add(crystal);
  const halo = glow(0xffd9a0, 3.4, 0.35);
  g.add(halo);
  return { group: g, flames, halo };
}

/** Coloured dots of light, as a mirror ball throws them. */
const dotsTex = canvas(1024, 1024, (g) => {
  const colours = ['#ff4fd8', '#4ff2ff', '#fff36b', '#8f7bff', '#ffffff'];
  for (let i = 0; i < 260; i++) {
    const x = Math.random() * 1024, y = Math.random() * 1024, r = 4 + Math.random() * 10;
    const d = g.createRadialGradient(x, y, 0, x, y, r);
    d.addColorStop(0, colours[i % colours.length]);
    d.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = d;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
});

/** A fading cone of light, for the mirror ball's beams and the lasers. */
function beam(length: number, radius: number, color: number) {
  const geo = new THREE.ConeGeometry(radius, length, 16, 1, true).translate(0, -length / 2, 0);
  const fade = new Float32Array(geo.getAttribute('position').count).map((_, i) => (geo.getAttribute('position').getY(i) > -0.01 ? 1 : 0));
  geo.setAttribute('fade', new THREE.BufferAttribute(fade, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(color) }, strength: { value: 0 } },
    vertexShader: 'attribute float fade; varying float vFade; void main() { vFade = fade; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 color; uniform float strength; varying float vFade; void main() { gl_FragColor = vec4(color * strength * vFade * vFade, 1.0); }',
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  return new THREE.Mesh(geo, mat);
}

interface Couple { x: number; z: number; spin: number; speed: number; drift: number; lady: number; gent: number }

/** The whole ballroom. `tick` runs every drawn frame; `drive` tells it how late it is. */
export class Ballroom {
  readonly group = new THREE.Group();
  readonly sky = new THREE.Color(0x0b0a1e);
  private hemi = new THREE.HemisphereLight(0xffe3b8, 0x3a2a4a, 1.55);
  private sun = new THREE.DirectionalLight(0xfff1dc, 1.4);
  private rim = new THREE.DirectionalLight(0xbfd4ff, 1.2);
  private hour = new THREE.Group();
  private minute = new THREE.Group();
  private lustres: ReturnType<typeof chandelier>[] = [];
  private ball = new THREE.Group();
  private ballMesh: THREE.Mesh;
  private ballNormals: THREE.Vector3[] = [];
  private beams: THREE.Mesh[] = [];
  private lasers: THREE.Mesh[] = [];
  private floorDots: THREE.Mesh;
  private wallDots: THREE.Mesh;
  private floor: Reflector;
  private couples: Couple[] = [];
  private dancers: Record<'gown' | 'tails' | 'head' | 'updo' | 'short', THREE.InstancedMesh>;
  private lateness = 0;                       // 0 is a quarter to midnight, 1 is midnight
  private shown = 0;                          // the clock's hands, easing after lateness
  private mood = 0;                           // 0..2, eased, for the lights
  private time = 0;

  constructor() {
    const g = this.group;
    this.sun.position.set(2, 4, 5);
    this.rim.position.set(-4, 2, -3);
    g.add(this.hemi, this.sun, this.rim);

    this.floor = mirrorFloor(44, 26, -6);
    this.floor.position.z = -6;
    g.add(this.floor);

    // outside: the night, far behind the windows
    const outside = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), new THREE.MeshBasicMaterial({ map: night() }));
    outside.position.set(0, 6, -19);
    g.add(outside);

    // the back wall, its panelling and the windows' gilt frames
    const windows = [-14.7, -10.5, -6.3, 6.3, 10.5, 14.7];
    const wall = new THREE.Mesh(wallGeometry(44, 12, windows), toon(WINE));
    wall.position.z = -11;
    g.add(wall);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(44, 1.25, 0.2), toon(0x2a0f22));
    panel.position.set(0, 0.62, -10.9);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(44, 0.08, 0.26), toon(GOLD));
    rail.position.set(0, 1.27, -10.88);
    g.add(panel, rail);
    for (const x of windows) {
      const frame = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.07, 6, 30, Math.PI), toon(GOLD));
      frame.position.set(x, 3.9, -10.95);
      const sideA = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.55, 0.14), toon(GOLD)), sideB = sideA.clone();
      sideA.position.set(x - 1.15, 2.62, -10.95);
      sideB.position.set(x + 1.15, 2.62, -10.95);
      const sill = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 0.4), toon(IVORY));
      sill.position.set(x, 1.33, -10.85);
      const bars = new THREE.Mesh(new THREE.BoxGeometry(0.05, 3.6, 0.05), toon(GOLD));
      bars.position.set(x, 3.1, -11);
      const cross = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.05, 0.05), toon(GOLD));
      cross.position.set(x, 3.2, -11);
      g.add(frame, sideA, sideB, sill, bars, cross);
      for (const flip of [-1, 1]) {
        const d = new THREE.Mesh(drape(5.6, 1.3, -flip), toon(VELVET, { side: THREE.DoubleSide }));
        d.position.set(x + flip * 1.55, 2.95, -10.6);
        g.add(d);
      }
    }

    // columns
    const pillar = new THREE.InstancedMesh(columnGeometry(7.1), toon(0xffffff, { vertexColors: true }), 10);
    [-16.8, -12.6, -8.4, -4.2, 4.2, 8.4, 12.6, 16.8].forEach((x, i) => pillar.setMatrixAt(i, new THREE.Matrix4().setPosition(x, 0, -9.6)));
    pillar.count = 8;
    g.add(pillar);

    // the grand staircase, a red runner up the middle, and the landing under the clock
    for (let i = 0; i < 8; i++) {
      const h = (i + 1) * 0.25, z = -7.6 - i * 0.42;
      const step = new THREE.Mesh(new THREE.BoxGeometry(5.8 - i * 0.16, h, 0.44), toon(IVORY));
      step.position.set(0, h / 2, z);
      const runner = new THREE.Mesh(new THREE.BoxGeometry(2.2, h + 0.02, 0.45), toon(VELVET));
      runner.position.set(0, h / 2, z + 0.005);
      g.add(step, runner);
    }
    const landing = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.0, 0.5), toon(IVORY));
    landing.position.set(0, 1, -10.75);
    g.add(landing);
    const baluster = new THREE.LatheGeometry([[0, 0], [0.07, 0], [0.07, 0.06], [0.035, 0.15], [0.075, 0.35], [0.03, 0.6], [0.05, 0.7], [0, 0.72]].map(([x, y]) => new THREE.Vector2(x, y)), 8);
    const balusters = new THREE.InstancedMesh(baluster, toon(IVORY), 32);
    let b = 0;
    for (const side of [-1, 1]) {
      for (let i = 0; i < 16; i++) {
        const t = i / 15, z = -7.4 - t * 3.1, y = Math.min(2, Math.max(0, (-7.6 - z) / 0.42 + 1) * 0.25);
        balusters.setMatrixAt(b++, new THREE.Matrix4().setPosition(side * (2.95 - t * 0.6), y, z));
      }
      const rise = new THREE.Vector3(side * -0.6, 1.75, -3.1), len = rise.length();
      const handrail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, len), toon(GOLD));
      handrail.position.set(side * 2.65, 1.62, -8.95);
      handrail.lookAt(handrail.position.clone().add(rise));
      g.add(handrail);
    }
    g.add(balusters);

    // the clock above the landing
    const clock = new THREE.Group();
    clock.position.set(0, 3.0, -10.9);
    clock.scale.setScalar(0.85);
    clock.add(new THREE.Mesh(new THREE.CircleGeometry(0.85, 48), toon(IVORY)));
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.09, 8, 48), toon(GOLD));
    clock.add(bezel);
    const ticks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.16, 0.02), toon(0x1d0f14), 12);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ticks.setMatrixAt(i, new THREE.Matrix4().makeRotationZ(-a).setPosition(Math.sin(a) * 0.68, Math.cos(a) * 0.68, 0.02));
    }
    clock.add(ticks);
    const hand = (len: number, width: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(width, len, 0.02).translate(0, len / 2 - 0.08, 0.05), toon(0x1d0f14));
      return m;
    };
    this.hour.add(hand(0.45, 0.07));
    this.minute.add(hand(0.66, 0.045));
    clock.add(this.hour, this.minute, new THREE.Mesh(new THREE.CircleGeometry(0.06, 16).translate(0, 0, 0.08), toon(GOLD)));
    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.5, 4), toon(GOLD));
    crest.position.set(0, 1.15, 0);
    clock.add(crest);
    g.add(clock);

    // chandeliers
    for (const x of [-6.3, 0, 6.3]) {
      const c = chandelier();
      c.group.position.set(x, 4.35, -6.4);
      this.lustres.push(c);
      g.add(c.group);
    }

    // the mirror ball, waiting in the rafters
    const ballGeo = new THREE.IcosahedronGeometry(0.42, 3).toNonIndexed();
    const pos = ballGeo.getAttribute('position'), colours = new Float32Array(pos.count * 3);
    for (let f = 0; f < pos.count; f += 3) {
      const n = new THREE.Vector3().fromBufferAttribute(pos, f).add(new THREE.Vector3().fromBufferAttribute(pos, f + 1)).add(new THREE.Vector3().fromBufferAttribute(pos, f + 2)).normalize();
      this.ballNormals.push(n);
    }
    ballGeo.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    this.ballMesh = new THREE.Mesh(ballGeo, new THREE.MeshBasicMaterial({ vertexColors: true }));
    this.ball.add(this.ballMesh, new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 4, 6).translate(0, 2.4, 0), toon(0x888888)));
    this.ball.position.set(0, 9, -6.8);
    for (let i = 0; i < 6; i++) {
      const ray = beam(9, 1.1, [0xff4fd8, 0x4ff2ff, 0xfff36b][i % 3]);
      this.beams.push(ray);
      this.ball.add(ray);
    }
    g.add(this.ball);
    for (let i = 0; i < 4; i++) {
      const ray = beam(16, 0.05, i % 2 ? 0x6bff8a : 0xc54bff);
      ray.position.set((i - 1.5) * 6, 7, -10);
      this.lasers.push(ray);
      g.add(ray);
    }
    this.floorDots = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), new THREE.MeshBasicMaterial({ map: dotsTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.floorDots.rotation.x = -Math.PI / 2;
    this.floorDots.position.set(0, 0.012, -4);
    this.wallDots = new THREE.Mesh(new THREE.PlaneGeometry(26, 10), new THREE.MeshBasicMaterial({ map: dotsTex.clone(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.wallDots.position.set(0, 4, -10.7);
    (this.wallDots.material as THREE.MeshBasicMaterial).map!.wrapS = (this.wallDots.material as THREE.MeshBasicMaterial).map!.wrapT = THREE.RepeatWrapping;
    g.add(this.floorDots, this.wallDots);

    // the dancers
    const shapes = dancerGeometry();
    const n = 9;
    this.dancers = {
      gown: new THREE.InstancedMesh(shapes.gown, toon(0xffffff), n),
      tails: new THREE.InstancedMesh(shapes.tails, toon(0xffffff), n),
      head: new THREE.InstancedMesh(shapes.head, toon(0xffffff), n * 2),
      updo: new THREE.InstancedMesh(shapes.updo, toon(0xffffff), n),
      short: new THREE.InstancedMesh(shapes.short, toon(0xffffff), n),
    };
    const hair = [0x2a1810, 0xe0b25a, 0x111014, 0x7a2e1a, 0xd8d0c8];
    const gowns = [0x5fa8ff, 0xff7aa8, 0xffd36b, 0x9b7bff, 0x7fe0c0, 0xff9a5a, 0xf4f0ff, 0xc54b6c, 0x6bd0ff];
    const skins = [0xf1c7a5, 0xd59a72, 0x9a6648, 0xf6d6bf, 0x7a4a33];
    const spots: [number, number][] = [[-8.2, -6.1], [-5.6, -7.4], [-3.1, -6.0], [3.1, -6.0], [5.6, -7.4], [8.2, -6.1], [-10.6, -7.6], [10.6, -7.6], [-1.6, -5.2]];
    spots.forEach(([x, z], i) => {
      this.couples.push({ x, z, spin: i * 1.7, speed: 1.6 + (i % 3) * 0.25, drift: i * 0.9, lady: i, gent: i });
      this.dancers.gown.setColorAt(i, new THREE.Color(gowns[i]).multiplyScalar(0.72));
      this.dancers.updo.setColorAt(i, new THREE.Color(hair[i % hair.length]));
      this.dancers.short.setColorAt(i, new THREE.Color(hair[(i + 3) % hair.length]));
      this.dancers.tails.setColorAt(i, new THREE.Color(i % 2 ? 0x1b1830 : 0x2a1020));
      this.dancers.head.setColorAt(i * 2, new THREE.Color(skins[i % skins.length]));
      this.dancers.head.setColorAt(i * 2 + 1, new THREE.Color(skins[(i + 2) % skins.length]));
    });
    g.add(...Object.values(this.dancers));
    for (const d of Object.values(this.dancers)) d.frustumCulled = false;
  }

  /** How late it is (0 a quarter to twelve, 1 midnight), from the state of the fight. */
  drive(lateness: number) { this.lateness = Math.max(this.lateness, Math.min(1, lateness)); }
  reset() { this.lateness = this.shown = 0; this.mood = 0; }

  tick(dt: number) {
    this.time += dt;
    const t = this.time, pulse = band.pulse();
    this.mood += (pulse.mood - this.mood) * Math.min(1, dt * 1.5);
    const disco = Math.min(1, this.mood), late = Math.max(0, this.mood - 1);
    const kick = Math.max(0, 1 - pulse.beat * 3.5);                    // a flash on each beat, gone in a third of it

    // the clock
    this.shown += (this.lateness - this.shown) * Math.min(1, dt * 2);
    const minutes = 45 + this.shown * 15;
    this.minute.rotation.z = -(minutes / 60) * Math.PI * 2;
    this.hour.rotation.z = -((11 + minutes / 60) / 12) * Math.PI * 2;

    // chandeliers sway, and their candles flicker; the middle one rises away when the mirror ball comes down
    this.lustres.forEach((c, i) => {
      c.group.rotation.z = Math.sin(t * 0.7 + i) * 0.015;
      c.group.rotation.y = t * 0.05;
      c.flames.forEach((f, k) => f.scale.setScalar(0.2 + Math.sin(t * 13 + k * 2.1 + i) * 0.02 + Math.sin(t * 7.3 + k) * 0.02));
      (c.halo.material as THREE.SpriteMaterial).opacity = 0.35 * (1 - disco * 0.55);
      if (i === 1) c.group.position.y = 4.35 + disco * 4;
    });

    // the mirror ball
    this.ball.position.y = 9 - disco * 5.45;
    this.ball.visible = disco > 0.02;
    this.ballMesh.rotation.y = t * 0.6;
    const colours = this.ballMesh.geometry.getAttribute('color') as THREE.BufferAttribute;
    const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), t * 0.6), n = new THREE.Vector3();
    const lamps = [new THREE.Vector3(0.6, -0.3, 0.7).normalize(), new THREE.Vector3(-0.7, 0.2, 0.6).normalize(), new THREE.Vector3(0, -0.8, 0.5).normalize()];
    const tints = [[1, 0.3, 0.85], [0.3, 0.95, 1], [1, 0.95, 0.4]];
    this.ballNormals.forEach((normal, f) => {
      n.copy(normal).applyQuaternion(turn);
      let r = 0.28, gg = 0.28, bb = 0.32;
      lamps.forEach((l, k) => { const s = Math.max(0, n.dot(l)) ** 24 * 2.2; r += s * tints[k][0]; gg += s * tints[k][1]; bb += s * tints[k][2]; });
      for (let v = 0; v < 3; v++) colours.setXYZ(f * 3 + v, r, gg, bb);
    });
    colours.needsUpdate = true;
    this.beams.forEach((ray, i) => {
      const a = t * 0.5 + (i / this.beams.length) * Math.PI * 2;
      ray.rotation.set(0.9 + Math.sin(t * 0.8 + i) * 0.25, 0, 0);
      ray.rotation.order = 'YXZ';
      ray.rotation.y = a;
      (ray.material as THREE.ShaderMaterial).uniforms.strength.value = disco * (0.09 + kick * 0.06) * (1 - late * 0.4);
    });
    this.lasers.forEach((ray, i) => {
      ray.rotation.z = Math.sin(t * (1.3 + i * 0.2) + i) * 0.9;
      ray.rotation.x = 0.35 + Math.sin(t * 0.9 + i * 2) * 0.2;
      (ray.material as THREE.ShaderMaterial).uniforms.strength.value = late * (0.5 + kick * 0.5);
    });
    this.floorDots.rotation.z = t * 0.25;
    (this.floorDots.material as THREE.MeshBasicMaterial).opacity = disco * 0.55;
    (this.wallDots.material as THREE.MeshBasicMaterial).map!.offset.set(t * 0.03, Math.sin(t * 0.2) * 0.05);
    (this.wallDots.material as THREE.MeshBasicMaterial).opacity = disco * 0.6;

    // the room's light: candle warm, then party colours on the beat, then the purple dark after midnight
    const hue = (t * 0.15) % 1;
    this.hemi.color.setRGB(1, 0.89, 0.72).lerp(new THREE.Color().setHSL(hue, 0.6, 0.72), disco * 0.45).lerp(new THREE.Color(0x9a7bff), late * 0.6);
    this.hemi.intensity = 1.55 - disco * 0.25 - late * 0.35 + kick * (disco * 0.12 + late * 0.25);
    this.rim.color.setRGB(0.75, 0.83, 1).lerp(new THREE.Color().setHSL((hue + 0.5) % 1, 0.9, 0.6), disco).lerp(new THREE.Color(0x6bff8a), late * 0.5 * (Math.floor(pulse.beats) % 2));
    this.rim.intensity = 1.2 + disco * 0.9 + kick * late * 0.8;
    const floorM = this.floor.material as THREE.ShaderMaterial;
    floorM.uniforms.shine.value = 0.32 + disco * 0.12;
    (floorM.uniforms.tint.value as THREE.Color).setRGB(1, 1, 1).lerp(new THREE.Color(0x8c7ab0), late * 0.6);
    this.sky.setRGB(0.04, 0.04, 0.12).lerp(new THREE.Color(0x12052a), late);

    // the dancers: they waltz, then bounce, then jump with the drop
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    const bounce = Math.abs(Math.sin(pulse.beats * Math.PI));
    this.couples.forEach((c, i) => {
      c.spin += dt * c.speed * (1 - disco * 0.85);
      const cx = c.x + Math.sin(t * 0.25 + c.drift) * 0.6 * (1 - disco), lift = disco * (late > 0.5 ? kick * 0.28 * ((i % 2) + 0.6) : bounce * 0.06);
      const apart = 0.24 + disco * 0.36;
      for (const [k, side] of [[0, 1], [1, -1]] as const) {
        const a = c.spin + (k ? Math.PI : 0);
        p.set(cx + Math.cos(a) * apart * side * (k ? -1 : 1), lift + (1 - disco) * Math.max(0, Math.sin(t * 4.4 + i)) * 0.04, c.z + Math.sin(a) * apart * 0.6);
        const facing = disco > 0.5 ? Math.sin(t * 2 + i + k) * 0.4 : -a + Math.PI / 2 + (k ? Math.PI : 0);
        q.setFromAxisAngle(up, facing);
        if (late > 0.5) q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), kick * 0.25));
        m.compose(p, q, s);
        (k ? this.dancers.tails : this.dancers.gown).setMatrixAt(i, m);
        (k ? this.dancers.short : this.dancers.updo).setMatrixAt(i, m);
        this.dancers.head.setMatrixAt(i * 2 + k, m);
      }
    });
    for (const d of Object.values(this.dancers)) d.instanceMatrix.needsUpdate = true;
  }
}
