// Neverland Lagoon, built: a plank jetty over moonlit water at night. Skull Rock on the left, the Jolly Roger
// at anchor on the right, islands on the skyline, the second star to the right, and a fairy who will not
// keep still. The jetty, where they fight, is wide and flat.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Motes, canvas, dice, glow, inked, noise2, outline, scatter, toon, type Scenery } from './kit';

const DECK = 0xffffff, POST = 0x5c3a26, ROCK = 0x56627a, FOG = 0x0f2240;

/** Deck boards running across, weathered, with a dark gap between each. */
function deckTexture() {
  const S = 1024, r = dice(17);
  const t = canvas(S, S, (g) => {
    const rows = 10, h = S / rows;
    for (let row = 0; row < rows; row++) {
      // each row wraps round the tile's edge, so tiled boards run on instead of all breaking on one line
      const x0 = -r(0, 400);
      let x = x0;
      while (x < S + x0 - 1) {
        const w = Math.min(r(380, 700), S + x0 - x);
        const fill = `hsl(${27 + r(-4, 4)}, ${r(30, 42)}%, ${r(36, 46)}%)`;
        const grain = Array.from({ length: 4 }, () => [row * h + r(8, h - 8), r(-5, 5), r(-5, 5)]);
        for (const bx of [x, x + S]) {                                         // drawn twice: here, and again past the edge
          g.fillStyle = fill;
          g.fillRect(bx, row * h, w, h);
          g.strokeStyle = 'rgba(50,25,12,0.3)';
          g.lineWidth = 2;
          for (const [y, a1, a2] of grain) {
            g.beginPath(); g.moveTo(bx, y); g.bezierCurveTo(bx + w * 0.3, y + a1, bx + w * 0.7, y + a2, bx + w, y); g.stroke();
          }
          g.fillStyle = 'rgba(255,255,255,0.07)';
          g.fillRect(bx, row * h + 6, w, h * 0.22);
          g.fillStyle = '#1d0f14';
          g.fillRect(bx, row * h, 3, h);
          for (const ny of [row * h + 16, row * h + h - 16]) { g.beginPath(); g.arc(bx + 14, ny, 3.5, 0, Math.PI * 2); g.fill(); }
        }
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
  // long night clouds: dark bellies, their tops caught silver where they pass near the moon
  for (let i = 0; i < 9; i++) {
    const cx = r(-60, 1080), cy = r(110, 300), w = r(160, 340), near = Math.max(0, 1 - Math.abs(cx - 700) / 420);
    for (let k = 0; k < 7; k++) {
      const x = cx + r(-w / 2, w / 2), y = cy + r(-8, 8), rx = r(40, 90), ry = r(8, 18);
      g.fillStyle = `rgba(20,36,74,${r(0.45, 0.7)})`;
      g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = `rgba(210,220,240,${0.12 + near * 0.4})`;
      g.beginPath(); g.ellipse(x, y - ry * 0.55, rx * 0.8, ry * 0.35, 0, Math.PI, Math.PI * 2); g.fill();
    }
  }
});

/** Sailcloth: old canvas in panels, stitched seams, patches and a grubby foot. */
const sailTex = canvas(256, 256, (g) => {
  const r = dice(41);
  g.fillStyle = '#efe3c4';
  g.fillRect(0, 0, 256, 256);
  const dirt = g.createLinearGradient(0, 0, 0, 256);
  dirt.addColorStop(0, 'rgba(120,90,60,0)');
  dirt.addColorStop(1, 'rgba(120,90,60,0.35)');
  g.fillStyle = dirt;
  g.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 32) {                                     // the panels it was sewn from
    g.fillStyle = `rgba(150,120,80,${r(0.04, 0.12)})`;
    g.fillRect(x, 0, 32, 256);
    g.strokeStyle = 'rgba(90,64,44,0.6)';
    g.lineWidth = 1.5;
    g.setLineDash([4, 3]);
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke();
  }
  g.setLineDash([]);
  for (let i = 0; i < 3; i++) {                                           // patches, sewn on crooked
    const x = r(20, 200), y = r(30, 200), w = r(26, 46), h = r(22, 40);
    g.save(); g.translate(x, y); g.rotate(r(-0.2, 0.2));
    g.fillStyle = i % 2 ? '#d6c49a' : '#c9b48a';
    g.fillRect(-w / 2, -h / 2, w, h);
    g.strokeStyle = 'rgba(60,40,28,0.8)'; g.setLineDash([3, 3]); g.lineWidth = 1.5;
    g.strokeRect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4);
    g.restore();
  }
  g.setLineDash([]);
  g.strokeStyle = 'rgba(40,24,20,0.9)';
  g.lineWidth = 4;
  g.strokeRect(2, 2, 252, 252);
});

/** The hull's strakes: tarred planks, lapped, with lines of nail heads; one tile is a metre square. */
const hullTex = (() => {
  const t = canvas(128, 128, (g) => {
    const r = dice(53);
    for (let k = 0; k < 4; k++) {
      g.fillStyle = `hsl(${328 + r(-6, 6)}, ${r(22, 30)}%, ${r(15, 21)}%)`;
      g.fillRect(0, k * 32, 128, 32);
      g.fillStyle = 'rgba(255,220,200,0.08)';
      g.fillRect(0, k * 32 + 3, 128, 6);
      g.fillStyle = '#120810';
      g.fillRect(0, k * 32 + 29, 128, 3);
      for (let x = 6; x < 128; x += 20) { g.fillStyle = 'rgba(200,170,120,0.5)'; g.fillRect(x + (k % 2) * 10, k * 32 + 24, 2, 2); }
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
})();

/** The black flag: a grinning skull over crossed bones, frayed at the fly. */
const flagTex = canvas(256, 160, (g) => {
  g.fillStyle = '#121014';
  g.fillRect(0, 0, 256, 160);
  g.fillStyle = '#121014';
  g.globalCompositeOperation = 'destination-out';
  for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(256, 10 + k * 26); g.lineTo(228 - (k % 2) * 14, 23 + k * 26); g.lineTo(256, 36 + k * 26); g.fill(); }
  g.globalCompositeOperation = 'source-over';
  g.strokeStyle = '#f1ead6';
  g.lineCap = 'round';
  g.lineWidth = 12;
  for (const [a, b, c, d] of [[70, 120, 170, 40], [70, 40, 170, 120]]) {
    g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke();
    for (const [x, y] of [[a, b], [c, d]]) { g.fillStyle = '#f1ead6'; g.beginPath(); g.arc(x - 6, y, 9, 0, Math.PI * 2); g.arc(x + 6, y, 9, 0, Math.PI * 2); g.fill(); }
  }
  g.fillStyle = '#f1ead6';
  g.beginPath(); g.arc(120, 66, 34, 0, Math.PI * 2); g.fill();
  g.fillRect(100, 84, 40, 26);
  g.fillStyle = '#121014';
  for (const x of [106, 134]) { g.beginPath(); g.ellipse(x, 66, 10, 12, 0, 0, Math.PI * 2); g.fill(); }
  g.beginPath(); g.moveTo(120, 76); g.lineTo(114, 88); g.lineTo(126, 88); g.fill();
  for (let k = 0; k < 4; k++) g.fillRect(104 + k * 9, 98, 3, 12);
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
  // moonlit on the crown, dark and weed-green where the tide reaches, streaked where water has run down it
  const shade: number[] = [], top = new THREE.Color(0x8794ad), wet = new THREE.Color(0x26342e), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    const up = THREE.MathUtils.smoothstep(y, -3.4, 3.2), streak = 0.88 + 0.12 * Math.sin(x * 9.0 + Math.sin(y * 3) * 0.6);
    c.copy(wet).lerp(top, up).multiplyScalar(streak);
    shade.push(c.r, c.g, c.b);
  }
  dome.geometry.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3));
  dome.material = toon(0xffffff, { vertexColors: true });
  dome.position.y = 3.0;
  g.add(dome, outline(dome, 0.06));
  for (const x of [-1.55, 1.55]) {                                          // a heavy brow over each eye, and the cheekbones under
    const brow = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10).scale(1.35, 0.45, 0.7), toon(0x7c88a2));
    brow.position.set(x, 5.0, 2.75);
    brow.rotation.z = x < 0 ? 0.25 : -0.25;
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10).scale(1.1, 0.6, 0.8), toon(0x5d6a82));
    cheek.position.set(x * 1.2, 2.6, 2.55);
    g.add(brow, outline(brow, 0.04), cheek, outline(cheek, 0.04));
  }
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
  const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(hullShape, { depth: 2.4, bevelEnabled: true, bevelSize: 0.3, bevelThickness: 0.4, bevelSegments: 2 }).translate(0, 0, -1.2), toon(0xffffff, { map: hullTex }));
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
  const sailCloth = toon(0xffffff, { side: THREE.DoubleSide, map: sailTex });
  const spar = toon(0x2a1a14), rigging: number[] = [];
  const tops: THREE.Vector3[] = [];
  for (const [x, h] of [[-2.6, 7.2], [0.6, 8.2], [3.4, 6.4]]) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, h, 6), spar);
    mast.position.set(x, 1.3 + h / 2, 0);
    g.add(mast, outline(mast, 0.02));
    tops.push(new THREE.Vector3(x, 1.3 + h, 0));
    for (const [y, w, sh] of [[h * 0.4, 3.0, 2.3], [h * 0.72, 2.3, 1.7]]) {
      // a square sail hung from its yard, bellied forward, its foot cut in a shallow curve
      const sail = new THREE.Mesh(new THREE.PlaneGeometry(w, sh, 12, 8), sailCloth);
      const sp = sail.geometry.getAttribute('position');
      for (let i = 0; i < sp.count; i++) {
        const u = sp.getX(i) / w, v = sp.getY(i) / sh;                       // -0.5..0.5 each way
        const belly = Math.cos(u * Math.PI) * (0.5 + v * 0.3) * (1 - (v + 0.5) * 0.25);
        sp.setZ(i, belly * 0.55);
        if (v < -0.45) sp.setY(i, sp.getY(i) + (1 - Math.cos(u * Math.PI)) * 0.18);
        sp.setX(i, sp.getX(i) * (1 - (0.5 - v) * 0.06));
      }
      sail.geometry.computeVertexNormals();
      sail.position.set(x, 1.3 + y, 0.2);
      sail.rotation.y = 0.18;
      const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, w + 0.5, 6).rotateZ(Math.PI / 2), spar);
      yard.position.set(x, 1.3 + y + sh / 2, 0.2);
      yard.rotation.y = 0.18;
      g.add(sail, outline(sail, 0.025), yard);
      // its sheets, running from the clews down to the rail
      for (const s of [-1, 1]) rigging.push(x + s * w * 0.48, 1.3 + y - sh / 2, 0.3, x + s * w * 0.7, 1.4, s * 1.1);
    }
  }
  // stays from each masthead fore and aft, and shrouds down to the rails
  const bow = new THREE.Vector3(-5.6, 1.6, 0), sternTop = new THREE.Vector3(5.6, 2.3, 0);
  rigging.push(bow.x, bow.y, bow.z, tops[0].x, tops[0].y, 0);
  for (let i = 0; i < tops.length - 1; i++) rigging.push(tops[i].x, tops[i].y, 0, tops[i + 1].x, tops[i + 1].y, 0);
  rigging.push(tops[2].x, tops[2].y, 0, sternTop.x, sternTop.y, sternTop.z);
  for (const t of tops) for (const s of [-1, 1]) for (const dx of [-0.5, 0, 0.5]) rigging.push(t.x, t.y - 0.3, 0, t.x + dx, 1.35, s * 1.15);
  const lines = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(rigging, 3)), new THREE.LineBasicMaterial({ color: 0x1d0f14 }));
  g.add(lines);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.0, 10, 3), toon(0xffffff, { side: THREE.DoubleSide, map: flagTex, transparent: true, alphaTest: 0.5 }));
  flag.geometry.translate(0.8, 0, 0);
  flag.position.set(0.6, 1.3 + 8.2 - 0.55, 0);
  flag.name = 'flag';
  g.add(flag);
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

