// Neverland Lagoon, built: a plank jetty over moonlit water at night. Skull Rock on the left, the Jolly Roger
// at anchor on the right, islands on the skyline, the second star to the right, and a fairy who will not
// keep still. The jetty, where they fight, is wide and flat.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Motes, canvas, dice, glow, inked, outline, scatter, toon, type Scenery } from './kit';

const DECK = 0xffffff, POST = 0x5c3a26, ROCK = 0x56627a, FOG = 0x0f2240;

/** Deck boards running across, weathered, with a dark gap between each. */
function deckTexture() {
  const S = 1024, r = dice(17);
  const t = canvas(S, S, (g) => {
    const rows = 10, h = S / rows;
    for (let row = 0; row < rows; row++) {
      let x = -r(0, 400);
      while (x < S) {
        const w = r(380, 700);
        g.fillStyle = `hsl(${27 + r(-4, 4)}, ${r(30, 42)}%, ${r(36, 46)}%)`;
        g.fillRect(x, row * h, w, h);
        g.strokeStyle = 'rgba(50,25,12,0.3)';
        g.lineWidth = 2;
        for (let k = 0; k < 4; k++) {
          const y = row * h + r(8, h - 8);
          g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + w * 0.3, y + r(-5, 5), x + w * 0.7, y + r(-5, 5), x + w, y); g.stroke();
        }
        g.fillStyle = 'rgba(255,255,255,0.07)';
        g.fillRect(x, row * h + 6, w, h * 0.22);
        g.fillStyle = '#1d0f14';
        g.fillRect(x, row * h, 3, h);
        for (const ny of [row * h + 16, row * h + h - 16]) { g.beginPath(); g.arc(x + 14, ny, 3.5, 0, Math.PI * 2); g.fill(); }
        x += w;
      }
      g.fillStyle = '#140a08';
      g.fillRect(0, row * h, S, 7);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** The water's surface: night teal with curling strokes of light, to be scrolled. */
function waterTexture() {
  const S = 512, r = dice(23);
  const t = canvas(S, S, (g) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, S, S);
    g.lineCap = 'round';
    for (let i = 0; i < 110; i++) {
      const x = r(0, S), y = r(0, S), len = r(20, 70), light = r() < 0.6;
      for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
        g.strokeStyle = light ? 'rgba(170,240,240,0.9)' : 'rgba(40,80,110,0.6)';
        g.lineWidth = light ? r(2, 4) : r(3, 6);
        g.beginPath();
        g.moveTo(x + ox, y + oy);
        g.quadraticCurveTo(x + ox + len / 2, y + oy - r(4, 10), x + ox + len, y + oy);
        g.stroke();
      }
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** The night sky: deep blue into teal at the horizon, stars, and the moon. */
const skyTex = canvas(1024, 512, (g) => {
  const fill = g.createLinearGradient(0, 0, 0, 512);
  fill.addColorStop(0, '#060c26');
  fill.addColorStop(0.55, '#14305e');
  fill.addColorStop(1, '#2d6a8a');
  g.fillStyle = fill;
  g.fillRect(0, 0, 1024, 512);
  const r = dice(71);
  for (let i = 0; i < 380; i++) {
    const y = r(0, 360);
    g.fillStyle = `rgba(243,241,201,${r(0.35, 1) * (1 - y / 420)})`;
    g.beginPath(); g.arc(r(0, 1024), y, r(0.6, 2.1), 0, Math.PI * 2); g.fill();
  }
  const halo = g.createRadialGradient(700, 70, 30, 700, 70, 180);
  halo.addColorStop(0, 'rgba(255,240,180,0.45)');
  halo.addColorStop(1, 'rgba(255,240,180,0)');
  g.fillStyle = halo;
  g.fillRect(500, 0, 420, 300);
  g.fillStyle = '#fff0b0';
  g.beginPath(); g.arc(700, 70, 40, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(220,200,130,0.6)';
  for (const [x, y, s] of [[688, 58, 8], [716, 82, 6], [694, 88, 4]]) { g.beginPath(); g.arc(x, y, s, 0, Math.PI * 2); g.fill(); }
});

/** Skull Rock: a hunched dome of stone with hollow eyes, a nose cave and a jaw at the waterline. */
function skullRock() {
  const g = new THREE.Group(), stone = toon(ROCK);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20).scale(4.2, 4.6, 3.6), stone);
  const p = dome.geometry.getAttribute('position'), r = dice(5);
  for (let i = 0; i < p.count; i++) {                                       // weathered, a little lumpy
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + Math.sin(x * 1.7 + r() * 0.3) * 0.03 + Math.sin(y * 2.3 + z) * 0.03;
    p.setXYZ(i, x * k, y * k, z * k);
  }
  dome.geometry.computeVertexNormals();
  dome.position.y = 3.0;
  g.add(dome, outline(dome, 0.06));
  const dark = new THREE.MeshBasicMaterial({ color: 0x050812 });
  for (const x of [-1.5, 1.5]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(1.05, 16, 12).scale(1, 1.15, 0.5), dark);
    eye.position.set(x, 3.9, 3.1);
    eye.rotation.z = x < 0 ? -0.25 : 0.25;
    g.add(eye);
  }
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.9, 3).rotateZ(Math.PI), dark);
  nose.position.set(0, 2.5, 3.45);
  g.add(nose);
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.6, 2.6), stone);
  jaw.position.set(0, 0.4, 1.6);
  g.add(jaw, outline(jaw, 0.05));
  for (let k = 0; k < 6; k++) {                                              // teeth, worn into stumps
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.6, 0.4), toon(0x6c7890));
    tooth.position.set(-1.6 + k * 0.64, 1.35, 2.85);
    g.add(tooth, outline(tooth, 0.03));
  }
  return g;
}

