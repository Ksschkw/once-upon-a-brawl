// The Queen's Hall, built: a gothic throne room at night. Checked marble and a crimson runner underfoot,
// clustered pillars, stained windows with moonlight slanting through, witchfire in iron braziers, and on the
// dais the Magic Mirror, which shows the fight back to the room and now and then a face of its own.
import { buildProp } from '../props3d';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { Motes, canvas, dice, glow, outline, prop, scatter, toon, type Scenery } from './kit';
import { loadGltf } from '../fighter';

const GOLD = 0xd9a441, STONE = 0x6f6488, DARK_STONE = 0x3e3456, CRIMSON = 0x8e1d3c, IRON = 0x2a2233;
const FIRE = 0x9dff7a, FIRE_CORE = 0xeaffd6, FOG = 0x221634;

/** Checked marble with gold seams and veins, two tiles a side, to be tiled. */
function marble() {
  const S = 1024, N = 4, r = dice(14);
  const t = canvas(S, S, (g) => {
    const cell = S / N;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const light = (i + j) % 2 === 0, x0 = i * cell, y0 = j * cell, k = r(-1, 1);   // no two slabs cut quite alike
      g.fillStyle = light ? `rgb(${95 + k * 7},${84 + k * 6},${125 + k * 8})` : `rgb(${36 + k * 5},${28 + k * 4},${56 + k * 6})`;
      g.fillRect(x0, y0, cell, cell);
      const cloud = g.createRadialGradient(x0 + r(0, cell), y0 + r(0, cell), 0, x0 + cell / 2, y0 + cell / 2, cell);   // a cloud in the stone
      cloud.addColorStop(0, light ? 'rgba(235,225,255,0.10)' : 'rgba(120,90,170,0.10)');
      cloud.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = cloud;
      g.fillRect(x0, y0, cell, cell);
      for (let v = 0; v < 4; v++) {                                         // veins, wandering across each slab
        g.strokeStyle = light ? `rgba(225,215,250,${r(0.16, 0.34)})` : `rgba(150,120,200,${r(0.1, 0.24)})`;
        g.lineWidth = r(0.8, 2.6);
        g.beginPath();
        let x = x0 + r(0, cell), y = y0;
        g.moveTo(x, y);
        while (y < y0 + cell) {
          x += r(-18, 18);
          y += r(12, 34);
          g.lineTo(Math.min(x0 + cell, Math.max(x0, x)), Math.min(y0 + cell, y));
        }
        g.stroke();
      }
      const shine = g.createLinearGradient(x0, y0, x0 + cell, y0 + cell);   // a soft polish
      shine.addColorStop(0, 'rgba(255,255,255,0.08)');
      shine.addColorStop(0.5, 'rgba(255,255,255,0)');
      g.fillStyle = shine;
      g.fillRect(x0, y0, cell, cell);
    }
    g.strokeStyle = 'rgba(217,164,65,0.85)';                                  // thin gold seams between the slabs
    g.lineWidth = 3;
    g.beginPath();
    for (let i = 0; i <= N; i++) { g.moveTo(i * cell, 0); g.lineTo(i * cell, S); g.moveTo(0, i * cell); g.lineTo(S, i * cell); }
    g.stroke();
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** A streak of light along a polished floor: bright at its root, fading toward us. */
const streakTex = canvas(64, 256, (g) => {
  const img = g.createImageData(64, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 64; x++) {
    const along = 1 - y / 255, across = 1 - Math.abs(x - 31.5) / 32, i = (y * 64 + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
    img.data[i + 3] = Math.round(255 * along ** 1.2 * across);
  }
  g.putImageData(img, 0, 0);
});

/** The floor's shadowed edges: clear in the middle where they fight, dark toward the walls and the sides. */
const vignetteTex = canvas(256, 256, (g) => {
  const r = g.createRadialGradient(128, 150, 30, 128, 140, 150);
  r.addColorStop(0, 'rgba(10,5,20,0)');
  r.addColorStop(0.55, 'rgba(10,5,20,0.12)');
  r.addColorStop(1, 'rgba(10,5,20,0.6)');
  g.fillStyle = r;
  g.fillRect(0, 0, 256, 256);
});

/** A heavy curtain hanging from high up, gathered in at a tie a third of the way up and flaring to the floor. */
function drapeGeometry() {
  const geo = new THREE.PlaneGeometry(1, 9, 10, 36), p = geo.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + 0.5, y = p.getY(i) + 4.5;                                       // u across, 0 at the pillar; y up from the floor
    const tie = 3.0, waist = y < tie ? 0.35 + 0.65 * (1 - y / tie) ** 1.6 : 0.35 + 1.25 * Math.min(1, (y - tie) / 5.5);
    const x = u * waist, folds = Math.sin(u * Math.PI * 5 + y * 0.15) * 0.07 * waist;
    p.setXYZ(i, x - 0.25, y, folds + u * 0.25);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Big dressed stone blocks, with ink joints. */
function masonry() {
  const S = 1024, r = dice(31);
  const t = canvas(S, S, (g) => {
    g.fillStyle = '#5a4f74';
    g.fillRect(0, 0, S, S);
    const rows = 8, h = S / rows;
    for (let row = 0; row < rows; row++) {
      const w = S / 4, shift = (row % 2) * w * 0.5;
      for (let k = -1; k < 5; k++) {
        const x = k * w + shift;
        g.fillStyle = `hsl(${262 + r(-6, 6)}, ${r(12, 20)}%, ${r(33, 42)}%)`;
        g.fillRect(x + 3, row * h + 3, w - 6, h - 6);
        g.fillStyle = 'rgba(255,255,255,0.07)';                             // the lit top edge of each block
        g.fillRect(x + 3, row * h + 3, w - 6, h * 0.18);
        for (let n = 0; n < 3; n++) {                                         // chips and cracks
          g.strokeStyle = 'rgba(25,14,30,0.45)';
          g.lineWidth = 2;
          const cx = x + r(10, w - 10), cy = row * h + r(10, h - 10);
          g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + r(-14, 14), cy + r(4, 14)); g.lineTo(cx + r(-14, 14), cy + r(10, 24)); g.stroke();
        }
      }
      g.fillStyle = INK_CSS;
      g.fillRect(0, row * h, S, 4);
      for (let k = -1; k < 5; k++) g.fillRect(k * w + shift, row * h, 4, h);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const INK_CSS = '#1d0f14';

/** A pointed gothic arch outline, `w` wide, springing at `spring` and peaking at `top`. */
function archShape(w: number, spring: number, top: number) {
  const s = new THREE.Shape(), h = w / 2;
  s.moveTo(-h, 0);
  s.lineTo(-h, spring);
  s.quadraticCurveTo(-h, spring + (top - spring) * 0.75, 0, top);
  s.quadraticCurveTo(h, spring + (top - spring) * 0.75, h, spring);
  s.lineTo(h, 0);
  s.closePath();
  return s;
}

/** Stained glass: a night-blue field, leaded panes, a rose at the top and a red apple at the heart. */
function glassTexture(seed: number) {
  const r = dice(seed);
  return canvas(256, 512, (g) => {
    const colours = ['#1e3a8a', '#2a4fb0', '#5b2a86', '#7a2c5e', '#1c6a80', '#3b2a9a'];
    for (let y = 0; y < 512; y += 32) for (let x = 0; x < 256; x += 32) {
      g.fillStyle = colours[Math.floor(r(0, colours.length))];
      g.globalAlpha = r(0.75, 1);
      g.fillRect(x, y, 32, 32);
    }
    g.globalAlpha = 1;
    g.fillStyle = '#c42a3a';
    g.beginPath(); g.arc(128, 300, 46, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ff8a8a';
    g.beginPath(); g.arc(112, 284, 12, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#3e8a3a';
    g.beginPath(); g.ellipse(146, 246, 18, 8, -0.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f2c94c';
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      g.beginPath(); g.ellipse(128 + Math.cos(a) * 34, 110 + Math.sin(a) * 34, 16, 8, a, 0, Math.PI * 2); g.fill();
    }
    g.strokeStyle = '#120a18';
    g.lineWidth = 5;
    for (let y = 0; y <= 512; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
    for (let x = 0; x <= 256; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke(); }
    g.lineWidth = 8;
    g.beginPath(); g.arc(128, 110, 50, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(128, 300, 46, 0, Math.PI * 2); g.stroke();
  });
}

/** The banner: crimson cloth, gold trim and a gold apple, cut to a swallowtail. */
const bannerTex = canvas(128, 512, (g) => {
  g.fillStyle = '#8e1d3c';
  g.beginPath();
  g.moveTo(0, 0); g.lineTo(128, 0); g.lineTo(128, 512); g.lineTo(64, 440); g.lineTo(0, 512); g.closePath();
  g.fill();
  g.strokeStyle = '#d9a441';
  g.lineWidth = 8;
  g.beginPath();
  g.moveTo(10, 0); g.lineTo(10, 488); g.moveTo(118, 0); g.lineTo(118, 488);
  g.stroke();
  g.fillStyle = '#d9a441';
  g.beginPath(); g.arc(64, 200, 30, 0, Math.PI * 2); g.fill();
  g.fillRect(60, 154, 8, 22);
  g.beginPath(); g.ellipse(80, 166, 14, 6, -0.4, 0, Math.PI * 2); g.fill();
});

/** A flame: a teardrop of light, brightest at the base. */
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

/** A ray of moonlight through a window: brightest at the glass, fading toward the floor. */
const beamTex = canvas(64, 256, (g) => {
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, 'rgba(255,255,255,0.9)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 256);
  const side = g.createLinearGradient(0, 0, 64, 0);
  side.addColorStop(0, 'rgba(0,0,0,1)');
  side.addColorStop(0.3, 'rgba(0,0,0,0)');
  side.addColorStop(0.7, 'rgba(0,0,0,0)');
  side.addColorStop(1, 'rgba(0,0,0,1)');
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = side;
  g.fillRect(0, 0, 64, 256);
});

/** The face that wakes in the glass: a plain green theatre mask, the smiling one. Its eyes and mouth are left out: the
 *  glass cuts those itself, so that it can blink and speak. */
const faceTex = canvas(512, 768, (g) => {
  const INKY = '#0d2620', SHADE = '#3fa577';
  const both = (draw: () => void) => { for (const s of [1, -1]) { g.save(); g.translate(256, 384); g.scale(s, 1); draw(); g.restore(); } };
  const half = () => { g.beginPath(); g.moveTo(-1, -196); g.bezierCurveTo(60, -196, 120, -214, 172, -236); g.bezierCurveTo(184, -130, 184, -10, 150, 88); g.bezierCurveTo(124, 162, 70, 222, -1, 226); g.closePath(); };
  both(() => { half(); g.lineJoin = 'round'; g.lineWidth = 22; g.strokeStyle = INKY; g.stroke(); });
  const skin = g.createLinearGradient(100, 150, 420, 620);
  skin.addColorStop(0, '#c9f7d2'); skin.addColorStop(0.55, '#8fe3ab'); skin.addColorStop(1, '#5cc48e');
  both(() => { half(); g.fillStyle = skin; g.fill(); });
  // one side in shade, as if lit from the window
  g.save(); g.translate(256, 384); half(); g.clip(); g.fillStyle = SHADE;
  g.beginPath(); g.moveTo(190, -250); g.bezierCurveTo(140, -120, 168, 20, 96, 130); g.quadraticCurveTo(56, 196, -10, 214); g.lineTo(60, 260); g.lineTo(220, 120); g.closePath(); g.fill(); g.restore();
  both(() => {
    g.lineCap = 'round'; g.strokeStyle = SHADE; g.lineWidth = 13;                                          // arched brows
    g.beginPath(); g.moveTo(34, -128); g.quadraticCurveTo(80, -176, 136, -132); g.stroke();
  });
  // a plain wedge of a nose
  g.save(); g.translate(256, 384);
  g.fillStyle = SHADE; g.beginPath(); g.moveTo(6, -92); g.lineTo(30, 34); g.quadraticCurveTo(14, 48, 0, 46); g.closePath(); g.fill();
  g.fillStyle = '#d9fbe0'; g.beginPath(); g.moveTo(-8, -92); g.lineTo(7, -92); g.lineTo(8, 38); g.lineTo(-10, 40); g.closePath(); g.fill();
  g.strokeStyle = INKY; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(-22, 38); g.quadraticCurveTo(0, 56, 30, 36); g.stroke();
  g.restore();
});

/** The Magic Mirror's glass: the room reflected, misted violet and teal, with a face that comes and goes. */
function mirrorGlass(rx: number, ry: number) {
  const shader = {
    name: 'MagicMirror',
    uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, time: { value: 0 }, face: { value: 0 }, talk: { value: 0 }, blink: { value: 0 }, tFace: { value: faceTex } },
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
      uniform sampler2D tFace;
      uniform float time;
      uniform float face;
      uniform float talk;
      uniform float blink;
      varying vec4 vMirror;
      varying vec2 vUv;
      void main() {
        vec4 at = vMirror;
        float wave = sin(vUv.y * 18.0 + time * 1.3) * 0.004 + sin(vUv.x * 23.0 - time) * 0.003;
        at.xy += vec2(wave, -wave) * at.w;
        vec3 seen = texture2DProj(tDiffuse, at).rgb;
        vec2 c = vUv - 0.5;
        float edge = smoothstep(0.5, 0.2, length(c));
        float mist = 0.5 + 0.5 * sin(c.x * 9.0 + c.y * 7.0 + time * 0.7) * sin(c.y * 11.0 - time * 0.5);
        vec3 tint = mix(vec3(0.42, 0.62, 0.85), vec3(0.55, 0.38, 0.85), mist);
        vec3 col = seen * tint * 1.15 + tint * 0.10 * mist + vec3(0.04, 0.06, 0.09);
        col = mix(vec3(0.08, 0.05, 0.14), col, 0.35 + 0.65 * edge);
        if (face > 0.001) {
          // the mask's own measure: pixels of its painting, from its middle, up is up
          vec2 p = vec2(c.x * 560.0, c.y * 790.0) + vec2(sin(vUv.y * 9.0 + time * 1.1), cos(vUv.x * 8.0 + time * 0.9)) * (3.0 + 26.0 * (1.0 - face));
          vec4 f = texture2D(tFace, vec2(p.x / 512.0 + 0.5, p.y / 768.0 + 0.5));
          vec3 skin = f.rgb, ink = vec3(0.05, 0.15, 0.13), hollow = mix(vec3(0.04, 0.11, 0.12), vec3(0.10, 0.30, 0.28), 0.5 + 0.5 * sin(time * 1.7 + p.y * 0.03));
          // eyes: half moons, creased up in a smile
          vec2 e = vec2(abs(p.x) - 80.0, p.y - 62.0);
          float bow = 1.0 - pow(abs(e.x) / 46.0, 2.0);
          float eye = max(e.y - 44.0 * (1.0 - blink * 0.75) * bow, 12.0 * bow - e.y);
          skin = mix(skin, ink, 1.0 - smoothstep(5.0, 8.0, eye));
          skin = mix(skin, hollow, 1.0 - smoothstep(-2.0, 1.0, eye));
          // mouth: a broad crescent, corners up, that opens on the words
          vec2 q = vec2(p.x / 98.0, p.y + 130.0);
          float span = 1.0 - q.x * q.x, top = 50.0 * q.x * q.x;
          float mouth = max(q.y - top, top - (26.0 + talk * 46.0) * span - q.y);
          mouth = max(mouth, (abs(q.x) - 1.0) * 98.0);
          skin = mix(skin, ink, 1.0 - smoothstep(6.0, 9.0, mouth));
          skin = mix(skin, hollow, 1.0 - smoothstep(-2.0, 1.0, mouth));
          // it swims up out of the mist in patches, and never quite stops drifting
          float patchy = 0.5 + 0.25 * sin(p.x * 0.021 + time * 0.6) + 0.25 * sin(p.y * 0.017 - time * 0.8 + p.x * 0.01);
          float here = smoothstep(patchy * 0.75, patchy * 0.75 + 0.25, face * 1.1);
          col += vec3(0.12, 0.36, 0.22) * face * exp(-dot(p, p) / 60000.0);                                // its own light on the glass
          col = mix(col, skin, f.a * here * 0.96);
        }
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  };
  const scale = Math.min(devicePixelRatio, 1.5) * 0.35;
  const glass = new Reflector(new THREE.CircleGeometry(1, 48).scale(rx, ry, 1), {
    shader, multisample: 0, clipBias: 0.003,
    textureWidth: Math.round(innerWidth * scale), textureHeight: Math.round(innerHeight * scale),
  });
  // the uv of a scaled circle still spans 0..1, which the mist and face rely on
  return glass;
}

/** The mirror's frame: a gilded oval, a ring of beads, a sunburst of spikes and a crown on top. */
function mirrorFrame(rx: number, ry: number) {
  const g = new THREE.Group(), gold = toon(GOLD), deep = toon(0xa8742a);
  const ring = (w: number, t: number, mat: THREE.Material, z: number) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(1, t, 8, 64).scale(rx + w, ry + w * 1.2, 1), mat);
    m.position.z = z;
    g.add(m, outline(m, 0.02));
  };
  ring(0.06, 0.09, gold, 0.04);
  ring(0.24, 0.05, deep, 0.0);
  const spikes: THREE.BufferGeometry[] = [], beads: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2, long = i % 2 === 0, len = long ? 0.55 : 0.3;
    const x = Math.cos(a) * (rx + 0.32), y = Math.sin(a) * (ry + 0.38);
    spikes.push(new THREE.ConeGeometry(long ? 0.09 : 0.06, len, 4).translate(0, len / 2, 0).rotateZ(a - Math.PI / 2).translate(x, y, -0.04));
    const bx = Math.cos(a + 0.11) * (rx + 0.17), by = Math.sin(a + 0.11) * (ry + 0.2);
    beads.push(new THREE.SphereGeometry(0.05, 8, 6).translate(bx, by, 0.1));
  }
  const spike = new THREE.Mesh(mergeGeometries(spikes)!, gold), bead = new THREE.Mesh(mergeGeometries(beads)!, toon(0xf7d577));
  g.add(spike, outline(spike, 0.015), bead);
  const crown = new THREE.Group();                                         // a little crown at the crest
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.18, 12, 1, true), gold);
  crown.add(band, outline(band, 0.015));
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2, p = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22, 4), gold);
    p.position.set(Math.cos(a) * 0.26, 0.18, Math.sin(a) * 0.26);
    const jewel = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), toon(0xc42a3a));
    jewel.position.set(Math.cos(a) * 0.27, 0.0, Math.sin(a) * 0.27);
    crown.add(p, jewel);
  }
  crown.position.set(0, ry + 0.62, 0.05);
  g.add(crown);
  return g;
}

/** A clustered gothic pillar: a core, four shafts, a moulded base. Height `h`. */
function pillarGeometry(h: number) {
  const parts = [new THREE.CylinderGeometry(0.36, 0.36, h, 10).translate(0, h / 2, 0)];
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    parts.push(new THREE.CylinderGeometry(0.12, 0.12, h, 6).translate(Math.cos(a) * 0.38, h / 2, Math.sin(a) * 0.38));
  }
  parts.push(new THREE.CylinderGeometry(0.66, 0.74, 0.35, 8).translate(0, 0.175, 0));
  parts.push(new THREE.CylinderGeometry(0.58, 0.66, 0.22, 8).translate(0, 0.46, 0));
  parts.push(new THREE.CylinderGeometry(0.62, 0.5, 0.3, 8).translate(0, 6.4, 0));        // the capital
  return mergeGeometries(parts.map((p) => p.toNonIndexed()))!;
}

