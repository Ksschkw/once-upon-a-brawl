// The Wolfwood, built: gnarled trees on rising ground under a blood moon, leaves on the path to Grandma's,
// embers in the air and eyes between the trunks. The fighting ground in front stays flat and clear.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Motes, canvas, dice, glow, ground, groundDetail, noise2, outline, scatter, skyTexture, toon, type Scenery } from './kit';

const BARK = 0x2a1016, FAR_BARK = 0x3a1018, LEAVES = ['#8d2f24', '#a3502a', '#5a3b2a', '#6e1f20', '#c0652f', '#7a1c1c'];
const FOG = 0x5a1620;

/** A band of mist: soft along its top and bottom, thicker and thinner in patches along its length. */
function mistSheet(seed: number) {
  const n = noise2(seed);
  const t = canvas(512, 64, (g) => {
    const img = g.createImageData(512, 64);
    for (let y = 0; y < 64; y++) for (let x = 0; x < 512; x++) {
      const v = Math.sin((y / 63) * Math.PI) ** 1.4, w = x / 512, patch = 0.55 + 0.45 * (n(x / 70, y / 40 + seed) * (1 - w) + n((x - 512) / 70, y / 40 + seed) * w), i = (y * 512 + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = Math.round(255 * v * patch);
    }
    g.putImageData(img, 0, 0);
  });
  t.wrapS = THREE.RepeatWrapping;
  return t;
}
const mistTex = mistSheet(4);

/** A shaft of light: brightest down its middle, fading at the top and toward the ground. */
const shaftTex = canvas(32, 128, (g) => {
  const img = g.createImageData(32, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 32; x++) {
    const across = Math.max(0, 1 - Math.abs(x - 15.5) / 16), along = Math.sin((y / 127) * Math.PI) ** 0.8, i = (y * 32 + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
    img.data[i + 3] = Math.round(255 * across * across * along);
  }
  g.putImageData(img, 0, 0);
});

/** A tapering, faceted tube along a path: one limb of a tree. */
function limb(path: THREE.Vector3[], r0: number, r1: number, sides = 6, wobble = 0.12, seed = 1) {
  const r = dice(seed), curve = new THREE.CatmullRomCurve3(path), rings = Math.max(4, Math.round(curve.getLength() * 5));
  const frames = curve.computeFrenetFrames(rings, false), pos: number[] = [], index: number[] = [];
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, centre = curve.getPointAt(t), rad = THREE.MathUtils.lerp(r0, r1, t) * (1 + r(-wobble, wobble));
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * Math.PI * 2;
      const n = frames.normals[i].clone().multiplyScalar(Math.cos(a)).add(frames.binormals[i].clone().multiplyScalar(Math.sin(a)));
      pos.push(centre.x + n.x * rad, centre.y + n.y * rad, centre.z + n.z * rad);
    }
  }
  for (let i = 0; i < rings; i++) for (let s = 0; s < sides; s++) {
    const a = i * sides + s, b = i * sides + ((s + 1) % sides), c = a + sides, d = b + sides;
    index.push(a, c, b, b, c, d);
  }
  const tip = curve.getPointAt(1), end = pos.length / 3;
  pos.push(tip.x, tip.y, tip.z);
  for (let s = 0; s < sides; s++) index.push(rings * sides + s, end, rings * sides + ((s + 1) % sides));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(index);
  return geo.toNonIndexed();
}

