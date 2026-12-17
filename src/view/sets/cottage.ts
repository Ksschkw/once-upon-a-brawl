// The Bears' Cottage, built: inside the three bears' log house at suppertime. Plank floor and a braided rug,
// a stone fireplace with the porridge pot over the flames, three bowls on the table and three chairs (one of
// them broken), herbs hung from the beam, and the sunset wood through the window.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Motes, canvas, dice, glow, outline, scatter, toon, type Scenery } from './kit';

const LOG = 0x9a5f32, LOG_DARK = 0x6e3f22, PLANK = 0xffffff, IRON = 0x2b2420;
const BACK = -6.6;

/** Floor planks running across the room, with grain, knots and nail heads. */
function planks() {
  const S = 1024, r = dice(8);
  const t = canvas(S, S, (g) => {
    const rows = 8, h = S / rows;
    for (let row = 0; row < rows; row++) {
      // each row wraps round the tile's edge, so tiled boards run on instead of all breaking on one line
      const x0 = -r(0, 300);
      let x = x0;
      while (x < S + x0 - 1) {
        const w = Math.min(r(260, 520), S + x0 - x);
        const fill = `hsl(${26 + r(-3, 3)}, ${r(42, 52)}%, ${r(36, 44)}%)`;
        const grain = Array.from({ length: 5 }, () => [row * h + r(8, h - 8), r(-6, 6), r(-6, 6), r(-3, 3)]);
        const knot = r() < 0.5 ? [x + r(30, w - 30), row * h + r(20, h - 20), r(6, 12), r(3, 6)] : null;
        for (const bx of [x, x + S]) {                                         // drawn twice: here, and again past the edge
          g.fillStyle = fill;
          g.fillRect(bx, row * h, w, h);
          g.strokeStyle = 'rgba(70,35,15,0.35)';                              // grain
          g.lineWidth = 2;
          for (const [y, a1, a2, a3] of grain) {
            g.beginPath(); g.moveTo(bx + 4, y); g.bezierCurveTo(bx + w * 0.3, y + a1, bx + w * 0.7, y + a2, bx + w - 4, y + a3); g.stroke();
          }
          if (knot) {                                                         // a knot
            g.fillStyle = 'rgba(70,35,15,0.5)';
            g.beginPath(); g.ellipse(knot[0] - x + bx, knot[1], knot[2], knot[3], 0, 0, Math.PI * 2); g.fill();
          }
          g.fillStyle = '#2a1a10';
          for (const nx of [bx + 12, bx + w - 12]) for (const ny of [row * h + 18, row * h + h - 18]) { g.beginPath(); g.arc(nx, ny, 3, 0, Math.PI * 2); g.fill(); }
          g.fillStyle = '#1d0f14';
          g.fillRect(bx, row * h, 4, h);
        }
        x += w;
      }
      g.fillStyle = '#1d0f14';
      g.fillRect(0, row * h, S, 5);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Light and wear laid over the plank floor: firelight pooled by the hearth, the window's warm slant across the
 *  boards, a walked-pale path through the middle, crumbs and scuffs, and the corners gone dark. One canvas pixel
 *  is 1/25.6 of a metre; the canvas's top edge is the back of the room. */
function floorLight() {
  const P = 25.6, r = dice(61), X = (x: number) => (x + 20) * P, Z = (z: number) => (z + 20) * P;
  return canvas(1024, 768, (g) => {
    // the firelight, warm and round in front of the hearth
    const fire = g.createRadialGradient(X(-3.4), Z(BACK + 1.6), 4, X(-3.4), Z(BACK + 1.6), 5.5 * P);
    fire.addColorStop(0, 'rgba(255,170,80,0.42)');
    fire.addColorStop(0.45, 'rgba(255,140,60,0.16)');
    fire.addColorStop(1, 'rgba(255,140,60,0)');
    g.fillStyle = fire;
    g.fillRect(0, 0, 1024, 768);
    // the window's light, thrown down and forward across the boards, in four panes
    g.save();
    g.translate(X(3.0), Z(BACK + 2.2));
    g.transform(1, 0, -0.35, 1, 0, 0);
    for (const [px, pz] of [[-1, 0], [0.05, 0], [-1, 1.25], [0.05, 1.25]]) {
      const lit = g.createLinearGradient(0, pz * P, 0, (pz + 1.15) * P);
      lit.addColorStop(0, 'rgba(255,214,150,0.34)');
      lit.addColorStop(1, 'rgba(255,214,150,0.12)');
      g.fillStyle = lit;
      g.fillRect(px * P, pz * P, 0.95 * P, 1.15 * P);
    }
    g.restore();
    // a path walked pale from the door and the table to the hearth, through the middle of the room
    g.save();
    g.translate(X(0), Z(-1.5));
    g.scale(2.7, 1);
    const path = g.createRadialGradient(0, 0, 0, 0, 0, 2.6 * P);
    path.addColorStop(0, 'rgba(255,235,200,0.08)');
    path.addColorStop(1, 'rgba(255,235,200,0)');
    g.fillStyle = path;
    g.fillRect(-2.6 * P, -2.6 * P, 5.2 * P, 5.2 * P);
    g.restore();
    // scuffs and boot scrapes, mostly across the grain
    g.strokeStyle = 'rgba(40,20,10,0.18)';
    g.lineCap = 'round';
    for (let i = 0; i < 60; i++) {
      const x = X(r(-9, 9)), z = Z(r(-5, 6)), len = r(6, 26);
      g.lineWidth = r(1, 2.2);
      g.beginPath(); g.moveTo(x, z); g.lineTo(x + len, z + r(-4, 4)); g.stroke();
    }
    // crumbs and a little spilt oats, near the table
    for (let i = 0; i < 40; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(240,215,160,0.7)' : 'rgba(150,100,50,0.6)';
      g.beginPath(); g.arc(X(r(1.4, 4.2)), Z(r(-4.6, -2.8)), r(0.8, 2), 0, Math.PI * 2); g.fill();
    }
    // the corners and the far sides fall into shadow
    const side = g.createLinearGradient(X(-20), 0, X(20), 0);
    for (let k = 0; k <= 20; k++) {                                          // eased, so no edge shows where it ends
      const u = k / 20, d = Math.max(0, Math.abs(u - 0.5) * 2 - 0.35) / 0.65;
      side.addColorStop(u, `rgba(25,12,8,${(d * d * (3 - 2 * d) * 0.5).toFixed(3)})`);
    }
    g.fillStyle = side;
    g.fillRect(0, 0, 1024, 768);
    const wall = g.createLinearGradient(0, Z(BACK), 0, Z(BACK + 1.4));        // a dark seam where the floor meets the logs
    wall.addColorStop(0, 'rgba(25,12,8,0.5)');
    wall.addColorStop(1, 'rgba(25,12,8,0)');
    g.fillStyle = wall;
    g.fillRect(0, Z(BACK), 1024, 1.4 * P);
  });
}

/** A braided rag rug: rings of red, cream, blue and gold, wound into an oval. */
function rugTexture() {
  return canvas(1024, 512, (g) => {
    const colours = ['#9a4a3a', '#d8c9a8', '#5a6e86', '#b89a5a', '#7a4a52', '#d8c9a8', '#6a7a4e'];
    for (let i = 0; i < 18; i++) {
      const k = 1 - i / 18;
      g.fillStyle = colours[i % colours.length];
      g.beginPath(); g.ellipse(512, 256, 510 * k, 254 * k, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(30,15,10,0.35)';
      g.lineWidth = 3;
      g.setLineDash([10, 8]);
      g.beginPath(); g.ellipse(512, 256, 510 * k - 7, 254 * k - 4, 0, 0, Math.PI * 2); g.stroke();
      g.setLineDash([]);
    }
  });
}

/** Rough fieldstone, for the chimney breast and the hearth. */
function stones() {
  const S = 512, r = dice(19);
  const t = canvas(S, S, (g) => {
    g.fillStyle = '#3a2e2a';
    g.fillRect(0, 0, S, S);
    for (let y = 0; y < S + 40; y += 46) for (let x = -40 + (y % 92 ? 30 : 0); x < S + 40; x += r(60, 96)) {
      g.fillStyle = `hsl(${20 + r(-12, 12)}, ${r(6, 16)}%, ${r(48, 62)}%)`;
      g.beginPath(); g.ellipse(x + 30, y + 20, r(26, 40), r(17, 22), r(-0.2, 0.2), 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.12)';
      g.beginPath(); g.ellipse(x + 24, y + 13, r(12, 20), r(5, 8), 0, 0, Math.PI * 2); g.fill();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Bark and grain for the wall logs: runs along the log, darker where one log beds on the next. */
function logTexture() {
  const W = 128, H = 512, r = dice(29);
  const t = canvas(W, H, (g) => {
    const round = g.createLinearGradient(0, 0, W, 0);                    // across the log: shadowed top and bottom
    round.addColorStop(0, '#6b4a34');
    round.addColorStop(0.3, '#f4e6d6');
    round.addColorStop(0.55, '#ffffff');
    round.addColorStop(0.8, '#d9c2ab');
    round.addColorStop(1, '#5a3c2a');
    g.fillStyle = round;
    g.fillRect(0, 0, W, H);
    g.lineCap = 'round';
    for (let i = 0; i < 70; i++) {                                         // grain, running the length of it
      const x = r(4, W - 4), y = r(-40, H), len = r(40, 160);
      g.strokeStyle = `rgba(60,32,18,${r(0.15, 0.4)})`;
      g.lineWidth = r(1, 2.4);
      g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + r(-4, 4), y + len * 0.3, x + r(-4, 4), y + len * 0.7, x + r(-3, 3), y + len); g.stroke();
    }
    for (let i = 0; i < 5; i++) {                                          // knots where branches were
      const x = r(30, W - 30), y = r(20, H - 20);
      g.fillStyle = 'rgba(60,32,18,0.55)';
      g.beginPath(); g.ellipse(x, y, r(5, 9), r(9, 16), 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(60,32,18,0.4)'; g.lineWidth = 1.5;
      g.beginPath(); g.ellipse(x, y, r(10, 14), r(16, 24), 0, 0, Math.PI * 2); g.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** The family portrait over the dresser: three bears in their Sunday best, biggest at the back. */
const portrait = canvas(256, 320, (g) => {
  const bg = g.createRadialGradient(128, 140, 20, 128, 160, 200);
  bg.addColorStop(0, '#e9d7a8');
  bg.addColorStop(1, '#8a6a42');
  g.fillStyle = bg;
  g.fillRect(0, 0, 256, 320);
  const bear = (x: number, y: number, s: number, fur: string, collar: string) => {
    g.fillStyle = collar;                                                  // shoulders, dressed
    g.beginPath(); g.ellipse(x, y + 78 * s, 70 * s, 46 * s, 0, Math.PI, Math.PI * 2); g.fill();
    g.fillStyle = fur;
    for (const ex of [-34, 34]) { g.beginPath(); g.arc(x + ex * s, y - 34 * s, 16 * s, 0, Math.PI * 2); g.fill(); }
    g.beginPath(); g.ellipse(x, y, 46 * s, 44 * s, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#e8c89a';
    g.beginPath(); g.ellipse(x, y + 14 * s, 20 * s, 15 * s, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#1d0f14';
    g.beginPath(); g.ellipse(x, y + 6 * s, 7 * s, 5 * s, 0, 0, Math.PI * 2); g.fill();
    for (const ex of [-16, 16]) { g.beginPath(); g.arc(x + ex * s, y - 8 * s, 4 * s, 0, Math.PI * 2); g.fill(); }
  };
  bear(128, 110, 1.15, '#5a3420', '#2f4a6a');
  bear(74, 190, 0.9, '#8a5a34', '#9a3a3a');
  bear(186, 214, 0.62, '#b07a44', '#c89a3a');
  g.strokeStyle = 'rgba(40,20,10,0.35)';
  g.lineWidth = 1;
  for (let i = 0; i < 60; i++) { const y = (i * 37) % 320; g.beginPath(); g.moveTo(0, y); g.lineTo(256, y + 4); g.stroke(); }
});

/** The view out of the window: a sunset over the pines. */
const windowView = canvas(512, 384, (g) => {
  const sky = g.createLinearGradient(0, 0, 0, 384);
  sky.addColorStop(0, '#f7a25a');
  sky.addColorStop(0.55, '#fbd38f');
  sky.addColorStop(1, '#fdebc0');
  g.fillStyle = sky;
  g.fillRect(0, 0, 512, 384);
  g.fillStyle = '#fff4d8';
  g.beginPath(); g.arc(330, 250, 40, 0, Math.PI * 2); g.fill();
  const r = dice(3);
  g.fillStyle = '#6f8f4a';
  g.beginPath(); g.moveTo(0, 300);
  for (let x = 0; x <= 512; x += 32) g.lineTo(x, 290 + Math.sin(x * 0.02) * 18);
  g.lineTo(512, 384); g.lineTo(0, 384); g.fill();
  for (let x = -10; x < 530; x += r(28, 52)) {                              // pines on the hill
    const h = r(90, 170), base = 320 + r(-10, 20);
    g.fillStyle = r() < 0.5 ? '#2f5a3a' : '#3a6a40';
    g.beginPath(); g.moveTo(x, base - h); g.lineTo(x + h * 0.28, base); g.lineTo(x - h * 0.28, base); g.closePath(); g.fill();
  }
});

const flameTex = canvas(64, 128, (g) => {
  const grad = g.createRadialGradient(32, 96, 2, 32, 80, 60);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.6)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(32, 4);
  g.bezierCurveTo(52, 50, 62, 80, 54, 104);
  g.bezierCurveTo(46, 124, 18, 124, 10, 104);
  g.bezierCurveTo(2, 80, 12, 50, 32, 4);
  g.fill();
});

const beamTex = canvas(64, 256, (g) => {
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, 'rgba(255,255,255,0.9)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 256);
  g.globalCompositeOperation = 'destination-out';
  const side = g.createLinearGradient(0, 0, 64, 0);
  side.addColorStop(0, 'rgba(0,0,0,1)');
  side.addColorStop(0.3, 'rgba(0,0,0,0)');
  side.addColorStop(0.7, 'rgba(0,0,0,0)');
  side.addColorStop(1, 'rgba(0,0,0,1)');
  g.fillStyle = side;
  g.fillRect(0, 0, 64, 256);
});

/** A chair, plank-built: seat, four legs, a back with three slats. `broken` splays it on its side. */
function chair(size: number, colour: number) {
  const g = new THREE.Group(), wood = toon(colour);
  const add = (geo: THREE.BufferGeometry, x: number, y: number, z: number, rz = 0) => {
    const m = new THREE.Mesh(geo, wood);
    m.position.set(x, y, z);
    m.rotation.z = rz;
    g.add(m, outline(m, 0.018));
  };
  add(new THREE.BoxGeometry(0.6, 0.07, 0.55), 0, 0.5, 0);
  for (const [x, z] of [[-0.25, -0.22], [0.25, -0.22], [-0.25, 0.22], [0.25, 0.22]]) add(new THREE.CylinderGeometry(0.03, 0.035, 0.5, 6), x, 0.25, z);
  for (const x of [-0.27, 0.27]) add(new THREE.BoxGeometry(0.06, 0.75, 0.06), x, 0.9, -0.25);
  for (const x of [-0.12, 0, 0.12]) add(new THREE.BoxGeometry(0.06, 0.6, 0.03), x, 0.88, -0.25);
  add(new THREE.BoxGeometry(0.68, 0.1, 0.08), 0, 1.3, -0.25);
  // a heart cut in the top rail is too fine to see; a little carved knob at each corner instead
  for (const x of [-0.3, 0.3]) add(new THREE.SphereGeometry(0.05, 8, 6), x, 1.37, -0.25);
  g.scale.setScalar(size);
  return g;
}

/** A bowl of porridge with a spoon in it. */
function bowl(size: number, colour: number) {
  const g = new THREE.Group();
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), toon(colour, { side: THREE.DoubleSide }));
  dish.position.y = 0.16;                                                   // the lower half of a ball: its rim up
  const porridge = new THREE.Mesh(new THREE.CircleGeometry(0.15, 14).rotateX(-Math.PI / 2), toon(0xf1e2bf));
  porridge.position.y = 0.13;
  const spoon = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 4), toon(0xc8a070));
  spoon.position.set(0.05, 0.24, 0);
  spoon.rotation.z = -0.5;
  g.add(dish, outline(dish, 0.012), porridge, spoon);
  g.scale.setScalar(size);
  return g;
}

interface Flame { s: THREE.Sprite; base: THREE.Vector3; seed: number; w: number; h: number }

/** The Bears' Cottage as a built set. */
export class BearsCottage implements Scenery {
  readonly group = new THREE.Group();
  readonly sky = new THREE.Color(0x2a1a12);
  readonly fog = new THREE.Fog(0x3a2216, 16, 40);
  private time = 0;
  private flames: Flame[] = [];
  private fireGlow: THREE.Sprite;
  private steam: THREE.Sprite[] = [];
  private herbs: THREE.Group[] = [];
  private embers = new Motes(26, [-4.2, -2.2, 0.5, 2.2, -6.2, -5.6], 0xffa040, 0.05, 6);
  private dust = new Motes(70, [1.5, 6.5, 0.3, 3.5, -6, 0], 0xfff0c8, 0.035, 9);

  constructor() {
    const g = this.group, r = dice(11);
    g.add(new THREE.HemisphereLight(0xfff2dc, 0x6a5a70, 1.9));             // the painted cottage's light, so the fighters look the same
    const sun = new THREE.DirectionalLight(0xfff2dc, 1.5);
    sun.position.set(2, 4, 5);
    const rim = new THREE.DirectionalLight(0xffb27a, 1.2);                   // the fire's side
    rim.position.set(-4, 2, -3);
    g.add(sun, rim);

    // the floor: planks across the room, and the braided rug where they fight
    const floorMap = planks();
    floorMap.repeat.set(13, 12);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 30).rotateX(-Math.PI / 2), toon(PLANK, { map: floorMap }));
    floor.position.z = -5;
    const rug = new THREE.Mesh(new THREE.CircleGeometry(1, 64).scale(3.8, 1, 1).rotateX(-Math.PI / 2).scale(1, 1, 1.7), toon(0xffffff, { map: rugTexture() }));
    const uv = rug.geometry.getAttribute('uv'), p = rug.geometry.getAttribute('position');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 7.6 + 0.5, -p.getZ(i) / 3.4 + 0.5);
    rug.position.set(0, 0.008, 0.2);
    const light = new THREE.Mesh(new THREE.PlaneGeometry(40, 30, 40, 30).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: floorLight(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    light.position.set(0, 0.003, -5);
    g.add(floor, light, rug);

    // the walls: stacked logs, the back one and a side wall each way, so the room closes round the fight
    const logGeo = (len: number) => new THREE.CylinderGeometry(0.24, 0.24, len, 9).rotateZ(Math.PI / 2);
    const bark = logTexture();
    bark.repeat.set(1, 9);
    const sideBark = bark.clone();
    sideBark.repeat.set(1, 3);
    const back = scatter(logGeo(30), toon(0xffffff, { map: bark }), 16, (i, m) => {
      m.makeTranslation(0, 0.24 + i * 0.44, BACK);
      return new THREE.Color(i % 3 === 1 ? LOG_DARK : LOG).multiplyScalar(r(0.9, 1.08));
    });
    const sideLen = 10, sides = scatter(new THREE.CylinderGeometry(0.24, 0.24, sideLen, 9).rotateX(Math.PI / 2), toon(0xffffff, { map: sideBark }), 32, (i, m) => {
      const side = i < 16 ? -1 : 1, k = i % 16;
      m.makeTranslation(side * 10.2, 0.24 + k * 0.44, BACK + sideLen / 2 - 0.3);
      return new THREE.Color(k % 3 === 1 ? LOG_DARK : LOG).multiplyScalar(r(0.85, 1.0));
    });
    g.add(back, outline(back, 0.02), sides, outline(sides, 0.02));
    // a dark gap behind the logs, so no light leaks between them
    const filler = new THREE.Mesh(new THREE.PlaneGeometry(30, 8), new THREE.MeshBasicMaterial({ color: 0x2a160c }));
    filler.position.set(0, 4, BACK - 0.2);
    g.add(filler);
    // the roof beam, with herbs and a pot hung from it
    const beam = new THREE.Mesh(new THREE.BoxGeometry(24, 0.36, 0.4), toon(LOG_DARK));
    beam.position.set(0, 3.7, BACK + 1.2);
    g.add(beam, outline(beam, 0.02));
    for (let k = 0; k < 9; k++) {
      const x = -7 + k * 1.75 + r(-0.3, 0.3), bunch = new THREE.Group();
      const string = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.4, 3).translate(0, -0.2, 0), toon(0x3a2a1a));
      const leaves = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.42, 6).rotateX(Math.PI).translate(0, -0.55, 0), toon(k % 3 === 0 ? 0x7a8a3a : k % 3 === 1 ? 0x9a6a3a : 0x5a7a4a));
      bunch.add(string, leaves, outline(leaves, 0.012));
      bunch.position.set(x, 3.52, BACK + 1.25);
      bunch.userData.phase = r(0, 6);
      this.herbs.push(bunch);
      g.add(bunch);
    }

    // the fireplace: a stone chimney breast, a black firebox, logs, flames and the porridge pot
    const stoneMap = stones();
    stoneMap.repeat.set(1.6, 3.2);
    const breast = new THREE.Mesh(new THREE.BoxGeometry(3, 8, 1.0), toon(0xffffff, { map: stoneMap }));
    breast.position.set(-3.4, 4, BACK + 0.35);
    const firebox = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.25), new THREE.MeshBasicMaterial({ color: 0x140a08 }));
    firebox.position.set(-3.4, 0.72, BACK + 0.86);
    const arch = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.22, 0.2), toon(0x5a3a26));   // an oak lintel over the fire
    arch.position.set(-3.4, 1.42, BACK + 0.9);
    const hearth = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 1.2), toon(0xffffff, { map: stoneMap }));
    hearth.position.set(-3.4, 0.07, BACK + 1.4);
    const mantel = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.16, 0.42), toon(LOG_DARK));
    mantel.position.set(-3.4, 1.75, BACK + 0.98);
    g.add(breast, outline(breast, 0.025), firebox, arch, outline(arch, 0.015), hearth, outline(hearth, 0.02), mantel, outline(mantel, 0.02));
    const firelogs = scatter(new THREE.CylinderGeometry(0.09, 0.1, 1.0, 7).rotateZ(Math.PI / 2), toon(0x5a3420), 3, (i, m) => {
      m.compose(new THREE.Vector3(-3.4 + (i - 1) * 0.08, 0.2 + (i === 2 ? 0.13 : 0), BACK + 0.65 + (i === 1 ? 0.12 : 0)), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, (i - 1) * 0.35, 0)), new THREE.Vector3(1, 1, 1));
    });
    g.add(firelogs);
    for (let k = 0; k < 5; k++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, color: k < 2 ? 0xff7a2a : k < 4 ? 0xffb040 : 0xfff0b0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      const base = new THREE.Vector3(-3.4 + (k - 2) * 0.22, 0.28, BACK + 0.72 + (k % 2) * 0.05);
      this.flames.push({ s, base, seed: r(0, 100), w: k === 4 ? 0.3 : 0.42, h: k === 4 ? 0.5 : r(0.7, 0.95) });
      g.add(s);
    }
    this.fireGlow = glow(0xff8a3a, 4.2, 0.55);
    this.fireGlow.material.fog = false;
    this.fireGlow.position.set(-3.4, 0.7, BACK + 1.1);
    g.add(this.fireGlow);
    const pot = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10).scale(1, 0.8, 1), toon(IRON));
    pot.position.set(-3.4, 0.82, BACK + 0.7);
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.45, 4), toon(IRON));
    chain.position.set(-3.4, 1.25, BACK + 0.7);
    g.add(pot, outline(pot, 0.015), chain);
    for (let i = 0; i < 4; i++) {
      const puff = glow(0xfff4e8, 0.5, 0.2);
      puff.userData.at = i / 4;
      this.steam.push(puff);
      g.add(puff);
    }
    // on the mantel: a clock, two candlesticks, a honey jar
    const clock = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.5, 0.2), toon(0x7a4a2a));
    clock.position.set(-3.4, 2.08, BACK + 0.98);
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.12, 16), toon(0xf6ecd2));
    face.position.set(-3.4, 2.14, BACK + 1.085);
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.24, 10), toon(0xe8a62a));
    jar.position.set(-2.4, 1.95, BACK + 0.98);
    g.add(clock, outline(clock, 0.012), face, jar, outline(jar, 0.012));
    for (const x of [-4.4, -4.0]) {
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.3, 6), toon(0xf1e6cf));
      stick.position.set(x, 1.98, BACK + 0.98);
      const flame = glow(0xffc46a, 0.28, 0.95);
      flame.position.set(x, 2.18, BACK + 1.0);
      g.add(stick, flame);
    }

    // the window: a sunset over the pines, gingham curtains, a box of flowers and a slant of light
    const view = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.6), new THREE.MeshBasicMaterial({ map: windowView, fog: false }));
    view.position.set(3.6, 2.0, BACK + 0.26);
    const frameParts = [
      new THREE.BoxGeometry(2.5, 0.16, 0.16).translate(0, 0.86, 0), new THREE.BoxGeometry(2.5, 0.16, 0.16).translate(0, -0.86, 0),
      new THREE.BoxGeometry(0.16, 1.88, 0.16).translate(-1.17, 0, 0), new THREE.BoxGeometry(0.16, 1.88, 0.16).translate(1.17, 0, 0),
      new THREE.BoxGeometry(0.07, 1.6, 0.07).translate(0, 0, 0), new THREE.BoxGeometry(2.2, 0.07, 0.07).translate(0, 0, 0),
    ];
    const frame = new THREE.Mesh(mergeGeometries(frameParts)!, toon(0xe9dcc0));
    frame.position.set(3.6, 2.0, BACK + 0.36);
    g.add(view, frame, outline(frame, 0.015));
    const gingham = canvas(64, 64, (c) => {
      c.fillStyle = '#fff4ea'; c.fillRect(0, 0, 64, 64);
      c.fillStyle = 'rgba(196,52,52,0.55)'; c.fillRect(0, 0, 32, 64); c.fillRect(0, 0, 64, 32);
    });
    gingham.wrapS = gingham.wrapT = THREE.RepeatWrapping;
    gingham.repeat.set(4, 8);
    for (const side of [-1, 1]) {
      const curtain = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 2.1, 10, 1, true, 0, Math.PI), toon(0xffffff, { map: gingham, side: THREE.DoubleSide }));
      curtain.position.set(3.6 + side * 1.35, 1.95, BACK + 0.5);
      curtain.rotation.y = Math.PI;
      g.add(curtain);
    }
    const box = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.26, 0.4), toon(0x6a4a2a));
    box.position.set(3.6, 1.0, BACK + 0.6);
    g.add(box, outline(box, 0.015));
    g.add(scatter(new THREE.SphereGeometry(0.08, 8, 6), toon(0xffffff), 14, (i, m) => {
      m.makeTranslation(2.6 + i * 0.15, 1.2 + (i % 2) * 0.06, BACK + 0.6 + ((i * 7) % 3 - 1) * 0.08);
      return new THREE.Color(['#e8563f', '#fff1f1', '#ffcf3a', '#8f6fd6'][i % 4]);
    }));
    const shaft = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 6), new THREE.MeshBasicMaterial({ map: beamTex, color: 0xffd9a0, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    shaft.position.set(3.2, 1.3, BACK + 2.6);
    shaft.rotation.set(-1.0, 0, 0.18);
    g.add(shaft);

    // the dresser between them: plates on the shelves and pots of honey
    const dresser = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.95, 0.55), toon(0x7a4a2a));
    body.position.y = 0.475;
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.4, 0.25), toon(0x6a3e22));
    top.position.set(0, 1.65, -0.15);
    dresser.add(body, outline(body, 0.015), top, outline(top, 0.015));
    for (let k = 0; k < 4; k++) {
      const plate = new THREE.Mesh(new THREE.CircleGeometry(0.17, 16), toon(k % 2 ? 0xf1e6d2 : 0x6a9ac8));
      plate.position.set(-0.6 + k * 0.4, 1.95, -0.02);
      dresser.add(plate);
    }
    for (let k = 0; k < 3; k++) {
      const honey = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.22, 10), toon(0xe8a62a));
      honey.position.set(-0.5 + k * 0.5, 1.07, 0);
      dresser.add(honey);
    }
    dresser.position.set(0.3, 0, BACK + 0.5);
    g.add(dresser);

    // the table, three bowls (big, middling, little) and the three chairs
    const table = new THREE.Group();
    const board = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.09, 24), toon(0x8a5530));
    board.position.y = 0.78;
    const cloth = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.01, 24), toon(0xffffff, { map: gingham }));
    cloth.position.y = 0.83;
    table.add(board, outline(board, 0.02), cloth);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + 0.4, leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.78, 6), toon(0x6a3e22));
      leg.position.set(Math.cos(a) * 0.6, 0.39, Math.sin(a) * 0.6);
      table.add(leg, outline(leg, 0.012));
    }
    for (const [x, z, size, colour] of [[-0.42, 0.05, 1.35, 0x3d6a9a], [0.12, 0.25, 1.0, 0xb23a2e], [0.5, -0.12, 0.7, 0xd9a441]] as const) {
      const b = bowl(size, colour);
      b.position.set(x, 0.83, z);
      table.add(b);
    }
    table.position.set(-0.2, 0, -4.0);
    g.add(table);
    const papa = chair(1.55, 0x6a3e22);
    papa.position.set(-6.6, 0, -4.6);
    papa.rotation.y = 0.5;
    const mama = chair(1.15, 0x9a6a3a);
    mama.position.set(6.4, 0, -4.4);
    mama.rotation.y = -0.6;
    const baby = chair(0.62, 0xc89a5a);                                      // Baby Bear's, broken: on its back, a leg off
    baby.position.set(1.45, 0.16, -3.3);
    baby.rotation.set(-1.25, 0.4, 0.1);
    const snapped = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.31, 6), toon(0xc89a5a));
    snapped.position.set(1.95, 0.02, -2.95);
    snapped.rotation.set(Math.PI / 2, 0, 0.9);
    g.add(papa, mama, baby, snapped);

    // rafters running out over the room, so the ceiling closes in overhead
    for (const x of [-7.5, -2.5, 2.5, 7.5]) {
      const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.4, 11), toon(LOG_DARK, { map: bark }));
      rafter.position.set(x, 4.75, BACK + 5.3);
      g.add(rafter, outline(rafter, 0.02));
    }
    const plate = new THREE.Mesh(new THREE.BoxGeometry(24, 0.3, 0.36), toon(LOG_DARK));
    plate.position.set(0, 4.5, BACK + 0.25);
    g.add(plate, outline(plate, 0.02));

    // the family portrait over the dresser, in an oval frame
    const picture = new THREE.Mesh(new THREE.CircleGeometry(1, 40).scale(0.42, 0.52, 1), toon(0xffffff, { map: portrait }));
    const pu = picture.geometry.getAttribute('uv'), pp = picture.geometry.getAttribute('position');
    for (let i = 0; i < pu.count; i++) pu.setXY(i, pp.getX(i) / 0.84 + 0.5, pp.getY(i) / 1.04 + 0.5);
    picture.position.set(0.3, 2.95, BACK + 0.3);
    const oval = new THREE.Mesh(new THREE.TorusGeometry(1, 0.08, 8, 40).scale(0.44, 0.54, 0.6), toon(0xc8953a));
    oval.position.copy(picture.position);
    g.add(picture, oval, outline(oval, 0.012));

    // the front door, planked and strapped with iron, off to the right
    const doorMap = canvas(128, 256, (c) => {
      for (let k = 0; k < 5; k++) {
        c.fillStyle = `hsl(${24 + k * 2}, 40%, ${30 + (k % 2) * 5}%)`;
        c.fillRect(k * 26, 0, 26, 256);
        c.fillStyle = '#1d0f14';
        c.fillRect(k * 26, 0, 2, 256);
      }
      c.strokeStyle = 'rgba(30,14,8,0.35)'; c.lineWidth = 1.5;
      for (let i = 0; i < 30; i++) { const x = (i * 47) % 128; c.beginPath(); c.moveTo(x, (i * 31) % 256); c.lineTo(x + 2, (i * 31) % 256 + 60); c.stroke(); }
    });
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.6, 0.12), toon(0xffffff, { map: doorMap }));
    door.position.set(7.4, 1.3, BACK + 0.32);
    const jamb = new THREE.Mesh(mergeGeometries([
      new THREE.BoxGeometry(0.2, 2.9, 0.24).translate(-0.85, 1.45, 0), new THREE.BoxGeometry(0.2, 2.9, 0.24).translate(0.85, 1.45, 0),
      new THREE.BoxGeometry(1.9, 0.24, 0.26).translate(0, 2.82, 0),
    ])!, toon(LOG_DARK));
    jamb.position.set(7.4, 0, BACK + 0.32);
    g.add(door, outline(door, 0.015), jamb, outline(jamb, 0.015));
    for (const y of [0.55, 2.05]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.1, 0.03), toon(IRON));
      strap.position.set(7.25, y, BACK + 0.4);
      g.add(strap);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.018, 6, 14), toon(IRON));
    ring.position.set(7.95, 1.25, BACK + 0.42);
    g.add(ring);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 0.6), toon(0xffffff, { map: stoneMap }));
    sill.position.set(7.4, 0.04, BACK + 0.6);
    g.add(sill, outline(sill, 0.012));

    // pans and a ladle on pegs by the chimney, and a basket of split logs on the hearth's end
    for (const [x, size, y] of [[-5.6, 0.32, 2.0], [-6.25, 0.24, 2.25], [-6.8, 0.18, 1.95]] as const) {
      const pan = new THREE.Group();
      const dish = new THREE.Mesh(new THREE.CylinderGeometry(size, size * 0.85, 0.07, 18).rotateX(Math.PI / 2), toon(IRON));
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.05, size * 1.4, 0.03).translate(0, size + size * 0.7, 0), toon(IRON));
      pan.add(dish, outline(dish, 0.012), handle);
      pan.position.set(x, y - size, BACK + 0.32);
      pan.rotation.z = (x + 6) * 0.08;
      g.add(pan);
      const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.2, 5).rotateX(Math.PI / 2), toon(LOG_DARK));
      peg.position.set(x, y + size * 1.4, BACK + 0.3);
      g.add(peg);
    }
    const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.34, 0.42, 14, 1, true), toon(0xb08a4a, { side: THREE.DoubleSide, map: canvas(64, 32, (c) => {
      c.fillStyle = '#ffffff'; c.fillRect(0, 0, 64, 32);
      c.strokeStyle = 'rgba(80,50,20,0.7)'; c.lineWidth = 2;
      for (let y = 4; y < 32; y += 6) { c.beginPath(); c.moveTo(0, y); c.lineTo(64, y); c.stroke(); }
      for (let x = 0; x < 64; x += 8) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 32); c.stroke(); }
    }) }));
    basket.position.set(-1.35, 0.21, BACK + 1.35);
    g.add(basket, outline(basket, 0.015));
    g.add(scatter(new THREE.CylinderGeometry(0.07, 0.08, 0.7, 6).rotateZ(Math.PI / 2), toon(0x7a4a2a), 5, (i, m) => {
      m.compose(new THREE.Vector3(-1.35 + ((i % 3) - 1) * 0.12, 0.42 + Math.floor(i / 3) * 0.12, BACK + 1.35 + ((i * 5) % 3 - 1) * 0.1), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, i * 0.5, 0)), new THREE.Vector3(1, 1, 1));
    }));
    // a broom left against the wall by the door
    const broom = new THREE.Group();
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 1.5, 6).translate(0, 0.95, 0), toon(0x9a6a3a));
    const bristles = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.4, 10).translate(0, 0.2, 0), toon(0xd8b060));
    broom.add(stick, bristles, outline(bristles, 0.012));
    broom.position.set(5.75, 0, BACK + 0.55);
    broom.rotation.z = -0.2;
    g.add(broom);

    g.add(this.embers.points, this.dust.points);
  }

  reset() { this.time = 0; }

  tick(dt: number) {
    const t = (this.time += dt);
    this.embers.tick(t, 0.15, 0.6, 2.2);
    this.dust.tick(t * 0.3, 0.5);
    for (const f of this.flames) {
      const flick = 1 + Math.sin(t * 11 + f.seed) * 0.1 + Math.sin(t * 19.7 + f.seed * 2) * 0.07;
      f.s.scale.set(f.w, f.h * flick, 1);
      f.s.position.set(f.base.x + Math.sin(t * 4 + f.seed) * 0.03, f.base.y + f.h * flick * 0.42, f.base.z);
    }
    this.fireGlow.material.opacity = 0.5 + Math.sin(t * 8.3) * 0.06 + Math.sin(t * 13.1) * 0.04;
    for (const puff of this.steam) {                                          // the porridge steams
      const life = (t * 0.35 + puff.userData.at) % 1;
      puff.position.set(-3.4 + Math.sin(t * 1.3 + life * 5) * 0.08, 1.05 + life * 0.7, BACK + 0.75);
      puff.scale.setScalar(0.25 + life * 0.5);
      puff.material.opacity = 0.22 * (1 - life);
    }
    for (const h of this.herbs) h.rotation.z = Math.sin(t * 0.9 + h.userData.phase) * 0.05;
  }
}