/** A sea rock: lumpy and cracked, black and weedy where the tide wets it, grey-blue where the moon catches its top. */
function seaRock(seed: number) {
  const geo = new THREE.IcosahedronGeometry(1, 2), p = geo.getAttribute('position'), n = noise2(seed);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 0.78 + n(x * 1.6 + 4, z * 1.6 + y * 1.3) * 0.36 + n(x * 4 + 9, y * 4 + z * 2) * 0.1;
    p.setXYZ(i, x * k, y * k * (y < 0 ? 0.6 : 1), z * k);                  // flatter underneath, where it sits
  }
  geo.computeVertexNormals();
  const top = new THREE.Color(0x8a97b2), mid = new THREE.Color(0x4e5a72), wet = new THREE.Color(0x1c2a28), c = new THREE.Color(), cols: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), x = p.getX(i), z = p.getZ(i);
    const up = THREE.MathUtils.smoothstep(y, -0.25, 0.75), crack = n(x * 7 + 1, z * 7 + y * 5) > 0.72 ? 0.7 : 1;
    c.copy(wet).lerp(mid, THREE.MathUtils.smoothstep(y, -0.55, -0.1)).lerp(top, up * 0.8).multiplyScalar(crack);
    cols.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  return geo;
}

/** A rope hung between two points, sagging in the middle. */
function rope(a: THREE.Vector3, b: THREE.Vector3, sag: number, radius = 0.028) {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    pts.push(new THREE.Vector3().lerpVectors(a, b, t).add(new THREE.Vector3(0, -sag * 4 * t * (1 - t), 0)));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, radius, 5, false);
}