/** A bare, crooked tree: a leaning trunk, flared roots, branches that hook like fingers. Height about `h`. */
function tree(seed: number, h: number) {
  const r = dice(seed * 131 + 7), parts: THREE.BufferGeometry[] = [];
  const lean = r(-0.5, 0.5), trunk: THREE.Vector3[] = [];
  for (let i = 0; i <= 5; i++) {
    const t = i / 5;
    trunk.push(new THREE.Vector3(lean * t * t * h * 0.3 + r(-0.12, 0.12) * t, t * h, r(-0.1, 0.1) * t));
  }
  const base = h * 0.075;
  parts.push(limb(trunk, base, base * 0.18, 7, 0.14, seed));
  for (let k = 0; k < 4; k++) {                                     // roots, clawing into the ground
    const a = (k / 4) * Math.PI * 2 + r(-0.4, 0.4), out = r(0.5, 0.9);
    parts.push(limb([new THREE.Vector3(0, base * 2.2, 0), new THREE.Vector3(Math.cos(a) * out * 0.5, base * 0.6, Math.sin(a) * out * 0.5), new THREE.Vector3(Math.cos(a) * out, -0.05, Math.sin(a) * out)], base * 0.6, base * 0.12, 5, 0.1, seed + k));
  }
  const curve = new THREE.CatmullRomCurve3(trunk), branches = 3 + Math.floor(r(0, 3));
  for (let k = 0; k < branches; k++) {
    const t = r(0.42, 0.9), from = curve.getPointAt(t), side = k % 2 ? 1 : -1, len = r(0.25, 0.45) * h * (1.15 - t * 0.5);
    const up = r(0.25, 0.9), sway = r(-0.35, 0.35);
    const mid = from.clone().add(new THREE.Vector3(side * len * 0.55, len * up * 0.5, sway * len * 0.4));
    const end = from.clone().add(new THREE.Vector3(side * len, len * up * 0.75, sway * len));
    const hook = end.clone().add(new THREE.Vector3(side * len * 0.12, -len * r(0.05, 0.3), 0));       // the crooked finger
    const rad = base * (1 - t) * 0.9 + 0.02;
    parts.push(limb([from, mid, end, hook], rad, 0.012, 5, 0.15, seed * 3 + k));
    for (let j = 0; j < 2; j++) {                                     // twigs off each branch
      const p = new THREE.CatmullRomCurve3([from, mid, end]).getPointAt(r(0.45, 0.85));
      const tl = len * r(0.25, 0.45);
      parts.push(limb([p, p.clone().add(new THREE.Vector3(side * tl * r(0.2, 0.7), tl * r(0.4, 0.9), r(-0.3, 0.3) * tl)), p.clone().add(new THREE.Vector3(side * tl * r(0.6, 1), tl * r(0.6, 1.1), r(-0.4, 0.4) * tl))], rad * 0.4 + 0.008, 0.006, 4, 0.1, seed * 7 + k * 3 + j));
    }
  }
  const merged = mergeGeometries(parts)!;
  merged.computeVertexNormals();
  return merged;
}

/** The fallen-leaf shape: a little pointed oval. */
function leafGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.07);
  s.quadraticCurveTo(0.05, -0.01, 0, 0.07);
  s.quadraticCurveTo(-0.05, -0.01, 0, -0.07);
  return new THREE.ShapeGeometry(s, 3).rotateX(-Math.PI / 2);
}

/** Grandma's cottage: whitewash and timber, a dark thatch, two lamps lit, smoke from the chimney. */
function cottage() {
  const g = new THREE.Group();
  const walls = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.9, 2.4), toon(0xd9c7a3));
  walls.position.y = 0.95;
  const roofShape = new THREE.Shape([new THREE.Vector2(-1.95, 0), new THREE.Vector2(1.95, 0), new THREE.Vector2(0, 1.7)]);
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(roofShape, { depth: 2.9, bevelEnabled: false }).translate(0, 0, -1.45), toon(0x3b1d1a));
  roof.position.y = 1.85;
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.3, 0.4), toon(0x6b4a3a));
  chimney.position.set(0.9, 3.1, -0.3);
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.1, 0.05), toon(0x4a2a1c));
  door.position.set(-0.6, 0.55, 1.21);
  g.add(walls, roof, chimney, door);
  for (const m of [walls, roof, chimney]) g.add(outline(m, 0.04));
  for (const x of [0.4, 1.15]) {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshBasicMaterial({ color: 0xffc463, fog: false }));
    pane.position.set(x, 1.1, 1.215);
    const cross = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.5), new THREE.MeshBasicMaterial({ color: 0x2a1610, fog: false }));
    cross.position.set(x, 1.1, 1.22);
    const lamp = glow(0xffa64d, 2.4, 0.8);
    lamp.position.set(x, 1.1, 1.4);
    g.add(pane, cross, lamp);
  }
  return g;
}