/** An iron brazier on three legs: a dish of witchfire. */
function brazier(height: number) {
  const g = new THREE.Group(), iron = toon(IRON);
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1, 0.6, 1), iron);
  bowl.position.y = height;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.04, 6, 20).rotateX(Math.PI / 2), toon(GOLD));
  rim.position.y = height;
  const coals = new THREE.Mesh(new THREE.CircleGeometry(0.38, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x8cff6a }));
  coals.position.y = height - 0.04;
  g.add(bowl, outline(bowl, 0.02), rim, coals);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, height, 5), iron);
    leg.position.set(Math.cos(a) * 0.22, height / 2, Math.sin(a) * 0.22);
    leg.rotation.set(Math.sin(a) * 0.18, 0, -Math.cos(a) * 0.18);
    g.add(leg, outline(leg, 0.015));
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.025, 5, 16).rotateX(Math.PI / 2), iron);
  ring.position.y = height * 0.35;
  g.add(ring);
  return g;
}

interface Fire { sprites: THREE.Sprite[]; glow: THREE.Sprite; base: THREE.Vector3; seed: number; size: number }

/** The Queen's Hall as a built set. */
export class QueensHall implements Scenery {
  readonly group = new THREE.Group();
  readonly sky = new THREE.Color(0x120a22);
  readonly fog = new THREE.Fog(FOG, 13, 42);
  private time = 0;
  private fires: Fire[] = [];
  private banners: THREE.Mesh[] = [];
  private beams: THREE.Mesh[] = [];
  private glass: Reflector;
  private sparks = new Motes(60, [-7, 7, 0.4, 4.5, -9, -2], 0xb8ff9a, 0.07, 5);
  private dust = new Motes(80, [-9, 9, 0.5, 5, -9, -1], 0xc8d8ff, 0.045, 8);
  private apple!: THREE.Sprite;
  private lamps: THREE.Group[] = [];