/** The deck's wear laid over it: wet dark patches where the spray lands, a few moonlit glints, salt rings. */
function wetTexture() {
  const r = dice(91);
  return canvas(1024, 256, (g) => {
    for (let i = 0; i < 26; i++) {
      const x = r(0, 1024), y = r(0, 120) + (r() < 0.5 ? 0 : r(0, 130)), w = r(20, 90), h = r(6, 22);
      const grad = g.createRadialGradient(x, y, 0, x, y, w);
      grad.addColorStop(0, `rgba(20,12,16,${r(0.35, 0.55)})`);
      grad.addColorStop(1, 'rgba(20,12,16,0)');
      g.fillStyle = grad;
      g.beginPath(); g.ellipse(x, y, w, h, r(-0.3, 0.3), 0, Math.PI * 2); g.fill();
      if (r() < 0.45) {                                                       // the moon caught in a puddle
        g.fillStyle = `rgba(220,235,255,${r(0.18, 0.35)})`;
        g.beginPath(); g.ellipse(x + r(-w / 3, w / 3), y - h * 0.2, w * 0.25, 1.6, 0, 0, Math.PI * 2); g.fill();
      }
    }
    const back = g.createLinearGradient(0, 0, 0, 70);                          // the far edge, dark with spray
    back.addColorStop(0, 'rgba(10,16,24,0.45)');
    back.addColorStop(1, 'rgba(10,16,24,0)');
    g.fillStyle = back;
    g.fillRect(0, 0, 1024, 70);
  });
}