const smokeTex = canvas(64, 64, (g) => {
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(120,80,90,0.7)');
  r.addColorStop(1, 'rgba(120,80,90,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
});

const cloudTex = canvas(256, 64, (g) => {
  const r = dice(5);
  g.fillStyle = '#26060d';
  for (let i = 0; i < 14; i++) {
    g.beginPath();
    g.ellipse(r(30, 226), r(26, 40), r(20, 46), r(8, 16), 0, 0, Math.PI * 2);
    g.fill();
  }
});

/** The Wolfwood as a built set. */
export class Wolfwood implements Scenery {
  readonly group = new THREE.Group();
  readonly sky = new THREE.Color(0x1a040b);
  readonly fog = new THREE.Fog(FOG, 11, 44);
  private embers = new Motes(110, [-13, 13, 0.1, 4.5, -15, -2], 0xff7a3a, 0.09, 11);
  private eyes: { pair: THREE.Group; at: number; every: number }[] = [];
  private falling: { mesh: THREE.InstancedMesh; seeds: number[] };
  private smoke: THREE.Sprite[] = [];
  private clouds: THREE.Sprite[] = [];
  private mists: THREE.Mesh[] = [];
  private shafts: THREE.Mesh[] = [];
  private time = 0;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private v = new THREE.Vector3();
  private s = new THREE.Vector3();

  constructor() {
    const g = this.group;
    g.add(new THREE.HemisphereLight(0xffe1d6, 0x6a5a70, 1.9));            // the painted stage's light, so the fighters look the same
    const sun = new THREE.DirectionalLight(0xffe1d6, 1.5);
    sun.position.set(2, 4, 5);
    const rim = new THREE.DirectionalLight(0xff8a6a, 1.4);
    rim.position.set(-4, 2, -3);
    g.add(sun, rim);

    // the sky: a deep red gradient and the moon low on the left, behind the wood
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(150, 60), new THREE.MeshBasicMaterial({ map: skyTexture(['#12030a', '#2a0712', '#4a0d18', '#8a2028', '#c0452f']), fog: false, depthWrite: false }));
    sky.position.set(0, 15, -48);
    sky.renderOrder = -30;
    const moon = new THREE.Mesh(new THREE.CircleGeometry(3.1, 48), new THREE.MeshBasicMaterial({ color: 0xff8c5e, fog: false }));
    moon.position.set(-10, 9.5, -46);
    const moonGlow = glow(0xff5a3a, 22, 0.55);
    moonGlow.position.set(-10, 9.5, -45.5);
    g.add(sky, moon, moonGlow);
    for (let i = 0; i < 4; i++) {
      const c = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, transparent: true, opacity: 0.85, fog: false, depthWrite: false }));
      c.scale.set(14 + i * 2, 3 + i * 0.4, 1);
      c.position.set(-30 + i * 17, 8 + (i % 2) * 2.6, -44);
      this.clouds.push(c);
      g.add(c);
    }

    // the ground: flat where they fight, low mounds and roots behind, the wood floor climbing away into the haze,
    // a path winding off to Grandma's. Broad colour comes from the vertices, the grain from a painted sheet.
    const hills = noise2(4), path = (z: number) => Math.sin(z * 0.16) * 2.4 + Math.max(0, -z - 8) * 0.28;
    const height = (x: number, z: number) => {
      const back = THREE.MathUtils.smoothstep(-z, 9, 30);                     // gentle near, rising far back
      const rut = Math.max(0, 1 - Math.abs(x - path(z)) / 1.4) * 0.35;
      return hills(x * 0.22, z * 0.22) * (0.7 + back * 2.2) + hills(x * 0.7 + 9, z * 0.7) * 0.25 + back * 2.4 - rut;
    };
    const soil = new THREE.Color(0x4a2c24), dark = new THREE.Color(0x2a1512), leafy = new THREE.Color(0x7a2e20), moss = new THREE.Color(0x4a2a22);
    const trail = new THREE.Color(0x8a6248), trodden = new THREE.Color(0x6a4636), c = new THREE.Color();
    const floor = ground(80, 56, -18, height, (x, z, h) => {
      const patch = hills(x * 0.9 + 3, z * 0.9 - 5);
      c.copy(soil).lerp(patch > 0.55 ? leafy : dark, Math.min(1, Math.abs(patch - 0.5) * 1.8));
      c.lerp(moss, THREE.MathUtils.smoothstep(h, 0.6, 2.2) * 0.5);           // the high ground is darker, mossier
      const off = Math.abs(x - path(z));
      if (off < 1.1 && z < -1) c.lerp(trail, 0.7 * (1 - off / 1.1));
      if (z > -2.4 && z < 2.2) c.lerp(trodden, 0.45 * (1 - Math.abs(z + 0.1) / 2.3));   // the fighting ground, worn bare
      return c.clone();
    }, -2.6, { map: groundDetail(21, { blotches: 320, scratches: 110, pebbles: 60 }), tile: 4.5 });
    g.add(floor);
    const groundAt = (x: number, z: number) => (z > -2.6 ? 0 : height(x, z) * THREE.MathUtils.smoothstep(-2.6 - z, 0, 6));

    // fallen leaves on the ground, thickest where nobody walks
    const r = dice(77), leaf = leafGeometry(), leafPaint = toon(0xffffff, { side: THREE.DoubleSide });
    g.add(scatter(leaf, leafPaint, 1700, (i, m) => {
      const x = r(-14, 14), z = i < 700 ? r(-3, 4.5) : r(-14, 4.5), y = groundAt(x, z) + 0.004 + i * 0.000004;
      this.e.set(r(-0.15, 0.15), r(0, 6.3), r(-0.15, 0.15));
      m.compose(this.v.set(x, y, z), this.q.setFromEuler(this.e), this.s.setScalar(r(0.9, 1.9)));
      return new THREE.Color(LEAVES[i % LEAVES.length]).multiplyScalar(r(0.75, 1.1));
    }));

    // the trees: three shapes, used many times over, nearest kept off to the sides
    const shapes = [tree(1, 5.5), tree(2, 6.5), tree(3, 4.6)];
    const spots: [number, number, number, number][] = [];                     // x, z, size, turn
    const near: [number, number, number][] = [[-6.2, -3.4, 1.7], [6.6, -3.8, 1.8], [-9.4, -4.2, 2], [9.8, -5.0, 1.9], [-4.2, -7.4, 1.25], [4.6, -8.3, 1.3], [-12.5, -3.2, 2.2], [13, -3.6, 2.1]];
    for (const [x, z, size] of near) spots.push([x, z, size, r(0, 6.3)]);
    for (let z = -9.5; z > -34; z -= r(1.4, 2.4)) {
      for (let x = -22 + r(0, 3); x < 22; x += r(2.6, 4.6)) {
        if (Math.abs(x - path(z)) < 1.6) continue;
        spots.push([x + r(-0.8, 0.8), z + r(-0.6, 0.6), r(0.8, 1.35), r(0, 6.3)]);
      }
    }
    shapes.forEach((shape, k) => {
      const mine = spots.filter((_, i) => i % 3 === k);
      const trunks = scatter(shape, toon(BARK), mine.length, (i, m) => {
        const [x, z, size, turn] = mine[i];
        m.compose(this.v.set(x, groundAt(x, z) - 0.1, z), this.q.setFromAxisAngle(this.v.clone().set(0, 1, 0), turn), this.s.setScalar(size));
        return new THREE.Color(z > -9 ? BARK : FAR_BARK);
      });
      g.add(trunks, outline(trunks, 0.035));
    });

    // a far ridge of pines, layered into the red haze
    const pine = mergeGeometries([new THREE.ConeGeometry(0.9, 3.2, 6).translate(0, 1.6, 0), new THREE.ConeGeometry(0.7, 2.6, 6).translate(0, 3.1, 0), new THREE.ConeGeometry(0.45, 1.8, 6).translate(0, 4.4, 0)])!;
    g.add(scatter(pine, toon(0x30080f), 70, (i, m) => {
      const x = -34 + i * 0.98 + r(-0.3, 0.3), z = -36 - r(0, 6), size = r(1, 1.9);
      m.compose(this.v.set(x, groundAt(x, z) - 0.3, z), this.q.identity(), this.s.set(size, size * r(0.9, 1.3), size));
    }));

    // Grandma's house, at the end of the path, smoke rising
    const home = cottage();
    const hz = -24, hx = path(hz) + 2.6;
    home.position.set(hx, groundAt(hx, hz) - 0.15, hz);
    home.rotation.y = -0.35;
    g.add(home);
    const chimney = new THREE.Vector3(0.9, 3.8, -0.3).applyMatrix4(home.matrixWorld.compose(home.position, home.quaternion, home.scale));
    for (let i = 0; i < 7; i++) {
      const puff = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false, opacity: 0.6 }));
      puff.position.copy(chimney);
      puff.userData.at = i / 7;
      puff.userData.base = chimney.clone();
      this.smoke.push(puff);
      g.add(puff);
    }

    // roots crawling out from the big trees across the edge of the clearing, and stones half sunk in the earth
    const roots: THREE.BufferGeometry[] = [];
    for (const [x, z, dir] of [[-6.2, -3.4, 1], [6.6, -3.8, -1], [-9.4, -4.2, 1], [9.8, -5.0, -1]] as const) {
      for (let k = 0; k < 3; k++) {
        const len = r(1.6, 3), spread = r(-0.9, 0.6), pts: THREE.Vector3[] = [];
        for (let i = 0; i <= 4; i++) {
          const t = i / 4, px = x + dir * len * t, pz = z + spread * len * t + Math.sin(t * 5 + k) * 0.25;
          pts.push(new THREE.Vector3(px, groundAt(px, pz) + 0.09 * (1 - t) + Math.sin(t * Math.PI * 2 + k) * 0.05, pz));
        }
        roots.push(limb(pts, 0.17, 0.025, 6, 0.12, 300 + k * 17 + x * 3));
      }
    }
    const rootMesh = new THREE.Mesh(mergeGeometries(roots)!, toon(BARK));
    rootMesh.geometry.computeVertexNormals();
    g.add(rootMesh, outline(rootMesh, 0.025));
    const stone = new THREE.IcosahedronGeometry(0.35, 0);
    const stones = scatter(stone, toon(0x6e5a56), 26, (i, m) => {
      const side = i % 2 ? 1 : -1, x = side * r(3.2, 13), z = i < 8 ? r(-3.4, -2.7) : r(-12, -3);
      this.e.set(r(0, 3), r(0, 6.3), r(0, 3));
      const size = r(0.4, 1.3);
      m.compose(this.v.set(x, groundAt(x, z) - 0.06 * size, z), this.q.setFromEuler(this.e), this.s.set(size * r(1, 1.6), size * r(0.45, 0.7), size));
      return new THREE.Color().setHSL(0.03, 0.22, r(0.26, 0.38));
    });
    g.add(stones, outline(stones, 0.03));

    // tufts of dead grass: a few blades bent outward, along the back of the clearing and low along the front edge
    const blades: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2, lean = 0.35 + (k % 3) * 0.12;
      blades.push(new THREE.ConeGeometry(0.03, 0.42 - (k % 3) * 0.08, 3).translate(0, 0.2, 0).rotateZ(lean).rotateY(a));
    }
    const tuft = mergeGeometries(blades)!;
    const tufts = scatter(tuft, toon(0xffffff), 140, (i, m) => {
      let x: number, z: number;
      if (i < 70) { x = r(-14, 14); z = r(-3.6, -2.6); }
      else if (i < 100) { x = r(-14, 14); z = r(-12, -3.6); }
      else { x = (i % 2 ? 1 : -1) * r(1.5, 12); z = r(2.6, 4.6); }
      const size = z > 2 ? r(0.5, 0.8) : r(0.7, 1.4);
      m.compose(this.v.set(x, groundAt(x, z), z), this.q.setFromAxisAngle(this.v.clone().set(0, 1, 0).normalize(), r(0, 6.3)), this.s.set(size, size * r(0.8, 1.3), size));
      return new THREE.Color(['#5a2a1e', '#7a3a22', '#4a1c18', '#8a4a2a'][i % 4]);
    });
    g.add(tufts);

    // toadstools by the path, red with white spots
    const capGeo = new THREE.SphereGeometry(0.28, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.75, 1);
    const stemGeo = new THREE.CylinderGeometry(0.06, 0.08, 0.3, 8).translate(0, 0.15, 0);
    for (const [x, z, s] of [[-5.9, -2.6, 1], [-5.4, -2.9, 0.6], [6.4, -2.8, 1.1], [6.9, -3.3, 0.55], [-3.2, -6.2, 0.8]]) {
      const shroom = new THREE.Group(), cap = new THREE.Mesh(capGeo, toon(0xc22a2a)), stem = new THREE.Mesh(stemGeo, toon(0xf1e6d2));
      cap.position.y = 0.28;
      shroom.add(stem, cap, outline(cap, 0.02), outline(stem, 0.02));
      for (let d = 0; d < 5; d++) {
        const a = d * 1.3, spot = new THREE.Mesh(new THREE.CircleGeometry(0.035, 8), new THREE.MeshBasicMaterial({ color: 0xfff6e8 }));
        spot.position.set(Math.cos(a) * 0.16, 0.28 + 0.17, Math.sin(a) * 0.16);
        spot.lookAt(spot.position.clone().multiplyScalar(2).setY(0.9));
        shroom.add(spot);
      }
      shroom.position.set(x, groundAt(x, z), z);
      shroom.scale.setScalar(s);
      g.add(shroom);
    }

    // eyes in the dark between the trunks, blinking now and then
    for (const [x, y, z] of [[-8.6, 1.3, -10], [8.9, 1.8, -12], [-2.9, 0.9, -13], [12.5, 1.1, -15], [-13, 1.6, -16]]) {
      const pair = new THREE.Group();
      for (const dx of [-0.13, 0.13]) {
        const eye = glow(0xffc23a, 0.34, 1);
        eye.material.fog = false;
        eye.position.x = dx;
        pair.add(eye);
      }
      pair.position.set(x, groundAt(x, z) + y, z);
      this.eyes.push({ pair, at: r(0, 5), every: r(3.5, 7) });
      g.add(pair);
    }

    // leaves still falling
    const falling = new THREE.InstancedMesh(leaf, toon(0xffffff, { side: THREE.DoubleSide }), 46);
    const seeds: number[] = [];
    for (let i = 0; i < falling.count; i++) {
      seeds.push(r(0, 100));
      falling.setColorAt(i, new THREE.Color(LEAVES[i % LEAVES.length]));
    }
    falling.frustumCulled = false;
    this.falling = { mesh: falling, seeds };
    g.add(falling, this.embers.points);

    // low mist lying between the trunks in bands, each further one thicker, drifting slowly across
    for (const [z, y, h, o, k] of [[-3.6, 0.3, 0.9, 0.12, 0], [-6.5, 0.45, 1.4, 0.17, 1], [-10, 0.7, 2.0, 0.22, 2], [-15, 1.1, 3.0, 0.28, 3]] as const) {
      const mist = new THREE.Mesh(new THREE.PlaneGeometry(40, h), new THREE.MeshBasicMaterial({ map: mistTex.clone(), color: 0xb9606a, transparent: true, opacity: o, depthWrite: false, fog: false }));
      mist.position.set(0, y + h * 0.2, z);
      mist.userData.drift = 0.12 + k * 0.05;
      mist.userData.phase = k * 1.7;
      this.mists.push(mist);
      g.add(mist);
    }
    // the moon's light falling slantwise through the wood from the left
    for (const [x, z, w, o] of [[-7.5, -9, 1.6, 0.12], [-3.2, -12, 1.1, 0.09], [2.6, -14, 1.4, 0.08], [6.8, -10, 0.9, 0.07]] as const) {
      const shaft = new THREE.Mesh(new THREE.PlaneGeometry(w, 14), new THREE.MeshBasicMaterial({ map: shaftTex, color: 0xff9a72, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      shaft.position.set(x, 5.5, z);
      shaft.rotation.z = -0.42;
      shaft.userData.base = o;
      this.shafts.push(shaft);
      g.add(shaft);
    }
  }

  reset() { this.time = 0; }

  tick(dt: number) {
    const t = (this.time += dt);
    this.embers.tick(t, 0.5, -0.25, 5);
    for (const c of this.clouds) {
      c.position.x += dt * 0.35;
      if (c.position.x > 40) c.position.x = -40;
    }
    for (const e of this.eyes) {                                            // a blink is the eyes squeezing shut for a moment
      const phase = (t + e.at) % e.every;
      e.pair.scale.y = phase < 0.16 ? Math.abs(phase - 0.08) / 0.08 : 1;
      e.pair.visible = (t + e.at) % (e.every * 3) > 1.2;                    // and sometimes they are simply gone
    }
    for (const puff of this.smoke) {
      const life = (t * 0.12 + puff.userData.at) % 1;
      const base = puff.userData.base as THREE.Vector3;
      puff.position.set(base.x + life * 1.6 + Math.sin(t + life * 6) * 0.2, base.y + life * 3.2, base.z);
      puff.scale.setScalar(0.6 + life * 2.2);
      puff.material.opacity = 0.55 * (1 - life) * Math.min(1, life * 6);
    }
    for (const m of this.mists) {
      const map = (m.material as THREE.MeshBasicMaterial).map!;
      map.offset.x = (t * m.userData.drift * 0.02 + m.userData.phase) % 1;
    }
    for (const [i, sh] of this.shafts.entries()) (sh.material as THREE.MeshBasicMaterial).opacity = sh.userData.base * (0.8 + 0.2 * Math.sin(t * 0.25 + i * 2.1));
    const { mesh, seeds } = this.falling;
    for (let i = 0; i < mesh.count; i++) {
      const s = seeds[i], life = (t * 0.09 + s * 0.37) % 1;
      this.v.set(((s * 7.3) % 26) - 13 + Math.sin(t * 0.8 + s) * 0.6 + life * 2, 5.5 - life * 5.6, -1.5 - ((s * 3.1) % 10));
      this.e.set(t * 1.7 + s, t * 0.9 + s, Math.sin(t * 2 + s) * 0.8);
      this.m.compose(this.v, this.q.setFromEuler(this.e), this.s.setScalar(life > 0.97 ? 0 : 1));
      mesh.setMatrixAt(i, this.m);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
}