/** The Jolly Roger: a dark hull, three masts with patched sails, a lit stern and the black flag. */
function pirateShip() {
  const g = new THREE.Group();
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-5, 1.2);
  hullShape.quadraticCurveTo(-4.2, -0.6, -2, -0.9);
  hullShape.lineTo(3.2, -0.9);
  hullShape.quadraticCurveTo(5.0, -0.5, 5.8, 1.6);
  hullShape.lineTo(4.4, 1.5);
  hullShape.lineTo(4.4, 2.3);
  hullShape.lineTo(2.6, 2.2);
  hullShape.lineTo(2.6, 1.3);
  hullShape.lineTo(-3.6, 1.3);
  hullShape.lineTo(-4.2, 1.9);
  hullShape.closePath();
  const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(hullShape, { depth: 2.4, bevelEnabled: true, bevelSize: 0.3, bevelThickness: 0.4, bevelSegments: 2 }).translate(0, 0, -1.2), toon(0x3b2130));
  g.add(hull, outline(hull, 0.05));
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.16, 3.4), toon(0xc8953a));
  stripe.position.set(0.3, 0.9, 0);
  g.add(stripe);
  for (let k = 0; k < 6; k++) {                                              // lit gun ports along the side
    const port = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.26), new THREE.MeshBasicMaterial({ color: 0xffd36b, fog: false }));
    port.position.set(-3 + k * 1.2, 0.4, 1.62);
    const lamp = glow(0xffb347, 1.1, 0.55);
    lamp.position.set(-3 + k * 1.2, 0.4, 1.8);
    g.add(port, lamp);
  }
  const sailCloth = toon(0xd8cfb4, { side: THREE.DoubleSide });
  for (const [x, h] of [[-2.6, 7.2], [0.6, 8.2], [3.4, 6.4]]) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, h, 6), toon(0x2a1a14));
    mast.position.set(x, 1.3 + h / 2, 0);
    g.add(mast, outline(mast, 0.02));
    for (const [y, w, sh] of [[h * 0.42, 2.8, 2.1], [h * 0.75, 2.2, 1.6]]) {
      const sail = new THREE.Mesh(new THREE.PlaneGeometry(w, sh, 6, 3), sailCloth);
      const sp = sail.geometry.getAttribute('position');
      for (let i = 0; i < sp.count; i++) sp.setZ(i, Math.cos((sp.getX(i) / w) * Math.PI) * 0.35);       // billowed
      sail.geometry.computeVertexNormals();
      sail.position.set(x, 1.3 + y, 0.15);
      sail.rotation.y = 0.35;
      g.add(sail, outline(sail, 0.02));
    }
  }
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.7), toon(0x111111, { side: THREE.DoubleSide }));
  flag.position.set(1.15, 1.3 + 8.0, 0);
  const skull = new THREE.Mesh(new THREE.CircleGeometry(0.13, 10), new THREE.MeshBasicMaterial({ color: 0xf1ead6 }));
  skull.position.set(1.15, 1.3 + 8.05, 0.01);
  g.add(flag, skull);
  const stern = glow(0xffb347, 2.4, 0.6);
  stern.position.set(4.8, 2.2, 1.0);
  g.add(stern);
  return g;
}