/** Lapping foam: broken white strokes along the water's edge, to be scrolled. */
const foamTex = (() => {
  const r = dice(37);
  const t = canvas(512, 64, (g) => {
    g.lineCap = 'round';
    for (let i = 0; i < 70; i++) {
      const x = r(0, 512), y = r(10, 54), len = r(14, 60);
      for (const ox of [-512, 0, 512]) {
        g.strokeStyle = `rgba(225,250,248,${r(0.35, 0.85)})`;
        g.lineWidth = r(1.5, 4);
        g.beginPath(); g.moveTo(x + ox, y); g.quadraticCurveTo(x + ox + len / 2, y - r(2, 6), x + ox + len, y); g.stroke();
      }
    }
  });
  t.wrapS = THREE.RepeatWrapping;
  return t;
})();

/** A little rowboat: clinker hull, a thwart across it and an oar laid in. */
function rowboat() {
  const g = new THREE.Group();
  const hullGeo = new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1.5, 0.5, 0.62);
  const hp = hullGeo.getAttribute('position');
  for (let i = 0; i < hp.count; i++) {                                         // a pointed bow at +x
    const x = hp.getX(i);
    if (x > 0) hp.setZ(i, hp.getZ(i) * (1 - (x / 1.5) * 0.55));
  }
  hullGeo.computeVertexNormals();
  const strakes = canvas(64, 64, (c) => {
    for (let k = 0; k < 4; k++) {
      c.fillStyle = k % 2 ? '#6a3f2a' : '#5a3424';
      c.fillRect(0, k * 16, 64, 16);
      c.fillStyle = '#21110c';
      c.fillRect(0, k * 16 + 14, 64, 2);
    }
  });
  const hull = new THREE.Mesh(hullGeo, toon(0xffffff, { map: strakes, side: THREE.DoubleSide }));
  g.add(hull, outline(hull, 0.03));
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.045, 5, 32).rotateX(Math.PI / 2).scale(1.5, 1, 0.62), toon(0x8a5a36));
  g.add(rim);
  const thwart = inked(new THREE.BoxGeometry(0.12, 0.05, 1.1), toon(0x9a6a40), 0.012);
  thwart.position.set(-0.2, -0.12, 0);
  const oar = inked(new THREE.CylinderGeometry(0.025, 0.025, 2.2, 5).rotateZ(Math.PI / 2 - 0.12), toon(0xb48a5a), 0.01);
  oar.position.set(0, -0.05, 0.18);
  const blade = inked(new THREE.BoxGeometry(0.42, 0.02, 0.14), toon(0xb48a5a), 0.01);
  blade.position.set(1.05, 0.08, 0.18);
  const lamp = glow(0xffc46a, 0.6, 0.6);
  lamp.position.set(-1.1, 0.25, 0);
  g.add(thwart, oar, blade, lamp);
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
  private flag: THREE.Mesh | null = null;
  private flagBase: Float32Array | null = null;
  private fairy = glow(0xfff2a8, 0.55, 1);
  private trail = new Motes(30, [-0.4, 0.4, -0.4, 0.4, -0.4, 0.4], 0xfff2a8, 0.06, 4);
  private trailAt: THREE.Vector3[] = [];
  private sparkle = new Motes(90, [-30, 30, 0.05, 0.2, -40, -4], 0xbff6ff, 0.12, 12);
  private moonPath: THREE.Mesh;
  private lanterns: THREE.Sprite[] = [];
  private boat: THREE.Group;
  private foam: THREE.Mesh;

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
    // a rope rail sagging from post to post along the back of the jetty
    const railGeo: THREE.BufferGeometry[] = [];
    for (let i = 0; i < posts.length - 1; i++) {
      const [ax, az] = posts[i], [bx, bz] = posts[i + 1];
      railGeo.push(rope(new THREE.Vector3(ax, 0.5, az), new THREE.Vector3(bx, 0.5, bz), 0.32));
    }
    const rail = new THREE.Mesh(mergeGeometries(railGeo)!, toon(0xb89a6a));
    g.add(rail, outline(rail, 0.012));
    // the deck's wear: spray, puddles and salt
    const wear = new THREE.Mesh(new THREE.PlaneGeometry(44, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: wetTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    wear.position.set(0, 0.004, 3.0);
    g.add(wear);
    // foam lapping at the jetty's far edge
    foamTex.repeat.set(18, 1);
    this.foam = new THREE.Mesh(new THREE.PlaneGeometry(60, 0.9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: foamTex, transparent: true, depthWrite: false }));
    this.foam.position.set(0, -0.28, -3.35);
    g.add(this.foam);
    // a rowboat tied up behind the jetty, its painter run to a post
    this.boat = rowboat();
    this.boat.position.set(7.4, 0.02, -5.6);
    this.boat.rotation.y = 0.35;
    const painter = new THREE.Mesh(rope(new THREE.Vector3(5.95, 0.3, -5.15), new THREE.Vector3(3.5, 0.45, -2.95), 0.35, 0.022), toon(0xb89a6a));
    g.add(this.boat, painter);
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
    const rock = scatter(seaRock(29), toon(0xffffff, { vertexColors: true }), rocks.length, (i, m) => {
      const [x, z, s] = rocks[i];
      m.compose(new THREE.Vector3(x, -0.2, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, r(0, 6), r(-0.15, 0.15))), new THREE.Vector3(s * 1.3, s * 0.85, s));
      return new THREE.Color(0xffffff).multiplyScalar(r(0.85, 1.1));
    });
    const rockFoam = scatter(new THREE.RingGeometry(1, 1.25, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xcff6f2, transparent: true, opacity: 0.6, depthWrite: false }), rocks.length, (i, m) => {
      const [x, z, s] = rocks[i];
      m.compose(new THREE.Vector3(x, -0.24, z), new THREE.Quaternion(), new THREE.Vector3(s * 1.25, 1, s * 0.95));
    });
    g.add(rock, outline(rock, 0.04), rockFoam);

    // Skull Rock, the ship and the islands
    const skull = skullRock();
    skull.position.set(-17, -1.2, -40);
    skull.rotation.y = 0.3;
    g.add(skull);
    this.ship = pirateShip();
    this.flag = this.ship.getObjectByName('flag') as THREE.Mesh;
    this.flagBase = (this.flag.geometry.getAttribute('position').array as Float32Array).slice();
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
    if (this.flag) {                                                          // the black flag snapping in the night wind
      const fp = this.flag.geometry.getAttribute('position') as THREE.BufferAttribute, fb = this.flagBase!;
      for (let i = 0; i < fp.count; i++) {
        const x = fb[i * 3];
        fp.setZ(i, Math.sin(x * 4 - t * 6) * 0.12 * x);
        fp.setY(i, fb[i * 3 + 1] + Math.sin(x * 3 - t * 5) * 0.04 * x);
      }
      fp.needsUpdate = true;
    }
    this.ship.position.y = -0.3 + Math.sin(t * 0.8) * 0.08;  // bobbing
    this.boat.position.y = 0.02 + Math.sin(t * 1.3 + 1) * 0.05;               // the rowboat tugging at its line
    this.boat.rotation.z = Math.sin(t * 1.1) * 0.04;
    this.boat.rotation.x = Math.sin(t * 0.9 + 2) * 0.03;
    foamTex.offset.x = Math.sin(t * 0.5) * 0.04;
    (this.foam.material as THREE.MeshBasicMaterial).opacity = 0.55 + Math.sin(t * 1.1) * 0.25;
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