  constructor() {
    const g = this.group, r = dice(42);
    g.add(new THREE.HemisphereLight(0xf1e8ff, 0x6a5a70, 1.9));             // the painted hall's light, so the fighters look the same
    const sun = new THREE.DirectionalLight(0xf1e8ff, 1.5);
    sun.position.set(2, 4, 5);
    const rim = new THREE.DirectionalLight(0xbfd4ff, 1.2);
    rim.position.set(-4, 2, -3);
    g.add(sun, rim);

    // the floor: checked marble, tiles a metre square, with a crimson runner from the dais toward us
    const floorMap = marble();
    floorMap.repeat.set(24, 16);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 40).rotateX(-Math.PI / 2), toon(0xffffff, { map: floorMap }));
    floor.position.z = -8;
    g.add(floor);
    const runner = canvas(64, 512, (c) => {
      c.fillStyle = '#7a1832';
      c.fillRect(0, 0, 64, 512);
      c.fillStyle = '#d9a441';
      c.fillRect(0, 0, 6, 512);
      c.fillRect(58, 0, 6, 512);
      c.fillStyle = 'rgba(0,0,0,0.18)';
      for (let y = 0; y < 512; y += 32) { c.beginPath(); c.moveTo(32, y + 4); c.lineTo(46, y + 16); c.lineTo(32, y + 28); c.lineTo(18, y + 16); c.closePath(); c.fill(); }
    });
    runner.wrapT = THREE.RepeatWrapping;
    runner.repeat.set(1, 2.5);
    const carpet = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 4.6).rotateX(-Math.PI / 2), toon(0xffffff, { map: runner }));
    carpet.position.set(0, 0.006, -5.6);                                      // it stops short of the fighting floor, which stays plain
    g.add(carpet);

    // the back wall: dressed stone, tall windows, banners
    const wallMap = masonry();
    wallMap.repeat.set(10, 4);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(44, 16), toon(0xffffff, { map: wallMap }));
    wall.position.set(0, 8, -10.5);
    g.add(wall);
    for (const x of [-10.5, -6, 6, 10.5]) {
      // leaded stained glass from the stock window model, two designs in turn
      const pane = prop('stained', { only: Math.abs(x) > 8 ? ['Frame1', 'Glass1'] : ['Frame2', 'Glass2'], height: 6.3, origin: 'base', yaw: Math.PI / 2, unlit: /glass/i });
      pane.position.set(x, 1.4, -10.3);
      const sill = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.22, 0.5), toon(STONE));
      sill.position.set(x, 1.4, -10.2);
      g.add(pane, sill);
      // a shaft of moonlight from the window down across the floor
      const beam = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 9), new THREE.MeshBasicMaterial({ map: beamTex, color: 0x9fb6ff, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      beam.position.set(x * 0.92, 3.2, -7.4);
      beam.rotation.set(-0.75, 0, x < 0 ? -0.12 : 0.12);
      this.beams.push(beam);
      g.add(beam);
    }
    for (const x of [-8.2, 8.2, -3.4, 3.4]) {
      const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 4.8).translate(0, -2.4, 0), toon(0xffffff, { map: bannerTex, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide }));
      banner.position.set(x, 7.6, -10.2);
      banner.userData.phase = r(0, 6);
      this.banners.push(banner);
      g.add(banner);
    }

    // pillars: a row down each side and one pair framing the dais
    const pillars: [number, number][] = [[-4.4, -7.2], [4.4, -7.2], [-8.6, -6.6], [8.6, -6.6], [-12.8, -6.0], [12.8, -6.0], [-8.4, -3.0], [8.4, -3.0], [-13, -2.2], [13, -2.2]];
    const pillar = scatter(pillarGeometry(14), toon(0xffffff), pillars.length, (i, m) => {
      m.makeTranslation(pillars[i][0], 0, pillars[i][1]);
      return new THREE.Color(pillars[i][1] > -4 ? 0x7f73a0 : STONE);
    });
    g.add(pillar, outline(pillar, 0.03));

    // the dais: two broad steps under the mirror
    for (const [w, d, y, z] of [[9, 3.4, 0.17, -9.0], [6.4, 2.4, 0.5, -9.4]] as const) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(w, y * 2, d), toon(0x4b3f66));
      step.position.set(0, y, z);
      const edge = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.06, 0.06), toon(GOLD));
      edge.position.set(0, y * 2, z + d / 2);
      g.add(step, outline(step, 0.025), edge);
    }

    // the Magic Mirror
    const rx = 1.05, ry = 1.55, mirror = new THREE.Group();
    this.glass = mirrorGlass(rx, ry);
    mirror.add(this.glass, mirrorFrame(rx, ry));
    mirror.position.set(0, 2.75, -9.9);
    g.add(mirror);

    // the poisoned apple and the crown, each on a velvet cushion atop a plinth beside the dais
    for (const side of [-1, 1]) {
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 1.0, 8), toon(STONE));
      plinth.position.set(side * 2.6, 0.5, -7.0);
      const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.5), toon(CRIMSON));
      cushion.position.set(side * 2.6, 1.07, -7.0);
      g.add(plinth, outline(plinth, 0.02), cushion, outline(cushion, 0.015));
      if (side < 0) {
        // the real poisoned apple model, fitted onto the cushion once it has loaded
        const spot = new THREE.Group();
        spot.position.set(side * 2.6, 1.14, -7.0);
        void loadGltf('assists/apple.glb').then(({ scene: model }) => {
          const box = new THREE.Box3().setFromObject(model);
          const size = box.getSize(new THREE.Vector3());
          model.scale.setScalar(0.34 / (size.y || 1));
          box.setFromObject(model);
          model.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
          model.rotation.y = 0.25;
          model.traverse((o) => {
            if (!(o instanceof THREE.Mesh)) return;
            const map = (o.material as THREE.MeshStandardMaterial).map;
            o.material = toon(0xffffff, { map, side: THREE.DoubleSide });
          });
          spot.add(model);
        });
        this.apple = glow(0x7dff6a, 0.9, 0.45);
        this.apple.position.set(side * 2.6, 1.3, -6.95);
        g.add(spot, this.apple);
      } else {
        const crown = buildProp('crown');
        crown.scale.setScalar(0.42);
        crown.position.set(side * 2.6, 1.25, -7.0);
        crown.rotation.y = 0.3;
        g.add(crown);
      }
    }

    // braziers of witchfire: a pair on the dais and a pair at the edge of the floor
    for (const [x, z, h, size] of [[-3.4, -8.7, 1.45, 1], [3.4, -8.7, 1.45, 1], [-6.0, -3.4, 1.15, 1.15], [6.0, -3.4, 1.15, 1.15]] as const) {
      const stand = brazier(h);
      const y = z < -8 ? 0.34 : 0;
      stand.position.set(x, y, z);
      g.add(stand);
      const base = new THREE.Vector3(x, y + h, z);
      const sprites: THREE.Sprite[] = [];
      for (let k = 0; k < 3; k++) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, color: k === 2 ? FIRE_CORE : FIRE, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: k === 2 ? 0.9 : 0.75, fog: false }));
        sprites.push(s);
        g.add(s);
      }
      const halo = glow(FIRE, 3.2 * size, 0.38);
      halo.material.fog = false;
      halo.position.copy(base).add(new THREE.Vector3(0, 0.35, 0.05));
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: halo.material.map, color: FIRE, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      pool.position.set(x, y + 0.012, z);
      g.add(halo, pool);
      this.fires.push({ sprites, glow: halo, base, seed: r(0, 100), size });
    }

    // candles along the dais front
    const candle = scatter(new THREE.CylinderGeometry(0.045, 0.05, 0.3, 6).translate(0, 0.15, 0), toon(0xf1e6cf), 10, (i, m) => {
      m.makeTranslation(-3.6 + i * 0.8, 0.34, -7.45);
    });
    g.add(candle);
    for (let i = 0; i < 10; i++) {
      const flame = glow(0xffc46a, 0.32, 0.9);
      flame.position.set(-3.6 + i * 0.8, 0.72, -7.44);
      g.add(flame);
    }

    // the polished floor gives back the light: a long soft streak under every flame and window, and the corners
    // of the hall fall away into shadow so the checks don't read as a flat board
    for (const f of this.fires) {
      if (f.base.z < -8) continue;                                                        // the dais pair stand on stone, not polish
      const streak = new THREE.Mesh(new THREE.PlaneGeometry(0.9 * f.size, 4.2).rotateX(-Math.PI / 2).translate(0, 0, 2.1), new THREE.MeshBasicMaterial({ map: streakTex, color: FIRE, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      streak.position.set(f.base.x, 0.014, f.base.z + 0.2);
      g.add(streak);
    }
    for (const x of [-10.5, -6, 6, 10.5]) {
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 5).rotateX(-Math.PI / 2).translate(0, 0, 2.5), new THREE.MeshBasicMaterial({ map: streakTex, color: 0x9fb6ff, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      pane.position.set(x * 0.85, 0.01, -9.6);
      g.add(pane);
    }
    for (const [x, z] of pillars) {                                                       // each pillar's dark double in the polish
      const ghost = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 3.4).rotateX(-Math.PI / 2).translate(0, 0, 1.7), new THREE.MeshBasicMaterial({ map: streakTex, color: 0x0a0514, transparent: true, opacity: 0.85, depthWrite: false }));
      ghost.position.set(x, 0.009, z + 0.4);
      g.add(ghost);
    }
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(40, 22).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: vignetteTex, transparent: true, depthWrite: false, fog: false }));
    shade.position.set(0, 0.008, -4);
    g.add(shade);

    // a skirting of dark stone and a gold string course where the wall meets the floor
    const skirting = new THREE.Mesh(new THREE.BoxGeometry(44, 0.7, 0.35), toon(DARK_STONE));
    skirting.position.set(0, 0.35, -10.35);
    const course = new THREE.Mesh(new THREE.BoxGeometry(44, 0.08, 0.4), toon(GOLD));
    course.position.set(0, 0.72, -10.33);
    g.add(skirting, outline(skirting, 0.02), course);

    // iron chandeliers hung from the dark above, a ring of candles each
    for (const [x, y, z] of [[-5.2, 3.5, -6.2], [5.2, 3.5, -6.2], [-9.5, 4.2, -4.5], [9.5, 4.2, -4.5]] as const) {
      const lamp = new THREE.Group();
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 6, 4).translate(0, 3, 0), toon(IRON));
      lamp.add(chain, prop('chandelier', { width: 1.5, origin: 'top' }));
      for (let k = 0; k < 8; k++) {                                                       // a flame at the head of each candle
        const a = (k / 8) * Math.PI * 2;
        const flame = glow(0xffc46a, 0.3, 0.95);
        flame.position.set(Math.cos(a) * 0.62, -0.5, Math.sin(a) * 0.62);
        lamp.add(flame);
      }
      const halo = glow(0xffb45a, 3.4, 0.22);
      halo.material.fog = false;
      lamp.add(halo);
      lamp.position.set(x, y, z);
      lamp.userData.phase = r(0, 6);
      this.lamps.push(lamp);
      g.add(lamp);
    }

    // velvet drapes caught back on the near pillars, so the hall has a front edge
    for (const side of [-1, 1]) {
      const drape = new THREE.Mesh(drapeGeometry(), toon(CRIMSON, { side: THREE.DoubleSide }));
      drape.position.set(side * 8.4, 0, -2.75);
      drape.scale.x = side;
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.05, 6, 12), toon(GOLD));
      tie.position.set(side * 8.05, 3.0, -2.55);
      tie.rotation.y = Math.PI / 2;
      g.add(drape, outline(drape, 0.02), tie);
    }

    g.add(this.sparks.points, this.dust.points);
  }

  reset() { this.time = 0; }

  tick(dt: number) {
    const t = (this.time += dt);
    this.sparks.tick(t, 0.3, 0.5, 4.6);
    this.dust.tick(t * 0.4, 0.6);
    for (const f of this.fires) {
      f.sprites.forEach((s, k) => {
        const flick = 1 + Math.sin(t * (9 + k * 3) + f.seed) * 0.08 + Math.sin(t * 17.3 + f.seed * 2 + k) * 0.06;
        const w = (k === 2 ? 0.32 : 0.62 - k * 0.12) * f.size, h = (k === 2 ? 0.55 : 1.15 - k * 0.2) * f.size * flick;
        s.scale.set(w, h, 1);
        s.position.set(f.base.x + Math.sin(t * 3.1 + f.seed + k) * 0.03, f.base.y + h * 0.42, f.base.z + 0.02 * k);
      });
      f.glow.material.opacity = 0.32 + Math.sin(t * 7 + f.seed) * 0.05;
    }
    for (const b of this.banners) b.rotation.x = Math.sin(t * 0.6 + b.userData.phase) * 0.035;
    for (const [i, beam] of this.beams.entries()) (beam.material as THREE.MeshBasicMaterial).opacity = 0.13 + Math.sin(t * 0.3 + i * 1.7) * 0.03;
    for (const l of this.lamps) l.rotation.z = Math.sin(t * 0.5 + l.userData.phase) * 0.012;
    this.apple.material.opacity = 0.35 + Math.sin(t * 2.2) * 0.12;
    // the mirror wakes for a few seconds now and then: the face swims up, holds, and sinks away
    const m = this.glass.material as THREE.ShaderMaterial, cycle = (t + 6) % 14;
    m.uniforms.time.value = t;
    const idle = cycle < 3 ? THREE.MathUtils.smoothstep(cycle, 0, 1) * (1 - THREE.MathUtils.smoothstep(cycle, 2, 3)) * 0.85 : 0;
    const left = this.speakUntil - t, talking = left > 0 ? Math.min(1, left * 2, (t - this.spoke) * 3) * 0.95 : 0;   // the face holds while a line is spoken
    m.uniforms.face.value = Math.max(idle, talking);
    const said = talking > 0.3 && left > 0.5 ? 1 : 0;                                   // syllables, with breaths between them
    m.uniforms.talk.value = said * Math.max(0, Math.sin(t * 15) * 0.6 + Math.sin(t * 9.3 + 1) * 0.5) * (Math.sin(t * 2.7) > -0.75 ? 1 : 0.1);
    const wink = t % 2.9;
    m.uniforms.blink.value = wink < 0.16 ? Math.sin((wink / 0.16) * Math.PI) : 0;
  }

  private speakUntil = 0;
  private spoke = 0;
  /** The mirror is the announcer: its face swims up for as long as it has something to say. */
  speak(seconds: number) {
    if (this.speakUntil < this.time) this.spoke = this.time;
    this.speakUntil = Math.max(this.speakUntil, this.time + seconds);
  }
}