/** A palm on a little island: a curved trunk and a crown of drooping fronds. */
function palm(h: number, lean: number) {
  const parts: THREE.BufferGeometry[] = [], segs = 7;
  for (let i = 0; i < segs; i++) {
    const t = i / segs;
    parts.push(new THREE.CylinderGeometry(0.11 - t * 0.04, 0.13 - t * 0.04, h / segs + 0.02, 6).translate(lean * t * t * h * 0.4, (t + 0.5 / segs) * h, 0));
  }
  const trunk = new THREE.Mesh(mergeGeometries(parts)!, toon(0x6a4a32));
  const top = new THREE.Vector3(lean * h * 0.4, h, 0), fronds: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2;
    fronds.push(new THREE.ConeGeometry(0.22, 1.9, 3).rotateX(Math.PI / 2).translate(0, -0.25, 0.95).rotateX(0.55).rotateY(a).translate(top.x, top.y, top.z));
  }
  const crown = new THREE.Mesh(mergeGeometries(fronds)!, toon(0x2f6a42));
  const g = new THREE.Group();
  g.add(trunk, crown, outline(crown, 0.02));
  return g;
}

/** Neverland Lagoon as a built set. */
export class Lagoon implements Scenery {
  readonly group = new THREE.Group();
  readonly sky = skyTex;
  readonly fog = new THREE.Fog(FOG, 22, 70);
  private time = 0;
  private water: THREE.Mesh;
  private waterMap: THREE.Texture;
  private base: Float32Array;
  private ship: THREE.Group;
  private fairy = glow(0xfff2a8, 0.55, 1);
  private trail = new Motes(30, [-0.4, 0.4, -0.4, 0.4, -0.4, 0.4], 0xfff2a8, 0.06, 4);
  private trailAt: THREE.Vector3[] = [];
  private sparkle = new Motes(90, [-30, 30, 0.05, 0.2, -40, -4], 0xbff6ff, 0.12, 12);
  private moonPath: THREE.Mesh;
  private lanterns: THREE.Sprite[] = [];

  constructor() {
    const g = this.group, r = dice(19);
    g.add(new THREE.HemisphereLight(0xdcecff, 0x6a5a70, 1.9));             // the painted lagoon's light, so the fighters look the same
    const sun = new THREE.DirectionalLight(0xdcecff, 1.5);
    sun.position.set(2, 4, 5);
    const rim = new THREE.DirectionalLight(0xbfd4ff, 1.2);
    rim.position.set(-4, 2, -3);
    g.add(sun, rim);

    // the sky is the backdrop picture; only the second star to the right hangs in the scene, to catch the eye
    const star = glow(0xffffff, 3.2, 1);                                    // the second star to the right
    star.material.fog = false;
    star.position.set(-30, 26, -66);
    const cross = new THREE.Mesh(new THREE.PlaneGeometry(4, 0.12), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    cross.position.copy(star.position);
    const cross2 = cross.clone();
    cross2.rotation.z = Math.PI / 2;
    g.add(star, cross, cross2);

    // the water: gently heaving, scrolled strokes of light, and the moon's path across it
    this.waterMap = waterTexture();
    this.waterMap.repeat.set(14, 10);
    const geo = new THREE.PlaneGeometry(160, 80, 80, 40).rotateX(-Math.PI / 2).translate(0, -0.35, -42);
    this.base = (geo.getAttribute('position').array as Float32Array).slice();
    this.water = new THREE.Mesh(geo, toon(0x1d5d80, { map: this.waterMap }));
    g.add(this.water);
    this.moonPath = new THREE.Mesh(new THREE.PlaneGeometry(5, 70).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: canvas(64, 256, (c) => {
      const r2 = dice(3);
      for (let i = 0; i < 160; i++) {
        const y = r2(0, 256), w = r2(4, 30) * (0.4 + y / 256);
        c.fillStyle = `rgba(255,240,190,${r2(0.3, 0.9)})`;
        c.fillRect(32 - w / 2 + r2(-6, 6), y, w, r2(1.5, 3.5));
      }
    }), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.moonPath.position.set(13, -0.3, -38);
    this.moonPath.rotation.y = -0.18;
    g.add(this.moonPath);

    // the jetty: a broad deck where they fight, posts along its edge, rope and lanterns
    const deckMap = deckTexture();
    deckMap.repeat.set(9, 3.2);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(44, 0.3, 12), toon(DECK, { map: deckMap }));
    deck.position.set(0, -0.15, 3.0);
    g.add(deck, outline(deck, 0.03));
    const posts: [number, number][] = [];
    for (let x = -21; x <= 21; x += 7) posts.push([x + 3.5, -2.95]);
    const post = scatter(new THREE.CylinderGeometry(0.2, 0.24, 1.6, 8), toon(POST), posts.length, (i, m) => {
      m.makeTranslation(posts[i][0], -0.3, posts[i][1]);
    });
    g.add(post, outline(post, 0.025));
    const caps = scatter(new THREE.CylinderGeometry(0.26, 0.26, 0.1, 8), toon(0x6f472e), posts.length, (i, m) => { m.makeTranslation(posts[i][0], 0.52, posts[i][1]); });
    g.add(caps);
    for (const x of [-10.5, 10.5]) {                                          // lanterns on tall poles at the far ends
      const pole = inked(new THREE.CylinderGeometry(0.07, 0.09, 2.4, 6), toon(0x3a2a20), 0.015);
      pole.position.set(x, 1.2, -2.95);
      const arm = inked(new THREE.BoxGeometry(0.5, 0.06, 0.06), toon(0x3a2a20), 0.012);
      arm.position.set(x + (x < 0 ? 0.22 : -0.22), 2.35, -2.95);
      const lamp = inked(new THREE.BoxGeometry(0.22, 0.3, 0.22), toon(0x3a2a20), 0.015);
      lamp.position.set(x + (x < 0 ? 0.42 : -0.42), 2.15, -2.95);
      const light = glow(0xffc46a, 1.3, 0.75);
      light.position.set(x + (x < 0 ? 0.42 : -0.42), 2.15, -2.85);
      this.lanterns.push(light);
      g.add(pole, arm, lamp, light);
    }
    // a barrel, a coil of rope and a crate at the far ends of the jetty
    for (const [x, z] of [[-8.6, -1.9], [9.4, -2.1]] as const) {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.32, 0.9, 12), toon(0x7a4a2a));
      barrel.position.set(x, 0.45, z);
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.03, 4, 16).rotateX(Math.PI / 2), toon(0x2a2a2a));
      hoop.position.set(x, 0.7, z);
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.6, 0.6), toon(0x9a6a3a));
      crate.position.set(x + (x < 0 ? -0.9 : 0.9), 0.3, z - 0.2);
      crate.rotation.y = 0.3;
      g.add(barrel, outline(barrel, 0.02), hoop, crate, outline(crate, 0.02));
    }

    // rocks breaking the water, with a ring of foam round each
    const rocks: [number, number, number][] = [[-6, -7, 1.1], [-12, -11, 1.6], [7.5, -8.5, 0.9], [15, -13, 1.4], [-2.5, -14, 0.8], [22, -9, 1.2], [-20, -8, 1.3]];
    const rock = scatter(new THREE.DodecahedronGeometry(1, 0), toon(0xffffff), rocks.length, (i, m) => {
      const [x, z, s] = rocks[i];
      m.compose(new THREE.Vector3(x, -0.25, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(r(0, 3), r(0, 3), r(0, 3))), new THREE.Vector3(s * 1.3, s * 0.8, s));
      return new THREE.Color(ROCK).multiplyScalar(r(0.85, 1.1));
    });
    const foam = scatter(new THREE.RingGeometry(1, 1.25, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xcff6f2, transparent: true, opacity: 0.6, depthWrite: false }), rocks.length, (i, m) => {
      const [x, z, s] = rocks[i];
      m.compose(new THREE.Vector3(x, -0.24, z), new THREE.Quaternion(), new THREE.Vector3(s * 1.25, 1, s * 0.95));
    });
    g.add(rock, outline(rock, 0.04), foam);

    // Skull Rock, the ship and the islands
    const skull = skullRock();
    skull.position.set(-17, -1.2, -40);
    skull.rotation.y = 0.3;
    g.add(skull);
    this.ship = pirateShip();
    this.ship.position.set(15, -0.3, -36);
    this.ship.rotation.y = -0.5;
    g.add(this.ship);
    const isle = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(7, 1.6, 3), toon(0x2a4a3a));
    isle.position.set(1, -0.4, -40);
    g.add(isle);
    for (const [x, h, lean] of [[-2, 5, 0.6], [1.5, 6, -0.4], [4, 4.4, 0.8]] as const) {
      const p = palm(h, lean);
      p.position.set(x, 0.9, -40);
      g.add(p);
    }
    const peaks = scatter(new THREE.ConeGeometry(1, 1, 10), toon(0xffffff), 9, (i, m) => {
      const x = -50 + i * 12 + r(-3, 3), h = r(3.5, 8);
      m.compose(new THREE.Vector3(x, h / 2 - 0.5, -60 - r(0, 6)), new THREE.Quaternion(), new THREE.Vector3(r(8, 13), h, 5));
      return new THREE.Color(0x1b335c).multiplyScalar(r(0.8, 1.1));
    });
    g.add(peaks);

    this.fairy.material.fog = false;
    for (let i = 0; i < 30; i++) this.trailAt.push(new THREE.Vector3());
    g.add(this.fairy, this.trail.points, this.sparkle.points);
  }

  reset() { this.time = 0; }

  tick(dt: number) {
    const t = (this.time += dt);
    // the swell: a couple of slow waves rolling toward the jetty
    const p = this.water.geometry.getAttribute('position') as THREE.BufferAttribute, b = this.base;
    for (let i = 0; i < p.count; i++) {
      const x = b[i * 3], z = b[i * 3 + 2];
      p.setY(i, b[i * 3 + 1] + Math.sin(z * 0.45 + t * 1.1) * 0.12 + Math.sin(x * 0.3 + z * 0.2 - t * 0.8) * 0.08);
    }
    p.needsUpdate = true;
    this.water.geometry.computeVertexNormals();
    this.waterMap.offset.set(t * 0.004, -t * 0.012);
    (this.moonPath.material as THREE.MeshBasicMaterial).opacity = 0.5 + Math.sin(t * 1.7) * 0.08;
    this.ship.rotation.z = Math.sin(t * 0.6) * 0.025;                         // riding at anchor
    this.ship.position.y = -0.3 + Math.sin(t * 0.8) * 0.08;  // bobbing
    for (const [i, l] of this.lanterns.entries()) l.material.opacity = 0.68 + Math.sin(t * 5 + i * 2) * 0.07;
    this.sparkle.tick(t, 0.6);
    // the fairy darts about over the water behind them, leaving a trail of dust
    const f = this.fairy.position.set(Math.sin(t * 0.45) * 7 + Math.sin(t * 1.9) * 1.2, 2.6 + Math.sin(t * 1.3) * 0.8 + Math.sin(t * 3.1) * 0.2, -5.5 + Math.cos(t * 0.37) * 2);
    this.fairy.scale.setScalar(0.5 + Math.sin(t * 20) * 0.06);
    this.trailAt.unshift(this.trailAt.pop()!.copy(f));
    const tp = this.trail.points.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < tp.count; i++) {
      const at = this.trailAt[Math.min(i, this.trailAt.length - 1)];
      tp.setXYZ(i, at.x + Math.sin(i * 7.1) * 0.08, at.y - i * 0.025 + Math.cos(i * 3.3) * 0.06, at.z);
    }
    tp.needsUpdate = true;
  }
}
